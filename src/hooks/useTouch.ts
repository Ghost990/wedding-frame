import { useCallback, useRef, useEffect } from 'react';

interface TouchPoint {
  x: number;
  y: number;
  timestamp: number;
}

interface GestureState {
  isActive: boolean;
  startPoint?: TouchPoint;
  currentPoint?: TouchPoint;
  deltaX: number;
  deltaY: number;
  distance: number;
  velocity: number;
  direction: 'up' | 'down' | 'left' | 'right' | null;
}

interface TouchCallbacks {
  onTouchStart?: (point: TouchPoint) => void;
  onTouchMove?: (gesture: GestureState) => void;
  onTouchEnd?: (gesture: GestureState) => void;
  onSwipe?: (direction: 'up' | 'down' | 'left' | 'right', velocity: number) => void;
  onTap?: (point: TouchPoint) => void;
  onDoubleTap?: (point: TouchPoint) => void;
  onLongPress?: (point: TouchPoint) => void;
  onPinch?: (scale: number, center: TouchPoint) => void;
}

interface TouchOptions {
  swipeThreshold?: number;
  velocityThreshold?: number;
  longPressDelay?: number;
  doubleTapDelay?: number;
  preventScroll?: boolean;
  enablePinch?: boolean;
}

export const useTouch = (
  callbacks: TouchCallbacks = {},
  options: TouchOptions = {}
) => {
  const {
    swipeThreshold = 50,
    velocityThreshold = 0.3,
    longPressDelay = 500,
    doubleTapDelay = 300,
    preventScroll = false,
    enablePinch = false
  } = options;

  const gestureState = useRef<GestureState>({
    isActive: false,
    deltaX: 0,
    deltaY: 0,
    distance: 0,
    velocity: 0,
    direction: null
  });

  const lastTapRef = useRef<TouchPoint | null>(null);
  const longPressTimerRef = useRef<NodeJS.Timeout>();
  const pinchDistanceRef = useRef<number>(0);

  const getTouchPoint = useCallback((touch: Touch): TouchPoint => ({
    x: touch.clientX,
    y: touch.clientY,
    timestamp: Date.now()
  }), []);

  const calculateDistance = useCallback((point1: TouchPoint, point2: TouchPoint): number => {
    const dx = point2.x - point1.x;
    const dy = point2.y - point1.y;
    return Math.sqrt(dx * dx + dy * dy);
  }, []);

  const calculateVelocity = useCallback((point1: TouchPoint, point2: TouchPoint): number => {
    const distance = calculateDistance(point1, point2);
    const time = Math.max(point2.timestamp - point1.timestamp, 1);
    return distance / time;
  }, [calculateDistance]);

  const getSwipeDirection = useCallback((deltaX: number, deltaY: number): 'up' | 'down' | 'left' | 'right' | null => {
    const absDeltaX = Math.abs(deltaX);
    const absDeltaY = Math.abs(deltaY);
    
    if (Math.max(absDeltaX, absDeltaY) < swipeThreshold) {
      return null;
    }

    if (absDeltaX > absDeltaY) {
      return deltaX > 0 ? 'right' : 'left';
    } else {
      return deltaY > 0 ? 'down' : 'up';
    }
  }, [swipeThreshold]);

  const getPinchDistance = useCallback((touches: TouchList): number => {
    if (touches.length < 2) return 0;
    
    const touch1 = touches[0];
    const touch2 = touches[1];
    
    const dx = touch2.clientX - touch1.clientX;
    const dy = touch2.clientY - touch1.clientY;
    
    return Math.sqrt(dx * dx + dy * dy);
  }, []);

  const getPinchCenter = useCallback((touches: TouchList): TouchPoint => {
    if (touches.length < 2) return { x: 0, y: 0, timestamp: Date.now() };
    
    const touch1 = touches[0];
    const touch2 = touches[1];
    
    return {
      x: (touch1.clientX + touch2.clientX) / 2,
      y: (touch1.clientY + touch2.clientY) / 2,
      timestamp: Date.now()
    };
  }, []);

  const handleTouchStart = useCallback((e: TouchEvent) => {
    if (preventScroll) {
      e.preventDefault();
    }

    const touch = e.touches[0];
    const point = getTouchPoint(touch);

    // Handle pinch start
    if (enablePinch && e.touches.length === 2) {
      pinchDistanceRef.current = getPinchDistance(e.touches);
      return;
    }

    // Single touch handling
    if (e.touches.length === 1) {
      gestureState.current = {
        isActive: true,
        startPoint: point,
        currentPoint: point,
        deltaX: 0,
        deltaY: 0,
        distance: 0,
        velocity: 0,
        direction: null
      };

      // Start long press timer
      if (callbacks.onLongPress) {
        longPressTimerRef.current = setTimeout(() => {
          callbacks.onLongPress?.(point);
        }, longPressDelay);
      }

      callbacks.onTouchStart?.(point);
    }
  }, [
    callbacks,
    preventScroll,
    enablePinch,
    getTouchPoint,
    getPinchDistance,
    longPressDelay
  ]);

  const handleTouchMove = useCallback((e: TouchEvent) => {
    if (preventScroll) {
      e.preventDefault();
    }

    const touch = e.touches[0];
    const currentPoint = getTouchPoint(touch);

    // Handle pinch move
    if (enablePinch && e.touches.length === 2) {
      const currentDistance = getPinchDistance(e.touches);
      if (pinchDistanceRef.current > 0) {
        const scale = currentDistance / pinchDistanceRef.current;
        const center = getPinchCenter(e.touches);
        callbacks.onPinch?.(scale, center);
      }
      return;
    }

    // Single touch handling
    if (gestureState.current.isActive && gestureState.current.startPoint) {
      const { startPoint } = gestureState.current;
      const deltaX = currentPoint.x - startPoint.x;
      const deltaY = currentPoint.y - startPoint.y;
      const distance = calculateDistance(startPoint, currentPoint);
      const velocity = calculateVelocity(startPoint, currentPoint);
      const direction = getSwipeDirection(deltaX, deltaY);

      gestureState.current = {
        ...gestureState.current,
        currentPoint,
        deltaX,
        deltaY,
        distance,
        velocity,
        direction
      };

      // Clear long press timer on movement
      if (longPressTimerRef.current && distance > 10) {
        clearTimeout(longPressTimerRef.current);
        longPressTimerRef.current = undefined;
      }

      callbacks.onTouchMove?.(gestureState.current);
    }
  }, [
    callbacks,
    preventScroll,
    enablePinch,
    getTouchPoint,
    getPinchDistance,
    getPinchCenter,
    calculateDistance,
    calculateVelocity,
    getSwipeDirection
  ]);

  const handleTouchEnd = useCallback((e: TouchEvent) => {
    if (preventScroll) {
      e.preventDefault();
    }

    // Clear timers
    if (longPressTimerRef.current) {
      clearTimeout(longPressTimerRef.current);
      longPressTimerRef.current = undefined;
    }

    // Handle pinch end
    if (enablePinch && pinchDistanceRef.current > 0) {
      pinchDistanceRef.current = 0;
      return;
    }

    if (!gestureState.current.isActive) return;

    const gesture = { ...gestureState.current };
    const { startPoint, currentPoint, velocity, direction, distance } = gesture;

    // Check for swipe
    if (direction && velocity > velocityThreshold && callbacks.onSwipe) {
      callbacks.onSwipe(direction, velocity);
    }
    // Check for tap/double tap
    else if (distance < 10 && startPoint && currentPoint) {
      const now = currentPoint.timestamp;
      
      // Check for double tap
      if (lastTapRef.current && 
          now - lastTapRef.current.timestamp < doubleTapDelay &&
          calculateDistance(lastTapRef.current, currentPoint) < 50) {
        callbacks.onDoubleTap?.(currentPoint);
        lastTapRef.current = null; // Reset to prevent triple tap
      } else {
        // Single tap
        if (callbacks.onTap) {
          // Delay single tap to allow for double tap detection
          setTimeout(() => {
            if (lastTapRef.current?.timestamp === currentPoint.timestamp) {
              callbacks.onTap?.(currentPoint);
            }
          }, doubleTapDelay);
        }
        lastTapRef.current = currentPoint;
      }
    }

    callbacks.onTouchEnd?.(gesture);

    // Reset gesture state
    gestureState.current = {
      isActive: false,
      deltaX: 0,
      deltaY: 0,
      distance: 0,
      velocity: 0,
      direction: null
    };
  }, [
    callbacks,
    preventScroll,
    enablePinch,
    velocityThreshold,
    doubleTapDelay,
    calculateDistance
  ]);

  // Touch event handlers for React components
  const touchHandlers = {
    onTouchStart: handleTouchStart,
    onTouchMove: handleTouchMove,
    onTouchEnd: handleTouchEnd,
    onTouchCancel: handleTouchEnd // Handle touch cancel as touch end
  };

  // Bind/unbind native event listeners
  const bindToElement = useCallback((element: HTMLElement) => {
    element.addEventListener('touchstart', handleTouchStart, { passive: !preventScroll });
    element.addEventListener('touchmove', handleTouchMove, { passive: !preventScroll });
    element.addEventListener('touchend', handleTouchEnd, { passive: !preventScroll });
    element.addEventListener('touchcancel', handleTouchEnd, { passive: !preventScroll });

    return () => {
      element.removeEventListener('touchstart', handleTouchStart);
      element.removeEventListener('touchmove', handleTouchMove);
      element.removeEventListener('touchend', handleTouchEnd);
      element.removeEventListener('touchcancel', handleTouchEnd);
    };
  }, [handleTouchStart, handleTouchMove, handleTouchEnd, preventScroll]);

  // Cleanup on unmount
  useEffect(() => {
    return () => {
      if (longPressTimerRef.current) {
        clearTimeout(longPressTimerRef.current);
      }
    };
  }, []);

  return {
    touchHandlers,
    bindToElement,
    gestureState: gestureState.current
  };
};

export default useTouch;