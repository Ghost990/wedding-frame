import { photoStorageService } from './photoStorage';
import { offlineService } from './offline';

export interface SharedContent {
  title?: string;
  text?: string;
  url?: string;
  files?: File[];
}

export interface ShareTargetData {
  title?: string;
  text?: string;
  url?: string;
  images?: File[];
}

/**
 * Share Target API service for receiving photos from other apps
 * Handles incoming shares and processes them for the wedding photo booth
 */
export class ShareTargetService {
  private readonly SUPPORTED_TYPES = [
    'image/jpeg',
    'image/jpg',
    'image/png',
    'image/webp',
    'image/heic',
    'image/heif'
  ];

  private readonly MAX_FILE_SIZE = 50 * 1024 * 1024; // 50MB
  private readonly MAX_FILES = 10;

  constructor() {
    this.setupShareTargetHandler();
    this.setupWebShareHandler();
  }

  /**
   * Setup share target handler for PWA
   */
  private setupShareTargetHandler(): void {
    // Listen for share target events from service worker
    if ('serviceWorker' in navigator) {
      navigator.serviceWorker.addEventListener('message', (event) => {
        if (event.data?.type === 'SHARED_CONTENT') {
          this.handleSharedContent(event.data.data);
        }
      });
    }

    // Handle URL parameters for share target
    this.handleShareTargetURL();
  }

  /**
   * Setup Web Share API handler for sharing content
   */
  private setupWebShareHandler(): void {
    // Handle custom share events
    window.addEventListener('app-share', (event: CustomEvent) => {
      this.shareContent(event.detail);
    });
  }

  /**
   * Handle share target URL parameters
   */
  private handleShareTargetURL(): void {
    const urlParams = new URLSearchParams(window.location.search);
    
    if (window.location.pathname === '/share-photo') {
      const title = urlParams.get('title');
      const text = urlParams.get('text');
      const url = urlParams.get('url');
      
      // Handle form data from POST request
      this.handleShareTargetFormData({
        title: title || undefined,
        text: text || undefined,
        url: url || undefined
      });
    }
  }

  /**
   * Handle shared content from other applications
   */
  async handleSharedContent(data: SharedContent): Promise<void> {
    console.log('[ShareTarget] Handling shared content:', data);

    try {
      if (data.files && data.files.length > 0) {
        await this.processSharedImages(data.files, {
          title: data.title,
          description: data.text,
          sourceUrl: data.url
        });
      } else if (data.url) {
        await this.processSharedURL(data.url, {
          title: data.title,
          description: data.text
        });
      } else if (data.text) {
        await this.processSharedText(data.text, {
          title: data.title
        });
      }

      // Notify UI about successful share processing
      this.notifyShareProcessed(data);

    } catch (error) {
      console.error('[ShareTarget] Failed to process shared content:', error);
      this.notifyShareError(error);
    }
  }

  /**
   * Process shared images
   */
  private async processSharedImages(
    files: File[],
    metadata: {
      title?: string;
      description?: string;
      sourceUrl?: string;
    }
  ): Promise<string[]> {
    const processedPhotoIds: string[] = [];
    
    // Get current event or create a default one
    const currentEvent = await this.getCurrentOrCreateEvent();
    
    // Validate and filter files
    const validFiles = files
      .filter(file => this.isValidImageFile(file))
      .slice(0, this.MAX_FILES);

    if (validFiles.length === 0) {
      throw new Error('No valid image files to process');
    }

    console.log(`[ShareTarget] Processing ${validFiles.length} shared images`);

    for (const file of validFiles) {
      try {
        // Create enhanced metadata
        const photoMetadata = {
          description: metadata.description || metadata.title || 'Shared photo',
          tags: ['shared', 'import'],
          sourceUrl: metadata.sourceUrl,
          sharedAt: Date.now(),
          originalName: file.name
        };

        // Store the photo using photo storage service
        const photoId = await photoStorageService.storePhoto(
          file,
          currentEvent.id,
          photoMetadata,
          {
            maxWidth: 1920,
            maxHeight: 1080,
            quality: 0.85,
            format: 'jpeg'
          }
        );

        processedPhotoIds.push(photoId);
        console.log(`[ShareTarget] Processed shared photo: ${photoId}`);

      } catch (error) {
        console.error(`[ShareTarget] Failed to process file ${file.name}:`, error);
      }
    }

    // Update event photo count
    await this.updateEventStats(currentEvent.id, processedPhotoIds.length);

    return processedPhotoIds;
  }

