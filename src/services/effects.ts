/**
 * PhotoEffects Service - Canvas-based photo effects system for wedding booth
 * Provides image filters, frames, props overlay, and real-time preview functionality
 */

// Effect types and interfaces
export interface FilterConfig {
  id: string;
  name: string;
  description: string;
  category: 'classic' | 'vintage' | 'wedding' | 'artistic' | 'creative';
  icon: string;
  isPremium?: boolean;
}

export interface FilterValues {
  brightness: number;    // -100 to 100
  contrast: number;      // -100 to 100
  saturation: number;    // -100 to 100
  blur: number;          // 0 to 20
  sepia: number;         // 0 to 100
  hue: number;          // -180 to 180
  gamma: number;        // 0.1 to 3.0
  opacity: number;      // 0 to 100
  vintage: number;      // 0 to 100
  warmth: number;       // -100 to 100
}

export interface TextOverlay {
  id: string;
  text: string;
  x: number;
  y: number;
  fontSize: number;
  fontFamily: string;
  color: string;
  strokeColor?: string;
  strokeWidth?: number;
  rotation: number;
  opacity: number;
  shadow: {
    enabled: boolean;
    color: string;
    blur: number;
    offsetX: number;
    offsetY: number;
  };
}

export interface PropOverlay {
  id: string;
  type: string;
  x: number;
  y: number;
  width: number;
  height: number;
  rotation: number;
  opacity: number;
  zIndex: number;
  flipX: boolean;
  flipY: boolean;
}

export interface FrameConfig {
  id: string;
  name: string;
  category: 'elegant' | 'vintage' | 'modern' | 'romantic' | 'classic';
  svgPath: string;
  aspectRatio?: number;
  borderWidth?: number;
  color?: string;
}

export interface EffectsSettings {
  filters: FilterValues;
  textOverlays: TextOverlay[];
  propOverlays: PropOverlay[];
  selectedFrame?: string;
  enableRealTimePreview: boolean;
  previewQuality: number; // 0.1 to 1.0 for performance tuning
}

// Pre-defined filter configurations
export const FILTER_PRESETS: FilterConfig[] = [
  {
    id: 'original',
    name: 'Original',
    description: 'No effects applied',
    category: 'classic',
    icon: '📷',
  },
  {
    id: 'wedding-classic',
    name: 'Wedding Classic',
    description: 'Soft, romantic wedding look',
    category: 'wedding',
    icon: '💒',
  },
  {
    id: 'vintage-romance',
    name: 'Vintage Romance',
    description: 'Warm vintage tones perfect for weddings',
    category: 'vintage',
    icon: '💕',
  },
  {
    id: 'golden-hour',
    name: 'Golden Hour',
    description: 'Warm, golden lighting effect',
    category: 'wedding',
    icon: '🌅',
  },
  {
    id: 'black-white-classic',
    name: 'B&W Classic',
    description: 'Timeless black and white',
    category: 'classic',
    icon: '⚫',
  },
  {
    id: 'soft-glow',
    name: 'Soft Glow',
    description: 'Dreamy soft glow effect',
    category: 'artistic',
    icon: '✨',
  },
  {
    id: 'film-vintage',
    name: 'Film Vintage',
    description: 'Classic film photography look',
    category: 'vintage',
    icon: '📸',
  },
  {
    id: 'romantic-pink',
    name: 'Romantic Pink',
    description: 'Soft pink romantic tones',
    category: 'wedding',
    icon: '🌸',
  },
];

// Pre-defined filter value sets
export const FILTER_PRESET_VALUES: Record<string, Partial<FilterValues>> = {
  'original': {},
  'wedding-classic': {
    brightness: 10,
    contrast: 15,
    saturation: -10,
    warmth: 20,
    gamma: 1.1,
    opacity: 95,
  },
  'vintage-romance': {
    brightness: 5,
    contrast: 20,
    saturation: -20,
    sepia: 25,
    warmth: 35,
    gamma: 1.2,
    vintage: 40,
  },
  'golden-hour': {
    brightness: 15,
    contrast: 10,
    saturation: 10,
    warmth: 50,
    gamma: 1.15,
  },
  'black-white-classic': {
    saturation: -100,
    contrast: 25,
    brightness: 5,
  },
  'soft-glow': {
    brightness: 20,
    contrast: -10,
    saturation: -5,
    blur: 1,
    opacity: 90,
  },
  'film-vintage': {
    brightness: -5,
    contrast: 30,
    saturation: -30,
    sepia: 15,
    vintage: 60,
    gamma: 1.3,
  },
  'romantic-pink': {
    brightness: 10,
    contrast: 5,
    saturation: 15,
    warmth: 25,
    hue: 10,
  },
};

