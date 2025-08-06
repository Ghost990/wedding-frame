import { useEffect, useRef, useCallback, useState } from 'react';

interface PerformanceMetrics {
  fps: number;
  memoryUsage?: number;
  renderTime: number;
  componentRenderCount: number;
  lastRenderTimestamp: number;
}

interface PerformanceOptions {
  sampleSize?: number;
  enableMemoryMonitoring?: boolean;
  enableFPSMonitoring?: boolean;
  enableRenderTimeMonitoring?: boolean;
  onPerformanceUpdate?: (metrics: PerformanceMetrics) => void;
  warningThresholds?: {
    lowFPS?: number;
    highRenderTime?: number;
    highMemoryUsage?: number;
  };
}

export const usePerformanceMonitor = (options: PerformanceOptions = {}) => {
  const {
    sampleSize = 60,
    enableMemoryMonitoring = true,
    enableFPSMonitoring = true,
    enableRenderTimeMonitoring = true,
    onPerformanceUpdate,
    warningThresholds = {
      lowFPS: 30,
      highRenderTime: 16.67, // 60fps = 16.67ms per frame
      highMemoryUsage: 50 * 1024 * 1024 // 50MB
    }
  } = options;

  const [metrics, setMetrics] = useState<PerformanceMetrics>({
    fps: 60,
    renderTime: 0,
    componentRenderCount: 0,
    lastRenderTimestamp: performance.now()
  });

  const frameTimeRef = useRef<number[]>([]);
  const renderTimeRef = useRef<number[]>([]);
  const renderCountRef = useRef(0);
  const lastFrameTimeRef = useRef(performance.now());
  const animationFrameRef = useRef<number>();
  const renderStartTimeRef = useRef<number>();

  // FPS monitoring
  const measureFPS = useCallback(() => {
    if (!enableFPSMonitoring) return;

    const now = performance.now();
    const deltaTime = now - lastFrameTimeRef.current;
    
    frameTimeRef.current.push(deltaTime);
    if (frameTimeRef.current.length > sampleSize) {
      frameTimeRef.current.shift();
    }
    
    lastFrameTimeRef.current = now;
    
    // Calculate average FPS
    if (frameTimeRef.current.length > 0) {
      const averageFrameTime = frameTimeRef.current.reduce((a, b) => a + b, 0) / frameTimeRef.current.length;
      const fps = 1000 / averageFrameTime;
      
      setMetrics(prev => ({ ...prev, fps }));
    }
    
    animationFrameRef.current = requestAnimationFrame(measureFPS);
  }, [enableFPSMonitoring, sampleSize]);

  // Memory monitoring
  const measureMemory = useCallback((): number | undefined => {
    if (!enableMemoryMonitoring) return undefined;
    
    if ('memory' in performance && (performance as any).memory) {
      return (performance as any).memory.usedJSHeapSize;
    }
    
    return undefined;
  }, [enableMemoryMonitoring]);

  // Render time tracking
  const startRenderMeasurement = useCallback(() => {
    if (!enableRenderTimeMonitoring) return;
    renderStartTimeRef.current = performance.now();
  }, [enableRenderTimeMonitoring]);

  const endRenderMeasurement = useCallback(() => {
    if (!enableRenderTimeMonitoring || !renderStartTimeRef.current) return;
    
    const renderTime = performance.now() - renderStartTimeRef.current;
    renderTimeRef.current.push(renderTime);
    
    if (renderTimeRef.current.length > sampleSize) {
      renderTimeRef.current.shift();
    }
    
    const averageRenderTime = renderTimeRef.current.reduce((a, b) => a + b, 0) / renderTimeRef.current.length;
    renderCountRef.current++;
    
    setMetrics(prev => ({
      ...prev,
      renderTime: averageRenderTime,
      componentRenderCount: renderCountRef.current,
      lastRenderTimestamp: performance.now()
    }));
    
    renderStartTimeRef.current = undefined;
  }, [enableRenderTimeMonitoring, sampleSize]);

  // Performance analysis
  const analyzePerformance = useCallback((currentMetrics: PerformanceMetrics) => {
    const warnings: string[] = [];
    
    if (warningThresholds.lowFPS && currentMetrics.fps < warningThresholds.lowFPS) {
      warnings.push(`Low FPS detected: ${currentMetrics.fps.toFixed(1)} fps`);
    }
    
    if (warningThresholds.highRenderTime && currentMetrics.renderTime > warningThresholds.highRenderTime) {
      warnings.push(`High render time: ${currentMetrics.renderTime.toFixed(2)}ms`);
    }
    
    if (warningThresholds.highMemoryUsage && currentMetrics.memoryUsage && 
        currentMetrics.memoryUsage > warningThresholds.highMemoryUsage) {
      warnings.push(`High memory usage: ${(currentMetrics.memoryUsage / 1024 / 1024).toFixed(1)}MB`);
    }
    
    return warnings;
  }, [warningThresholds]);

  // Update metrics and check for warnings
  useEffect(() => {
    const updatedMetrics = {
      ...metrics,
      memoryUsage: measureMemory()
    };
    
    const warnings = analyzePerformance(updatedMetrics);
    if (warnings.length > 0) {
      console.warn('Performance warnings:', warnings);
    }
    
    onPerformanceUpdate?.(updatedMetrics);
  }, [metrics, measureMemory, analyzePerformance, onPerformanceUpdate]);

  // Start FPS monitoring
  useEffect(() => {
    if (enableFPSMonitoring) {
      animationFrameRef.current = requestAnimationFrame(measureFPS);
    }
    
    return () => {
      if (animationFrameRef.current) {
        cancelAnimationFrame(animationFrameRef.current);
      }
    };
  }, [enableFPSMonitoring, measureFPS]);

  // Performance reporting
  const getPerformanceReport = useCallback(() => {
    return {
      ...metrics,
      memoryUsage: measureMemory(),
      warnings: analyzePerformance(metrics),
      recommendations: generateRecommendations(metrics)
    };
  }, [metrics, measureMemory, analyzePerformance]);

  const generateRecommendations = useCallback((currentMetrics: PerformanceMetrics) => {
    const recommendations: string[] = [];
    
    if (currentMetrics.fps < 30) {
      recommendations.push('Consider reducing the complexity of animations or visual effects');
      recommendations.push('Use React.memo() to prevent unnecessary re-renders');
      recommendations.push('Implement virtual scrolling for large lists');
    }
    
    if (currentMetrics.renderTime > 16.67) {
      recommendations.push('Optimize component rendering by using useMemo and useCallback');
      recommendations.push('Consider code splitting to reduce bundle size');
      recommendations.push('Move expensive calculations to web workers');
    }
    
    if (currentMetrics.memoryUsage && currentMetrics.memoryUsage > 50 * 1024 * 1024) {
      recommendations.push('Check for memory leaks in event listeners and timers');
      recommendations.push('Consider lazy loading of large images or components');
      recommendations.push('Implement proper cleanup in useEffect hooks');
    }
    
    return recommendations;
  }, []);

  // Reset performance counters
  const resetMetrics = useCallback(() => {
    frameTimeRef.current = [];
    renderTimeRef.current = [];
    renderCountRef.current = 0;
    setMetrics({
      fps: 60,
      renderTime: 0,
      componentRenderCount: 0,
      lastRenderTimestamp: performance.now()
    });
  }, []);

  return {
    metrics,
    startRenderMeasurement,
    endRenderMeasurement,
    getPerformanceReport,
    resetMetrics,
    measureMemory
  };
};

