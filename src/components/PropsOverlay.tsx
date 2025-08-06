/**
 * PropsOverlay Component - Interactive props positioning with mobile touch controls
 * Provides drag-and-drop interface for positioning wedding props with touch and mouse support
 */

import React, { useState, useRef, useCallback, useEffect, useMemo } from 'react';
import { PropOverlay, TextOverlay } from '../services/effects';
import { 
  WeddingProp, 
  WEDDING_PROPS, 
  createPropSVGDataUrl, 
  validatePropPosition,
  WEDDING_COLOR_PALETTE 
} from '../utils/weddingProps';

interface PropsOverlayProps {
  propOverlays: PropOverlay[];
  textOverlays: TextOverlay[];
  onPropUpdate: (id: string, updates: Partial<PropOverlay>) => void;
  onPropRemove: (id: string) => void;
  onTextUpdate: (id: string, updates: Partial<TextOverlay>) => void;
  onTextRemove: (id: string) => void;
  canvasWidth: number;
  canvasHeight: number;
  disabled?: boolean;
  className?: string;
  showControls?: boolean;
  isMobile?: boolean;
}

interface DragState {
  isDragging: boolean;
  dragType: 'prop' | 'text';
  dragId: string;
  startX: number;
  startY: number;
  startElementX: number;
  startElementY: number;
}

interface TouchState {
  isTouching: boolean;
  touchStart: { x: number; y: number };
  touchCurrent: { x: number; y: number };
  scale: number;
  rotation: number;
}

