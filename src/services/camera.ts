/**
 * Professional Camera Service
 * Provides utilities for media devices, image processing, and optimization
 */

export interface MediaDeviceInfo {
  deviceId: string;
  groupId: string;
  kind: 'videoinput' | 'audioinput' | 'audiooutput';
  label: string;
}

export interface CameraConstraints {
  deviceId?: string;
  facingMode?: 'user' | 'environment';
  width?: number | { min?: number; max?: number; ideal?: number };
  height?: number | { min?: number; max?: number; ideal?: number };
  aspectRatio?: number;
  frameRate?: number | { min?: number; max?: number; ideal?: number };
}

export interface ImageProcessingOptions {
  quality: number; // 0.1 - 1.0
  format: 'jpeg' | 'png' | 'webp';
  maxWidth?: number;
  maxHeight?: number;
  maintainAspectRatio?: boolean;
}

export class CameraService {
  private static instance: CameraService;
  private devices: MediaDeviceInfo[] = [];
  private currentStream: MediaStream | null = null;

  public static getInstance(): CameraService {
    if (!CameraService.instance) {
      CameraService.instance = new CameraService();
    }
    return CameraService.instance;
  }

  /**
   * Check if camera API is supported
   */
  public isSupported(): boolean {
    return !!(
      navigator.mediaDevices &&
      navigator.mediaDevices.getUserMedia &&
      window.MediaStream
    );
  }

  /**
   * Check if device is likely mobile
   */
  public isMobile(): boolean {
    return /Android|webOS|iPhone|iPad|iPod|BlackBerry|IEMobile|Opera Mini/i.test(
      navigator.userAgent
    );
  }

  /**
   * Get available video input devices
   */
  public async getVideoDevices(): Promise<MediaDeviceInfo[]> {
    try {
      if (!this.isSupported()) {
        throw new Error('Camera API not supported');
      }

      // Request permissions first to get device labels
      const tempStream = await navigator.mediaDevices.getUserMedia({ video: true });
      tempStream.getTracks().forEach(track => track.stop());

      const devices = await navigator.mediaDevices.enumerateDevices();
      this.devices = devices
        .filter((device): device is MediaDeviceInfo => device.kind === 'videoinput')
        .map(device => ({
          deviceId: device.deviceId,
          groupId: device.groupId,
          kind: device.kind as 'videoinput',
          label: device.label || `Camera ${device.deviceId.slice(0, 8)}`
        }));

      return this.devices;
    } catch (error) {
      console.error('Failed to enumerate devices:', error);
      throw new Error('Failed to access camera devices');
    }
  }

  /**
   * Get optimal camera constraints based on device capabilities
   */
  public getOptimalConstraints(
    facingMode: 'user' | 'environment' = 'user',
    preferredResolution?: { width: number; height: number }
  ): CameraConstraints {
    const isMobile = this.isMobile();
    
    // Default high-quality settings
    const baseConstraints: CameraConstraints = {
      facingMode,
      width: { ideal: 1280, min: 640 },
      height: { ideal: 720, min: 480 },
      frameRate: { ideal: 30, min: 15 }
    };

    // Apply preferred resolution if provided
    if (preferredResolution) {
      baseConstraints.width = { ideal: preferredResolution.width, min: 640 };
      baseConstraints.height = { ideal: preferredResolution.height, min: 480 };
    }

    // Mobile optimizations
    if (isMobile) {
      baseConstraints.frameRate = { ideal: 24, min: 15 };
      
      // Use lower resolution for front camera on mobile to improve performance
      if (facingMode === 'user') {
        baseConstraints.width = { ideal: 1280, min: 640 };
        baseConstraints.height = { ideal: 720, min: 480 };
      } else {
        // Use higher resolution for back camera (better photos)
        baseConstraints.width = { ideal: 1920, min: 1280 };
        baseConstraints.height = { ideal: 1080, min: 720 };
      }
    }

    return baseConstraints;
  }

  /**
   * Start camera stream with specified constraints
   */
  public async startStream(constraints: CameraConstraints): Promise<MediaStream> {
    try {
      if (!this.isSupported()) {
        throw new Error('Camera API not supported');
      }

      // Stop existing stream
      this.stopStream();

      const mediaConstraints: MediaStreamConstraints = {
        video: constraints,
        audio: false
      };

      this.currentStream = await navigator.mediaDevices.getUserMedia(mediaConstraints);
      return this.currentStream;
    } catch (error) {
      console.error('Failed to start camera stream:', error);
      
      if (error instanceof Error) {
        if (error.name === 'NotAllowedError') {
          throw new Error('Camera access denied. Please grant camera permissions and ensure you\'re using HTTPS.');
        } else if (error.name === 'NotFoundError') {
          throw new Error('No camera found. Please connect a camera device.');
        } else if (error.name === 'NotReadableError') {
          throw new Error('Camera is already in use by another application.');
        } else if (error.name === 'OverconstrainedError') {
          throw new Error('Camera settings not supported. Trying with fallback settings...');
        }
      }
      
      throw new Error('Failed to access camera. Please check your device and permissions.');
    }
  }

