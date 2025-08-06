import { offlineService } from './offline';

interface SyncManager {
  register(tag: string): Promise<void>;
}

interface ServiceWorkerRegistration {
  sync: SyncManager;
}

declare global {
  interface ServiceWorkerRegistration {
    sync: SyncManager;
  }
}

export interface SyncStatus {
  status: 'idle' | 'syncing' | 'completed' | 'failed';
  progress?: number;
  totalItems?: number;
  currentItem?: number;
  lastSync?: number;
  error?: string;
}

export interface BackgroundSyncOptions {
  priority?: 'low' | 'normal' | 'high';
  retryLimit?: number;
  retryDelay?: number;
  requiresWiFi?: boolean;
  requiresCharging?: boolean;
}

/**
 * Background sync service for handling offline operations
 * Manages photo uploads, data sync, and queue processing
 */
export class BackgroundSyncService {
  private syncStatus: SyncStatus = { status: 'idle' };
  private statusCallbacks = new Set<(status: SyncStatus) => void>();
  private registration: ServiceWorkerRegistration | null = null;
  private syncTags = {
    PHOTO_UPLOAD: 'photo-upload',
    METADATA_SYNC: 'photo-metadata',
    EVENT_SYNC: 'event-sync',
    CLEANUP: 'storage-cleanup'
  };

  constructor() {
    this.initializeServiceWorker();
    this.setupMessageHandlers();
  }

  /**
   * Initialize service worker registration
   */
  private async initializeServiceWorker(): Promise<void> {
    if ('serviceWorker' in navigator) {
      try {
        this.registration = await navigator.serviceWorker.ready;
        console.log('[BackgroundSync] Service worker ready for background sync');
      } catch (error) {
        console.error('[BackgroundSync] Service worker initialization failed:', error);
      }
    }
  }

  /**
   * Setup message handlers for service worker communication
   */
  private setupMessageHandlers(): void {
    if ('serviceWorker' in navigator) {
      navigator.serviceWorker.addEventListener('message', (event) => {
        if (event.data?.type === 'SYNC_PROGRESS') {
          this.updateSyncStatus(event.data.status);
        } else if (event.data?.type === 'SYNC_SUCCESS') {
          this.handleSyncSuccess(event.data);
        } else if (event.data?.type === 'SYNC_ERROR') {
          this.handleSyncError(event.data);
        }
      });
    }
  }

  /**
   * Register a sync task for background execution
   */
  async registerSync(tag: string, options: BackgroundSyncOptions = {}): Promise<boolean> {
    if (!this.registration?.sync) {
      console.warn('[BackgroundSync] Background sync not supported');
      return false;
    }

    try {
      await this.registration.sync.register(tag);
      console.log(`[BackgroundSync] Registered sync task: ${tag}`);
      return true;
    } catch (error) {
      console.error(`[BackgroundSync] Failed to register sync: ${tag}`, error);
      return false;
    }
  }

  /**
   * Queue photo upload for background sync
   */
  async queuePhotoUpload(
    photoId: string,
    eventId: string,
    options: BackgroundSyncOptions = {}
  ): Promise<boolean> {
    try {
      // Add to offline service upload queue
      await offlineService.addToUploadQueue(photoId, eventId, this.getPriorityValue(options.priority));
      
      // Register for background sync
      const success = await this.registerSync(this.syncTags.PHOTO_UPLOAD, options);
      
      if (success) {
        console.log(`[BackgroundSync] Photo queued for background upload: ${photoId}`);
        
        // Update sync status
        this.updateSyncStatus({
          status: 'syncing',
          totalItems: await this.getQueuedItemsCount()
        });
      }
      
      return success;
    } catch (error) {
      console.error('[BackgroundSync] Failed to queue photo upload:', error);
      return false;
    }
  }

