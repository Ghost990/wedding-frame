import React, { useEffect, useState, useCallback, useRef } from 'react';
import { useCamera } from '../hooks/useCamera';
import { TouchGestureHandler, hapticFeedback, preventZoom } from '../utils/mobile';
import type { CameraSettings, TouchGesture } from '../types';

export interface CameraCaptureProps {
  settings: CameraSettings;
  onPhotoCapture?: (blob: Blob, metadata: {
    width: number;
    height: number;
    size: number;
    timestamp: number;
  }) => void;
  onError?: (error: string) => void;
  onCameraReady?: () => void;
  className?: string;
  autoStart?: boolean;
  showControls?: boolean;
  showDeviceSelector?: boolean;
  captureButtonSize?: 'small' | 'medium' | 'large';
}

const CameraCapture: React.FC<CameraCaptureProps> = ({
  settings,
  onPhotoCapture,
  onError,
  onCameraReady,
  className = '',
  autoStart = true,
  showControls = true,
  showDeviceSelector = false,
  captureButtonSize = 'large',
}) => {
  const {
    videoRef,
    canvasRef,
    isActive,
    isLoading,
    error,
    devices,
    currentDevice,
    hasMultipleCameras,
    isMobile,
    torchEnabled,
    torchSupported,
    startCamera,
    stopCamera,
    switchCamera,
    switchToDevice,
    toggleTorch,
    capturePhoto,
    captureHighQualityPhoto,
    retry,
  } = useCamera();

  const [isCapturing, setIsCapturing] = useState(false);
  const [lastCapturedImage, setLastCapturedImage] = useState<string | null>(null);
  const [showFlash, setShowFlash] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);
  const gestureHandlerRef = useRef<TouchGestureHandler | null>(null);

  // Handle auto start
  useEffect(() => {
    if (autoStart && !isActive && !isLoading) {
      startCamera(settings).catch(console.error);
    }
  }, [autoStart, isActive, isLoading, settings, startCamera]);

  // Handle camera ready callback
  useEffect(() => {
    if (isActive && onCameraReady) {
      onCameraReady();
    }
  }, [isActive, onCameraReady]);

  // Handle error callback
  useEffect(() => {
    if (error && onError) {
      onError(error);
    }
  }, [error, onError]);

  // Clean up last captured image URL
  useEffect(() => {
    return () => {
      if (lastCapturedImage) {
        URL.revokeObjectURL(lastCapturedImage);
      }
    };
  }, [lastCapturedImage]);

  // Set up touch gestures for mobile
  useEffect(() => {
    if (containerRef.current && isMobile) {
      // Prevent zoom on double tap
      preventZoom(containerRef.current);
      
      // Set up gesture handler
      gestureHandlerRef.current = new TouchGestureHandler(containerRef.current, {
        onTap: handleTouchCapture,
        onDoubleTap: handleDoubleTapCapture,
        onLongPress: handleLongPress,
        onSwipe: handleSwipe,
      });

      return () => {
        if (gestureHandlerRef.current) {
          gestureHandlerRef.current.destroy();
          gestureHandlerRef.current = null;
        }
      };
    }
  }, [isMobile]);

  /**
   * Handle touch capture
   */
  const handleTouchCapture = useCallback((gesture: TouchGesture) => {
    // Only capture on tap if it's in the video area and not on controls
    const videoElement = videoRef.current;
    if (videoElement && containerRef.current) {
      const rect = videoElement.getBoundingClientRect();
      const { x, y } = gesture.startPosition;
      
      if (x >= rect.left && x <= rect.right && y >= rect.top && y <= rect.bottom) {
        hapticFeedback('light');
        handleCapture(false);
      }
    }
  }, []);

  /**
   * Handle double tap for high quality capture
   */
  const handleDoubleTapCapture = useCallback((gesture: TouchGesture) => {
    hapticFeedback('medium');
    handleCapture(true);
  }, []);

  /**
   * Handle long press for camera switch
   */
  const handleLongPress = useCallback((gesture: TouchGesture) => {
    if (hasMultipleCameras) {
      hapticFeedback('heavy');
      handleSwitchCamera();
    }
  }, [hasMultipleCameras]);

  /**
   * Handle swipe gestures
   */
  const handleSwipe = useCallback((gesture: TouchGesture) => {
    if (!gesture.endPosition) return;

    const deltaX = gesture.endPosition.x - gesture.startPosition.x;
    const deltaY = gesture.endPosition.y - gesture.startPosition.y;
    const absX = Math.abs(deltaX);
    const absY = Math.abs(deltaY);

    // Horizontal swipe - switch camera
    if (absX > absY && absX > 100 && hasMultipleCameras) {
      hapticFeedback('light');
      handleSwitchCamera();
    }
    // Vertical swipe down - toggle torch if supported
    else if (absY > absX && deltaY > 100 && torchSupported) {
      hapticFeedback('light');
      handleToggleTorch();
    }
  }, [hasMultipleCameras, torchSupported]);

  /**
   * Handle photo capture with mobile optimizations
   */
  const handleCapture = useCallback(async (highQuality = false) => {
    if (isCapturing || !isActive) return;

    // Mobile haptic feedback
    if (isMobile) {
      hapticFeedback(highQuality ? 'heavy' : 'medium');
    }

    setIsCapturing(true);
    setShowFlash(true);

    try {
      const blob = highQuality 
        ? await captureHighQualityPhoto()
        : await capturePhoto();

      if (blob && videoRef.current) {
        // Clean up previous URL
        if (lastCapturedImage) {
          URL.revokeObjectURL(lastCapturedImage);
        }

        // Create preview URL
        const imageUrl = URL.createObjectURL(blob);
        setLastCapturedImage(imageUrl);

        // Get enhanced metadata
        const metadata = {
          width: videoRef.current.videoWidth,
          height: videoRef.current.videoHeight,
          size: blob.size,
          timestamp: Date.now(),
        };

        // Call callback
        if (onPhotoCapture) {
          onPhotoCapture(blob, metadata);
        }

        // Success haptic feedback
        if (isMobile) {
          setTimeout(() => hapticFeedback('light'), 100);
        }

        // Hide flash after brief delay
        setTimeout(() => setShowFlash(false), 200);

        // Hide preview after 3 seconds
        setTimeout(() => {
          setLastCapturedImage(null);
          URL.revokeObjectURL(imageUrl);
        }, 3000);
      } else {
        throw new Error('Failed to capture photo');
      }
    } catch (err) {
      console.error('Capture failed:', err);
      setShowFlash(false);
      
      // Error haptic feedback
      if (isMobile) {
        hapticFeedback('heavy');
      }

      if (onError) {
        onError(err instanceof Error ? err.message : 'Photo capture failed');
      }
    } finally {
      setIsCapturing(false);
    }
  }, [
    isCapturing,
    isActive,
    isMobile,
    capturePhoto,
    captureHighQualityPhoto,
    videoRef,
    lastCapturedImage,
    onPhotoCapture,
    onError,
  ]);

  /**
   * Handle camera switch
   */
  const handleSwitchCamera = useCallback(async () => {
    if (!hasMultipleCameras) return;

    try {
      await switchCamera(settings);
    } catch (err) {
      console.error('Failed to switch camera:', err);
      if (onError) {
        onError('Failed to switch camera');
      }
    }
  }, [hasMultipleCameras, switchCamera, settings, onError]);

  /**
   * Handle torch toggle
   */
  const handleToggleTorch = useCallback(async () => {
    if (!torchSupported) return;

    try {
      await toggleTorch();
    } catch (err) {
      console.error('Failed to toggle torch:', err);
    }
  }, [torchSupported, toggleTorch]);

  /**
   * Handle device selection
   */
  const handleDeviceChange = useCallback(async (deviceId: string) => {
    try {
      await switchToDevice(deviceId, settings);
    } catch (err) {
      console.error('Failed to switch device:', err);
      if (onError) {
        onError('Failed to switch camera device');
      }
    }
  }, [switchToDevice, settings, onError]);

  /**
   * Handle retry
   */
  const handleRetry = useCallback(async () => {
    try {
      await retry(settings);
    } catch (err) {
      console.error('Retry failed:', err);
    }
  }, [retry, settings]);

  /**
   * Get capture button size classes
   */
  const getCaptureButtonClasses = () => {
    const baseClasses = 'rounded-full border-4 border-white transition-all duration-200 touch-manipulation';
    const sizeClasses = {
      small: 'w-12 h-12',
      medium: 'w-16 h-16',
      large: 'w-20 h-20 md:w-16 md:h-16',
    };
    
    const stateClasses = isCapturing
      ? 'bg-wedding-gold scale-95 animate-pulse'
      : 'bg-white hover:bg-gray-100 hover:scale-105 active:scale-95';

    return `${baseClasses} ${sizeClasses[captureButtonSize]} ${stateClasses}`;
  };

  // Loading state
  if (isLoading) {
    return (
      <div className={`relative bg-black rounded-2xl overflow-hidden ${className}`}>
        <div className="aspect-video flex items-center justify-center">
          <div className="text-center text-white">
            <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-wedding-gold mx-auto mb-4"></div>
            <p className="text-sm">Starting camera...</p>
          </div>
        </div>
      </div>
    );
  }

  // Error state
  if (error) {
    return (
      <div className={`relative bg-red-50 border border-red-200 rounded-2xl overflow-hidden ${className}`}>
        <div className="aspect-video flex items-center justify-center p-6">
          <div className="text-center">
            <div className="text-red-600 mb-4">
              <svg className="w-12 h-12 mx-auto mb-2" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} 
                      d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-2.5L13.732 4c-.77-.833-1.996-.833-2.766 0L3.732 16c-.77.833.192 2.5 1.732 2.5z" />
              </svg>
            </div>
            <h3 className="text-lg font-semibold text-red-900 mb-2">Camera Error</h3>
            <p className="text-red-700 mb-4 text-sm">{error}</p>
            <button
              onClick={handleRetry}
              className="px-4 py-2 bg-red-600 text-white rounded-lg hover:bg-red-700 transition-colors"
            >
              Try Again
            </button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div 
      ref={containerRef}
      className={`camera-container bg-black rounded-2xl overflow-hidden shadow-2xl ${className}`}
    >
      {/* Camera Video */}
      <video
        ref={videoRef}
        autoPlay
        playsInline
        muted
        className={`camera-video ${
          isMobile ? 'max-h-[70vh] aspect-video-mobile' : 'max-h-96'
        } ${
          isMobile ? 'prevent-zoom' : ''
        }`}
        style={{
          transform: settings.facingMode === 'user' ? 'scaleX(-1)' : 'none',
        }}
      />

      {/* Flash Effect */}
      {showFlash && (
        <div className="absolute inset-0 bg-white opacity-80 pointer-events-none z-20" />
      )}

      {/* Captured Image Preview */}
      {lastCapturedImage && (
        <div className="absolute inset-0 bg-black bg-opacity-90 flex items-center justify-center z-10">
          <img
            src={lastCapturedImage}
            alt="Captured"
            className="max-w-full max-h-full object-contain"
          />
          <div className="absolute bottom-4 left-1/2 transform -translate-x-1/2">
            <div className="bg-white bg-opacity-90 rounded-full px-4 py-2 text-sm font-medium text-gray-900">
              Photo captured!
            </div>
          </div>
        </div>
      )}

      {/* Device Selector */}
      {showDeviceSelector && devices.length > 1 && (
        <div className="absolute top-4 left-4 z-30">
          <select
            value={currentDevice?.deviceId || ''}
            onChange={(e) => handleDeviceChange(e.target.value)}
            className="bg-black bg-opacity-50 text-white text-sm rounded-lg px-3 py-2 border border-white border-opacity-30"
          >
            {devices.map((device) => (
              <option key={device.deviceId} value={device.deviceId} className="text-black">
                {device.label}
              </option>
            ))}
          </select>
        </div>
      )}

      {/* Camera Controls */}
      {showControls && (
        <div className="absolute bottom-0 left-0 right-0 bg-gradient-to-t from-black/60 via-black/20 to-transparent p-4 md:p-6 pb-safe">
          <div className="flex items-center justify-center space-x-4 md:space-x-6">
            {/* Torch/Flash Button */}
            {torchSupported && (
              <button
                onClick={handleToggleTorch}
                className={`touch-button p-3 rounded-full ${
                  torchEnabled
                    ? 'bg-wedding-gold text-black'
                    : 'bg-white/20 text-white hover:bg-white/30'
                }`}
                title={torchEnabled ? 'Turn off flash' : 'Turn on flash'}
              >
                <svg className="w-5 h-5 md:w-6 md:h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} 
                        d="M13 10V3L4 14h7v7l9-11h-7z" />
                </svg>
              </button>
            )}

            {/* Switch Camera Button */}
            {hasMultipleCameras && (
              <button
                onClick={handleSwitchCamera}
                className="touch-button p-3 rounded-full bg-white/20 text-white hover:bg-white/30"
                title="Switch camera"
                disabled={isLoading}
              >
                <svg className="w-5 h-5 md:w-6 md:h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} 
                        d="M8 7h12m0 0l-4-4m4 4l-4 4m0 6H4m0 0l4 4m-4-4l4-4" />
                </svg>
              </button>
            )}

            {/* Main Capture Button */}
            <button
              onClick={() => handleCapture(false)}
              disabled={isCapturing || !isActive}
              className={`${getCaptureButtonClasses()} will-change-transform`}
              title="Take photo"
            >
              {isCapturing && (
                <div className="w-full h-full rounded-full animate-pulse-gold" />
              )}
            </button>

            {/* High Quality Capture Button */}
            <button
              onClick={() => handleCapture(true)}
              disabled={isCapturing || !isActive}
              className="touch-button p-3 rounded-full bg-white/20 text-white hover:bg-white/30"
              title="Take high-quality photo"
            >
              <svg className="w-5 h-5 md:w-6 md:h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} 
                      d="M5 3a2 2 0 00-2 2v1c0 8.284 6.716 15 15 15h1a2 2 0 002-2V3H5zm0 0V1a1 1 0 011-1h1m0 0V1a2 2 0 012-2h2a2 2 0 012 2v0" />
              </svg>
            </button>

            {/* Settings/Info Button */}
            <button
              className="touch-button p-3 rounded-full bg-white/20 text-white hover:bg-white/30"
              title="Camera info"
              onClick={() => {
                const info = {
                  isActive,
                  currentDevice: currentDevice?.label,
                  resolution: videoRef.current ? {
                    width: videoRef.current.videoWidth,
                    height: videoRef.current.videoHeight,
                  } : null,
                  facingMode: settings.facingMode,
                  torchSupported,
                  torchEnabled,
                };
                console.log('Camera Info:', info);
                if (isMobile) {
                  hapticFeedback('light');
                }
              }}
            >
              <svg className="w-5 h-5 md:w-6 md:h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} 
                      d="M13 16h-1v-4h-1m1-4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
              </svg>
            </button>
          </div>

          {/* Touch Instructions for Mobile */}
          {isMobile && (
            <div className="text-center mt-3 text-xs text-white text-opacity-60">
              <p>Tap video to capture • Double-tap for HQ • Swipe to switch • Long press for options</p>
            </div>
          )}

          {/* Status indicators */}
          <div className="flex items-center justify-center mt-2 space-x-4 text-xs text-white text-opacity-80">
            {currentDevice && (
              <span className="bg-black bg-opacity-30 px-2 py-1 rounded text-responsive">
                {currentDevice.label}
              </span>
            )}
            {videoRef.current && (
              <span className="bg-black bg-opacity-30 px-2 py-1 rounded text-responsive">
                {videoRef.current.videoWidth}×{videoRef.current.videoHeight}
              </span>
            )}
          </div>
        </div>
      )}

      {/* Hidden canvas for capture processing */}
      <canvas ref={canvasRef} className="hidden" />
    </div>
  );
};

export default CameraCapture;