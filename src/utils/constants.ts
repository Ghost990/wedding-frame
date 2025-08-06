// Application constants
export const APP_CONFIG = {
  name: 'Wedding Frame',
  version: '1.0.0',
  maxPhotosPerSession: 100,
  supportedImageFormats: ['image/jpeg', 'image/png', 'image/webp'],
  defaultCameraResolution: {
    width: 1920,
    height: 1080,
  },
  // Mobile optimizations
  mobileOptimizations: {
    maxResolution: { width: 1280, height: 720 },
    preferredFormat: 'jpeg',
    quality: 0.85,
    enableHaptics: true,
    autoOptimizeResolution: true,
  },
  // Camera constraints
  cameraConstraints: {
    minResolution: { width: 640, height: 480 },
    maxResolution: { width: 3840, height: 2160 },
    frameRateRange: { min: 15, max: 30 },
    qualityRange: { min: 0.1, max: 1.0 },
  },
  // Touch and gesture settings
  touchSettings: {
    tapThreshold: 20, // pixels
    longPressDelay: 500, // milliseconds
    doubleTapDelay: 300, // milliseconds
    swipeThreshold: 50, // pixels
  },
} as const;

export const ROUTES = {
  HOME: '/',
  CAMERA: '/camera',
  GALLERY: '/gallery',
} as const;

export const STORAGE_KEYS = {
  SESSION: 'wedding-frame-session',
  SETTINGS: 'wedding-frame-settings',
  EFFECTS: 'wedding-frame-effects',
  THEMES: 'wedding-frame-themes',
} as const;

// Photo Effects Configuration
export const EFFECTS_CONFIG = {
  // Performance settings
  performance: {
    targetFPS: 24,
    maxRenderTime: 16,           // milliseconds (60fps = 16.67ms)
    adaptiveQuality: true,
    minQuality: 0.2,
    maxQuality: 1.0,
    qualityStep: 0.1,
    performanceCheckInterval: 10, // frames
  },
  
  // Filter ranges and defaults
  filters: {
    brightness: { min: -100, max: 100, default: 0, step: 1 },
    contrast: { min: -100, max: 100, default: 0, step: 1 },
    saturation: { min: -100, max: 100, default: 0, step: 1 },
    blur: { min: 0, max: 20, default: 0, step: 0.5 },
    sepia: { min: 0, max: 100, default: 0, step: 1 },
    hue: { min: -180, max: 180, default: 0, step: 1 },
    gamma: { min: 0.1, max: 3.0, default: 1.0, step: 0.1 },
    opacity: { min: 0, max: 100, default: 100, step: 1 },
    vintage: { min: 0, max: 100, default: 0, step: 1 },
    warmth: { min: -100, max: 100, default: 0, step: 1 },
  },
  
  // Text overlay defaults
  textOverlay: {
    defaultFontSize: 32,
    minFontSize: 12,
    maxFontSize: 120,
    defaultFontFamily: 'Arial, sans-serif',
    defaultColor: '#ffffff',
    defaultStrokeColor: '#000000',
    defaultStrokeWidth: 2,
    defaultOpacity: 100,
    maxTextLength: 100,
    shadow: {
      defaultEnabled: true,
      defaultColor: 'rgba(0,0,0,0.5)',
      defaultBlur: 4,
      defaultOffsetX: 2,
      defaultOffsetY: 2,
    },
  },
  
  // Prop overlay defaults
  propOverlay: {
    defaultSize: { width: 100, height: 100 },
    minSize: { width: 20, height: 20 },
    maxSize: { width: 400, height: 400 },
    defaultOpacity: 100,
    defaultRotation: 0,
    gridSnap: 5,              // pixels
    rotationSnap: 15,         // degrees
  },
  
  // Canvas settings
  canvas: {
    maxDimensions: { width: 3840, height: 2160 },  // 4K
    defaultDimensions: { width: 1920, height: 1080 }, // Full HD
    mobileMaxDimensions: { width: 1280, height: 720 }, // HD
    previewDimensions: { width: 640, height: 360 },   // Preview
    backgroundColor: '#ffffff',
    exportFormats: ['jpeg', 'png', 'webp'] as const,
    defaultExportQuality: 0.92,
  },
  
  // History management
  history: {
    maxSize: 20,
    autoSaveInterval: 5000,   // milliseconds
    enableAutoSave: true,
  },
  
  // Wedding themes
  themes: {
    classic: {
      primaryColor: '#d4af37',   // Gold
      secondaryColor: '#ffffff',  // White
      accentColor: '#f8f8ff',    // Ghost White
    },
    romantic: {
      primaryColor: '#e91e63',   // Rose
      secondaryColor: '#ff69b4',  // Hot Pink
      accentColor: '#dda0dd',    // Plum
    },
    vintage: {
      primaryColor: '#8b4513',   // Saddle Brown
      secondaryColor: '#daa520',  // Goldenrod
      accentColor: '#f5deb3',    // Wheat
    },
    modern: {
      primaryColor: '#2c2c2c',   // Dark Gray
      secondaryColor: '#ffffff',  // White
      accentColor: '#4169e1',    // Royal Blue
    },
    nature: {
      primaryColor: '#228b22',   // Forest Green
      secondaryColor: '#90ee90',  // Light Green
      accentColor: '#ffd700',    // Gold
    },
  },
} as const;

