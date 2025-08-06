/**
 * Unified Photo Processing Pipeline
 * Integrates effects system with storage service and provides background processing
 */

import { storageService } from './storage';
import { eventService, sessionService } from './database';
import { toast } from '../components/UI/Toast';
import type { 
  FilterValues, 
  TextOverlay, 
  PropOverlay, 
  EffectsSettings,
  PhotoUploadOptions,
  PhotoUploadResult,
  GuestSession,
  WeddingEvent
} from '../types';

// Worker type for background processing
interface PhotoProcessingWorker {
  postMessage: (data: any) => void;
  onmessage: ((event: MessageEvent) => void) | null;
  terminate: () => void;
}

// Processing job interface
export interface ProcessingJob {
  id: string;
  file: File;
  eventId: string;
  sessionId: string;
  effects?: EffectsSettings;
  options: PhotoUploadOptions;
  status: 'pending' | 'processing' | 'uploading' | 'completed' | 'failed';
  progress: number;
  error?: string;
  result?: PhotoUploadResult;
  createdAt: Date;
  completedAt?: Date;
}

// Background processing queue
class ProcessingQueue {
  private jobs: Map<string, ProcessingJob> = new Map();
  private activeJobs: Set<string> = new Set();
  private workers: PhotoProcessingWorker[] = [];
  private maxConcurrency = 3;
  private listeners: Map<string, (job: ProcessingJob) => void> = new Map();

  constructor() {
    this.initializeWorkers();
  }

  private initializeWorkers() {
    // Initialize web workers for background processing if available
    if (typeof Worker !== 'undefined') {
      try {
        // Create workers for parallel processing
        for (let i = 0; i < this.maxConcurrency; i++) {
          // Note: In a real implementation, you would create workers from separate files
          // For now, we'll use the main thread with setTimeout for async processing
          this.workers.push(this.createFallbackWorker());
        }
      } catch (error) {
        console.warn('Web Workers not available, using main thread fallback');
        this.workers.push(this.createFallbackWorker());
      }
    } else {
      this.workers.push(this.createFallbackWorker());
    }
  }

  private createFallbackWorker(): PhotoProcessingWorker {
    // Fallback implementation that runs on main thread
    return {
      postMessage: (data) => {
        setTimeout(() => {
          if (this.workers[0].onmessage) {
            this.workers[0].onmessage({ data: { ...data, processed: true } } as MessageEvent);
          }
        }, 100);
      },
      onmessage: null,
      terminate: () => {}
    };
  }

  addJob(job: ProcessingJob): void {
    this.jobs.set(job.id, job);
    this.processNext();
  }

  getJob(id: string): ProcessingJob | undefined {
    return this.jobs.get(id);
  }

  getAllJobs(): ProcessingJob[] {
    return Array.from(this.jobs.values());
  }

  getActiveJobs(): ProcessingJob[] {
    return Array.from(this.activeJobs).map(id => this.jobs.get(id)!).filter(Boolean);
  }

  onJobUpdate(jobId: string, callback: (job: ProcessingJob) => void): void {
    this.listeners.set(jobId, callback);
  }

  removeListener(jobId: string): void {
    this.listeners.delete(jobId);
  }

  private async processNext(): Promise<void> {
    if (this.activeJobs.size >= this.maxConcurrency) {
      return;
    }

    const pendingJob = Array.from(this.jobs.values()).find(
      job => job.status === 'pending' && !this.activeJobs.has(job.id)
    );

    if (!pendingJob) {
      return;
    }

    this.activeJobs.add(pendingJob.id);
    await this.processJob(pendingJob);
    this.activeJobs.delete(pendingJob.id);

    // Process next job
    this.processNext();
  }

