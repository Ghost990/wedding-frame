// Core application types
export interface Photo {
  id: string;
  url: string;
  thumbnailUrl?: string;
  createdAt: Date;
  metadata?: {
    width: number;
    height: number;
    size: number;
    deviceInfo?: string;
    quality?: number;
    format?: string;
  };
}

export interface PhotoSession {
  id: string;
  eventName: string;
  photos: Photo[];
  createdAt: Date;
  updatedAt: Date;
}

export interface CameraSettings {
  facingMode: 'user' | 'environment';
  resolution: {
    width: number;
    height: number;
  };
  filters?: string[];
  quality?: number;
  format?: 'jpeg' | 'png' | 'webp';
}

export interface AppState {
  currentSession: PhotoSession | null;
  cameraSettings: CameraSettings;
  isCapturing: boolean;
  selectedPhotos: string[];
}

// Mobile and device related types
export interface DeviceCapabilities {
  isMobile: boolean;
  isTablet: boolean;
  isDesktop: boolean;
  touchSupported: boolean;
  orientationSupported: boolean;
  userAgent: string;
  screenSize: {
    width: number;
    height: number;
  };
}

export interface TouchGesture {
  type: 'tap' | 'double-tap' | 'long-press' | 'swipe';
  startTime: number;
  endTime?: number;
  startPosition: { x: number; y: number };
  endPosition?: { x: number; y: number };
}

export interface CameraError {
  code: string;
  message: string;
  type: 'permission' | 'hardware' | 'constraint' | 'network' | 'unknown';
  recoverable: boolean;
}

// Photo Effects and Wedding Booth Types
export interface PhotoEffectsState {
  isProcessing: boolean;
  currentFilters: FilterValues;
  selectedPreset: string;
  textOverlays: TextOverlay[];
  propOverlays: PropOverlay[];
  selectedFrame: string | null;
  effectsHistory: EffectsSettings[];
  isRealTimeEnabled: boolean;
  previewQuality: number;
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
  x: number;           // Percentage (0-100)
  y: number;           // Percentage (0-100)
  fontSize: number;
  fontFamily: string;
  color: string;
  strokeColor?: string;
  strokeWidth?: number;
  rotation: number;    // Degrees
  opacity: number;     // 0-100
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
  type: string;        // Wedding prop type ID
  x: number;           // Percentage (0-100)
  y: number;           // Percentage (0-100)
  width: number;       // Pixels
  height: number;      // Pixels
  rotation: number;    // Degrees
  opacity: number;     // 0-100
  zIndex: number;
  flipX: boolean;
  flipY: boolean;
}

export interface EffectsSettings {
  filters: FilterValues;
  textOverlays: TextOverlay[];
  propOverlays: PropOverlay[];
  selectedFrame?: string;
  enableRealTimePreview: boolean;
  previewQuality: number;
}

export interface WeddingTheme {
  id: string;
  name: string;
  primaryColor: string;
  secondaryColor: string;
  accentColor: string;
  fontFamily: string;
  preset: string;      // Filter preset ID
  props: string[];     // Recommended prop IDs
  frames: string[];    // Recommended frame IDs
}

// Performance and Mobile Optimization Types
export interface PerformanceMetrics {
  fps: number;
  averageRenderTime: number;
  memoryUsage?: number;
  canvasSize: { width: number; height: number };
  qualityLevel: number;
  droppedFrames: number;
  totalFrames: number;
}

export interface MobileOptimization {
  reducedQuality: boolean;
  lowPowerMode: boolean;
  touchGesturesEnabled: boolean;
  hapticFeedback: boolean;
  adaptiveFrameRate: boolean;
}

// Wedding Booth Session Enhancement
export interface WeddingBoothSession extends PhotoSession {
  theme?: WeddingTheme;
  effectsUsed: string[];           // Array of effect IDs used
  propsUsed: string[];             // Array of prop IDs used
  averageProcessingTime: number;
  guestCount?: number;
  weddingDetails?: {
    coupleNames: string;
    weddingDate: Date;
    venue: string;
    hashtag?: string;
  };
}

// Enhanced Photo with Effects Metadata
export interface WeddingPhoto extends Photo {
  effectsApplied?: EffectsSettings;
  processingTime?: number;
  originalUrl?: string;            // URL before effects
  theme?: string;                  // Theme ID used
  guestInfo?: {
    names?: string[];
    message?: string;
  };
}

