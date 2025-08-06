import React, { useRef, useCallback, ReactNode } from 'react';
import { useTouch } from '../hooks/useTouch';
import { useVibration } from '../hooks/useVibration';

interface GestureHandlerProps {
  children: ReactNode;
  onSwipeLeft?: () => void;
  onSwipeRight?: () => void;
  onSwipeUp?: () => void;
  onSwipeDown?: () => void;
  onTap?: (x: number, y: number) => void;
  onDoubleTap?: (x: number, y: number) => void;
  onLongPress?: (x: number, y: number) => void;
  onPinch?: (scale: number, centerX: number, centerY: number) => void;
  className?: string;
  enableVibration?: boolean;
  enablePinch?: boolean;
  preventScroll?: boolean;
  style?: React.CSSProperties;
}

const GestureHandler: React.FC<GestureHandlerProps> = ({
  children,
  onSwipeLeft,
  onSwipeRight,
  onSwipeUp,
  onSwipeDown,
  onTap,
  onDoubleTap,
  onLongPress,
  onPinch,
  className = '',
  enableVibration = true,
  enablePinch = false,
  preventScroll = false,
  style
}) => {
  const containerRef = useRef<HTMLDivElement>(null);
  const vibration = useVibration({ enabled: enableVibration });

  const handleSwipe = useCallback((direction: 'up' | 'down' | 'left' | 'right', velocity: number) => {
    if (enableVibration) {
      vibration.swipe();
    }

    switch (direction) {
      case 'left':
        onSwipeLeft?.();
        break;
      case 'right':
        onSwipeRight?.();
        break;
      case 'up':
        onSwipeUp?.();
        break;
      case 'down':
        onSwipeDown?.();
        break;
    }
  }, [onSwipeLeft, onSwipeRight, onSwipeUp, onSwipeDown, enableVibration, vibration]);

  const handleTap = useCallback((point: { x: number; y: number }) => {
    if (enableVibration) {
      vibration.tap();
    }
    onTap?.(point.x, point.y);
  }, [onTap, enableVibration, vibration]);

  const handleDoubleTap = useCallback((point: { x: number; y: number }) => {
    if (enableVibration) {
      vibration.doubleTap();
    }
    onDoubleTap?.(point.x, point.y);
  }, [onDoubleTap, enableVibration, vibration]);

  const handleLongPress = useCallback((point: { x: number; y: number }) => {
    if (enableVibration) {
      vibration.longPress();
    }
    onLongPress?.(point.x, point.y);
  }, [onLongPress, enableVibration, vibration]);

  const handlePinch = useCallback((scale: number, center: { x: number; y: number }) => {
    if (enableVibration && (scale > 1.1 || scale < 0.9)) {
      // Light vibration for pinch feedback, but throttled
      vibration.light();
    }
    onPinch?.(scale, center.x, center.y);
  }, [onPinch, enableVibration, vibration]);

  const { touchHandlers } = useTouch({
    onSwipe: handleSwipe,
    onTap: handleTap,
    onDoubleTap: handleDoubleTap,
    onLongPress: handleLongPress,
    onPinch: handlePinch
  }, {
    enablePinch,
    preventScroll
  });

  return (
    <div
      ref={containerRef}
      className={`gesture-handler ${className}`}
      style={{
        ...style,
        touchAction: preventScroll ? 'none' : 'manipulation',
        WebkitUserSelect: 'none',
        userSelect: 'none',
        WebkitTouchCallout: 'none'
      }}
      {...touchHandlers}
    >
      {children}
    </div>
  );
};

// Higher-order component for adding gesture support to any component
export const withGestures = <P extends object>(
  Component: React.ComponentType<P>,
  gestureProps: Omit<GestureHandlerProps, 'children'>
) => {
  return React.forwardRef<any, P>((props, ref) => (
    <GestureHandler {...gestureProps}>
      <Component {...props} ref={ref} />
    </GestureHandler>
  ));
};

// Specialized gesture handlers for common use cases

export const SwipeableContainer: React.FC<{
  children: ReactNode;
  onSwipeLeft?: () => void;
  onSwipeRight?: () => void;
  className?: string;
}> = ({ children, onSwipeLeft, onSwipeRight, className }) => (
  <GestureHandler
    onSwipeLeft={onSwipeLeft}
    onSwipeRight={onSwipeRight}
    className={className}
    preventScroll={true}
  >
    {children}
  </GestureHandler>
);

export const TappableContainer: React.FC<{
  children: ReactNode;
  onTap?: (x: number, y: number) => void;
  onDoubleTap?: (x: number, y: number) => void;
  className?: string;
}> = ({ children, onTap, onDoubleTap, className }) => (
  <GestureHandler
    onTap={onTap}
    onDoubleTap={onDoubleTap}
    className={className}
  >
    {children}
  </GestureHandler>
);

export const PinchableContainer: React.FC<{
  children: ReactNode;
  onPinch?: (scale: number, centerX: number, centerY: number) => void;
  className?: string;
}> = ({ children, onPinch, className }) => (
  <GestureHandler
    onPinch={onPinch}
    enablePinch={true}
    className={className}
    preventScroll={true}
  >
    {children}
  </GestureHandler>
);

// Touch-responsive button component
export const TouchButton: React.FC<{
  children: ReactNode;
  onPress: () => void;
  onLongPress?: () => void;
  className?: string;
  disabled?: boolean;
}> = ({ children, onPress, onLongPress, className = '', disabled = false }) => {
  const handleTap = useCallback(() => {
    if (!disabled) {
      onPress();
    }
  }, [onPress, disabled]);

  const handleLongPress = useCallback(() => {
    if (!disabled && onLongPress) {
      onLongPress();
    }
  }, [onLongPress, disabled]);

  return (
    <GestureHandler
      onTap={handleTap}
      onLongPress={onLongPress ? handleLongPress : undefined}
      className={`
        inline-flex items-center justify-center
        transition-all duration-200 transform
        ${disabled ? 'opacity-50 cursor-not-allowed' : 'active:scale-95 cursor-pointer'}
        ${className}
      `}
      enableVibration={!disabled}
    >
      {children}
    </GestureHandler>
  );
};

// Gallery image with gesture support
export const GestureImage: React.FC<{
  src: string;
  alt: string;
  onTap?: () => void;
  onDoubleTap?: () => void;
  onPinch?: (scale: number) => void;
  className?: string;
}> = ({ src, alt, onTap, onDoubleTap, onPinch, className = '' }) => {
  const handlePinch = useCallback((scale: number, centerX: number, centerY: number) => {
    onPinch?.(scale);
  }, [onPinch]);

  return (
    <GestureHandler
      onTap={onTap}
      onDoubleTap={onDoubleTap}
      onPinch={handlePinch}
      enablePinch={!!onPinch}
      className={className}
      preventScroll={!!onPinch}
    >
      <img 
        src={src} 
        alt={alt} 
        className="w-full h-full object-cover select-none"
        draggable={false}
        style={{
          WebkitUserSelect: 'none',
          userSelect: 'none'
        }}
      />
    </GestureHandler>
  );
};

export default GestureHandler;