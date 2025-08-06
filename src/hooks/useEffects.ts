/**
 * useEffects Hook - State management and performance optimizations for photo effects
 * Provides real-time filter preview, effect history, and mobile optimizations
 */

import { useState, useRef, useCallback, useEffect, useMemo } from 'react';
import { 
  photoEffectsService, 
  FilterValues, 
  EffectsSettings, 
  TextOverlay, 
  PropOverlay, 
  FrameConfig,
  FilterConfig,
  FILTER_PRESETS
} from '../services/effects';

export interface EffectsHookState {
  isProcessing: boolean;
  isRealTimeEnabled: boolean;
  currentFilters: FilterValues;
  textOverlays: TextOverlay[];
  propOverlays: PropOverlay[];
  selectedFrame: FrameConfig | null;
  selectedPreset: string;
  previewQuality: number;
  error: string | null;
  historyIndex: number;
  canUndo: boolean;
  canRedo: boolean;
}

export interface EffectsHookConfig {
  enableRealTime?: boolean;
  autoOptimizePerformance?: boolean;
  maxHistorySize?: number;
  previewCanvasId?: string;
}

export const useEffects = (config: EffectsHookConfig = {}) => {
  const {
    enableRealTime = true,
    autoOptimizePerformance = true,
    maxHistorySize = 20,
    previewCanvasId = 'effects-preview'
  } = config;

  // Canvas references
  const previewCanvasRef = useRef<HTMLCanvasElement>(null);
  const outputCanvasRef = useRef<HTMLCanvasElement>(null);
  
  // Animation frame reference for performance optimization
  const animationFrameRef = useRef<number>();
  const lastUpdateTimeRef = useRef<number>(0);
  const updateThrottleMs = 16; // ~60fps

  // State management
  const [state, setState] = useState<EffectsHookState>({
    isProcessing: false,
    isRealTimeEnabled: enableRealTime && photoEffectsService.canHandleRealTimePreview(),
    currentFilters: photoEffectsService.getDefaultFilterValues(),
    textOverlays: [],
    propOverlays: [],
    selectedFrame: null,
    selectedPreset: 'original',
    previewQuality: autoOptimizePerformance ? photoEffectsService.getRecommendedPreviewQuality() : 1.0,
    error: null,
    historyIndex: -1,
    canUndo: false,
    canRedo: false,
  });

  // Effects history management
  const historyRef = useRef<EffectsSettings[]>([]);

  /**
   * Update state with partial updates
   */
  const updateState = useCallback((updates: Partial<EffectsHookState>) => {
    setState(prev => ({ ...prev, ...updates }));
  }, []);

  /**
   * Get current effects settings
   */
  const getCurrentSettings = useCallback((): EffectsSettings => ({
    filters: state.currentFilters,
    textOverlays: state.textOverlays,
    propOverlays: state.propOverlays,
    selectedFrame: state.selectedFrame?.id,
    enableRealTimePreview: state.isRealTimeEnabled,
    previewQuality: state.previewQuality,
  }), [state]);

  /**
   * Save current state to history
   */
  const saveToHistory = useCallback(() => {
    const currentSettings = getCurrentSettings();
    const history = historyRef.current;
    
    // Remove any future history if we're not at the end
    if (state.historyIndex < history.length - 1) {
      historyRef.current = history.slice(0, state.historyIndex + 1);
    }
    
    // Add new state
    historyRef.current.push(currentSettings);
    
    // Limit history size
    if (historyRef.current.length > maxHistorySize) {
      historyRef.current.shift();
    } else {
      updateState({ historyIndex: state.historyIndex + 1 });
    }
    
    // Update undo/redo availability
    updateState({
      canUndo: historyRef.current.length > 1,
      canRedo: false,
    });
  }, [getCurrentSettings, state.historyIndex, maxHistorySize, updateState]);

  /**
   * Apply filter preset
   */
  const applyFilterPreset = useCallback((presetId: string) => {
    const presetValues = photoEffectsService.getPresetFilterValues(presetId);
    
    updateState({
      currentFilters: presetValues,
      selectedPreset: presetId,
    });
    
    saveToHistory();
  }, [updateState, saveToHistory]);

  /**
   * Update individual filter value
   */
  const updateFilter = useCallback((key: keyof FilterValues, value: number) => {
    const newFilters = { ...state.currentFilters, [key]: value };
    
    updateState({
      currentFilters: newFilters,
      selectedPreset: 'custom', // Switch to custom when manually adjusting
    });
  }, [state.currentFilters, updateState]);

  /**
   * Batch update multiple filters
   */
  const updateFilters = useCallback((filters: Partial<FilterValues>) => {
    const newFilters = { ...state.currentFilters, ...filters };
    
    updateState({
      currentFilters: newFilters,
      selectedPreset: 'custom',
    });
  }, [state.currentFilters, updateState]);

  /**
   * Add text overlay
   */
  const addTextOverlay = useCallback((text: string = 'Sample Text') => {
    const newOverlay: TextOverlay = {
      id: `text-${Date.now()}`,
      text,
      x: 50, // Percentage
      y: 50, // Percentage
      fontSize: 32,
      fontFamily: 'Arial, sans-serif',
      color: '#ffffff',
      strokeColor: '#000000',
      strokeWidth: 2,
      rotation: 0,
      opacity: 100,
      shadow: {
        enabled: true,
        color: 'rgba(0,0,0,0.5)',
        blur: 4,
        offsetX: 2,
        offsetY: 2,
      },
    };
    
    updateState({
      textOverlays: [...state.textOverlays, newOverlay],
    });
    
    saveToHistory();
    return newOverlay.id;
  }, [state.textOverlays, updateState, saveToHistory]);

  /**
   * Update text overlay
   */
  const updateTextOverlay = useCallback((id: string, updates: Partial<TextOverlay>) => {
    const newOverlays = state.textOverlays.map(overlay =>
      overlay.id === id ? { ...overlay, ...updates } : overlay
    );
    
    updateState({ textOverlays: newOverlays });
  }, [state.textOverlays, updateState]);

  /**
   * Remove text overlay
   */
  const removeTextOverlay = useCallback((id: string) => {
    const newOverlays = state.textOverlays.filter(overlay => overlay.id !== id);
    updateState({ textOverlays: newOverlays });
    saveToHistory();
  }, [state.textOverlays, updateState, saveToHistory]);

  /**
   * Add prop overlay
   */
  const addPropOverlay = useCallback((propType: string, initialProps: Partial<PropOverlay> = {}) => {
    const newOverlay: PropOverlay = {
      id: `prop-${Date.now()}`,
      type: propType,
      x: 50, // Percentage
      y: 50, // Percentage
      width: 100,
      height: 100,
      rotation: 0,
      opacity: 100,
      zIndex: state.propOverlays.length,
      flipX: false,
      flipY: false,
      ...initialProps,
    };
    
    updateState({
      propOverlays: [...state.propOverlays, newOverlay],
    });
    
    saveToHistory();
    return newOverlay.id;
  }, [state.propOverlays, updateState, saveToHistory]);

  /**
   * Update prop overlay
   */
  const updatePropOverlay = useCallback((id: string, updates: Partial<PropOverlay>) => {
    const newOverlays = state.propOverlays.map(overlay =>
      overlay.id === id ? { ...overlay, ...updates } : overlay
    );
    
    updateState({ propOverlays: newOverlays });
  }, [state.propOverlays, updateState]);

  /**
   * Remove prop overlay
   */
  const removePropOverlay = useCallback((id: string) => {
    const newOverlays = state.propOverlays.filter(overlay => overlay.id !== id);
    updateState({ propOverlays: newOverlays });
    saveToHistory();
  }, [state.propOverlays, updateState, saveToHistory]);

  /**
   * Set selected frame
   */
  const setSelectedFrame = useCallback((frame: FrameConfig | null) => {
    updateState({ selectedFrame: frame });
    saveToHistory();
  }, [updateState, saveToHistory]);

  /**
   * Apply real-time preview with performance optimization
   */
  const applyRealTimePreview = useCallback(async (
    source: HTMLVideoElement,
    targetCanvas?: HTMLCanvasElement
  ) => {
    if (!state.isRealTimeEnabled || state.isProcessing) return;

    const now = performance.now();
    if (now - lastUpdateTimeRef.current < updateThrottleMs) return;
    
    lastUpdateTimeRef.current = now;

    const canvas = targetCanvas || previewCanvasRef.current;
    if (!canvas || !source.videoWidth) return;

    try {
      updateState({ isProcessing: true });

      await photoEffectsService.applyRealTimePreview(
        source,
        state.currentFilters,
        canvas,
        state.previewQuality
      );
    } catch (error) {
      console.error('Real-time preview error:', error);
      updateState({ 
        error: error instanceof Error ? error.message : 'Preview failed' 
      });
    } finally {
      updateState({ isProcessing: false });
    }
  }, [state.isRealTimeEnabled, state.isProcessing, state.currentFilters, state.previewQuality, updateState]);

  /**
   * Apply all effects to final image
   */
  const applyAllEffects = useCallback(async (
    source: HTMLImageElement | HTMLVideoElement | HTMLCanvasElement,
    outputCanvas?: HTMLCanvasElement
  ): Promise<HTMLCanvasElement> => {
    try {
      updateState({ isProcessing: true, error: null });

      const canvas = outputCanvas || outputCanvasRef.current;
      if (!canvas) {
        throw new Error('Output canvas not available');
      }

      // Apply filters
      const filteredCanvas = await photoEffectsService.applyFilters(
        source,
        state.currentFilters,
        canvas
      );

      const ctx = canvas.getContext('2d');
      if (!ctx) {
        throw new Error('Cannot get canvas context');
      }

      // Apply frame if selected
      if (state.selectedFrame) {
        await photoEffectsService.applyFrame(
          ctx,
          state.selectedFrame,
          canvas.width,
          canvas.height
        );
      }

      // Apply text overlays
      for (const textOverlay of state.textOverlays) {
        photoEffectsService.applyTextOverlay(
          ctx,
          textOverlay,
          canvas.width,
          canvas.height
        );
      }

      // Note: Prop overlays would need prop images to be loaded
      // This would be handled by the PropsOverlay component

      return filteredCanvas;
    } catch (error) {
      const errorMessage = error instanceof Error ? error.message : 'Failed to apply effects';
      updateState({ error: errorMessage });
      throw error;
    } finally {
      updateState({ isProcessing: false });
    }
  }, [state.currentFilters, state.selectedFrame, state.textOverlays, updateState]);

  /**
   * Export final image
   */
  const exportImage = useCallback(async (
    source: HTMLImageElement | HTMLVideoElement | HTMLCanvasElement,
    format: 'jpeg' | 'png' | 'webp' = 'jpeg',
    quality: number = 0.92
  ): Promise<Blob> => {
    const canvas = await applyAllEffects(source);
    return photoEffectsService.exportImage(canvas, format, quality);
  }, [applyAllEffects]);

  /**
   * Undo last change
   */
  const undo = useCallback(() => {
    const history = historyRef.current;
    if (state.historyIndex > 0) {
      const newIndex = state.historyIndex - 1;
      const previousSettings = history[newIndex];
      
      if (previousSettings) {
        updateState({
          currentFilters: previousSettings.filters,
          textOverlays: previousSettings.textOverlays,
          propOverlays: previousSettings.propOverlays,
          selectedFrame: state.selectedFrame, // Frame would be resolved from ID
          historyIndex: newIndex,
          canUndo: newIndex > 0,
          canRedo: true,
        });
      }
    }
  }, [state.historyIndex, state.selectedFrame, updateState]);

  /**
   * Redo last undone change
   */
  const redo = useCallback(() => {
    const history = historyRef.current;
    if (state.historyIndex < history.length - 1) {
      const newIndex = state.historyIndex + 1;
      const nextSettings = history[newIndex];
      
      if (nextSettings) {
        updateState({
          currentFilters: nextSettings.filters,
          textOverlays: nextSettings.textOverlays,
          propOverlays: nextSettings.propOverlays,
          selectedFrame: state.selectedFrame, // Frame would be resolved from ID
          historyIndex: newIndex,
          canUndo: true,
          canRedo: newIndex < history.length - 1,
        });
      }
    }
  }, [state.historyIndex, state.selectedFrame, updateState]);

  /**
   * Reset all effects
   */
  const resetAllEffects = useCallback(() => {
    updateState({
      currentFilters: photoEffectsService.getDefaultFilterValues(),
      textOverlays: [],
      propOverlays: [],
      selectedFrame: null,
      selectedPreset: 'original',
      error: null,
    });
    saveToHistory();
  }, [updateState, saveToHistory]);

  /**
   * Toggle real-time preview
   */
  const toggleRealTimePreview = useCallback(() => {
    const canHandle = photoEffectsService.canHandleRealTimePreview();
    updateState({
      isRealTimeEnabled: !state.isRealTimeEnabled && canHandle,
    });
  }, [state.isRealTimeEnabled, updateState]);

  /**
   * Adjust preview quality for performance
   */
  const setPreviewQuality = useCallback((quality: number) => {
    const clampedQuality = Math.max(0.1, Math.min(1.0, quality));
    updateState({ previewQuality: clampedQuality });
  }, [updateState]);

  /**
   * Get available filter presets
   */
  const availablePresets = useMemo(() => FILTER_PRESETS, []);

  /**
   * Get performance info
   */
  const performanceInfo = useMemo(() => ({
    canHandleRealTime: photoEffectsService.canHandleRealTimePreview(),
    recommendedQuality: photoEffectsService.getRecommendedPreviewQuality(),
    currentQuality: state.previewQuality,
    isRealTimeEnabled: state.isRealTimeEnabled,
  }), [state.previewQuality, state.isRealTimeEnabled]);

  // Cleanup on unmount
  useEffect(() => {
    return () => {
      if (animationFrameRef.current) {
        cancelAnimationFrame(animationFrameRef.current);
      }
      photoEffectsService.cleanup();
    };
  }, []);

  return {
    // Refs
    previewCanvasRef,
    outputCanvasRef,
    
    // State
    ...state,
    
    // Filter management
    applyFilterPreset,
    updateFilter,
    updateFilters,
    availablePresets,
    
    // Text overlays
    addTextOverlay,
    updateTextOverlay,
    removeTextOverlay,
    
    // Prop overlays
    addPropOverlay,
    updatePropOverlay,
    removePropOverlay,
    
    // Frame management
    setSelectedFrame,
    
    // Preview and processing
    applyRealTimePreview,
    applyAllEffects,
    exportImage,
    
    // History management
    undo,
    redo,
    resetAllEffects,
    
    // Settings
    toggleRealTimePreview,
    setPreviewQuality,
    performanceInfo,
    
    // Utilities
    getCurrentSettings,
    saveToHistory,
  };
};