  private async processJob(job: ProcessingJob): Promise<void> {
    try {
      // Update job status
      job.status = 'processing';
      job.progress = 10;
      this.notifyListener(job);

      // Apply effects if specified
      let processedFile = job.file;
      if (job.effects) {
        processedFile = await this.applyEffectsToFile(job.file, job.effects, (progress) => {
          job.progress = 10 + (progress * 0.6); // 10-70% for effects processing
          this.notifyListener(job);
        });
      } else {
        job.progress = 70;
        this.notifyListener(job);
      }

      // Upload to storage
      job.status = 'uploading';
      job.progress = 70;
      this.notifyListener(job);

      const uploadResult = await storageService.uploadPhoto(
        processedFile,
        job.eventId,
        job.sessionId,
        {
          ...job.options,
          onProgress: (progress) => {
            job.progress = 70 + (progress * 0.3); // 70-100% for upload
            this.notifyListener(job);
          }
        }
      );

      // Complete job
      job.status = uploadResult.success ? 'completed' : 'failed';
      job.progress = uploadResult.success ? 100 : job.progress;
      job.result = uploadResult;
      job.error = uploadResult.error;
      job.completedAt = new Date();

      this.notifyListener(job);

      // Show user feedback
      if (uploadResult.success) {
        toast.success('Photo processed and uploaded successfully!');
      } else {
        toast.error(`Upload failed: ${uploadResult.error}`);
      }

    } catch (error) {
      job.status = 'failed';
      job.error = error instanceof Error ? error.message : 'Unknown processing error';
      job.completedAt = new Date();
      this.notifyListener(job);
      
      toast.error(`Processing failed: ${job.error}`);
    }
  }

  private async applyEffectsToFile(
    file: File, 
    effects: EffectsSettings,
    onProgress?: (progress: number) => void
  ): Promise<File> {
    return new Promise((resolve, reject) => {
      const canvas = document.createElement('canvas');
      const ctx = canvas.getContext('2d');
      const img = new Image();

      if (!ctx) {
        reject(new Error('Canvas context not available'));
        return;
      }

      img.onload = async () => {
        try {
          onProgress?.(20);

          // Set canvas dimensions
          canvas.width = img.width;
          canvas.height = img.height;

          // Draw original image
          ctx.drawImage(img, 0, 0);
          onProgress?.(40);

          // Apply filters
          if (effects.filters) {
            await this.applyFiltersToCanvas(ctx, canvas, effects.filters);
          }
          onProgress?.(60);

          // Apply text overlays
          if (effects.textOverlays && effects.textOverlays.length > 0) {
            this.applyTextOverlays(ctx, canvas, effects.textOverlays);
          }
          onProgress?.(80);

          // Apply prop overlays
          if (effects.propOverlays && effects.propOverlays.length > 0) {
            await this.applyPropOverlays(ctx, canvas, effects.propOverlays);
          }
          onProgress?.(100);

          // Convert canvas to blob
          canvas.toBlob((blob) => {
            if (blob) {
              const processedFile = new File([blob], file.name, { type: file.type });
              resolve(processedFile);
            } else {
              reject(new Error('Failed to convert canvas to blob'));
            }
          }, file.type, 0.92);

        } catch (error) {
          reject(error);
        }
      };

      img.onerror = () => reject(new Error('Failed to load image for processing'));
      img.src = URL.createObjectURL(file);
    });
  }

