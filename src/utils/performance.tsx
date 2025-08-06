// Performance optimization utilities for mobile web apps
import React from 'react';

/**
 * Debounce function calls to prevent excessive execution
 */
export const debounce = <T extends (...args: any[]) => any>(
  func: T,
  delay: number
): ((...args: Parameters<T>) => void) => {
  let timeoutId: NodeJS.Timeout;
  
  return (...args: Parameters<T>) => {
    clearTimeout(timeoutId);
    timeoutId = setTimeout(() => func(...args), delay);
  };
};

/**
 * Throttle function calls to limit execution frequency
 */
export const throttle = <T extends (...args: any[]) => any>(
  func: T,
  limit: number
): ((...args: Parameters<T>) => void) => {
  let inThrottle: boolean;
  
  return (...args: Parameters<T>) => {
    if (!inThrottle) {
      func(...args);
      inThrottle = true;
      setTimeout(() => inThrottle = false, limit);
    }
  };
};

/**
 * Request idle callback with fallback for browsers that don't support it
 */
export const requestIdleCallback = (
  callback: (deadline: { timeRemaining: () => number }) => void,
  options: { timeout?: number } = {}
): number => {
  if ('requestIdleCallback' in window) {
    return window.requestIdleCallback(callback, options);
  }
  
  // Fallback for browsers without requestIdleCallback
  return window.setTimeout(() => {
    const start = Date.now();
    callback({
      timeRemaining() {
        return Math.max(0, 50 - (Date.now() - start));
      }
    });
  }, 1) as any;
};

/**
 * Cancel idle callback with fallback
 */
export const cancelIdleCallback = (id: number): void => {
  if ('cancelIdleCallback' in window) {
    window.cancelIdleCallback(id);
  } else {
    clearTimeout(id);
  }
};

/**
 * Measure execution time of a function
 */
export const measurePerformance = <T extends (...args: any[]) => any>(
  name: string,
  func: T
): T => {
  return ((...args: Parameters<T>) => {
    const start = performance.now();
    const result = func(...args);
    const end = performance.now();
    
    console.log(`${name} took ${(end - start).toFixed(2)}ms`);
    return result;
  }) as T;
};

/**
 * Async version of performance measurement
 */
export const measureAsyncPerformance = async <T>(
  name: string,
  asyncFunc: () => Promise<T>
): Promise<T> => {
  const start = performance.now();
  try {
    const result = await asyncFunc();
    const end = performance.now();
    console.log(`${name} took ${(end - start).toFixed(2)}ms`);
    return result;
  } catch (error) {
    const end = performance.now();
    console.log(`${name} failed after ${(end - start).toFixed(2)}ms`);
    throw error;
  }
};

/**
 * Optimize images for different screen densities
 */
export const getOptimizedImageUrl = (
  baseUrl: string,
  options: {
    width?: number;
    height?: number;
    quality?: number;
    format?: 'webp' | 'avif' | 'jpeg' | 'png';
    devicePixelRatio?: number;
  } = {}
): string => {
  const {
    width,
    height,
    quality = 80,
    format = 'webp',
    devicePixelRatio = window.devicePixelRatio || 1
  } = options;
  
  // Apply device pixel ratio to dimensions
  const actualWidth = width ? Math.round(width * devicePixelRatio) : undefined;
  const actualHeight = height ? Math.round(height * devicePixelRatio) : undefined;
  
  // This would integrate with a CDN or image optimization service
  // For now, return the base URL with query parameters
  const params = new URLSearchParams();
  
  if (actualWidth) params.set('w', actualWidth.toString());
  if (actualHeight) params.set('h', actualHeight.toString());
  if (quality !== 80) params.set('q', quality.toString());
  if (format !== 'webp') params.set('f', format);
  
  return params.toString() ? `${baseUrl}?${params.toString()}` : baseUrl;
};

/**
 * Preload critical resources
 */
export const preloadResource = (
  url: string,
  type: 'image' | 'script' | 'style' | 'font' = 'image'
): Promise<void> => {
  return new Promise((resolve, reject) => {
    const link = document.createElement('link');
    link.rel = 'preload';
    link.href = url;
    
    switch (type) {
      case 'image':
        link.as = 'image';
        break;
      case 'script':
        link.as = 'script';
        break;
      case 'style':
        link.as = 'style';
        break;
      case 'font':
        link.as = 'font';
        link.crossOrigin = 'anonymous';
        break;
    }
    
    link.onload = () => resolve();
    link.onerror = reject;
    
    document.head.appendChild(link);
  });
};

/**
 * Lazy load component with intersection observer
 */
export const createLazyComponent = <P extends object>(
  importFunc: () => Promise<{ default: React.ComponentType<P> }>
) => {
  const LazyComponent = React.lazy(importFunc);
  
  return React.forwardRef<any, P>((props, ref) => (
    <React.Suspense fallback={<div className="animate-pulse bg-gray-200 h-32 rounded" />}>
      <LazyComponent {...props} ref={ref} />
    </React.Suspense>
  ));
};

