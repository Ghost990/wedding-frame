import { openDB, DBSchema, IDBPDatabase } from 'idb';

// Database schemas
interface WeddingFrameDB extends DBSchema {
  photos: {
    key: string;
    value: OfflinePhoto;
    indexes: {
      'by-event': string;
      'by-timestamp': number;
      'by-sync-status': SyncStatus;
    };
  };
  uploadQueue: {
    key: string;
    value: QueuedUpload;
    indexes: {
      'by-priority': number;
      'by-status': UploadStatus;
      'by-created': number;
    };
  };
  events: {
    key: string;
    value: OfflineEvent;
    indexes: {
      'by-date': number;
      'by-status': string;
    };
  };
  settings: {
    key: string;
    value: any;
  };
  syncLog: {
    key: string;
    value: SyncLogEntry;
    indexes: {
      'by-timestamp': number;
      'by-type': string;
    };
  };
}

export interface OfflinePhoto {
  id: string;
  eventId: string;
  blob: Blob;
  thumbnail?: Blob;
  fileName: string;
  mimeType: string;
  size: number;
  width?: number;
  height?: number;
  timestamp: number;
  location?: GeolocationPosition;
  effects?: string[];
  metadata: PhotoMetadata;
  syncStatus: SyncStatus;
  uploadAttempts: number;
  lastSyncAttempt?: number;
  serverUrl?: string;
  serverMetadata?: any;
}

export interface PhotoMetadata {
  camera?: string;
  iso?: number;
  aperture?: string;
  shutterSpeed?: string;
  flash?: boolean;
  orientation?: number;
  tags?: string[];
  description?: string;
  userId?: string;
}

export type SyncStatus = 'pending' | 'syncing' | 'synced' | 'failed' | 'conflict';

export interface QueuedUpload {
  id: string;
  photoId: string;
  eventId: string;
  priority: number; // Higher number = higher priority
  status: UploadStatus;
  createdAt: number;
  scheduledFor?: number;
  attempts: number;
  lastAttempt?: number;
  errorMessage?: string;
  requestData: {
    url: string;
    method: string;
    headers: Record<string, string>;
    formData: FormData;
  };
}

export type UploadStatus = 'queued' | 'uploading' | 'completed' | 'failed' | 'cancelled';

export interface OfflineEvent {
  id: string;
  name: string;
  code: string;
  date: number;
  venue?: string;
  description?: string;
  settings: EventSettings;
  photoCount: number;
  totalSize: number;
  lastSync?: number;
  status: 'active' | 'archived' | 'deleted';
}

export interface EventSettings {
  allowGuestPhotos: boolean;
  autoApprove: boolean;
  maxPhotoSize: number;
  allowedFormats: string[];
  effectsEnabled: boolean;
  locationTracking: boolean;
}

export interface SyncLogEntry {
  id: string;
  timestamp: number;
  type: 'photo_upload' | 'photo_download' | 'metadata_sync' | 'event_sync';
  status: 'success' | 'failed' | 'partial';
  details: string;
  affectedItems: string[];
  duration?: number;
  bytesTransferred?: number;
}

/**
 * Offline data management service for wedding photo booth
 * Handles local storage, sync queue, and offline capabilities
 */
export class OfflineService {
  private db: IDBPDatabase<WeddingFrameDB> | null = null;
  private readonly DB_NAME = 'WeddingFrameDB';
  private readonly DB_VERSION = 1;
  private syncInProgress = false;
  private syncCallbacks: Set<(status: string) => void> = new Set();

  async initialize(): Promise<void> {
    try {
      this.db = await openDB<WeddingFrameDB>(this.DB_NAME, this.DB_VERSION, {
        upgrade: (db) => {
          // Photos store
          if (!db.objectStoreNames.contains('photos')) {
            const photosStore = db.createObjectStore('photos', { keyPath: 'id' });
            photosStore.createIndex('by-event', 'eventId');
            photosStore.createIndex('by-timestamp', 'timestamp');
            photosStore.createIndex('by-sync-status', 'syncStatus');
          }

          // Upload queue store
          if (!db.objectStoreNames.contains('uploadQueue')) {
            const queueStore = db.createObjectStore('uploadQueue', { keyPath: 'id' });
            queueStore.createIndex('by-priority', 'priority');
            queueStore.createIndex('by-status', 'status');
            queueStore.createIndex('by-created', 'createdAt');
          }

          // Events store
          if (!db.objectStoreNames.contains('events')) {
            const eventsStore = db.createObjectStore('events', { keyPath: 'id' });
            eventsStore.createIndex('by-date', 'date');
            eventsStore.createIndex('by-status', 'status');
          }

          // Settings store
          if (!db.objectStoreNames.contains('settings')) {
            db.createObjectStore('settings', { keyPath: 'key' });
          }

          // Sync log store
          if (!db.objectStoreNames.contains('syncLog')) {
            const syncStore = db.createObjectStore('syncLog', { keyPath: 'id' });
            syncStore.createIndex('by-timestamp', 'timestamp');
            syncStore.createIndex('by-type', 'type');
          }
        }
      });

      console.log('[OfflineService] Database initialized successfully');
    } catch (error) {
      console.error('[OfflineService] Failed to initialize database:', error);
      throw error;
    }
  }