  private async applyFiltersToCanvas(
    ctx: CanvasRenderingContext2D,
    canvas: HTMLCanvasElement,
    filters: FilterValues
  ): Promise<void> {
    // Get image data
    const imageData = ctx.getImageData(0, 0, canvas.width, canvas.height);
    const data = imageData.data;

    // Apply brightness, contrast, saturation, etc.
    for (let i = 0; i < data.length; i += 4) {
      // Red, Green, Blue, Alpha
      let r = data[i];
      let g = data[i + 1];
      let b = data[i + 2];

      // Apply brightness
      if (filters.brightness !== 0) {
        const brightness = filters.brightness * 2.55; // Convert to 0-255 range
        r = Math.max(0, Math.min(255, r + brightness));
        g = Math.max(0, Math.min(255, g + brightness));
        b = Math.max(0, Math.min(255, b + brightness));
      }

      // Apply contrast
      if (filters.contrast !== 0) {
        const contrast = (filters.contrast + 100) / 100;
        r = Math.max(0, Math.min(255, ((r - 128) * contrast) + 128));
        g = Math.max(0, Math.min(255, ((g - 128) * contrast) + 128));
        b = Math.max(0, Math.min(255, ((b - 128) * contrast) + 128));
      }

      // Apply saturation
      if (filters.saturation !== 0) {
        const saturation = filters.saturation / 100;
        const gray = 0.3 * r + 0.59 * g + 0.11 * b;
        r = Math.max(0, Math.min(255, gray + saturation * (r - gray)));
        g = Math.max(0, Math.min(255, gray + saturation * (g - gray)));
        b = Math.max(0, Math.min(255, gray + saturation * (b - gray)));
      }

      // Apply sepia
      if (filters.sepia > 0) {
        const sepiaAmount = filters.sepia / 100;
        const newR = (r * 0.393) + (g * 0.769) + (b * 0.189);
        const newG = (r * 0.349) + (g * 0.686) + (b * 0.168);
        const newB = (r * 0.272) + (g * 0.534) + (b * 0.131);
        
        r = Math.max(0, Math.min(255, r * (1 - sepiaAmount) + newR * sepiaAmount));
        g = Math.max(0, Math.min(255, g * (1 - sepiaAmount) + newG * sepiaAmount));
        b = Math.max(0, Math.min(255, b * (1 - sepiaAmount) + newB * sepiaAmount));
      }

      data[i] = r;
      data[i + 1] = g;
      data[i + 2] = b;
    }

    // Put the modified image data back
    ctx.putImageData(imageData, 0, 0);
  }

  private applyTextOverlays(
    ctx: CanvasRenderingContext2D,
    canvas: HTMLCanvasElement,
    textOverlays: TextOverlay[]
  ): void {
    textOverlays.forEach(overlay => {
      const x = (overlay.x / 100) * canvas.width;
      const y = (overlay.y / 100) * canvas.height;

      ctx.save();

      // Set font properties
      ctx.font = `${overlay.fontSize}px ${overlay.fontFamily}`;
      ctx.fillStyle = overlay.color;
      ctx.globalAlpha = overlay.opacity / 100;

      // Apply rotation
      if (overlay.rotation !== 0) {
        ctx.translate(x, y);
        ctx.rotate((overlay.rotation * Math.PI) / 180);
        ctx.translate(-x, -y);
      }

      // Draw shadow if enabled
      if (overlay.shadow.enabled) {
        ctx.shadowColor = overlay.shadow.color;
        ctx.shadowBlur = overlay.shadow.blur;
        ctx.shadowOffsetX = overlay.shadow.offsetX;
        ctx.shadowOffsetY = overlay.shadow.offsetY;
      }

      // Draw stroke if specified
      if (overlay.strokeColor && overlay.strokeWidth) {
        ctx.strokeStyle = overlay.strokeColor;
        ctx.lineWidth = overlay.strokeWidth || 2;
        ctx.strokeText(overlay.text, x, y);
      }

      // Draw text
      ctx.fillText(overlay.text, x, y);

      ctx.restore();
    });
  }

  private async applyPropOverlays(
    ctx: CanvasRenderingContext2D,
    canvas: HTMLCanvasElement,
    propOverlays: PropOverlay[]
  ): Promise<void> {
    // Sort by z-index
    const sortedOverlays = [...propOverlays].sort((a, b) => a.zIndex - b.zIndex);

    for (const overlay of sortedOverlays) {
      try {
        // Load prop image (this would come from your wedding props assets)
        const propImg = await this.loadPropImage(overlay.type);
        
        const x = (overlay.x / 100) * canvas.width;
        const y = (overlay.y / 100) * canvas.height;

        ctx.save();

        // Set opacity
        ctx.globalAlpha = overlay.opacity / 100;

        // Apply transformations
        ctx.translate(x + overlay.width / 2, y + overlay.height / 2);
        
        if (overlay.rotation !== 0) {
          ctx.rotate((overlay.rotation * Math.PI) / 180);
        }
        
        if (overlay.flipX) {
          ctx.scale(-1, 1);
        }
        
        if (overlay.flipY) {
          ctx.scale(1, -1);
        }

        // Draw prop
        ctx.drawImage(
          propImg,
          -overlay.width / 2,
          -overlay.height / 2,
          overlay.width,
          overlay.height
        );

        ctx.restore();
      } catch (error) {
        console.warn(`Failed to apply prop overlay ${overlay.type}:`, error);
      }
    }
  }

