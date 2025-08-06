/**
 * Mobile and touch utilities for camera capture
 */

import type { DeviceCapabilities, TouchGesture } from '../types';

/**
 * Detect device capabilities and type
 */
export function getDeviceCapabilities(): DeviceCapabilities {
  const userAgent = navigator.userAgent.toLowerCase();
  const screenWidth = window.screen.width;
  const screenHeight = window.screen.height;
  
  // Mobile detection patterns
  const mobilePatterns = [
    /android/i,
    /webos/i,
    /iphone/i,
    /ipod/i,
    /blackberry/i,
    /iemobile/i,
    /opera mini/i
  ];
  
  const tabletPatterns = [
    /ipad/i,
    /android(?!.*mobile)/i,
    /tablet/i
  ];
  
  const isMobile = mobilePatterns.some(pattern => pattern.test(userAgent));
  const isTablet = tabletPatterns.some(pattern => pattern.test(userAgent));
  const isDesktop = !isMobile && !isTablet;
  
  return {
    isMobile,
    isTablet,
    isDesktop,
    touchSupported: 'ontouchstart' in window || navigator.maxTouchPoints > 0,
    orientationSupported: 'orientation' in window,
    userAgent: navigator.userAgent,
    screenSize: {
      width: screenWidth,
      height: screenHeight,
    },
  };
}

/**
 * Get optimal camera resolution for device
 */
export function getOptimalResolution(deviceCapabilities: DeviceCapabilities): { width: number; height: number } {
  const { isMobile, screenSize } = deviceCapabilities;
  
  if (isMobile) {
    // Mobile devices - balance quality with performance
    const maxScreenDimension = Math.max(screenSize.width, screenSize.height);
    
    if (maxScreenDimension >= 1920) {
      // High-end mobile devices
      return { width: 1920, height: 1080 };
    } else if (maxScreenDimension >= 1280) {
      // Mid-range mobile devices
      return { width: 1280, height: 720 };
    } else {
      // Lower-end mobile devices
      return { width: 854, height: 480 };
    }
  } else {
    // Desktop/tablet - use high quality
    return { width: 1920, height: 1080 };
  }
}

/**
 * Touch gesture handler
 */
export class TouchGestureHandler {
  private touchStart: { x: number; y: number; time: number } | null = null;
  private touchTimeout: NodeJS.Timeout | null = null;
  private doubleTapTimeout: NodeJS.Timeout | null = null;
  private lastTapTime: number = 0;

  constructor(
    private element: HTMLElement,
    private callbacks: {
      onTap?: (gesture: TouchGesture) => void;
      onDoubleTap?: (gesture: TouchGesture) => void;
      onLongPress?: (gesture: TouchGesture) => void;
      onSwipe?: (gesture: TouchGesture) => void;
    }
  ) {
    this.bindEvents();
  }

  private bindEvents(): void {
    this.element.addEventListener('touchstart', this.handleTouchStart.bind(this), { passive: false });
    this.element.addEventListener('touchend', this.handleTouchEnd.bind(this), { passive: false });
    this.element.addEventListener('touchcancel', this.handleTouchCancel.bind(this));
  }

  private handleTouchStart(event: TouchEvent): void {
    if (event.touches.length === 1) {
      const touch = event.touches[0];
      this.touchStart = {
        x: touch.clientX,
        y: touch.clientY,
        time: Date.now(),
      };

      // Set up long press detection
      this.touchTimeout = setTimeout(() => {
        if (this.touchStart && this.callbacks.onLongPress) {
          const gesture: TouchGesture = {
            type: 'long-press',
            startTime: this.touchStart.time,
            endTime: Date.now(),
            startPosition: { x: this.touchStart.x, y: this.touchStart.y },
          };
          this.callbacks.onLongPress(gesture);
        }
      }, 500); // 500ms for long press
    }
  }

