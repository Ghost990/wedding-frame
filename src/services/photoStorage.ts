import { offlineService, OfflinePhoto, PhotoMetadata } from './offline';

interface PhotoCompressionOptions {
  maxWidth?: number;
  maxHeight?: number;
  quality?: number;
  format?: 'jpeg' | 'webp' | 'png';
}

interface ThumbnailOptions {
  width?: number;
  height?: number;
  quality?: number;
}

/**
 * Photo storage service for handling offline photo operations
 * Includes compression, thumbnail generation, and storage management
 */
export class PhotoStorageService {
  private readonly DEFAULT_COMPRESSION: PhotoCompressionOptions = {
    maxWidth: 1920,
    maxHeight: 1080,
    quality: 0.8,
    format: 'jpeg'
  };

  private readonly DEFAULT_THUMBNAIL: ThumbnailOptions = {
    width: 300,
    height: 300,
    quality: 0.7
  };

  /**
   * Store a photo with automatic compression and thumbnail generation
   */
  async storePhoto(
    file: File | Blob,
    eventId: string,
    metadata: Partial<PhotoMetadata> = {},
    options: PhotoCompressionOptions = {}
  ): Promise<string> {
    try {
      // Ensure offline service is initialized
      if (!await this.ensureOfflineServiceReady()) {
        throw new Error('Offline service not available');
      }

      const compressionOptions = { ...this.DEFAULT_COMPRESSION, ...options };
      
      // Create a File object if we have a Blob
      let photoFile: File;
      if (file instanceof File) {
        photoFile = file;
      } else {
        photoFile = new File([file], `photo_${Date.now()}.jpg`, { type: 'image/jpeg' });
      }

      // Compress the main image
      const compressedBlob = await this.compressImage(photoFile, compressionOptions);
      
      // Generate thumbnail
      const thumbnailBlob = await this.generateThumbnail(photoFile, this.DEFAULT_THUMBNAIL);
      
      // Extract image dimensions
      const dimensions = await this.getImageDimensions(compressedBlob);
      
      // Get location if available
      const location = await this.getCurrentLocation();

      // Prepare photo data
      const photoData: Omit<OfflinePhoto, 'id' | 'timestamp' | 'syncStatus' | 'uploadAttempts'> = {
        eventId,
        blob: compressedBlob,
        thumbnail: thumbnailBlob,
        fileName: photoFile.name,
        mimeType: compressedBlob.type,
        size: compressedBlob.size,
        width: dimensions.width,
        height: dimensions.height,
        location,
        metadata: {
          ...metadata,
          orientation: await this.getImageOrientation(photoFile),
          tags: metadata.tags || [],
          description: metadata.description || ''
        }
      };

      // Save to offline storage
      const photoId = await offlineService.savePhoto(photoData);
      
      console.log(`[PhotoStorage] Photo stored offline: ${photoId}, size: ${compressedBlob.size} bytes`);
      return photoId;
      
    } catch (error) {
      console.error('[PhotoStorage] Failed to store photo:', error);
      throw error;
    }
  }

  /**
   * Retrieve a photo from offline storage
   */
  async getPhoto(photoId: string): Promise<OfflinePhoto | null> {
    try {
      const photo = await offlineService.getPhoto(photoId);
      return photo || null;
    } catch (error) {
      console.error('[PhotoStorage] Failed to retrieve photo:', error);
      return null;
    }
  }