  private async loadPropImage(propType: string): Promise<HTMLImageElement> {
    return new Promise((resolve, reject) => {
      const img = new Image();
      img.onload = () => resolve(img);
      img.onerror = reject;
      // This would be the actual path to your wedding prop assets
      img.src = `/assets/wedding-props/${propType}.png`;
    });
  }

  private notifyListener(job: ProcessingJob): void {
    const listener = this.listeners.get(job.id);
    if (listener) {
      listener(job);
    }
  }

  clear(): void {
    this.jobs.clear();
    this.activeJobs.clear();
    this.listeners.clear();
  }
}

// Singleton processing queue
const processingQueue = new ProcessingQueue();

// Main photo processing service
export const photoProcessingService = {
  /**
   * Process and upload photo with effects
   */
  async processPhoto(
    file: File,
    eventId: string,
    sessionId: string,
    effects?: EffectsSettings,
    options: PhotoUploadOptions = {}
  ): Promise<string> {
    const jobId = `job_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;

    const job: ProcessingJob = {
      id: jobId,
      file,
      eventId,
      sessionId,
      effects,
      options,
      status: 'pending',
      progress: 0,
      createdAt: new Date(),
    };

    processingQueue.addJob(job);
    return jobId;
  },

  /**
   * Get job status and progress
   */
  getJobStatus(jobId: string): ProcessingJob | null {
    return processingQueue.getJob(jobId) || null;
  },

  /**
   * Listen to job updates
   */
  onJobUpdate(jobId: string, callback: (job: ProcessingJob) => void): () => void {
    processingQueue.onJobUpdate(jobId, callback);
    return () => processingQueue.removeListener(jobId);
  },

  /**
   * Get all active jobs
   */
  getActiveJobs(): ProcessingJob[] {
    return processingQueue.getActiveJobs();
  },

  /**
   * Get all jobs (for debugging/admin)
   */
  getAllJobs(): ProcessingJob[] {
    return processingQueue.getAllJobs();
  },

  /**
   * Clear completed jobs
   */
  clearCompletedJobs(): void {
    const jobs = processingQueue.getAllJobs();
    jobs.forEach(job => {
      if (job.status === 'completed' || job.status === 'failed') {
        processingQueue.jobs.delete(job.id);
      }
    });
  },

  /**
   * Direct upload without effects (fallback)
   */
  async uploadDirect(
    file: File,
    eventId: string,
    sessionId: string,
    options: PhotoUploadOptions = {}
  ): Promise<PhotoUploadResult> {
    return storageService.uploadPhoto(file, eventId, sessionId, options);
  },

  /**
   * Validate event and session before processing
   */
  async validateContext(eventId: string, sessionId: string): Promise<{
    event: WeddingEvent | null;
    session: GuestSession | null;
    isValid: boolean;
    error?: string;
  }> {
    try {
      const [event, session] = await Promise.all([
        eventService.getById(eventId),
        sessionService.getByToken(sessionId), // Assuming sessionId is actually a token
      ]);

      if (!event) {
        return { event: null, session: null, isValid: false, error: 'Event not found' };
      }

      if (!event.isActive) {
        return { event, session: null, isValid: false, error: 'Event is not active' };
      }

      if (!session) {
        return { event, session: null, isValid: false, error: 'Session not found' };
      }

      if (!session.isActive) {
        return { event, session, isValid: false, error: 'Session is not active' };
      }

      return { event, session, isValid: true };
    } catch (error) {
      return {
        event: null,
        session: null,
        isValid: false,
        error: error instanceof Error ? error.message : 'Validation failed'
      };
    }
  },

  /**
   * Cleanup resources
   */
  cleanup(): void {
    processingQueue.clear();
  },
};

export default photoProcessingService;