/**
 * Memory management utilities
 */
export const cleanupEventListeners = (
  element: HTMLElement | Window,
  listeners: Array<{ event: string; handler: EventListener; options?: AddEventListenerOptions }>
): void => {
  listeners.forEach(({ event, handler, options }) => {
    element.removeEventListener(event, handler, options);
  });
};

/**
 * Optimize touch events for mobile
 */
export const optimizeTouchEvent = (
  element: HTMLElement,
  eventType: 'touchstart' | 'touchmove' | 'touchend',
  handler: (e: TouchEvent) => void,
  options: {
    passive?: boolean;
    preventDefault?: boolean;
  } = {}
): (() => void) => {
  const { passive = true, preventDefault = false } = options;
  
  const optimizedHandler = (e: TouchEvent) => {
    if (preventDefault) {
      e.preventDefault();
    }
    
    // Only process single touch events to avoid accidental gestures
    if (e.touches.length <= 1 || eventType === 'touchend') {
      handler(e);
    }
  };
  
  element.addEventListener(eventType, optimizedHandler, { passive });
  
  return () => {
    element.removeEventListener(eventType, optimizedHandler);
  };
};

/**
 * Battery-aware performance optimization
 */
export const getBatteryInfo = async (): Promise<{
  level: number;
  charging: boolean;
  dischargingTime: number;
  chargingTime: number;
} | null> => {
  if ('getBattery' in navigator) {
    try {
      const battery = await (navigator as any).getBattery();
      return {
        level: battery.level,
        charging: battery.charging,
        dischargingTime: battery.dischargingTime,
        chargingTime: battery.chargingTime
      };
    } catch {
      return null;
    }
  }
  
  return null;
};

/**
 * Network-aware optimization
 */
export const getConnectionInfo = (): {
  effectiveType: string;
  downlink: number;
  rtt: number;
  saveData: boolean;
} | null => {
  if ('connection' in navigator) {
    const connection = (navigator as any).connection;
    return {
      effectiveType: connection.effectiveType || 'unknown',
      downlink: connection.downlink || 0,
      rtt: connection.rtt || 0,
      saveData: connection.saveData || false
    };
  }
  
  return null;
};

/**
 * Adaptive loading based on device capabilities
 */
export const shouldUseOptimizedMode = (): {
  lowEndDevice: boolean;
  slowConnection: boolean;
  saveDataMode: boolean;
  lowBattery: boolean;
} => {
  const connection = getConnectionInfo();
  
  return {
    lowEndDevice: navigator.hardwareConcurrency <= 2 || 
                   (navigator as any).deviceMemory <= 2,
    slowConnection: connection?.effectiveType === '2g' || 
                   connection?.effectiveType === 'slow-2g',
    saveDataMode: connection?.saveData || false,
    lowBattery: false // Would need battery API implementation
  };
};

/**
 * Chunk array processing to avoid blocking the main thread
 */
export const processArrayInChunks = async <T, R>(
  array: T[],
  processor: (item: T, index: number) => R | Promise<R>,
  chunkSize: number = 100,
  delay: number = 5
): Promise<R[]> => {
  const results: R[] = [];
  
  for (let i = 0; i < array.length; i += chunkSize) {
    const chunk = array.slice(i, i + chunkSize);
    
    // Process chunk
    const chunkResults = await Promise.all(
      chunk.map((item, index) => processor(item, i + index))
    );
    
    results.push(...chunkResults);
    
    // Yield to browser to prevent blocking
    if (i + chunkSize < array.length) {
      await new Promise(resolve => setTimeout(resolve, delay));
    }
  }
  
  return results;
};

/**
 * Service Worker registration for caching
 */
export const registerServiceWorker = async (swUrl: string): Promise<ServiceWorkerRegistration | null> => {
  if ('serviceWorker' in navigator) {
    try {
      const registration = await navigator.serviceWorker.register(swUrl);
      console.log('Service Worker registered successfully');
      return registration;
    } catch (error) {
      console.error('Service Worker registration failed:', error);
      return null;
    }
  }
  
  return null;
};

/**
 * Critical resource hints
 */
export const addResourceHints = (hints: Array<{
  url: string;
  rel: 'preload' | 'prefetch' | 'preconnect' | 'dns-prefetch';
  as?: string;
  crossorigin?: string;
}>): void => {
  hints.forEach(hint => {
    const link = document.createElement('link');
    link.rel = hint.rel;
    link.href = hint.url;
    
    if (hint.as) link.setAttribute('as', hint.as);
    if (hint.crossorigin) link.crossOrigin = hint.crossorigin;
    
    document.head.appendChild(link);
  });
};