class PhotoEffectsService {
  private static instance: PhotoEffectsService;
  private offscreenCanvas: OffscreenCanvas | HTMLCanvasElement | null = null;
  private offscreenCtx: CanvasRenderingContext2D | OffscreenCanvasRenderingContext2D | null = null;
  private previewCanvas: HTMLCanvasElement | null = null;
  private previewCtx: CanvasRenderingContext2D | null = null;
  private effectsHistory: EffectsSettings[] = [];
  private maxHistorySize = 20;

  public static getInstance(): PhotoEffectsService {
    if (!PhotoEffectsService.instance) {
      PhotoEffectsService.instance = new PhotoEffectsService();
    }
    return PhotoEffectsService.instance;
  }

  constructor() {
    this.initializeCanvas();
  }

  /**
   * Initialize offscreen canvas for better performance
   */
  private initializeCanvas(): void {
    try {
      // Try to use OffscreenCanvas for better performance
      if (typeof OffscreenCanvas !== 'undefined') {
        this.offscreenCanvas = new OffscreenCanvas(1920, 1080);
        this.offscreenCtx = this.offscreenCanvas.getContext('2d');
      } else {
        // Fallback to regular canvas
        this.offscreenCanvas = document.createElement('canvas');
        this.offscreenCanvas.width = 1920;
        this.offscreenCanvas.height = 1080;
        this.offscreenCtx = this.offscreenCanvas.getContext('2d');
      }

      // Create preview canvas for real-time effects
      this.previewCanvas = document.createElement('canvas');
      this.previewCtx = this.previewCanvas.getContext('2d');
    } catch (error) {
      console.error('Failed to initialize canvas:', error);
    }
  }

  /**
   * Apply comprehensive image filters using Canvas API
   */
  public async applyFilters(
    source: HTMLImageElement | HTMLVideoElement | HTMLCanvasElement,
    filters: Partial<FilterValues>,
    outputCanvas?: HTMLCanvasElement
  ): Promise<HTMLCanvasElement> {
    if (!this.offscreenCanvas || !this.offscreenCtx) {
      throw new Error('Canvas not initialized');
    }

    const canvas = outputCanvas || this.offscreenCanvas as HTMLCanvasElement;
    const ctx = outputCanvas ? outputCanvas.getContext('2d') : this.offscreenCtx;

    if (!ctx) {
      throw new Error('Cannot get canvas context');
    }

    // Set canvas dimensions based on source
    const sourceWidth = source instanceof HTMLVideoElement ? source.videoWidth : source.width;
    const sourceHeight = source instanceof HTMLVideoElement ? source.videoHeight : source.height;
    
    canvas.width = sourceWidth;
    canvas.height = sourceHeight;

    // Clear and draw original image
    ctx.clearRect(0, 0, sourceWidth, sourceHeight);
    
    // Apply CSS filters for performance optimization
    const cssFilters = this.buildCSSFilterString(filters);
    ctx.filter = cssFilters;
    
    ctx.drawImage(source, 0, 0, sourceWidth, sourceHeight);

    // Apply custom filters that can't be done with CSS
    if (filters.vintage && filters.vintage > 0) {
      await this.applyVintageEffect(ctx, sourceWidth, sourceHeight, filters.vintage);
    }

    if (filters.warmth && filters.warmth !== 0) {
      await this.applyWarmthEffect(ctx, sourceWidth, sourceHeight, filters.warmth);
    }

    // Reset filter for subsequent operations
    ctx.filter = 'none';

    return canvas;
  }

