import { supabase, STORAGE_BUCKETS, PHOTO_POLICIES } from './supabase';
import { photoService } from './database';

// Image compression utilities
class ImageProcessor {
  private canvas: HTMLCanvasElement;
  private ctx: CanvasRenderingContext2D;

  constructor() {
    this.canvas = document.createElement('canvas');
    this.ctx = this.canvas.getContext('2d')!;
  }

  /**
   * Compress image to specified quality and max dimensions
   */
  async compressImage(
    file: File,
    options: {
      quality?: number;
      maxWidth?: number;
      maxHeight?: number;
      format?: 'jpeg' | 'png' | 'webp';
    } = {}
  ): Promise<{ blob: Blob; width: number; height: number }> {
    const {
      quality = PHOTO_POLICIES.QUALITY_SETTINGS.MEDIUM,
      maxWidth = 1920,
      maxHeight = 1080,
      format = 'jpeg',
    } = options;

    return new Promise((resolve, reject) => {
      const img = new Image();
      
      img.onload = () => {
        try {
          // Calculate new dimensions maintaining aspect ratio
          let { width, height } = this.calculateDimensions(
            img.width,
            img.height,
            maxWidth,
            maxHeight
          );

          this.canvas.width = width;
          this.canvas.height = height;

          // Draw and compress
          this.ctx.fillStyle = '#ffffff';
          this.ctx.fillRect(0, 0, width, height);
          this.ctx.drawImage(img, 0, 0, width, height);

          this.canvas.toBlob(
            (blob) => {
              if (blob) {
                resolve({ blob, width, height });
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
   * Generate thumbnail from image
   */
  async generateThumbnail(
    file: File,
    size: number = PHOTO_POLICIES.THUMBNAIL_SIZE
  ): Promise<Blob> {
    const { blob } = await this.compressImage(file, {
      quality: PHOTO_POLICIES.QUALITY_SETTINGS.LOW,
      maxWidth: size,
      maxHeight: size,
      format: 'jpeg',
    });
    return blob;
  }

  private calculateDimensions(
    originalWidth: number,
    originalHeight: number,
    maxWidth: number,
    maxHeight: number
  ): { width: number; height: number } {
    const aspectRatio = originalWidth / originalHeight;

    if (originalWidth <= maxWidth && originalHeight <= maxHeight) {
      return { width: originalWidth, height: originalHeight };
    }

    if (aspectRatio > maxWidth / maxHeight) {
      // Width is the limiting factor
      return {
        width: maxWidth,
        height: Math.round(maxWidth / aspectRatio),
      };
    } else {
      // Height is the limiting factor
      return {
        width: Math.round(maxHeight * aspectRatio),
        height: maxHeight,
      };
    }
  }
}

// Progressive upload with retry logic
class ProgressiveUploader {
  private maxRetries = 3;
  private retryDelay = 1000; // Start with 1 second

  async uploadWithRetry(
    bucket: string,
    path: string,
    file: File | Blob,
    options: {
      contentType?: string;
      onProgress?: (progress: number) => void;
      signal?: AbortSignal;
    } = {}
  ): Promise<{ data: any; error: null } | { data: null; error: Error }> {
    const { contentType, onProgress, signal } = options;

    for (let attempt = 1; attempt <= this.maxRetries; attempt++) {
      try {
        // Check for abort signal
        if (signal?.aborted) {
          throw new Error('Upload aborted');
        }

        const { data, error } = await supabase.storage
          .from(bucket)
          .upload(path, file, {
            contentType,
            duplex: 'half',
          });

        if (error) {
          throw error;
        }

        onProgress?.(100);
        return { data, error: null };
      } catch (error) {
        console.error(`Upload attempt ${attempt} failed:`, error);

        if (attempt === this.maxRetries || signal?.aborted) {
          return {
            data: null,
            error: error instanceof Error ? error : new Error('Upload failed'),
          };
        }

        // Exponential backoff
        const delay = this.retryDelay * Math.pow(2, attempt - 1);
        await new Promise(resolve => setTimeout(resolve, delay));
      }
    }

    return { data: null, error: new Error('Upload failed after all retries') };
  }
}

// Main storage service
const imageProcessor = new ImageProcessor();
const uploader = new ProgressiveUploader();

export const storageService = {
  /**
   * Upload photo with compression and thumbnail generation
   */
  async uploadPhoto(
    file: File,
    eventId: string,
    sessionId: string,
    options: {
      quality?: 'high' | 'medium' | 'low';
      generateThumbnail?: boolean;
      onProgress?: (progress: number) => void;
      signal?: AbortSignal;
      guestInfo?: any;
      effectsApplied?: any;
    } = {}
  ): Promise<{
    success: boolean;
    photoId?: string;
    error?: string;
    urls?: {
      photo: string;
      thumbnail?: string;
    };
  }> {
    try {
      const {
        quality = 'medium',
        generateThumbnail = true,
        onProgress,
        signal,
        guestInfo,
        effectsApplied,
      } = options;

      // Validate file
      if (!PHOTO_POLICIES.ALLOWED_TYPES.includes(file.type)) {
        return { success: false, error: 'Invalid file type' };
      }

      if (file.size > PHOTO_POLICIES.MAX_FILE_SIZE) {
        return { success: false, error: 'File size too large' };
      }

      // Generate unique filename
      const timestamp = Date.now();
      const fileExt = file.name.split('.').pop()?.toLowerCase() || 'jpg';
      const filename = `${sessionId}_${timestamp}.${fileExt}`;
      const photoPath = `events/${eventId}/photos/${filename}`;

      // Compress main image
      onProgress?.(10);
      const qualitySetting = PHOTO_POLICIES.QUALITY_SETTINGS[quality.toUpperCase() as keyof typeof PHOTO_POLICIES.QUALITY_SETTINGS];
      const { blob: compressedImage, width, height } = await imageProcessor.compressImage(file, {
        quality: qualitySetting,
        format: fileExt === 'png' ? 'png' : 'jpeg',
      });

      onProgress?.(30);

      // Upload main image
      const photoUploadResult = await uploader.uploadWithRetry(
        STORAGE_BUCKETS.PHOTOS,
        photoPath,
        compressedImage,
        {
          contentType: file.type,
          onProgress: (progress) => onProgress?.(30 + progress * 0.4),
          signal,
        }
      );

      if (photoUploadResult.error) {
        return { success: false, error: photoUploadResult.error.message };
      }

      onProgress?.(70);

      // Generate and upload thumbnail if requested
      let thumbnailPath: string | undefined;
      if (generateThumbnail) {
        try {
          const thumbnailBlob = await imageProcessor.generateThumbnail(file);
          const thumbnailFilename = `thumb_${filename}`;
          thumbnailPath = `events/${eventId}/thumbnails/${thumbnailFilename}`;

          const thumbnailUploadResult = await uploader.uploadWithRetry(
            STORAGE_BUCKETS.THUMBNAILS,
            thumbnailPath,
            thumbnailBlob,
            {
              contentType: 'image/jpeg',
              signal,
            }
          );

          if (thumbnailUploadResult.error) {
            console.warn('Thumbnail upload failed:', thumbnailUploadResult.error);
            thumbnailPath = undefined;
          }
        } catch (error) {
          console.warn('Thumbnail generation failed:', error);
        }
      }

      onProgress?.(85);

      // Create database record
      const photoRecord = await photoService.create({
        eventId,
        sessionId,
        filename,
        originalFilename: file.name,
        filePath: photoPath,
        thumbnailPath,
        fileSize: compressedImage.size,
        mimeType: file.type,
        width,
        height,
        metadata: {
          originalSize: file.size,
          compressionRatio: file.size / compressedImage.size,
          quality: qualitySetting,
          timestamp,
        },
        effectsApplied,
        guestInfo,
      });

      onProgress?.(100);

      // Get public URLs
      const photoUrl = this.getPhotoUrl(photoPath);
      const thumbnailUrl = thumbnailPath ? this.getThumbnailUrl(thumbnailPath) : undefined;

      return {
        success: true,
        photoId: photoRecord.id,
        urls: {
          photo: photoUrl,
          thumbnail: thumbnailUrl,
        },
      };
    } catch (error) {
      console.error('Photo upload failed:', error);
      return {
        success: false,
        error: error instanceof Error ? error.message : 'Unknown upload error',
      };
    }
  },

  /**
   * Get public URL for photo
   */
  getPhotoUrl(path: string): string {
    const { data } = supabase.storage
      .from(STORAGE_BUCKETS.PHOTOS)
      .getPublicUrl(path);
    return data.publicUrl;
  },

  /**
   * Get public URL for thumbnail
   */
  getThumbnailUrl(path: string): string {
    const { data } = supabase.storage
      .from(STORAGE_BUCKETS.THUMBNAILS)
      .getPublicUrl(path);
    return data.publicUrl;
  },

  /**
   * Get event gallery with pagination
   */
  async getEventGallery(
    eventId: string,
    options: {
      page?: number;
      limit?: number;
      includeThumbnails?: boolean;
      sortBy?: 'created_at' | 'filename';
      sortOrder?: 'asc' | 'desc';
    } = {}
  ): Promise<{
    photos: Array<{
      id: string;
      filename: string;
      url: string;
      thumbnailUrl?: string;
      createdAt: string;
      metadata: any;
      guestInfo?: any;
      width?: number;
      height?: number;
    }>;
    totalCount: number;
    hasMore: boolean;
  }> {
    const { includeThumbnails = true } = options;

    const { photos, totalCount } = await photoService.getByEvent(eventId, options);

    const processedPhotos = photos.map(photo => ({
      id: photo.id,
      filename: photo.filename,
      url: this.getPhotoUrl(photo.file_path),
      thumbnailUrl: photo.thumbnail_path && includeThumbnails 
        ? this.getThumbnailUrl(photo.thumbnail_path)
        : undefined,
      createdAt: photo.created_at,
      metadata: photo.metadata,
      guestInfo: photo.guest_info,
      width: photo.width,
      height: photo.height,
    }));

    const hasMore = (options.page || 1) * (options.limit || 50) < totalCount;

    return {
      photos: processedPhotos,
      totalCount,
      hasMore,
    };
  },

  /**
   * Get session photos
   */
  async getSessionPhotos(sessionId: string): Promise<Array<{
    id: string;
    filename: string;
    url: string;
    thumbnailUrl?: string;
    createdAt: string;
    metadata: any;
  }>> {
    const photos = await photoService.getBySession(sessionId);

    return photos.map(photo => ({
      id: photo.id,
      filename: photo.filename,
      url: this.getPhotoUrl(photo.file_path),
      thumbnailUrl: photo.thumbnail_path 
        ? this.getThumbnailUrl(photo.thumbnail_path)
        : undefined,
      createdAt: photo.created_at,
      metadata: photo.metadata,
    }));
  },

  /**
   * Delete photo and its files
   */
  async deletePhoto(photoId: string): Promise<{ success: boolean; error?: string }> {
    try {
      // Get photo record to find file paths
      const { data: photos } = await supabase
        .from('wedding_photos')
        .select('file_path, thumbnail_path')
        .eq('id', photoId);

      if (!photos || photos.length === 0) {
        return { success: false, error: 'Photo not found' };
      }

      const photo = photos[0];

      // Delete files from storage
      const deletePromises = [];

      if (photo.file_path) {
        deletePromises.push(
          supabase.storage
            .from(STORAGE_BUCKETS.PHOTOS)
            .remove([photo.file_path])
        );
      }

      if (photo.thumbnail_path) {
        deletePromises.push(
          supabase.storage
            .from(STORAGE_BUCKETS.THUMBNAILS)
            .remove([photo.thumbnail_path])
        );
      }

      await Promise.allSettled(deletePromises);

      // Delete database record
      await photoService.delete(photoId);

      return { success: true };
    } catch (error) {
      console.error('Photo deletion failed:', error);
      return {
        success: false,
        error: error instanceof Error ? error.message : 'Unknown deletion error',
      };
    }
  },

  /**
   * Batch upload multiple photos
   */
  async batchUpload(
    files: File[],
    eventId: string,
    sessionId: string,
    options: {
      onProgress?: (overallProgress: number, currentFile: number, totalFiles: number) => void;
      onFileComplete?: (fileIndex: number, result: any) => void;
      signal?: AbortSignal;
      concurrency?: number;
    } = {}
  ): Promise<{
    successful: number;
    failed: number;
    results: Array<{ success: boolean; photoId?: string; error?: string; fileIndex: number }>;
  }> {
    const { onProgress, onFileComplete, signal, concurrency = 3 } = options;
    const results: Array<{ success: boolean; photoId?: string; error?: string; fileIndex: number }> = [];
    let successful = 0;
    let failed = 0;
    let completed = 0;

    const uploadFile = async (file: File, index: number) => {
      try {
        const result = await this.uploadPhoto(file, eventId, sessionId, {
          onProgress: (fileProgress) => {
            const overallProgress = ((completed + fileProgress / 100) / files.length) * 100;
            onProgress?.(overallProgress, index + 1, files.length);
          },
          signal,
        });

        const fileResult = { ...result, fileIndex: index };
        results[index] = fileResult;

        if (result.success) {
          successful++;
        } else {
          failed++;
        }

        completed++;
        onFileComplete?.(index, fileResult);
      } catch (error) {
        const fileResult = {
          success: false,
          error: error instanceof Error ? error.message : 'Unknown error',
          fileIndex: index,
        };
        results[index] = fileResult;
        failed++;
        completed++;
        onFileComplete?.(index, fileResult);
      }
    };

    // Process files with concurrency limit
    const promises = [];
    for (let i = 0; i < files.length; i += concurrency) {
      const batch = files.slice(i, i + concurrency).map((file, batchIndex) =>
        uploadFile(file, i + batchIndex)
      );
      promises.push(Promise.all(batch));
    }

    await Promise.all(promises);

    return { successful, failed, results };
  },
};