  /**
   * Process upload queue manually (when online)
   */
  async processUploadQueue(): Promise<void> {
    if (this.syncStatus.status === 'syncing') {
      console.log('[BackgroundSync] Sync already in progress');
      return;
    }

    try {
      this.updateSyncStatus({ status: 'syncing' });
      
      // Process the queue through offline service
      await offlineService.processUploadQueue();
      
      this.updateSyncStatus({ 
        status: 'completed',
        lastSync: Date.now()
      });
      
    } catch (error) {
      console.error('[BackgroundSync] Upload queue processing failed:', error);
      this.updateSyncStatus({ 
        status: 'failed',
        error: error.message
      });
    }
  }

  /**
   * Sync metadata for photos
   */
  async syncMetadata(eventId?: string): Promise<boolean> {
    try {
      const photos = eventId 
        ? await offlineService.getPhotosByEvent(eventId)
        : await this.getAllPendingPhotos();

      if (photos.length === 0) {
        console.log('[BackgroundSync] No photos to sync metadata for');
        return true;
      }

      // Register metadata sync
      const success = await this.registerSync(this.syncTags.METADATA_SYNC);
      
      if (success) {
        console.log(`[BackgroundSync] Metadata sync registered for ${photos.length} photos`);
      }
      
      return success;
    } catch (error) {
      console.error('[BackgroundSync] Failed to sync metadata:', error);
      return false;
    }
  }

  /**
   * Sync event data
   */
  async syncEventData(eventId: string): Promise<boolean> {
    try {
      const event = await offlineService.getEvent(eventId);
      
      if (!event) {
        console.warn(`[BackgroundSync] Event not found: ${eventId}`);
        return false;
      }

      // Register event sync
      const success = await this.registerSync(`${this.syncTags.EVENT_SYNC}-${eventId}`);
      
      if (success) {
        console.log(`[BackgroundSync] Event sync registered: ${eventId}`);
      }
      
      return success;
    } catch (error) {
      console.error('[BackgroundSync] Failed to sync event data:', error);
      return false;
    }
  }

  /**
   * Schedule periodic cleanup
   */
  async scheduleCleanup(intervalHours = 24): Promise<boolean> {
    try {
      // Set cleanup interval in settings
      await offlineService.setSetting('cleanup_interval', intervalHours);
      
      // Register cleanup sync
      const success = await this.registerSync(this.syncTags.CLEANUP);
      
      if (success) {
        console.log(`[BackgroundSync] Cleanup scheduled every ${intervalHours} hours`);
      }
      
      return success;
    } catch (error) {
      console.error('[BackgroundSync] Failed to schedule cleanup:', error);
      return false;
    }
  }

  /**
   * Get current sync status
   */
  getSyncStatus(): SyncStatus {
    return { ...this.syncStatus };
  }

  /**
   * Subscribe to sync status updates
   */
  onSyncStatusChange(callback: (status: SyncStatus) => void): () => void {
    this.statusCallbacks.add(callback);
    
    // Send current status immediately
    callback(this.getSyncStatus());
    
    // Return unsubscribe function
    return () => {
      this.statusCallbacks.delete(callback);
    };
  }

  /**
   * Cancel pending sync operations
   */
  async cancelSync(tag?: string): Promise<void> {
    if (tag) {
      // Cancel specific sync - this would require service worker support
      console.log(`[BackgroundSync] Requesting cancellation of sync: ${tag}`);
    } else {
      // Cancel all syncs
      this.updateSyncStatus({ status: 'idle' });
      console.log('[BackgroundSync] All sync operations cancelled');
    }
  }