  /**
   * Build CSS filter string for performance
   */
  private buildCSSFilterString(filters: Partial<FilterValues>): string {
    const filterParts: string[] = [];

    if (filters.brightness !== undefined && filters.brightness !== 0) {
      const brightness = 100 + filters.brightness;
      filterParts.push(`brightness(${brightness}%)`);
    }

    if (filters.contrast !== undefined && filters.contrast !== 0) {
      const contrast = 100 + filters.contrast;
      filterParts.push(`contrast(${contrast}%)`);
    }

    if (filters.saturation !== undefined && filters.saturation !== 0) {
      const saturation = 100 + filters.saturation;
      filterParts.push(`saturate(${saturation}%)`);
    }

    if (filters.blur !== undefined && filters.blur > 0) {
      filterParts.push(`blur(${filters.blur}px)`);
    }

    if (filters.sepia !== undefined && filters.sepia > 0) {
      filterParts.push(`sepia(${filters.sepia}%)`);
    }

    if (filters.hue !== undefined && filters.hue !== 0) {
      filterParts.push(`hue-rotate(${filters.hue}deg)`);
    }

    if (filters.opacity !== undefined && filters.opacity !== 100) {
      filterParts.push(`opacity(${filters.opacity}%)`);
    }

    return filterParts.join(' ') || 'none';
  }

  /**
   * Apply vintage film effect using pixel manipulation
   */
  private async applyVintageEffect(
    ctx: CanvasRenderingContext2D | OffscreenCanvasRenderingContext2D,
    width: number,
    height: number,
    intensity: number
  ): Promise<void> {
    if (intensity <= 0) return;

    const imageData = ctx.getImageData(0, 0, width, height);
    const data = imageData.data;
    const factor = intensity / 100;

    for (let i = 0; i < data.length; i += 4) {
      // Apply vintage color grading
      const r = data[i];
      const g = data[i + 1];
      const b = data[i + 2];

      // Vintage formula with warm tones and slight desaturation
      data[i] = Math.min(255, r * (1 + factor * 0.3) + factor * 20);     // Red: warmer
      data[i + 1] = Math.min(255, g * (1 + factor * 0.1) + factor * 10); // Green: slightly enhanced
      data[i + 2] = Math.max(0, b * (1 - factor * 0.2));                 // Blue: reduced for warmth

      // Add film grain effect
      if (Math.random() < factor * 0.1) {
        const grain = (Math.random() - 0.5) * 30 * factor;
        data[i] = Math.max(0, Math.min(255, data[i] + grain));
        data[i + 1] = Math.max(0, Math.min(255, data[i + 1] + grain));
        data[i + 2] = Math.max(0, Math.min(255, data[i + 2] + grain));
      }
    }

    ctx.putImageData(imageData, 0, 0);
  }

  /**
   * Apply warmth/coolness effect
   */
  private async applyWarmthEffect(
    ctx: CanvasRenderingContext2D | OffscreenCanvasRenderingContext2D,
    width: number,
    height: number,
    warmth: number
  ): Promise<void> {
    if (warmth === 0) return;

    const imageData = ctx.getImageData(0, 0, width, height);
    const data = imageData.data;
    const factor = warmth / 100;

    for (let i = 0; i < data.length; i += 4) {
      if (warmth > 0) {
        // Warm: enhance reds and yellows, reduce blues
        data[i] = Math.min(255, data[i] * (1 + factor * 0.2));     // Red
        data[i + 1] = Math.min(255, data[i + 1] * (1 + factor * 0.1)); // Green
        data[i + 2] = Math.max(0, data[i + 2] * (1 - factor * 0.3));   // Blue
      } else {
        // Cool: enhance blues, reduce reds and yellows
        const coolFactor = Math.abs(factor);
        data[i] = Math.max(0, data[i] * (1 - coolFactor * 0.2));       // Red
        data[i + 1] = Math.max(0, data[i + 1] * (1 - coolFactor * 0.1)); // Green
        data[i + 2] = Math.min(255, data[i + 2] * (1 + coolFactor * 0.3)); // Blue
      }
    }

    ctx.putImageData(imageData, 0, 0);
  }

