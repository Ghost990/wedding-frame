/**
 * FilterPreview Component - Real-time filter preview with performance optimization
 * Provides live preview of photo effects with mobile-optimized performance
 */

import React, { useRef, useEffect, useCallback, useState, useMemo } from 'react';
import { FilterValues, photoEffectsService } from '../services/effects';

interface FilterPreviewProps {
  videoSource: HTMLVideoElement | null;
  imageSource: HTMLImageElement | null;
  filters: FilterValues;
  enabled: boolean;
  quality?: number; // 0.1 to 1.0 for performance tuning
  className?: string;
  width?: number;
  height?: number;
  onCanvasReady?: (canvas: HTMLCanvasElement) => void;
  onError?: (error: string) => void;
  style?: React.CSSProperties;
  showPerformanceInfo?: boolean;
  adaptiveQuality?: boolean; // Automatically adjust quality based on performance
}

interface PerformanceMetrics {
  fps: number;
  averageRenderTime: number;
  droppedFrames: number;
  totalFrames: number;
  currentQuality: number;
  isOptimized: boolean;
}

const FilterPreview: React.FC<FilterPreviewProps> = ({
  videoSource,
  imageSource,
  filters,
  enabled = true,
  quality = 0.8,
  className = '',
  width,
  height,
  onCanvasReady,
  onError,
  style,
  showPerformanceInfo = false,
  adaptiveQuality = true,
}) => {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const animationFrameRef = useRef<number>();
  const lastFrameTimeRef = useRef<number>(0);
  const performanceRef = useRef<PerformanceMetrics>({
    fps: 0,
    averageRenderTime: 0,
    droppedFrames: 0,
    totalFrames: 0,
    currentQuality: quality,
    isOptimized: false,
  });
  const frameTimesRef = useRef<number[]>([]);
  const renderTimesRef = useRef<number[]>([]);

  const [performanceMetrics, setPerformanceMetrics] = useState<PerformanceMetrics>(performanceRef.current);
  const [isRendering, setIsRendering] = useState(false);
  const [currentQuality, setCurrentQuality] = useState(quality);

  // Determine source dimensions
  const sourceDimensions = useMemo(() => {
    if (videoSource && videoSource.videoWidth > 0) {
      return { width: videoSource.videoWidth, height: videoSource.videoHeight };
    }
    if (imageSource) {
      return { width: imageSource.width, height: imageSource.height };
    }
    return { width: 1280, height: 720 };
  }, [videoSource, imageSource]);

  // Calculate canvas dimensions
  const canvasDimensions = useMemo(() => {
    const sourceWidth = sourceDimensions.width;
    const sourceHeight = sourceDimensions.height;
    
    if (width && height) {
      return { width, height };
    }
    
    if (width) {
      const aspectRatio = sourceWidth / sourceHeight;
      return { width, height: Math.round(width / aspectRatio) };
    }
    
    if (height) {
      const aspectRatio = sourceWidth / sourceHeight;
      return { width: Math.round(height * aspectRatio), height };
    }
    
    // Default to source dimensions scaled by quality
    return {
      width: Math.round(sourceWidth * currentQuality),
      height: Math.round(sourceHeight * currentQuality),
    };
  }, [sourceDimensions, width, height, currentQuality]);

  // Update performance metrics
  const updatePerformanceMetrics = useCallback(() => {
    const metrics = performanceRef.current;
    
    // Calculate FPS from recent frame times
    if (frameTimesRef.current.length > 1) {
      const recentTimes = frameTimesRef.current.slice(-10);
      const intervals = recentTimes.slice(1).map((time, i) => time - recentTimes[i]);
      const avgInterval = intervals.reduce((sum, interval) => sum + interval, 0) / intervals.length;
      metrics.fps = Math.round(1000 / avgInterval);
    }
    
    // Calculate average render time
    if (renderTimesRef.current.length > 0) {
      const recentRenderTimes = renderTimesRef.current.slice(-10);
      metrics.averageRenderTime = recentRenderTimes.reduce((sum, time) => sum + time, 0) / recentRenderTimes.length;
    }
    
    setPerformanceMetrics({ ...metrics });
  }, []);

  // Adaptive quality adjustment based on performance
  const adjustQualityForPerformance = useCallback(() => {
    if (!adaptiveQuality) return;
    
    const metrics = performanceRef.current;
    const targetFPS = 24; // Minimum acceptable FPS
    const maxRenderTime = 16; // 60 FPS = 16.67ms per frame
    
    let newQuality = currentQuality;
    
    // Decrease quality if performance is poor
    if (metrics.fps < targetFPS || metrics.averageRenderTime > maxRenderTime) {
      newQuality = Math.max(0.2, currentQuality - 0.1);
      metrics.isOptimized = true;
    }
    // Increase quality if performance is good
    else if (metrics.fps > targetFPS + 10 && metrics.averageRenderTime < maxRenderTime * 0.7) {
      newQuality = Math.min(quality, currentQuality + 0.1);
      metrics.isOptimized = currentQuality < quality;
    }
    
    if (newQuality !== currentQuality) {
      setCurrentQuality(newQuality);
      metrics.currentQuality = newQuality;
    }
  }, [adaptiveQuality, currentQuality, quality]);

  // Apply filters to canvas
  const applyFiltersToCanvas = useCallback(async (
    source: HTMLVideoElement | HTMLImageElement,
    targetCanvas: HTMLCanvasElement
  ): Promise<void> => {
    const startTime = performance.now();
    
    try {
      setIsRendering(true);
      
      if (videoSource) {
        await photoEffectsService.applyRealTimePreview(
          source as HTMLVideoElement,
          filters,
          targetCanvas,
          currentQuality
        );
      } else {
        await photoEffectsService.applyFilters(
          source,
          filters,
          targetCanvas
        );
      }
      
      const renderTime = performance.now() - startTime;
      renderTimesRef.current.push(renderTime);
      
      // Keep only recent render times for performance calculation
      if (renderTimesRef.current.length > 30) {
        renderTimesRef.current = renderTimesRef.current.slice(-20);
      }
      
      performanceRef.current.totalFrames++;
    } catch (error) {
      console.error('Filter application error:', error);
      performanceRef.current.droppedFrames++;
      onError?.(error instanceof Error ? error.message : 'Filter application failed');
    } finally {
      setIsRendering(false);
    }
  }, [videoSource, filters, currentQuality, onError]);

  // Animation loop for video preview
  const animationLoop = useCallback(async () => {
    if (!enabled || !canvasRef.current) return;

    const canvas = canvasRef.current;
    const now = performance.now();
    
    // Record frame time for FPS calculation
    if (lastFrameTimeRef.current > 0) {
      frameTimesRef.current.push(now);
      if (frameTimesRef.current.length > 60) {
        frameTimesRef.current = frameTimesRef.current.slice(-30);
      }
    }
    lastFrameTimeRef.current = now;

    // Apply filters if we have a source
    const source = videoSource || imageSource;
    if (source) {
      // For video, check if it's ready and playing
      if (videoSource && (videoSource.paused || videoSource.videoWidth === 0)) {
        // Skip this frame but continue the loop
        animationFrameRef.current = requestAnimationFrame(animationLoop);
        return;
      }

      await applyFiltersToCanvas(source, canvas);
    }

    // Update performance metrics periodically
    if (performanceRef.current.totalFrames % 10 === 0) {
      updatePerformanceMetrics();
      adjustQualityForPerformance();
    }

    // Continue animation loop for video
    if (videoSource && enabled) {
      animationFrameRef.current = requestAnimationFrame(animationLoop);
    }
  }, [enabled, videoSource, imageSource, applyFiltersToCanvas, updatePerformanceMetrics, adjustQualityForPerformance]);

  // Start/stop animation loop
  useEffect(() => {
    if (enabled && videoSource) {
      // Start animation loop for video
      animationFrameRef.current = requestAnimationFrame(animationLoop);
    } else if (enabled && imageSource && canvasRef.current) {
      // Single render for image
      applyFiltersToCanvas(imageSource, canvasRef.current);
    }

    return () => {
      if (animationFrameRef.current) {
        cancelAnimationFrame(animationFrameRef.current);
      }
    };
  }, [enabled, videoSource, imageSource, animationLoop, applyFiltersToCanvas]);

  // Update canvas dimensions
  useEffect(() => {
    if (canvasRef.current) {
      const canvas = canvasRef.current;
      canvas.width = canvasDimensions.width;
      canvas.height = canvasDimensions.height;
      
      // Notify parent component
      onCanvasReady?.(canvas);
    }
  }, [canvasDimensions, onCanvasReady]);

  // Handle filter changes for static images
  useEffect(() => {
    if (!videoSource && imageSource && canvasRef.current && enabled) {
      applyFiltersToCanvas(imageSource, canvasRef.current);
    }
  }, [filters, imageSource, videoSource, enabled, applyFiltersToCanvas]);

  // Reset performance metrics when source changes
  useEffect(() => {
    performanceRef.current = {
      fps: 0,
      averageRenderTime: 0,
      droppedFrames: 0,
      totalFrames: 0,
      currentQuality: currentQuality,
      isOptimized: false,
    };
    frameTimesRef.current = [];
    renderTimesRef.current = [];
  }, [videoSource, imageSource, currentQuality]);

  // Performance info component
  const PerformanceInfo: React.FC = () => {
    if (!showPerformanceInfo) return null;

    return (
      <div className="absolute top-2 right-2 bg-black bg-opacity-70 text-white text-xs p-2 rounded pointer-events-none">
        <div className="space-y-1">
          <div>FPS: {performanceMetrics.fps}</div>
          <div>Render: {performanceMetrics.averageRenderTime.toFixed(1)}ms</div>
          <div>Quality: {(performanceMetrics.currentQuality * 100).toFixed(0)}%</div>
          <div>Frames: {performanceMetrics.totalFrames}</div>
          {performanceMetrics.droppedFrames > 0 && (
            <div className="text-yellow-300">Dropped: {performanceMetrics.droppedFrames}</div>
          )}
          {performanceMetrics.isOptimized && (
            <div className="text-blue-300">Auto-optimized</div>
          )}
        </div>
      </div>
    );
  };

  return (
    <div className={`relative ${className}`} style={style}>
      <canvas
        ref={canvasRef}
        className="max-w-full h-auto"
        style={{
          display: enabled ? 'block' : 'none',
          imageRendering: currentQuality < 0.8 ? 'pixelated' : 'auto',
        }}
      />
      
      {/* Loading indicator */}
      {isRendering && enabled && (
        <div className="absolute inset-0 flex items-center justify-center bg-black bg-opacity-20 pointer-events-none">
          <div className="bg-white rounded-lg p-2 shadow-lg">
            <div className="flex items-center space-x-2">
              <div className="animate-spin rounded-full h-4 w-4 border-2 border-gray-300 border-t-wedding-gold"></div>
              <span className="text-sm text-gray-700">Processing...</span>
            </div>
          </div>
        </div>
      )}

      {/* Performance info overlay */}
      <PerformanceInfo />

      {/* Quality indicator */}
      {currentQuality < quality && enabled && (
        <div className="absolute bottom-2 left-2 bg-yellow-500 text-white text-xs px-2 py-1 rounded pointer-events-none">
          Quality optimized: {(currentQuality * 100).toFixed(0)}%
        </div>
      )}

      {/* No source indicator */}
      {!videoSource && !imageSource && enabled && (
        <div className="absolute inset-0 flex items-center justify-center bg-gray-100 border-2 border-dashed border-gray-300 rounded">
          <div className="text-center text-gray-500">
            <svg className="w-12 h-12 mx-auto mb-2" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 16l4.586-4.586a2 2 0 012.828 0L16 16m-2-2l1.586-1.586a2 2 0 012.828 0L20 14m-6-6h.01M6 20h12a2 2 0 002-2V6a2 2 0 00-2-2H6a2 2 0 00-2 2v12a2 2 0 002 2z" />
            </svg>
            <p>No image or video source</p>
          </div>
        </div>
      )}

      {/* Disabled overlay */}
      {!enabled && (
        <div className="absolute inset-0 bg-gray-500 bg-opacity-50 flex items-center justify-center rounded">
          <div className="bg-white rounded-lg p-3 shadow-lg">
            <div className="flex items-center space-x-2 text-gray-700">
              <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M18.364 18.364A9 9 0 005.636 5.636m12.728 12.728L5.636 5.636m12.728 12.728L18.364 5.636M5.636 18.364l12.728-12.728" />
              </svg>
              <span className="font-medium">Preview disabled</span>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default FilterPreview;