  // Photo management
  async savePhoto(photo: Omit<OfflinePhoto, 'id' | 'timestamp' | 'syncStatus' | 'uploadAttempts'>): Promise<string> {
    if (!this.db) throw new Error('Database not initialized');

    const photoId = `photo_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
    const fullPhoto: OfflinePhoto = {
      ...photo,
      id: photoId,
      timestamp: Date.now(),
      syncStatus: 'pending',
      uploadAttempts: 0
    };

    await this.db.add('photos', fullPhoto);
    
    // Add to upload queue
    await this.addToUploadQueue(photoId, photo.eventId);
    
    console.log('[OfflineService] Photo saved offline:', photoId);
    return photoId;
  }

  async getPhoto(photoId: string): Promise<OfflinePhoto | undefined> {
    if (!this.db) throw new Error('Database not initialized');
    return await this.db.get('photos', photoId);
  }

  async getPhotosByEvent(eventId: string, limit?: number): Promise<OfflinePhoto[]> {
    if (!this.db) throw new Error('Database not initialized');
    
    const tx = this.db.transaction('photos', 'readonly');
    const index = tx.store.index('by-event');
    
    let photos = await index.getAll(eventId);
    
    // Sort by timestamp descending
    photos.sort((a, b) => b.timestamp - a.timestamp);
    
    if (limit) {
      photos = photos.slice(0, limit);
    }
    
    return photos;
  }

  async updatePhotoSyncStatus(photoId: string, status: SyncStatus, serverData?: any): Promise<void> {
    if (!this.db) throw new Error('Database not initialized');
    
    const photo = await this.db.get('photos', photoId);
    if (!photo) throw new Error('Photo not found');

    photo.syncStatus = status;
    photo.lastSyncAttempt = Date.now();
    
    if (serverData) {
      photo.serverUrl = serverData.url;
      photo.serverMetadata = serverData;
    }

    await this.db.put('photos', photo);
  }

  // Upload queue management
  async addToUploadQueue(photoId: string, eventId: string, priority = 1): Promise<string> {
    if (!this.db) throw new Error('Database not initialized');

    const queueId = `queue_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
    const photo = await this.getPhoto(photoId);
    
    if (!photo) throw new Error('Photo not found');

    // Create form data for upload
    const formData = new FormData();
    formData.append('file', photo.blob, photo.fileName);
    formData.append('eventId', eventId);
    formData.append('metadata', JSON.stringify(photo.metadata));
    
    const queueItem: QueuedUpload = {
      id: queueId,
      photoId,
      eventId,
      priority,
      status: 'queued',
      createdAt: Date.now(),
      attempts: 0,
      requestData: {
        url: '/api/photos/upload', // This would be your actual upload endpoint
        method: 'POST',
        headers: {
          'X-Event-ID': eventId
        },
        formData
      }
    };

    await this.db.add('uploadQueue', queueItem);
    console.log('[OfflineService] Added to upload queue:', queueId);
    return queueId;
  }

  async getUploadQueue(limit = 50): Promise<QueuedUpload[]> {
    if (!this.db) throw new Error('Database not initialized');
    
    const tx = this.db.transaction('uploadQueue', 'readonly');
    const index = tx.store.index('by-priority');
    
    // Get items sorted by priority (descending) then by creation time
    const items = await index.getAll();
    return items
      .filter(item => item.status === 'queued' || item.status === 'failed')
      .sort((a, b) => {
        if (a.priority !== b.priority) return b.priority - a.priority;
        return a.createdAt - b.createdAt;
      })
      .slice(0, limit);
  }

  async processUploadQueue(): Promise<void> {
    if (this.syncInProgress) {
      console.log('[OfflineService] Sync already in progress');
      return;
    }

    this.syncInProgress = true;
    this.notifySync('started');

    try {
      const queue = await this.getUploadQueue();
      console.log(`[OfflineService] Processing ${queue.length} queued uploads`);

      for (const item of queue) {
        try {
          await this.processQueueItem(item);
        } catch (error) {
          console.error('[OfflineService] Failed to process queue item:', item.id, error);
          await this.updateQueueItem(item.id, 'failed', error.message);
        }
      }

      this.notifySync('completed');
    } catch (error) {
      console.error('[OfflineService] Upload queue processing failed:', error);
      this.notifySync('failed');
    } finally {
      this.syncInProgress = false;
    }
  }