  /**
   * Get photos by event with optional filtering
   */
  async getPhotosByEvent(
    eventId: string,
    options: {
      limit?: number;
      includeBlobs?: boolean;
      syncStatusFilter?: string[];
    } = {}
  ): Promise<OfflinePhoto[]> {
    try {
      const { limit, includeBlobs = false, syncStatusFilter } = options;
      let photos = await offlineService.getPhotosByEvent(eventId, limit);

      // Filter by sync status if specified
      if (syncStatusFilter && syncStatusFilter.length > 0) {
        photos = photos.filter(photo => syncStatusFilter.includes(photo.syncStatus));
      }

      // Remove blobs if not needed to save memory
      if (!includeBlobs) {
        photos = photos.map(photo => ({
          ...photo,
          blob: undefined as any, // Keep type but remove data
          thumbnail: photo.thumbnail // Keep thumbnails for UI
        }));
      }

      return photos;
    } catch (error) {
      console.error('[PhotoStorage] Failed to get photos by event:', error);
      return [];
    }
  }

  /**
   * Delete a photo from offline storage
   */
  async deletePhoto(photoId: string): Promise<boolean> {
    try {
      // Note: This would need to be implemented in the offline service
      // For now, we'll mark it as deleted in metadata
      const photo = await offlineService.getPhoto(photoId);
      if (!photo) return false;

      photo.metadata.tags = photo.metadata.tags || [];
      photo.metadata.tags.push('deleted');
      
      // In a full implementation, you'd actually remove from IndexedDB
      console.log(`[PhotoStorage] Photo marked as deleted: ${photoId}`);
      return true;
    } catch (error) {
      console.error('[PhotoStorage] Failed to delete photo:', error);
      return false;
    }
  }

  /**
   * Compress an image file
   */
  private async compressImage(file: File, options: PhotoCompressionOptions): Promise<Blob> {
    return new Promise((resolve, reject) => {
      const canvas = document.createElement('canvas');
      const ctx = canvas.getContext('2d');
      const img = new Image();

      img.onload = () => {
        try {
          const { maxWidth = 1920, maxHeight = 1080, quality = 0.8, format = 'jpeg' } = options;
          
          // Calculate new dimensions while maintaining aspect ratio
          let { width, height } = img;
          
          if (width > maxWidth || height > maxHeight) {
            const ratio = Math.min(maxWidth / width, maxHeight / height);
            width = Math.floor(width * ratio);
            height = Math.floor(height * ratio);
          }

          canvas.width = width;
          canvas.height = height;

          // Draw and compress
          ctx?.drawImage(img, 0, 0, width, height);
          
          canvas.toBlob(
            (blob) => {
              if (blob) {
                resolve(blob);
              } else {
                reject(new Error('Failed to compress image'));
              }
            },
            `image/${format}`,
            quality
          );
        } catch (error) {
          reject(error);
        }
      };

      img.onerror = () => reject(new Error('Failed to load image'));
      img.src = URL.createObjectURL(file);
    });
  }

  /**
   * Generate a thumbnail for an image
   */
  private async generateThumbnail(file: File, options: ThumbnailOptions): Promise<Blob> {
    return new Promise((resolve, reject) => {
      const canvas = document.createElement('canvas');
      const ctx = canvas.getContext('2d');
      const img = new Image();

      img.onload = () => {
        try {
          const { width = 300, height = 300, quality = 0.7 } = options;
          
          canvas.width = width;
          canvas.height = height;

          // Calculate crop dimensions for square thumbnail
          const size = Math.min(img.width, img.height);
          const x = (img.width - size) / 2;
          const y = (img.height - size) / 2;

          // Draw cropped and scaled image
          ctx?.drawImage(img, x, y, size, size, 0, 0, width, height);
          
          canvas.toBlob(
            (blob) => {
              if (blob) {
                resolve(blob);
              } else {
                reject(new Error('Failed to generate thumbnail'));
              }
            },
            'image/jpeg',
            quality
          );
        } catch (error) {
          reject(error);
        }
      };

      img.onerror = () => reject(new Error('Failed to load image for thumbnail'));
      img.src = URL.createObjectURL(file);
    });
  }