// Wedding Event Management Types
export interface WeddingEvent {
  id: string;
  name: string;
  date: string;
  code: string;
  venue?: string;
  coupleNames?: string;
  hashtag?: string;
  maxGuests?: number;
  isActive: boolean;
  createdAt: string;
  updatedAt: string;
  settings: WeddingEventSettings;
}

export interface WeddingEventSettings {
  enableRealTimeGallery: boolean;
  allowGuestDownloads: boolean;
  moderatePhotos: boolean;
  enableGuestNames: boolean;
  enableEffects: boolean;
  enableProps: boolean;
  theme: string;
  maxPhotosPerSession?: number;
  autoDeleteAfterDays?: number;
  requireGuestApproval?: boolean;
}

export interface GuestSession {
  id: string;
  eventId: string;
  sessionToken: string;
  guestNames?: string[];
  deviceInfo?: {
    userAgent: string;
    platform: string;
    isMobile: boolean;
  };
  createdAt: string;
  lastActivity: string;
  photoCount: number;
  isActive: boolean;
}

export interface EventStats {
  photoCount: number;
  sessionCount: number;
  activeSessionCount: number;
  totalStorageUsed: number;
  averagePhotosPerSession: number;
  mostActiveHour: number;
  topGuestNames: Array<{ name: string; count: number }>;
}

// Photo Upload and Storage Types
export interface PhotoUploadOptions {
  quality?: 'high' | 'medium' | 'low';
  generateThumbnail?: boolean;
  onProgress?: (progress: number) => void;
  signal?: AbortSignal;
  guestInfo?: {
    names?: string[];
    message?: string;
  };
  effectsApplied?: EffectsSettings;
}

export interface PhotoUploadResult {
  success: boolean;
  photoId?: string;
  error?: string;
  urls?: {
    photo: string;
    thumbnail?: string;
  };
}

export interface StoragePolicy {
  maxFileSize: number;
  allowedTypes: string[];
  qualitySettings: {
    high: number;
    medium: number;
    low: number;
  };
  thumbnailSize: number;
  retentionDays: number;
}

// Database Schema Types
export interface PhotoMetadata {
  originalSize: number;
  compressionRatio: number;
  quality: number;
  timestamp: number;
  deviceInfo?: {
    userAgent: string;
    platform: string;
    screenSize: { width: number; height: number };
  };
  processingTime?: number;
  filters?: string[];
  effects?: string[];
}

export interface EventCode {
  code: string;
  eventId: string;
  isValid: boolean;
  expiresAt?: string;
  usageCount: number;
  maxUsage?: number;
}

// Gallery and Viewing Types
export interface GalleryPhoto {
  id: string;
  filename: string;
  url: string;
  thumbnailUrl?: string;
  createdAt: string;
  metadata: PhotoMetadata;
  guestInfo?: {
    names?: string[];
    message?: string;
  };
  width?: number;
  height?: number;
  effectsApplied?: EffectsSettings;
}

export interface GalleryOptions {
  page?: number;
  limit?: number;
  includeThumbnails?: boolean;
  sortBy?: 'created_at' | 'filename' | 'guest_names';
  sortOrder?: 'asc' | 'desc';
  filterByGuest?: string;
  filterByDate?: {
    from: string;
    to: string;
  };
}

export interface GalleryResult {
  photos: GalleryPhoto[];
  totalCount: number;
  hasMore: boolean;
  currentPage: number;
  totalPages: number;
}

// Camera Settings Enhancement for Effects
export interface AdvancedCameraSettings extends CameraSettings {
  enableEffects: boolean;
  realTimePreview: boolean;
  previewQuality: number;          // 0.1 to 1.0
  autoOptimizePerformance: boolean;
  preferredTheme?: string;
  defaultFilters?: Partial<FilterValues>;
}

// Event Handlers for Effects System
export interface EffectsEventHandlers {
  onFilterChange: (key: keyof FilterValues, value: number) => void;
  onPresetChange: (presetId: string) => void;
  onTextAdd: () => string;         // Returns new text overlay ID
  onTextUpdate: (id: string, updates: Partial<TextOverlay>) => void;
  onTextRemove: (id: string) => void;
  onPropAdd: (propId: string) => string;  // Returns new prop overlay ID
  onPropUpdate: (id: string, updates: Partial<PropOverlay>) => void;
  onPropRemove: (id: string) => void;
  onFrameSelect: (frameId: string | null) => void;
  onThemeChange: (themeId: string) => void;
  onExport: (format: 'jpeg' | 'png' | 'webp', quality: number) => Promise<Blob>;
}