  private async processQueueItem(item: QueuedUpload): Promise<void> {
    if (!this.db) throw new Error('Database not initialized');

    // Update status to uploading
    await this.updateQueueItem(item.id, 'uploading');
    
    try {
      const response = await fetch(item.requestData.url, {
        method: item.requestData.method,
        headers: item.requestData.headers,
        body: item.requestData.formData
      });

      if (response.ok) {
        const result = await response.json();
        
        // Update photo sync status
        await this.updatePhotoSyncStatus(item.photoId, 'synced', result);
        
        // Mark queue item as completed
        await this.updateQueueItem(item.id, 'completed');
        
        // Log successful sync
        await this.logSync('photo_upload', 'success', `Photo ${item.photoId} uploaded successfully`);
      } else {
        throw new Error(`Upload failed: ${response.status} ${response.statusText}`);
      }
    } catch (error) {
      item.attempts++;
      
      if (item.attempts >= 3) {
        await this.updateQueueItem(item.id, 'failed', error.message);
        await this.updatePhotoSyncStatus(item.photoId, 'failed');
      } else {
        // Retry with exponential backoff
        const delay = Math.pow(2, item.attempts) * 1000;
        setTimeout(() => {
          this.updateQueueItem(item.id, 'queued');
        }, delay);
      }
      
      throw error;
    }
  }

  private async updateQueueItem(itemId: string, status: UploadStatus, errorMessage?: string): Promise<void> {
    if (!this.db) throw new Error('Database not initialized');

    const item = await this.db.get('uploadQueue', itemId);
    if (!item) return;

    item.status = status;
    item.lastAttempt = Date.now();
    
    if (errorMessage) {
      item.errorMessage = errorMessage;
    }

    await this.db.put('uploadQueue', item);
  }

  // Event management
  async saveEvent(event: Omit<OfflineEvent, 'id' | 'photoCount' | 'totalSize'>): Promise<string> {
    if (!this.db) throw new Error('Database not initialized');

    const eventId = event.code || `event_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
    const fullEvent: OfflineEvent = {
      ...event,
      id: eventId,
      photoCount: 0,
      totalSize: 0
    };

    await this.db.put('events', fullEvent);
    console.log('[OfflineService] Event saved:', eventId);
    return eventId;
  }

  async getEvent(eventId: string): Promise<OfflineEvent | undefined> {
    if (!this.db) throw new Error('Database not initialized');
    return await this.db.get('events', eventId);
  }

  async getActiveEvents(): Promise<OfflineEvent[]> {
    if (!this.db) throw new Error('Database not initialized');
    
    const tx = this.db.transaction('events', 'readonly');
    const index = tx.store.index('by-status');
    return await index.getAll('active');
  }

  // Settings management
  async setSetting(key: string, value: any): Promise<void> {
    if (!this.db) throw new Error('Database not initialized');
    await this.db.put('settings', { key, value });
  }

  async getSetting(key: string): Promise<any> {
    if (!this.db) throw new Error('Database not initialized');
    const result = await this.db.get('settings', key);
    return result?.value;
  }

  // Sync logging
  async logSync(type: SyncLogEntry['type'], status: SyncLogEntry['status'], details: string, affectedItems: string[] = []): Promise<void> {
    if (!this.db) throw new Error('Database not initialized');

    const logEntry: SyncLogEntry = {
      id: `log_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`,
      timestamp: Date.now(),
      type,
      status,
      details,
      affectedItems
    };

    await this.db.add('syncLog', logEntry);
  }

  async getSyncHistory(limit = 100): Promise<SyncLogEntry[]> {
    if (!this.db) throw new Error('Database not initialized');
    
    const tx = this.db.transaction('syncLog', 'readonly');
    const index = tx.store.index('by-timestamp');
    
    // Get all entries and sort by timestamp descending
    const entries = await index.getAll();
    return entries.sort((a, b) => b.timestamp - a.timestamp).slice(0, limit);
  }

  // Utility methods
  async getStorageUsage(): Promise<{ photos: number; total: number }> {
    if (!this.db) throw new Error('Database not initialized');

    const photos = await this.db.getAll('photos');
    const photosSize = photos.reduce((sum, photo) => sum + photo.size, 0);

    return {
      photos: photosSize,
      total: photosSize // Could include other data types
    };
  }

  async cleanup(maxAge = 30 * 24 * 60 * 60 * 1000): Promise<void> {
    if (!this.db) throw new Error('Database not initialized');

    const cutoff = Date.now() - maxAge;
    
    // Clean up old sync logs
    const oldLogs = await this.db.getAllFromIndex('syncLog', 'by-timestamp', IDBKeyRange.upperBound(cutoff));
    for (const log of oldLogs) {
      await this.db.delete('syncLog', log.id);
    }

    // Clean up completed queue items older than 24 hours
    const completedItems = await this.db.getAllFromIndex('uploadQueue', 'by-status', 'completed');
    const oldCompleted = completedItems.filter(item => item.createdAt < Date.now() - 24 * 60 * 60 * 1000);
    
    for (const item of oldCompleted) {
      await this.db.delete('uploadQueue', item.id);
    }

    console.log(`[OfflineService] Cleaned up ${oldLogs.length} old logs and ${oldCompleted.length} completed queue items`);
  }

  // Sync event handling
  onSyncStatusChange(callback: (status: string) => void): () => void {
    this.syncCallbacks.add(callback);
    return () => this.syncCallbacks.delete(callback);
  }

  private notifySync(status: string): void {
    this.syncCallbacks.forEach(callback => callback(status));
  }
}

// Singleton instance
export const offlineService = new OfflineService();