  /**
   * Process shared URL (could be image URL or web page)
   */
  private async processSharedURL(
    url: string,
    metadata: {
      title?: string;
      description?: string;
    }
  ): Promise<void> {
    console.log('[ShareTarget] Processing shared URL:', url);

    try {
      // Check if URL points to an image
      if (this.isImageURL(url)) {
        await this.downloadAndProcessImageFromURL(url, metadata);
      } else {
        // Handle as web page share
        await this.processWebPageShare(url, metadata);
      }
    } catch (error) {
      console.error('[ShareTarget] Failed to process shared URL:', error);
      throw error;
    }
  }

  /**
   * Process shared text
   */
  private async processSharedText(
    text: string,
    metadata: {
      title?: string;
    }
  ): Promise<void> {
    console.log('[ShareTarget] Processing shared text:', text);

    // Extract URLs from text
    const urlRegex = /(https?:\/\/[^\s]+)/g;
    const urls = text.match(urlRegex);

    if (urls && urls.length > 0) {
      // Process first image URL found
      for (const url of urls) {
        if (this.isImageURL(url)) {
          await this.downloadAndProcessImageFromURL(url, {
            title: metadata.title,
            description: text
          });
          return;
        }
      }
    }

    // Store as note if no images found
    await this.storeSharedNote(text, metadata.title);
  }

  /**
   * Download and process image from URL
   */
  private async downloadAndProcessImageFromURL(
    url: string,
    metadata: {
      title?: string;
      description?: string;
    }
  ): Promise<string> {
    try {
      const response = await fetch(url);
      
      if (!response.ok) {
        throw new Error(`Failed to download image: ${response.status}`);
      }

      const blob = await response.blob();
      
      if (!this.isValidImageType(blob.type)) {
        throw new Error(`Unsupported image type: ${blob.type}`);
      }

      const filename = this.extractFilenameFromURL(url) || 'shared-image.jpg';
      const file = new File([blob], filename, { type: blob.type });

      const currentEvent = await this.getCurrentOrCreateEvent();
      
      const photoMetadata = {
        description: metadata.description || metadata.title || 'Downloaded from shared URL',
        tags: ['shared', 'downloaded'],
        sourceUrl: url,
        sharedAt: Date.now(),
        originalName: filename
      };

      const photoId = await photoStorageService.storePhoto(
        file,
        currentEvent.id,
        photoMetadata
      );

      console.log(`[ShareTarget] Downloaded and processed image: ${photoId}`);
      return photoId;

    } catch (error) {
      console.error('[ShareTarget] Failed to download image from URL:', error);
      throw error;
    }
  }

  /**
   * Share content using Web Share API
   */
  async shareContent(data: {
    title?: string;
    text?: string;
    url?: string;
    files?: File[];
  }): Promise<boolean> {
    if (!navigator.share) {
      console.warn('[ShareTarget] Web Share API not supported');
      return this.fallbackShare(data);
    }

    try {
      await navigator.share({
        title: data.title,
        text: data.text,
        url: data.url,
        files: data.files
      });

      console.log('[ShareTarget] Content shared successfully');
      return true;

    } catch (error) {
      if ((error as Error).name === 'AbortError') {
        console.log('[ShareTarget] Share cancelled by user');
        return false;
      }
      
      console.error('[ShareTarget] Share failed:', error);
      return this.fallbackShare(data);
    }
  }

  /**
   * Share photos from the wedding album
   */
  async sharePhotos(photoIds: string[], eventName?: string): Promise<boolean> {
    try {
      const photos = [];
      
      for (const photoId of photoIds) {
        const photo = await photoStorageService.getPhoto(photoId);
        if (photo) {
          const file = new File([photo.blob], photo.fileName, {
            type: photo.mimeType
          });
          photos.push(file);
        }
      }

      if (photos.length === 0) {
        throw new Error('No photos to share');
      }

      const shareData = {
        title: `${eventName || 'Wedding'} Photos`,
        text: `Check out these beautiful moments from ${eventName || 'our wedding'}!`,
        files: photos
      };

      return await this.shareContent(shareData);

    } catch (error) {
      console.error('[ShareTarget] Failed to share photos:', error);
      return false;
    }
  }

  /**
   * Handle share target form data
   */
  private handleShareTargetFormData(data: ShareTargetData): void {
    // This would be called when the app receives a POST request to /share-photo
    console.log('[ShareTarget] Received share target form data:', data);

    // Process the shared data
    if (data.images && data.images.length > 0) {
      this.processSharedImages(data.images, {
        title: data.title,
        description: data.text,
        sourceUrl: data.url
      });
    }

    // Navigate to appropriate view
    this.navigateAfterShare(data);
  }