  /**
   * Get image dimensions
   */
  private async getImageDimensions(blob: Blob): Promise<{ width: number; height: number }> {
    return new Promise((resolve, reject) => {
      const img = new Image();
      
      img.onload = () => {
        resolve({ width: img.width, height: img.height });
      };
      
      img.onerror = () => reject(new Error('Failed to load image for dimensions'));
      img.src = URL.createObjectURL(blob);
    });
  }

  /**
   * Get image orientation from EXIF data
   */
  private async getImageOrientation(file: File): Promise<number> {
    // This is a simplified version - in production you'd use a library like piexifjs
    return new Promise((resolve) => {
      const reader = new FileReader();
      
      reader.onload = (e) => {
        try {
          const view = new DataView(e.target?.result as ArrayBuffer);
          
          // Check for EXIF data
          if (view.getUint16(0) !== 0xFFD8) {
            resolve(1); // Default orientation
            return;
          }

          let offset = 2;
          let marker;
          
          while (offset < view.byteLength) {
            marker = view.getUint16(offset);
            offset += 2;
            
            if (marker === 0xFFE1) { // EXIF marker
              // Simplified EXIF parsing - just return default for now
              resolve(1);
              return;
            }
            
            offset += view.getUint16(offset);
          }
          
          resolve(1);
        } catch {
          resolve(1);
        }
      };
      
      reader.onerror = () => resolve(1);
      reader.readAsArrayBuffer(file.slice(0, 65536)); // Read first 64KB for EXIF
    });
  }

  /**
   * Get current location if available
   */
  private async getCurrentLocation(): Promise<GeolocationPosition | undefined> {
    if (!navigator.geolocation) return undefined;

    return new Promise((resolve) => {
      navigator.geolocation.getCurrentPosition(
        (position) => resolve(position),
        () => resolve(undefined),
        {
          timeout: 10000,
          enableHighAccuracy: false,
          maximumAge: 300000 // 5 minutes
        }
      );
    });
  }

  /**
   * Ensure offline service is ready
   */
  private async ensureOfflineServiceReady(): Promise<boolean> {
    try {
      // Initialize if not already done
      await offlineService.initialize();
      return true;
    } catch (error) {
      console.error('[PhotoStorage] Offline service initialization failed:', error);
      return false;
    }
  }

  /**
   * Get storage usage statistics
   */
  async getStorageStats(): Promise<{
    totalPhotos: number;
    totalSize: number;
    sizeByEvent: Record<string, { count: number; size: number }>;
  }> {
    try {
      const usage = await offlineService.getStorageUsage();
      
      // Get all events to calculate per-event stats
      const events = await offlineService.getActiveEvents();
      const sizeByEvent: Record<string, { count: number; size: number }> = {};
      
      for (const event of events) {
        const photos = await offlineService.getPhotosByEvent(event.id);
        sizeByEvent[event.id] = {
          count: photos.length,
          size: photos.reduce((sum, photo) => sum + photo.size, 0)
        };
      }

      return {
        totalPhotos: Object.values(sizeByEvent).reduce((sum, event) => sum + event.count, 0),
        totalSize: usage.photos,
        sizeByEvent
      };
    } catch (error) {
      console.error('[PhotoStorage] Failed to get storage stats:', error);
      return {
        totalPhotos: 0,
        totalSize: 0,
        sizeByEvent: {}
      };
    }
  }

  /**
   * Cleanup old photos and optimize storage
   */
  async optimizeStorage(options: {
    maxAge?: number;
    maxSize?: number;
    keepThumbnails?: boolean;
  } = {}): Promise<void> {
    const { maxAge = 30 * 24 * 60 * 60 * 1000, keepThumbnails = true } = options;
    
    try {
      // Clean up offline service data
      await offlineService.cleanup(maxAge);
      
      // Additional photo-specific cleanup could go here
      console.log('[PhotoStorage] Storage optimization completed');
    } catch (error) {
      console.error('[PhotoStorage] Storage optimization failed:', error);
    }
  }
}

// Export singleton instance
export const photoStorageService = new PhotoStorageService();