  /**
   * Get network-aware sync strategy
   */
  getOptimalSyncStrategy(): BackgroundSyncOptions {
    const connection = (navigator as any).connection || (navigator as any).mozConnection || (navigator as any).webkitConnection;
    
    if (!connection) {
      return { priority: 'normal' };
    }

    const { effectiveType, saveData, downlink } = connection;
    
    // Aggressive strategy for fast connections
    if (effectiveType === '4g' && downlink > 5 && !saveData) {
      return {
        priority: 'high',
        retryLimit: 5,
        retryDelay: 1000,
        requiresWiFi: false
      };
    }
    
    // Conservative strategy for slow connections
    if (effectiveType === '2g' || effectiveType === 'slow-2g' || saveData) {
      return {
        priority: 'low',
        retryLimit: 2,
        retryDelay: 5000,
        requiresWiFi: true,
        requiresCharging: true
      };
    }
    
    // Balanced strategy for moderate connections
    return {
      priority: 'normal',
      retryLimit: 3,
      retryDelay: 2000,
      requiresWiFi: false
    };
  }

  /**
   * Force sync all pending items
   */
  async forceSyncAll(): Promise<void> {
    try {
      this.updateSyncStatus({ status: 'syncing' });

      // Process upload queue
      await this.processUploadQueue();
      
      // Sync all events
      const events = await offlineService.getActiveEvents();
      for (const event of events) {
        await this.syncEventData(event.id);
      }
      
      this.updateSyncStatus({ 
        status: 'completed',
        lastSync: Date.now()
      });
      
    } catch (error) {
      console.error('[BackgroundSync] Force sync failed:', error);
      this.updateSyncStatus({ 
        status: 'failed',
        error: error.message
      });
    }
  }

  /**
   * Get sync statistics
   */
  async getSyncStats(): Promise<{
    queuedUploads: number;
    pendingPhotos: number;
    lastSync: number | null;
    totalSynced: number;
    failedSyncs: number;
  }> {
    try {
      const queuedUploads = (await offlineService.getUploadQueue()).length;
      const pendingPhotos = (await this.getAllPendingPhotos()).length;
      const lastSync = await offlineService.getSetting('last_sync_time');
      
      // Get sync history stats
      const syncHistory = await offlineService.getSyncHistory(100);
      const totalSynced = syncHistory.filter(log => log.status === 'success').length;
      const failedSyncs = syncHistory.filter(log => log.status === 'failed').length;

      return {
        queuedUploads,
        pendingPhotos,
        lastSync: lastSync || null,
        totalSynced,
        failedSyncs
      };
    } catch (error) {
      console.error('[BackgroundSync] Failed to get sync stats:', error);
      return {
        queuedUploads: 0,
        pendingPhotos: 0,
        lastSync: null,
        totalSynced: 0,
        failedSyncs: 0
      };
    }
  }

  // Private helper methods
  private getPriorityValue(priority: BackgroundSyncOptions['priority'] = 'normal'): number {
    switch (priority) {
      case 'low': return 1;
      case 'normal': return 5;
      case 'high': return 10;
      default: return 5;
    }
  }

  private async getQueuedItemsCount(): Promise<number> {
    try {
      const queue = await offlineService.getUploadQueue();
      return queue.length;
    } catch {
      return 0;
    }
  }

  private async getAllPendingPhotos() {
    const events = await offlineService.getActiveEvents();
    const allPhotos = [];
    
    for (const event of events) {
      const photos = await offlineService.getPhotosByEvent(event.id);
      const pending = photos.filter(photo => photo.syncStatus === 'pending');
      allPhotos.push(...pending);
    }
    
    return allPhotos;
  }

  private updateSyncStatus(update: Partial<SyncStatus>): void {
    this.syncStatus = { ...this.syncStatus, ...update };
    
    // Notify all subscribers
    this.statusCallbacks.forEach(callback => {
      callback(this.getSyncStatus());
    });
  }

  private handleSyncSuccess(data: any): void {
    console.log('[BackgroundSync] Sync completed successfully:', data);
    this.updateSyncStatus({ 
      status: 'completed',
      lastSync: Date.now()
    });
  }

  private handleSyncError(data: any): void {
    console.error('[BackgroundSync] Sync failed:', data);
    this.updateSyncStatus({ 
      status: 'failed',
      error: data.error || 'Unknown sync error'
    });
  }
}

// Export singleton instance
export const backgroundSyncService = new BackgroundSyncService();