  // Helper methods
  private isValidImageFile(file: File): boolean {
    return this.isValidImageType(file.type) && 
           file.size <= this.MAX_FILE_SIZE &&
           file.size > 0;
  }

  private isValidImageType(mimeType: string): boolean {
    return this.SUPPORTED_TYPES.includes(mimeType.toLowerCase());
  }

  private isImageURL(url: string): boolean {
    const imageExtensions = ['.jpg', '.jpeg', '.png', '.webp', '.gif', '.heic', '.heif'];
    const urlLower = url.toLowerCase();
    return imageExtensions.some(ext => urlLower.includes(ext)) ||
           url.includes('image') ||
           url.includes('photo');
  }

  private extractFilenameFromURL(url: string): string | null {
    try {
      const urlObject = new URL(url);
      const pathname = urlObject.pathname;
      const filename = pathname.substring(pathname.lastIndexOf('/') + 1);
      return filename || null;
    } catch {
      return null;
    }
  }

  private async getCurrentOrCreateEvent() {
    // Try to get current event from localStorage or create a default one
    const currentEventId = localStorage.getItem('current_event_id');
    
    if (currentEventId) {
      const event = await offlineService.getEvent(currentEventId);
      if (event) return event;
    }

    // Create a default "shared photos" event
    const defaultEventId = await offlineService.saveEvent({
      name: 'Shared Photos',
      code: 'shared-photos',
      date: Date.now(),
      venue: 'Various',
      description: 'Photos shared from other apps',
      settings: {
        allowGuestPhotos: true,
        autoApprove: true,
        maxPhotoSize: this.MAX_FILE_SIZE,
        allowedFormats: this.SUPPORTED_TYPES,
        effectsEnabled: true,
        locationTracking: false
      },
      status: 'active' as const
    });

    // Store as current event
    localStorage.setItem('current_event_id', defaultEventId);
    
    const event = await offlineService.getEvent(defaultEventId);
    return event!;
  }

  private async updateEventStats(eventId: string, addedPhotos: number): Promise<void> {
    try {
      const event = await offlineService.getEvent(eventId);
      if (event) {
        event.photoCount += addedPhotos;
        // Update storage would need to be implemented in offline service
        console.log(`[ShareTarget] Updated event ${eventId} photo count: ${event.photoCount}`);
      }
    } catch (error) {
      console.error('[ShareTarget] Failed to update event stats:', error);
    }
  }

  private async storeSharedNote(text: string, title?: string): Promise<void> {
    // Store shared text as a note in the current event
    const currentEvent = await this.getCurrentOrCreateEvent();
    
    // This could be extended to store notes in the database
    console.log(`[ShareTarget] Storing shared note for event ${currentEvent.id}:`, { title, text });
  }

  private async processWebPageShare(url: string, metadata: { title?: string; description?: string }): Promise<void> {
    // Handle sharing of web pages (could extract images or store as reference)
    console.log(`[ShareTarget] Processing web page share: ${url}`);
    
    // Could implement web scraping to extract images or store as bookmark
    await this.storeSharedNote(`Shared page: ${url}`, metadata.title);
  }

  private fallbackShare(data: any): boolean {
    // Fallback sharing using clipboard or other methods
    if (data.url && navigator.clipboard) {
      navigator.clipboard.writeText(data.url);
      console.log('[ShareTarget] URL copied to clipboard as fallback');
      return true;
    }

    console.warn('[ShareTarget] No fallback share method available');
    return false;
  }

  private notifyShareProcessed(data: SharedContent): void {
    window.dispatchEvent(new CustomEvent('share-processed', {
      detail: { data, success: true }
    }));
  }

  private notifyShareError(error: any): void {
    window.dispatchEvent(new CustomEvent('share-error', {
      detail: { error: error.message || 'Share processing failed' }
    }));
  }

  private navigateAfterShare(data: ShareTargetData): void {
    // Navigate to gallery or camera view after processing shared content
    setTimeout(() => {
      if (data.images && data.images.length > 0) {
        // Go to gallery to show imported photos
        window.location.href = '/gallery';
      } else {
        // Go to camera for new photos
        window.location.href = '/camera';
      }
    }, 1000);
  }
}

// Export singleton instance
export const shareTargetService = new ShareTargetService();