const PropsOverlay: React.FC<PropsOverlayProps> = ({
  propOverlays,
  textOverlays,
  onPropUpdate,
  onPropRemove,
  onTextUpdate,
  onTextRemove,
  canvasWidth,
  canvasHeight,
  disabled = false,
  className = '',
  showControls = true,
  isMobile = false,
}) => {
  const containerRef = useRef<HTMLDivElement>(null);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [selectedType, setSelectedType] = useState<'prop' | 'text' | null>(null);
  const [dragState, setDragState] = useState<DragState | null>(null);
  const [touchState, setTouchState] = useState<TouchState | null>(null);
  const [propImages, setPropImages] = useState<Map<string, HTMLImageElement>>(new Map());

  // Load prop images
  useEffect(() => {
    const loadPropImages = async () => {
      const imageMap = new Map<string, HTMLImageElement>();
      
      for (const propOverlay of propOverlays) {
        const prop = WEDDING_PROPS.find(p => p.id === propOverlay.type);
        if (prop && !propImages.has(prop.id)) {
          try {
            const img = new Image();
            const dataUrl = createPropSVGDataUrl(prop);
            
            await new Promise<void>((resolve, reject) => {
              img.onload = () => resolve();
              img.onerror = reject;
              img.src = dataUrl;
            });
            
            imageMap.set(prop.id, img);
          } catch (error) {
            console.error(`Failed to load prop image for ${prop.id}:`, error);
          }
        }
      }
      
      if (imageMap.size > 0) {
        setPropImages(prev => new Map([...prev, ...imageMap]));
      }
    };

    loadPropImages();
  }, [propOverlays, propImages]);

  // Get prop definition by ID
  const getPropById = useCallback((propId: string): WeddingProp | undefined => {
    return WEDDING_PROPS.find(p => p.id === propId);
  }, []);

  // Convert canvas coordinates to percentage
  const toPercentage = useCallback((value: number, dimension: 'width' | 'height'): number => {
    const max = dimension === 'width' ? canvasWidth : canvasHeight;
    return (value / max) * 100;
  }, [canvasWidth, canvasHeight]);

  // Convert percentage to canvas coordinates
  const fromPercentage = useCallback((percentage: number, dimension: 'width' | 'height'): number => {
    const max = dimension === 'width' ? canvasWidth : canvasHeight;
    return (percentage / 100) * max;
  }, [canvasWidth, canvasHeight]);

  // Handle mouse/touch start
  const handlePointerStart = useCallback((
    e: React.MouseEvent | React.TouchEvent,
    id: string,
    type: 'prop' | 'text'
  ) => {
    if (disabled) return;

    e.preventDefault();
    e.stopPropagation();

    const clientX = 'touches' in e ? e.touches[0].clientX : e.clientX;
    const clientY = 'touches' in e ? e.touches[0].clientY : e.clientY;

    const element = type === 'prop' 
      ? propOverlays.find(p => p.id === id)
      : textOverlays.find(t => t.id === id);

    if (!element) return;

    setSelectedId(id);
    setSelectedType(type);
    setDragState({
      isDragging: true,
      dragType: type,
      dragId: id,
      startX: clientX,
      startY: clientY,
      startElementX: fromPercentage(element.x, 'width'),
      startElementY: fromPercentage(element.y, 'height'),
    });

    // Multi-touch support for mobile
    if (isMobile && 'touches' in e && e.touches.length === 2) {
      const touch1 = e.touches[0];
      const touch2 = e.touches[1];
      
      setTouchState({
        isTouching: true,
        touchStart: { x: clientX, y: clientY },
        touchCurrent: { x: clientX, y: clientY },
        scale: Math.hypot(touch2.clientX - touch1.clientX, touch2.clientY - touch1.clientY),
        rotation: Math.atan2(touch2.clientY - touch1.clientY, touch2.clientX - touch1.clientX) * 180 / Math.PI,
      });
    }
  }, [disabled, propOverlays, textOverlays, fromPercentage, isMobile]);

  // Handle mouse/touch move
  const handlePointerMove = useCallback((e: MouseEvent | TouchEvent) => {
    if (!dragState || disabled) return;

    e.preventDefault();

    const clientX = 'touches' in e ? e.touches[0].clientX : e.clientX;
    const clientY = 'touches' in e ? e.touches[0].clientY : e.clientY;

    const deltaX = clientX - dragState.startX;
    const deltaY = clientY - dragState.startY;

    const newX = dragState.startElementX + deltaX;
    const newY = dragState.startElementY + deltaY;

    // Get element dimensions for boundary validation
    let elementWidth = 50;
    let elementHeight = 50;

    if (dragState.dragType === 'prop') {
      const prop = propOverlays.find(p => p.id === dragState.dragId);
      if (prop) {
        elementWidth = prop.width;
        elementHeight = prop.height;
      }
    } else {
      const text = textOverlays.find(t => t.id === dragState.dragId);
      if (text) {
        // Estimate text dimensions (could be improved with actual measurement)
        elementWidth = text.text.length * (text.fontSize * 0.6);
        elementHeight = text.fontSize * 1.2;
      }
    }

    // Validate position within canvas bounds
    const validatedPos = validatePropPosition(
      newX, newY, elementWidth, elementHeight, canvasWidth, canvasHeight
    );

    const updates = {
      x: toPercentage(validatedPos.x, 'width'),
      y: toPercentage(validatedPos.y, 'height'),
    };

    // Handle multi-touch gestures on mobile
    if (isMobile && touchState && 'touches' in e && e.touches.length === 2) {
      const touch1 = e.touches[0];
      const touch2 = e.touches[1];
      
      const currentScale = Math.hypot(touch2.clientX - touch1.clientX, touch2.clientY - touch1.clientY);
      const currentRotation = Math.atan2(touch2.clientY - touch1.clientY, touch2.clientX - touch1.clientX) * 180 / Math.PI;
      
      const scaleChange = currentScale / touchState.scale;
      const rotationChange = currentRotation - touchState.rotation;

      if (dragState.dragType === 'prop') {
        const prop = propOverlays.find(p => p.id === dragState.dragId);
        if (prop) {
          const newWidth = Math.max(20, Math.min(200, prop.width * scaleChange));
          const newHeight = Math.max(20, Math.min(200, prop.height * scaleChange));
          const newRotation = (prop.rotation + rotationChange) % 360;
          
          Object.assign(updates, {
            width: newWidth,
            height: newHeight,
            rotation: newRotation,
          });
        }
      }
    }

    // Apply updates
    if (dragState.dragType === 'prop') {
      onPropUpdate(dragState.dragId, updates);
    } else {
      onTextUpdate(dragState.dragId, updates);
    }
  }, [dragState, disabled, propOverlays, textOverlays, canvasWidth, canvasHeight, toPercentage, isMobile, touchState, onPropUpdate, onTextUpdate]);

  // Handle mouse/touch end
  const handlePointerEnd = useCallback(() => {
    setDragState(null);
    setTouchState(null);
  }, []);

  // Set up global event listeners
  useEffect(() => {
    if (dragState) {
      const handleMouseMove = (e: MouseEvent) => handlePointerMove(e);
      const handleTouchMove = (e: TouchEvent) => handlePointerMove(e);
      const handleMouseUp = () => handlePointerEnd();
      const handleTouchEnd = () => handlePointerEnd();

      document.addEventListener('mousemove', handleMouseMove);
      document.addEventListener('touchmove', handleTouchMove, { passive: false });
      document.addEventListener('mouseup', handleMouseUp);
      document.addEventListener('touchend', handleTouchEnd);

      return () => {
        document.removeEventListener('mousemove', handleMouseMove);
        document.removeEventListener('touchmove', handleTouchMove);
        document.removeEventListener('mouseup', handleMouseUp);
        document.removeEventListener('touchend', handleTouchEnd);
      };
    }
  }, [dragState, handlePointerMove, handlePointerEnd]);

  // Handle outside clicks to deselect
  const handleContainerClick = useCallback((e: React.MouseEvent) => {
    if (e.target === e.currentTarget) {
      setSelectedId(null);
      setSelectedType(null);
    }
  }, []);

  // Render control buttons for selected element
  const renderControls = (id: string, type: 'prop' | 'text', element: PropOverlay | TextOverlay) => {
    if (!showControls || selectedId !== id || disabled) return null;

    const x = fromPercentage(element.x, 'width');
    const y = fromPercentage(element.y, 'height');
    const elementWidth = type === 'prop' ? (element as PropOverlay).width : 100;

    return (
      <div
        className="absolute flex space-x-1 bg-white rounded-lg shadow-lg border p-1 z-20"
        style={{
          left: x + elementWidth + 10,
          top: y - 20,
          pointerEvents: 'auto',
        }}
      >
        {/* Duplicate button */}
        <button
          onClick={(e) => {
            e.stopPropagation();
            if (type === 'prop') {
              const prop = element as PropOverlay;
              onPropUpdate(`${id}-copy-${Date.now()}`, {
                ...prop,
                x: prop.x + 10,
                y: prop.y + 10,
              });
            }
          }}
          className="p-1 hover:bg-gray-100 rounded text-gray-600 hover:text-gray-900"
          title="Duplicate"
        >
          <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8 16H6a2 2 0 01-2-2V6a2 2 0 012-2h8a2 2 0 012 2v2m-6 12h8a2 2 0 002-2v-8a2 2 0 00-2-2h-8a2 2 0 00-2 2v8a2 2 0 002 2z" />
          </svg>
        </button>

        {/* Remove button */}
        <button
          onClick={(e) => {
            e.stopPropagation();
            if (type === 'prop') {
              onPropRemove(id);
            } else {
              onTextRemove(id);
            }
            setSelectedId(null);
            setSelectedType(null);
          }}
          className="p-1 hover:bg-red-50 rounded text-red-500 hover:text-red-700"
          title="Remove"
        >
          <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" />
          </svg>
        </button>
      </div>
    );
  };

  // Memoized prop overlays rendering
  const renderedPropOverlays = useMemo(() => {
    return propOverlays.map((propOverlay) => {
      const prop = getPropById(propOverlay.type);
      if (!prop) return null;

      const x = fromPercentage(propOverlay.x, 'width');
      const y = fromPercentage(propOverlay.y, 'height');
      const isSelected = selectedId === propOverlay.id && selectedType === 'prop';

      return (
        <div key={propOverlay.id}>
          {/* Prop element */}
          <div
            className={`absolute cursor-move select-none ${
              isSelected ? 'ring-2 ring-wedding-gold ring-opacity-50' : ''
            } ${disabled ? 'pointer-events-none' : ''}`}
            style={{
              left: x,
              top: y,
              width: propOverlay.width,
              height: propOverlay.height,
              transform: `rotate(${propOverlay.rotation}deg) scaleX(${propOverlay.flipX ? -1 : 1}) scaleY(${propOverlay.flipY ? -1 : 1})`,
              opacity: propOverlay.opacity / 100,
              zIndex: propOverlay.zIndex,
              pointerEvents: disabled ? 'none' : 'auto',
            }}
            onMouseDown={(e) => handlePointerStart(e, propOverlay.id, 'prop')}
            onTouchStart={(e) => handlePointerStart(e, propOverlay.id, 'prop')}
            onClick={(e) => {
              e.stopPropagation();
              setSelectedId(propOverlay.id);
              setSelectedType('prop');
            }}
          >
            <div
              className="w-full h-full"
              style={{ color: prop.color }}
              dangerouslySetInnerHTML={{ __html: prop.svgContent }}
            />
          </div>

          {/* Controls */}
          {renderControls(propOverlay.id, 'prop', propOverlay)}
        </div>
      );
    });
  }, [propOverlays, fromPercentage, selectedId, selectedType, disabled, getPropById, handlePointerStart, renderControls]);

  // Memoized text overlays rendering
  const renderedTextOverlays = useMemo(() => {
    return textOverlays.map((textOverlay) => {
      const x = fromPercentage(textOverlay.x, 'width');
      const y = fromPercentage(textOverlay.y, 'height');
      const isSelected = selectedId === textOverlay.id && selectedType === 'text';

      return (
        <div key={textOverlay.id}>
          {/* Text element */}
          <div
            className={`absolute cursor-move select-none whitespace-nowrap ${
              isSelected ? 'ring-2 ring-wedding-gold ring-opacity-50' : ''
            } ${disabled ? 'pointer-events-none' : ''}`}
            style={{
              left: x,
              top: y,
              transform: `rotate(${textOverlay.rotation}deg)`,
              opacity: textOverlay.opacity / 100,
              fontSize: textOverlay.fontSize,
              fontFamily: textOverlay.fontFamily,
              color: textOverlay.color,
              textShadow: textOverlay.shadow.enabled
                ? `${textOverlay.shadow.offsetX}px ${textOverlay.shadow.offsetY}px ${textOverlay.shadow.blur}px ${textOverlay.shadow.color}`
                : 'none',
              WebkitTextStroke: textOverlay.strokeWidth && textOverlay.strokeColor
                ? `${textOverlay.strokeWidth}px ${textOverlay.strokeColor}`
                : 'none',
              pointerEvents: disabled ? 'none' : 'auto',
            }}
            onMouseDown={(e) => handlePointerStart(e, textOverlay.id, 'text')}
            onTouchStart={(e) => handlePointerStart(e, textOverlay.id, 'text')}
            onClick={(e) => {
              e.stopPropagation();
              setSelectedId(textOverlay.id);
              setSelectedType('text');
            }}
          >
            {textOverlay.text}
          </div>

          {/* Controls */}
          {renderControls(textOverlay.id, 'text', textOverlay)}
        </div>
      );
    });
  }, [textOverlays, fromPercentage, selectedId, selectedType, disabled, handlePointerStart, renderControls]);

  return (
    <div
      ref={containerRef}
      className={`relative overflow-hidden select-none ${className}`}
      style={{
        width: canvasWidth,
        height: canvasHeight,
        pointerEvents: disabled ? 'none' : 'auto',
      }}
      onClick={handleContainerClick}
    >
      {/* Prop overlays */}
      {renderedPropOverlays}

      {/* Text overlays */}
      {renderedTextOverlays}

      {/* Touch interaction hint for mobile */}
      {isMobile && (propOverlays.length > 0 || textOverlays.length > 0) && (
        <div className="absolute top-2 left-2 right-2 bg-black bg-opacity-50 text-white text-xs p-2 rounded-lg pointer-events-none">
          <div className="text-center">
            📱 Drag to move • Two fingers to resize & rotate
          </div>
        </div>
      )}

      {/* Selection indicator */}
      {selectedId && selectedType && !dragState && (
        <div className="absolute top-2 right-2 bg-wedding-gold text-white text-xs px-2 py-1 rounded pointer-events-none">
          {selectedType === 'prop' ? '🎨 Prop selected' : '📝 Text selected'}
        </div>
      )}
    </div>
  );
};

export default PropsOverlay;