  private handleTouchEnd(event: TouchEvent): void {
    if (this.touchTimeout) {
      clearTimeout(this.touchTimeout);
      this.touchTimeout = null;
    }

    if (!this.touchStart || event.changedTouches.length === 0) return;

    const touch = event.changedTouches[0];
    const endTime = Date.now();
    const endPosition = { x: touch.clientX, y: touch.clientY };
    
    const deltaX = endPosition.x - this.touchStart.x;
    const deltaY = endPosition.y - this.touchStart.y;
    const distance = Math.sqrt(deltaX * deltaX + deltaY * deltaY);
    const duration = endTime - this.touchStart.time;

    // Check for swipe
    if (distance > 50 && duration < 300) {
      if (this.callbacks.onSwipe) {
        const gesture: TouchGesture = {
          type: 'swipe',
          startTime: this.touchStart.time,
          endTime,
          startPosition: { x: this.touchStart.x, y: this.touchStart.y },
          endPosition,
        };
        this.callbacks.onSwipe(gesture);
      }
    } 
    // Check for tap (including double tap)
    else if (distance < 20 && duration < 300) {
      const now = Date.now();
      
      // Check for double tap
      if (now - this.lastTapTime < 300) {
        if (this.doubleTapTimeout) {
          clearTimeout(this.doubleTapTimeout);
          this.doubleTapTimeout = null;
        }
        
        if (this.callbacks.onDoubleTap) {
          const gesture: TouchGesture = {
            type: 'double-tap',
            startTime: this.touchStart.time,
            endTime,
            startPosition: { x: this.touchStart.x, y: this.touchStart.y },
            endPosition,
          };
          this.callbacks.onDoubleTap(gesture);
        }
      } else {
        // Single tap with delay to check for double tap
        this.doubleTapTimeout = setTimeout(() => {
          if (this.callbacks.onTap) {
            const gesture: TouchGesture = {
              type: 'tap',
              startTime: this.touchStart!.time,
              endTime,
              startPosition: { x: this.touchStart!.x, y: this.touchStart!.y },
              endPosition,
            };
            this.callbacks.onTap(gesture);
          }
        }, 300);
      }
      
      this.lastTapTime = now;
    }

    this.touchStart = null;
  }

  private handleTouchCancel(): void {
    if (this.touchTimeout) {
      clearTimeout(this.touchTimeout);
      this.touchTimeout = null;
    }
    
    if (this.doubleTapTimeout) {
      clearTimeout(this.doubleTapTimeout);
      this.doubleTapTimeout = null;
    }
    
    this.touchStart = null;
  }

  public destroy(): void {
    if (this.touchTimeout) {
      clearTimeout(this.touchTimeout);
    }
    
    if (this.doubleTapTimeout) {
      clearTimeout(this.doubleTapTimeout);
    }
    
    this.element.removeEventListener('touchstart', this.handleTouchStart.bind(this));
    this.element.removeEventListener('touchend', this.handleTouchEnd.bind(this));
    this.element.removeEventListener('touchcancel', this.handleTouchCancel.bind(this));
  }
}

/**
 * Prevent zoom on double tap for camera elements
 */
export function preventZoom(element: HTMLElement): void {
  let lastTouchEnd = 0;
  
  element.addEventListener('touchend', function (event) {
    const now = Date.now();
    if (now - lastTouchEnd <= 300) {
      event.preventDefault();
    }
    lastTouchEnd = now;
  }, false);
}

/**
 * Lock screen orientation (if supported)
 */
export async function lockOrientation(orientation: 'portrait' | 'landscape' = 'portrait'): Promise<boolean> {
  try {
    if ('orientation' in screen && 'lock' in screen.orientation) {
      await screen.orientation.lock(orientation);
      return true;
    }
    return false;
  } catch (error) {
    console.warn('Screen orientation lock not supported or failed:', error);
    return false;
  }
}

/**
 * Get safe area insets for notched devices
 */
export function getSafeAreaInsets(): {
  top: number;
  right: number;
  bottom: number;
  left: number;
} {
  const computedStyle = getComputedStyle(document.documentElement);
  
  return {
    top: parseInt(computedStyle.getPropertyValue('--safe-area-inset-top') || '0', 10),
    right: parseInt(computedStyle.getPropertyValue('--safe-area-inset-right') || '0', 10),
    bottom: parseInt(computedStyle.getPropertyValue('--safe-area-inset-bottom') || '0', 10),
    left: parseInt(computedStyle.getPropertyValue('--safe-area-inset-left') || '0', 10),
  };
}

/**
 * Add haptic feedback (if supported)
 */
export function hapticFeedback(type: 'light' | 'medium' | 'heavy' = 'medium'): void {
  try {
    if ('vibrate' in navigator) {
      const patterns = {
        light: [10],
        medium: [20],
        heavy: [30],
      };
      navigator.vibrate(patterns[type]);
    }
  } catch (error) {
    // Vibration not supported, silently fail
  }
}

/**
 * Optimize for performance on mobile
 */
export function optimizeForMobile(): void {
  // Prevent text selection
  document.body.style.webkitUserSelect = 'none';
  document.body.style.userSelect = 'none';
  
  // Prevent text size adjustment on orientation change
  document.body.style.webkitTextSizeAdjust = '100%';
  document.body.style.textSizeAdjust = '100%';
  
  // Improve scrolling performance
  document.body.style.webkitOverflowScrolling = 'touch';
  
  // Add safe area support
  const meta = document.createElement('meta');
  meta.name = 'viewport';
  meta.content = 'width=device-width, initial-scale=1.0, maximum-scale=1.0, user-scalable=no, viewport-fit=cover';
  
  const existingMeta = document.querySelector('meta[name="viewport"]');
  if (existingMeta) {
    existingMeta.remove();
  }
  
  document.head.appendChild(meta);
}