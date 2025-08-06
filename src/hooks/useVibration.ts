import { useCallback, useRef } from 'react';

interface VibrationPattern {
  light: number[];
  medium: number[];
  heavy: number[];
  success: number[];
  error: number[];
  warning: number[];
  notification: number[];
  tap: number[];
  doubleTap: number[];
  longPress: number[];
  swipe: number[];
  capture: number[];
}

interface VibrationOptions {
  enabled?: boolean;
  respectSystemSettings?: boolean;
  fallbackToAudio?: boolean;
}

const VIBRATION_PATTERNS: VibrationPattern = {
  // Basic haptic patterns (in milliseconds)
  light: [10],
  medium: [20],
  heavy: [50],
  
  // Interaction patterns
  tap: [10],
  doubleTap: [10, 50, 10],
  longPress: [20, 100, 20],
  swipe: [15],
  
  // UI feedback patterns
  success: [10, 100, 10, 100, 10],
  error: [50, 100, 50, 100, 50],
  warning: [20, 50, 20],
  notification: [20, 200, 20, 200, 20],
  
  // Camera specific
  capture: [30, 50, 30]
};

export const useVibration = (options: VibrationOptions = {}) => {
  const {
    enabled = true,
    respectSystemSettings = true,
    fallbackToAudio = false
  } = options;

  const lastVibrationRef = useRef<number>(0);
  const audioContextRef = useRef<AudioContext | null>(null);

  // Check if vibration is supported
  const isSupported = useCallback((): boolean => {
    return 'vibrate' in navigator;
  }, []);

  // Check if vibration is enabled in system settings
  const isEnabledInSystem = useCallback((): Promise<boolean> => {
    if (!respectSystemSettings) return Promise.resolve(true);
    
    // Try to detect if vibration is disabled
    // This is a best-effort approach as there's no direct API
    return new Promise((resolve) => {
      if (!isSupported()) {
        resolve(false);
        return;
      }

      // Some browsers/devices may not vibrate if disabled in system settings
      // We can't directly detect this, so we assume it's enabled
      resolve(true);
    });
  }, [respectSystemSettings, isSupported]);

  // Create audio feedback as fallback
  const createAudioFeedback = useCallback((frequency: number = 800, duration: number = 100) => {
    if (!fallbackToAudio) return;

    try {
      if (!audioContextRef.current) {
        audioContextRef.current = new (window.AudioContext || (window as any).webkitAudioContext)();
      }

      const context = audioContextRef.current;
      const oscillator = context.createOscillator();
      const gainNode = context.createGain();

      oscillator.connect(gainNode);
      gainNode.connect(context.destination);

      oscillator.frequency.setValueAtTime(frequency, context.currentTime);
      oscillator.type = 'sine';

      gainNode.gain.setValueAtTime(0, context.currentTime);
      gainNode.gain.linearRampToValueAtTime(0.1, context.currentTime + 0.01);
      gainNode.gain.exponentialRampToValueAtTime(0.001, context.currentTime + duration / 1000);

      oscillator.start(context.currentTime);
      oscillator.stop(context.currentTime + duration / 1000);
    } catch (error) {
      console.warn('Audio feedback failed:', error);
    }
  }, [fallbackToAudio]);

  // Throttle vibrations to prevent spam
  const throttleVibration = useCallback((minInterval: number = 50): boolean => {
    const now = Date.now();
    if (now - lastVibrationRef.current < minInterval) {
      return false;
    }
    lastVibrationRef.current = now;
    return true;
  }, []);

  // Main vibration function
  const vibrate = useCallback(async (
    pattern: number | number[], 
    options: { throttle?: number; fallback?: boolean } = {}
  ): Promise<boolean> => {
    if (!enabled) return false;

    const { throttle = 50, fallback = fallbackToAudio } = options;

    // Throttle if requested
    if (throttle > 0 && !throttleVibration(throttle)) {
      return false;
    }

    try {
      // Check system settings
      const systemEnabled = await isEnabledInSystem();
      if (!systemEnabled) {
        if (fallback) {
          const duration = Array.isArray(pattern) ? pattern[0] || 100 : pattern;
          createAudioFeedback(800, duration);
        }
        return false;
      }

      // Attempt vibration
      if (isSupported()) {
        const success = navigator.vibrate(pattern);
        
        // Fallback to audio if vibration failed
        if (!success && fallback) {
          const duration = Array.isArray(pattern) ? pattern[0] || 100 : pattern;
          createAudioFeedback(800, duration);
        }
        
        return success;
      }

      // Fallback to audio if vibration not supported
      if (fallback) {
        const duration = Array.isArray(pattern) ? pattern[0] || 100 : pattern;
        createAudioFeedback(800, duration);
      }

      return false;
    } catch (error) {
      console.warn('Vibration failed:', error);
      
      // Fallback to audio on error
      if (fallback) {
        const duration = Array.isArray(pattern) ? pattern[0] || 100 : pattern;
        createAudioFeedback(800, duration);
      }
      
      return false;
    }
  }, [enabled, isEnabledInSystem, isSupported, throttleVibration, createAudioFeedback, fallbackToAudio]);

  // Stop all vibrations
  const stop = useCallback((): void => {
    if (isSupported()) {
      navigator.vibrate(0);
    }
  }, [isSupported]);

  // Predefined vibration methods
  const light = useCallback(() => vibrate(VIBRATION_PATTERNS.light), [vibrate]);
  const medium = useCallback(() => vibrate(VIBRATION_PATTERNS.medium), [vibrate]);
  const heavy = useCallback(() => vibrate(VIBRATION_PATTERNS.heavy), [vibrate]);
  
  const tap = useCallback(() => vibrate(VIBRATION_PATTERNS.tap, { throttle: 100 }), [vibrate]);
  const doubleTap = useCallback(() => vibrate(VIBRATION_PATTERNS.doubleTap), [vibrate]);
  const longPress = useCallback(() => vibrate(VIBRATION_PATTERNS.longPress), [vibrate]);
  const swipe = useCallback(() => vibrate(VIBRATION_PATTERNS.swipe, { throttle: 150 }), [vibrate]);
  
  const success = useCallback(() => vibrate(VIBRATION_PATTERNS.success), [vibrate]);
  const error = useCallback(() => vibrate(VIBRATION_PATTERNS.error), [vibrate]);
  const warning = useCallback(() => vibrate(VIBRATION_PATTERNS.warning), [vibrate]);
  const notification = useCallback(() => vibrate(VIBRATION_PATTERNS.notification), [vibrate]);
  
  const capture = useCallback(() => vibrate(VIBRATION_PATTERNS.capture), [vibrate]);

  // Custom pattern builder
  const custom = useCallback((pattern: number | number[], options?: { throttle?: number; fallback?: boolean }) => {
    return vibrate(pattern, options);
  }, [vibrate]);

  return {
    // Status methods
    isSupported,
    isEnabledInSystem,
    
    // Control methods
    vibrate,
    stop,
    
    // Predefined patterns
    light,
    medium,
    heavy,
    
    // Interaction patterns
    tap,
    doubleTap,
    longPress,
    swipe,
    
    // UI feedback patterns
    success,
    error,
    warning,
    notification,
    
    // App specific patterns
    capture,
    
    // Custom patterns
    custom,
    
    // Pattern constants for external use
    patterns: VIBRATION_PATTERNS
  };
};

// React hook for handling vibration in response to touch events
export const useTouchVibration = (options: VibrationOptions = {}) => {
  const vibration = useVibration(options);

  const onTouchStart = useCallback(() => {
    vibration.tap();
  }, [vibration]);

  const onTouchEnd = useCallback(() => {
    // Optional: Add release vibration
  }, []);

  const onLongPress = useCallback(() => {
    vibration.longPress();
  }, [vibration]);

  const onSwipe = useCallback(() => {
    vibration.swipe();
  }, [vibration]);

  const onDoubleTap = useCallback(() => {
    vibration.doubleTap();
  }, [vibration]);

  return {
    ...vibration,
    touchHandlers: {
      onTouchStart,
      onTouchEnd,
      onLongPress,
      onSwipe,
      onDoubleTap
    }
  };
};

export default useVibration;