// Mobile-specific configurations
export const MOBILE_CONFIG = {
  // Touch gesture settings
  touch: {
    tapThreshold: 10,          // pixels
    longPressDelay: 500,       // milliseconds
    doubleTapDelay: 300,       // milliseconds
    swipeThreshold: 50,        // pixels
    pinchThreshold: 10,        // pixels
    maxTouchPoints: 2,
  },
  
  // Performance optimizations
  performance: {
    reducedQuality: 0.6,       // Default quality on mobile
    lowPowerQuality: 0.4,      // Quality when low power mode
    frameRateLimit: 20,        // fps
    memoryThreshold: 50,       // MB
    enableHaptics: true,
    adaptiveRendering: true,
    useOffscreenCanvas: true,
  },
  
  // UI adaptations
  ui: {
    minTouchTarget: 44,        // pixels (Apple HIG recommendation)
    compactMode: true,
    showPerformanceInfo: false,
    autoHideControls: true,
    autoHideDelay: 3000,       // milliseconds
  },
} as const;

// Wedding prop categories and priorities
export const WEDDING_PROPS_CONFIG = {
  categories: {
    hearts: { icon: '💕', priority: 10, color: '#e91e63' },
    rings: { icon: '💍', priority: 9, color: '#ffd700' },
    flowers: { icon: '🌸', priority: 8, color: '#ff69b4' },
    banners: { icon: '🎗️', priority: 7, color: '#d4af37' },
    decorative: { icon: '✨', priority: 6, color: '#dda0dd' },
    symbols: { icon: '🕊️', priority: 5, color: '#ffffff' },
  },
  
  popularProps: [
    'heart-classic',
    'wedding-rings',
    'banner-ribbon',
    'rose-single',
    'flourish-elegant',
    'heart-double',
  ],
  
  quickText: [
    'Just Married ❤️',
    'Happily Ever After ✨',
    'Love Always Wins 💕',
    'Forever & Always 💍',
    'Best Day Ever! 🎉',
    'Mr. & Mrs. 👫',
    'Love is in the Air 💨',
    'Together Forever 🤝',
    'Our Perfect Day 📅',
    'Celebrating Love 🥂',
  ],
} as const;

// Error messages and user feedback
export const EFFECTS_MESSAGES = {
  errors: {
    CANVAS_NOT_SUPPORTED: 'Your device does not support canvas rendering.',
    WEBGL_NOT_AVAILABLE: 'WebGL is not available for enhanced performance.',
    MEMORY_LIMIT_EXCEEDED: 'Memory limit exceeded. Please reduce image size or quality.',
    PROCESSING_FAILED: 'Failed to apply effects. Please try again.',
    EXPORT_FAILED: 'Failed to export image. Please try again.',
    PROP_LOAD_FAILED: 'Failed to load wedding prop. Please try another one.',
    FRAME_LOAD_FAILED: 'Failed to load frame. Please try another one.',
  },
  
  success: {
    EFFECTS_APPLIED: 'Effects applied successfully!',
    IMAGE_EXPORTED: 'Image exported successfully!',
    PRESET_LOADED: 'Filter preset loaded!',
    PROP_ADDED: 'Wedding prop added!',
    TEXT_ADDED: 'Text overlay added!',
  },
  
  info: {
    PROCESSING: 'Processing image...',
    OPTIMIZING_PERFORMANCE: 'Optimizing performance for your device...',
    LOADING_PROPS: 'Loading wedding props...',
    REAL_TIME_DISABLED: 'Real-time preview disabled for better performance.',
    QUALITY_REDUCED: 'Preview quality reduced for smoother performance.',
  },
} as const;

// Feature flags for progressive enhancement
export const FEATURE_FLAGS = {
  // Effects features
  ADVANCED_FILTERS: true,
  REAL_TIME_PREVIEW: true,
  VINTAGE_EFFECTS: true,
  WEDDING_PROPS: true,
  TEXT_OVERLAYS: true,
  CUSTOM_FRAMES: true,
  
  // Performance features
  ADAPTIVE_QUALITY: true,
  OFFSCREEN_CANVAS: true,
  WEBGL_ACCELERATION: true,
  MEMORY_OPTIMIZATION: true,
  
  // Mobile features
  TOUCH_GESTURES: true,
  HAPTIC_FEEDBACK: true,
  ORIENTATION_LOCK: true,
  
  // Export features
  MULTIPLE_FORMATS: true,
  HIGH_QUALITY_EXPORT: true,
  BATCH_EXPORT: false,       // Future feature
  
  // Analytics and monitoring
  PERFORMANCE_MONITORING: true,
  ERROR_REPORTING: true,
  USAGE_ANALYTICS: false,    // Disabled for privacy
} as const;