  /**
   * Stop current camera stream
   */
  public stopStream(): void {
    if (this.currentStream) {
      this.currentStream.getTracks().forEach(track => {
        track.stop();
      });
      this.currentStream = null;
    }
  }

  /**
   * Capture image from video element
   */
  public captureImageFromVideo(
    video: HTMLVideoElement,
    options: Partial<ImageProcessingOptions> = {}
  ): Promise<Blob> {
    return new Promise((resolve, reject) => {
      try {
        const canvas = document.createElement('canvas');
        const ctx = canvas.getContext('2d');

        if (!ctx) {
          reject(new Error('Canvas context not available'));
          return;
        }

        // Get video dimensions
        const videoWidth = video.videoWidth;
        const videoHeight = video.videoHeight;

        if (videoWidth === 0 || videoHeight === 0) {
          reject(new Error('Video not ready for capture'));
          return;
        }

        // Calculate output dimensions
        let outputWidth = videoWidth;
        let outputHeight = videoHeight;

        if (options.maxWidth && outputWidth > options.maxWidth) {
          const ratio = options.maxWidth / outputWidth;
          outputWidth = options.maxWidth;
          outputHeight = Math.round(outputHeight * ratio);
        }

        if (options.maxHeight && outputHeight > options.maxHeight) {
          const ratio = options.maxHeight / outputHeight;
          outputHeight = options.maxHeight;
          outputWidth = Math.round(outputWidth * ratio);
        }

        // Set canvas dimensions
        canvas.width = outputWidth;
        canvas.height = outputHeight;

        // Draw video frame to canvas
        ctx.drawImage(video, 0, 0, outputWidth, outputHeight);

        // Convert to blob with specified quality and format
        const quality = options.quality ?? 0.9;
        const format = options.format ?? 'jpeg';
        const mimeType = `image/${format}`;

        canvas.toBlob(
          (blob) => {
            if (blob) {
              resolve(blob);
            } else {
              reject(new Error('Failed to create image blob'));
            }
          },
          mimeType,
          quality
        );
      } catch (error) {
        reject(error);
      }
    });
  }

  /**
   * Compress and optimize image
   */
  public async compressImage(
    blob: Blob,
    options: Partial<ImageProcessingOptions> = {}
  ): Promise<Blob> {
    return new Promise((resolve, reject) => {
      const img = new Image();
      const canvas = document.createElement('canvas');
      const ctx = canvas.getContext('2d');

      if (!ctx) {
        reject(new Error('Canvas context not available'));
        return;
      }

      img.onload = () => {
        let { width, height } = img;

        // Calculate new dimensions
        if (options.maxWidth && width > options.maxWidth) {
          const ratio = options.maxWidth / width;
          width = options.maxWidth;
          height = Math.round(height * ratio);
        }

        if (options.maxHeight && height > options.maxHeight) {
          const ratio = options.maxHeight / height;
          height = options.maxHeight;
          width = Math.round(width * ratio);
        }

        canvas.width = width;
        canvas.height = height;

        // Draw and compress
        ctx.drawImage(img, 0, 0, width, height);

        const quality = options.quality ?? 0.8;
        const format = options.format ?? 'jpeg';
        const mimeType = `image/${format}`;

        canvas.toBlob(
          (compressedBlob) => {
            if (compressedBlob) {
              resolve(compressedBlob);
            } else {
              reject(new Error('Failed to compress image'));
            }
          },
          mimeType,
          quality
        );
      };

      img.onerror = () => reject(new Error('Failed to load image'));
      img.src = URL.createObjectURL(blob);
    });
  }

  /**
   * Get camera capabilities for current stream
   */
  public getCameraCapabilities(): MediaTrackCapabilities | null {
    if (!this.currentStream) return null;

    const videoTrack = this.currentStream.getVideoTracks()[0];
    return videoTrack?.getCapabilities() || null;
  }

  /**
   * Get current camera settings
   */
  public getCameraSettings(): MediaTrackSettings | null {
    if (!this.currentStream) return null;

    const videoTrack = this.currentStream.getVideoTracks()[0];
    return videoTrack?.getSettings() || null;
  }

  /**
   * Check if torch/flashlight is available and toggle it
   */
  public async toggleTorch(): Promise<boolean> {
    if (!this.currentStream) return false;

    const videoTrack = this.currentStream.getVideoTracks()[0];
    const capabilities = videoTrack?.getCapabilities();

    if (capabilities?.torch) {
      const settings = videoTrack.getSettings();
      const newTorchState = !settings.torch;
      
      try {
        await videoTrack.applyConstraints({
          advanced: [{ torch: newTorchState }]
        });
        return newTorchState;
      } catch (error) {
        console.error('Failed to toggle torch:', error);
        return false;
      }
    }

    return false;
  }

  /**
   * Create image file from blob
   */
  public createImageFile(blob: Blob, filename?: string): File {
    const name = filename || `photo-${Date.now()}.jpg`;
    return new File([blob], name, { type: blob.type });
  }

  /**
   * Clean up resources
   */
  public cleanup(): void {
    this.stopStream();
    this.devices = [];
  }
}

// Export singleton instance
export const cameraService = CameraService.getInstance();

// Export utility functions
export const detectMobileDevice = () => cameraService.isMobile();
export const checkCameraSupport = () => cameraService.isSupported();