  /**
   * Apply real-time preview with performance optimization
   */
  public async applyRealTimePreview(
    source: HTMLVideoElement,
    filters: Partial<FilterValues>,
    targetCanvas: HTMLCanvasElement,
    quality: number = 0.5
  ): Promise<void> {
    if (!this.previewCanvas || !this.previewCtx) {
      throw new Error('Preview canvas not initialized');
    }

    const targetCtx = targetCanvas.getContext('2d');
    if (!targetCtx) {
      throw new Error('Cannot get target canvas context');
    }

    // Scale down for performance if quality < 1
    const sourceWidth = source.videoWidth;
    const sourceHeight = source.videoHeight;
    const previewWidth = Math.round(sourceWidth * quality);
    const previewHeight = Math.round(sourceHeight * quality);

    // Set preview canvas size
    this.previewCanvas.width = previewWidth;
    this.previewCanvas.height = previewHeight;

    // Apply filters to preview canvas
    const cssFilters = this.buildCSSFilterString(filters);
    this.previewCtx.filter = cssFilters;
    this.previewCtx.drawImage(source, 0, 0, previewWidth, previewHeight);
    this.previewCtx.filter = 'none';

    // Apply custom effects if needed
    if (filters.vintage && filters.vintage > 0) {
      await this.applyVintageEffect(this.previewCtx, previewWidth, previewHeight, filters.vintage);
    }

    if (filters.warmth && filters.warmth !== 0) {
      await this.applyWarmthEffect(this.previewCtx, previewWidth, previewHeight, filters.warmth);
    }

    // Scale up to target canvas
    targetCanvas.width = sourceWidth;
    targetCanvas.height = sourceHeight;
    targetCtx.drawImage(this.previewCanvas, 0, 0, sourceWidth, sourceHeight);
  }

  /**
   * Apply text overlay with advanced styling
   */
  public applyTextOverlay(
    ctx: CanvasRenderingContext2D,
    overlay: TextOverlay,
    canvasWidth: number,
    canvasHeight: number
  ): void {
    ctx.save();

    // Apply transformations
    ctx.translate(overlay.x, overlay.y);
    ctx.rotate((overlay.rotation * Math.PI) / 180);
    ctx.globalAlpha = overlay.opacity / 100;

    // Set font properties
    ctx.font = `${overlay.fontSize}px ${overlay.fontFamily}`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';

    // Apply shadow if enabled
    if (overlay.shadow.enabled) {
      ctx.shadowColor = overlay.shadow.color;
      ctx.shadowBlur = overlay.shadow.blur;
      ctx.shadowOffsetX = overlay.shadow.offsetX;
      ctx.shadowOffsetY = overlay.shadow.offsetY;
    }

    // Draw stroke if specified
    if (overlay.strokeColor && overlay.strokeWidth) {
      ctx.strokeStyle = overlay.strokeColor;
      ctx.lineWidth = overlay.strokeWidth;
      ctx.strokeText(overlay.text, 0, 0);
    }

    // Draw fill text
    ctx.fillStyle = overlay.color;
    ctx.fillText(overlay.text, 0, 0);

    ctx.restore();
  }

  /**
   * Apply wedding frame border
   */
  public async applyFrame(
    ctx: CanvasRenderingContext2D,
    frameConfig: FrameConfig,
    canvasWidth: number,
    canvasHeight: number
  ): Promise<void> {
    try {
      // Create SVG image from path
      const svg = `
        <svg width="${canvasWidth}" height="${canvasHeight}" xmlns="http://www.w3.org/2000/svg">
          <defs>
            <style>
              .frame-path {
                fill: none;
                stroke: ${frameConfig.color || '#d4af37'};
                stroke-width: ${frameConfig.borderWidth || 20};
                stroke-linecap: round;
                stroke-linejoin: round;
              }
            </style>
          </defs>
          <path d="${frameConfig.svgPath}" class="frame-path" />
        </svg>
      `;

      const blob = new Blob([svg], { type: 'image/svg+xml' });
      const url = URL.createObjectURL(blob);
      const img = new Image();

      return new Promise((resolve, reject) => {
        img.onload = () => {
          ctx.drawImage(img, 0, 0, canvasWidth, canvasHeight);
          URL.revokeObjectURL(url);
          resolve();
        };
        img.onerror = () => {
          URL.revokeObjectURL(url);
          reject(new Error('Failed to load frame'));
        };
        img.src = url;
      });
    } catch (error) {
      console.error('Failed to apply frame:', error);
      throw error;
    }
  }

  /**
   * Apply prop overlay with positioning and transformations
   */
  public applyPropOverlay(
    ctx: CanvasRenderingContext2D,
    propOverlay: PropOverlay,
    propImage: HTMLImageElement
  ): void {
    ctx.save();

    // Apply transformations
    ctx.translate(propOverlay.x + propOverlay.width / 2, propOverlay.y + propOverlay.height / 2);
    ctx.rotate((propOverlay.rotation * Math.PI) / 180);
    ctx.scale(propOverlay.flipX ? -1 : 1, propOverlay.flipY ? -1 : 1);
    ctx.globalAlpha = propOverlay.opacity / 100;

    // Draw prop image
    ctx.drawImage(
      propImage,
      -propOverlay.width / 2,
      -propOverlay.height / 2,
      propOverlay.width,
      propOverlay.height
    );

    ctx.restore();
  }