// Hook for component render tracking
export const useRenderTracker = (componentName: string) => {
  const renderCountRef = useRef(0);
  const lastRenderTimeRef = useRef(performance.now());
  
  useEffect(() => {
    renderCountRef.current++;
    const now = performance.now();
    const timeSinceLastRender = now - lastRenderTimeRef.current;
    lastRenderTimeRef.current = now;
    
    if (process.env.NODE_ENV === 'development') {
      console.log(`${componentName} rendered ${renderCountRef.current} times. Time since last render: ${timeSinceLastRender.toFixed(2)}ms`);
    }
  });
  
  return {
    renderCount: renderCountRef.current,
    lastRenderTime: lastRenderTimeRef.current
  };
};

// Hook for measuring async operations
export const useAsyncOperationTracker = () => {
  const [operations, setOperations] = useState<Map<string, number>>(new Map());
  
  const startOperation = useCallback((operationName: string) => {
    const startTime = performance.now();
    setOperations(prev => new Map(prev).set(operationName, startTime));
    return startTime;
  }, []);
  
  const endOperation = useCallback((operationName: string) => {
    const endTime = performance.now();
    const startTime = operations.get(operationName);
    
    if (startTime) {
      const duration = endTime - startTime;
      console.log(`Operation "${operationName}" completed in ${duration.toFixed(2)}ms`);
      
      setOperations(prev => {
        const newMap = new Map(prev);
        newMap.delete(operationName);
        return newMap;
      });
      
      return duration;
    }
    
    return 0;
  }, [operations]);
  
  return {
    startOperation,
    endOperation,
    activeOperations: Array.from(operations.keys())
  };
};

// Hook for bundle size analysis
export const useBundleAnalyzer = () => {
  const [bundleInfo, setBundleInfo] = useState<{
    estimatedSize: number;
    loadTime: number;
    chunkCount: number;
  }>({ estimatedSize: 0, loadTime: 0, chunkCount: 0 });
  
  useEffect(() => {
    // Estimate bundle size based on performance navigation timing
    if ('navigation' in performance && performance.navigation) {
      const loadTime = performance.timing.loadEventEnd - performance.timing.navigationStart;
      
      // Estimate size based on load time (rough approximation)
      const estimatedSize = loadTime * 100; // Very rough estimate
      
      setBundleInfo(prev => ({
        ...prev,
        loadTime,
        estimatedSize
      }));
    }
    
    // Count script tags as proxy for chunks
    const scriptTags = document.querySelectorAll('script[src]');
    setBundleInfo(prev => ({
      ...prev,
      chunkCount: scriptTags.length
    }));
  }, []);
  
  return bundleInfo;
};

export default usePerformanceMonitor;