  /**
   * Get default filter values
   */
  public getDefaultFilterValues(): FilterValues {
    return {
      brightness: 0,
      contrast: 0,
      saturation: 0,
      blur: 0,
      sepia: 0,
      hue: 0,
      gamma: 1,
      opacity: 100,
      vintage: 0,
      warmth: 0,
    };
  }

  /**
   * Get filter values for a preset
   */
  public getPresetFilterValues(presetId: string): FilterValues {
    const defaultValues = this.getDefaultFilterValues();
    const presetValues = FILTER_PRESET_VALUES[presetId] || {};
    return { ...defaultValues, ...presetValues };
  }

  /**
   * Save current effects to history
   */
  public saveToHistory(settings: EffectsSettings): void {
    this.effectsHistory.push({ ...settings });
    if (this.effectsHistory.length > this.maxHistorySize) {
      this.effectsHistory.shift();
    }
  }

  /**
   * Get effects history
   */
  public getHistory(): EffectsSettings[] {
    return [...this.effectsHistory];
  }

  /**
   * Clear effects history
   */
  public clearHistory(): void {
    this.effectsHistory = [];
  }

  /**
   * Export processed image as blob
   */
  public async exportImage(
    canvas: HTMLCanvasElement,
    format: 'jpeg' | 'png' | 'webp' = 'jpeg',
    quality: number = 0.92
  ): Promise<Blob> {
    return new Promise((resolve, reject) => {
      canvas.toBlob(
        (blob) => {
          if (blob) {
            resolve(blob);
          } else {
            reject(new Error('Failed to export image'));
          }
        },
        `image/${format}`,
        quality
      );
    });
  }

  /**
   * Performance optimization: Check if device can handle real-time preview
   */
  public canHandleRealTimePreview(): boolean {
    // Check device capabilities
    const canvas = document.createElement('canvas');
    const gl = canvas.getContext('webgl') || canvas.getContext('experimental-webgl');
    const hasWebGL = !!gl;
    
    // Check if mobile device
    const isMobile = /Android|webOS|iPhone|iPad|iPod|BlackBerry|IEMobile|Opera Mini/i.test(
      navigator.userAgent
    );

    // Check memory (rough estimate)
    const memoryInfo = (performance as any).memory;
    const hasEnoughMemory = !memoryInfo || memoryInfo.jsHeapSizeLimit > 50 * 1024 * 1024; // 50MB

    return hasWebGL && hasEnoughMemory && (!isMobile || window.devicePixelRatio <= 2);
  }

  /**
   * Get recommended preview quality based on device capabilities
   */
  public getRecommendedPreviewQuality(): number {
    const isMobile = /Android|webOS|iPhone|iPad|iPod|BlackBerry|IEMobile|Opera Mini/i.test(
      navigator.userAgent
    );
    
    if (isMobile) {
      return window.devicePixelRatio > 2 ? 0.3 : 0.5;
    }
    
    return this.canHandleRealTimePreview() ? 0.8 : 0.6;
  }

  /**
   * Clean up resources
   */
  public cleanup(): void {
    if (this.offscreenCanvas) {
      if (this.offscreenCanvas instanceof HTMLCanvasElement) {
        this.offscreenCanvas.width = 0;
        this.offscreenCanvas.height = 0;
      }
    }
    if (this.previewCanvas) {
      this.previewCanvas.width = 0;
      this.previewCanvas.height = 0;
    }
    this.effectsHistory = [];
  }
}

// Export singleton instance
export const photoEffectsService = PhotoEffectsService.getInstance();

// Export utility functions
export const applyImageFilters = (source: HTMLImageElement | HTMLVideoElement | HTMLCanvasElement, filters: Partial<FilterValues>) =>
  photoEffectsService.applyFilters(source, filters);

export const getFilterPresets = () => FILTER_PRESETS;
export const getPresetValues = (presetId: string) => photoEffectsService.getPresetFilterValues(presetId);