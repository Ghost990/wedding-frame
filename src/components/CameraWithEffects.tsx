/**
 * CameraWithEffects Component - Integrated camera with real-time effects system
 * Combines camera capture with wedding photo booth effects and mobile optimizations
 */

import React, { useEffect, useState, useCallback, useRef, useMemo } from 'react';
import { useNavigate } from 'react-router-dom';
import { usePhotoStore } from '../hooks/usePhotoStore';
import { useEffects } from '../hooks/useEffects';
import { useUploadQueue } from '../hooks/useUploadQueue';
import { useEvent } from '../hooks/useEvent';
import { detectMobileDevice } from '../services/camera';
import { photoProcessingService } from '../services/photoProcessing';
import { ROUTES, EFFECTS_CONFIG, MOBILE_CONFIG, FEATURE_FLAGS } from '../utils/constants';
import { WeddingFrame, WEDDING_FRAMES, getFramesByCategory } from '../utils/weddingProps';
import { toast } from '../components/UI/Toast';

// Components
import CameraCapture from './CameraCapture';
import EffectsPanel from './EffectsPanel';
import PropsOverlay from './PropsOverlay';
import FilterPreview from './FilterPreview';

interface CameraWithEffectsProps {
  className?: string;
}

const CameraWithEffects: React.FC<CameraWithEffectsProps> = ({ className = '' }) => {
  const navigate = useNavigate();
  const { currentSession, cameraSettings, isCapturing, setIsCapturing, addPhoto, createSession } = usePhotoStore();
  const { currentEvent, currentGuestSession, createGuestSession } = useEvent();
  
  // Upload queue management
  const uploadQueue = useUploadQueue({
    maxConcurrency: 2,
    maxRetries: 3,
    autoStart: true,
    onItemComplete: (item) => {
      toast.success('Photo uploaded successfully!');
    },
    onItemFailed: (item) => {
      toast.error(`Upload failed: ${item.error}`);
    },
    onQueueComplete: () => {
      toast.success('All photos uploaded successfully!');
    },
  });
  
  // Effects management
  const {
    // State
    isProcessing,
    currentFilters,
    textOverlays,
    propOverlays,
    selectedPreset,
    selectedFrame,
    isRealTimeEnabled,
    previewQuality,
    error: effectsError,
    
    // Refs
    previewCanvasRef,
    outputCanvasRef,
    
    // Actions
    applyFilterPreset,
    updateFilter,
    updateFilters,
    addTextOverlay,
    updateTextOverlay,
    removeTextOverlay,
    addPropOverlay,
    updatePropOverlay,
    removePropOverlay,
    setSelectedFrame: setEffectsFrame,
    applyRealTimePreview,
    applyAllEffects,
    exportImage,
    toggleRealTimePreview,
    setPreviewQuality,
    resetAllEffects,
    performanceInfo,
  } = useEffects({
    enableRealTime: FEATURE_FLAGS.REAL_TIME_PREVIEW,
    autoOptimizePerformance: FEATURE_FLAGS.ADAPTIVE_QUALITY,
    maxHistorySize: EFFECTS_CONFIG.history.maxSize,
  });

  // Local state
  const [error, setError] = useState<string | null>(null);
  const [isCameraReady, setIsCameraReady] = useState(false);
  const [showEffectsPanel, setShowEffectsPanel] = useState(false);
  const [showPropsOverlay, setShowPropsOverlay] = useState(false);
  const [isMobile] = useState(detectMobileDevice());
  const [currentView, setCurrentView] = useState<'camera' | 'effects' | 'props'>('camera');
  const [isExporting, setIsExporting] = useState(false);
  const [uploadingPhotos, setUploadingPhotos] = useState<Set<string>>(new Set());

  // Refs
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const cameraRef = useRef<any>(null);
  const previewUpdateTimer = useRef<number>();

  // Get selected frame object
  const selectedFrameObject = useMemo((): WeddingFrame | null => {
    if (!selectedFrame) return null;
    return WEDDING_FRAMES.find(frame => frame.id === selectedFrame) || null;
  }, [selectedFrame]);

  // Initialize session and event if needed
  useEffect(() => {
    const initializeSession = async () => {
      if (!currentEvent) {
        // Try to get event code from URL params or storage
        const urlParams = new URLSearchParams(window.location.search);
        const eventCode = urlParams.get('event') || sessionStorage.getItem('current-event-code');
        
        if (eventCode) {
          // Try to join existing event
          try {
            await createGuestSession(eventCode);
          } catch (error) {
            setError('Invalid event code or event not found');
            return;
          }
        } else {
          // Show event setup or join modal
          navigate('/event-setup');
          return;
        }
      }

      if (!currentSession && currentEvent) {
        createSession(currentEvent.name);
      }
    };

    initializeSession();
  }, [currentSession, currentEvent, createSession, createGuestSession, navigate]);

  // Set up real-time preview
  useEffect(() => {
    if (!isRealTimeEnabled || !isCameraReady || !videoRef.current || !previewCanvasRef.current) {
      return;
    }

    const updatePreview = () => {
      if (videoRef.current && previewCanvasRef.current && !isProcessing) {
        applyRealTimePreview(videoRef.current, previewCanvasRef.current);
      }
    };

    // Start preview loop
    const startPreviewLoop = () => {
      updatePreview();
      previewUpdateTimer.current = requestAnimationFrame(startPreviewLoop);
    };

    startPreviewLoop();

    return () => {
      if (previewUpdateTimer.current) {
        cancelAnimationFrame(previewUpdateTimer.current);
      }
    };
  }, [isRealTimeEnabled, isCameraReady, isProcessing, applyRealTimePreview, currentFilters]);

  // Handle camera ready
  const handleCameraReady = useCallback(() => {
    setIsCameraReady(true);
    setError(null);
  }, []);

  // Handle camera error
  const handleCameraError = useCallback((errorMessage: string) => {
    setError(errorMessage);
    setIsCameraReady(false);
  }, []);

  // Handle photo capture with effects and upload
  const handlePhotoCapture = useCallback(async (
    blob: Blob, 
    metadata: { width: number; height: number; size: number; timestamp: number }
  ) => {
    if (isCapturing || isExporting || !currentEvent || !currentGuestSession) {
      setError('Cannot capture photo: missing event or session information');
      return;
    }

    setIsCapturing(true);
    setIsExporting(true);

    const photoId = `photo_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
    setUploadingPhotos(prev => new Set([...prev, photoId]));

    try {
      // Convert blob to File
      const file = new File([blob], `${photoId}.jpg`, { type: 'image/jpeg' });
      
      // Create temporary URL for immediate preview
      const tempUrl = URL.createObjectURL(blob);

      // Add to local photo store immediately for UI feedback
      addPhoto({
        id: photoId,
        url: tempUrl,
        metadata: {
          width: metadata.width,
          height: metadata.height,
          size: blob.size,
        },
      });

      // Prepare effects settings for upload
      const effectsSettings = {
        filters: currentFilters,
        textOverlays,
        propOverlays,
        selectedFrame,
        enableRealTimePreview: isRealTimeEnabled,
        previewQuality,
      };

      // Add to upload queue with effects
      const queueItemId = uploadQueue.addToQueue(
        file,
        currentEvent.id,
        currentGuestSession.session_token,
        effectsSettings,
        {
          quality: 'medium',
          generateThumbnail: true,
          guestInfo: {
            names: currentGuestSession.guest_names || undefined,
          },
          effectsApplied: effectsSettings,
          onProgress: (progress) => {
            // Update photo progress in store
            // This could be implemented in the photo store if needed
            console.log(`Upload progress for ${photoId}: ${progress}%`);
          },
        },
        {
          persist: true, // Persist to handle offline scenarios
          priority: false,
        }
      );

      console.log('Photo queued for upload:', {
        photoId,
        queueItemId,
        fileSize: `${(file.size / 1024).toFixed(1)}KB`,
        resolution: `${metadata.width}×${metadata.height}`,
        effects: {
          preset: selectedPreset,
          textOverlays: textOverlays.length,
          propOverlays: propOverlays.length,
          frame: selectedFrame,
        },
        eventId: currentEvent.id,
        sessionToken: currentGuestSession.session_token,
      });

      // Show success message
      toast.success('Photo captured! Processing and uploading...');

      // Clean up temporary URL after a delay
      setTimeout(() => {
        URL.revokeObjectURL(tempUrl);
        setUploadingPhotos(prev => {
          const newSet = new Set(prev);
          newSet.delete(photoId);
          return newSet;
        });
      }, 30000); // Clean up after 30 seconds

    } catch (err) {
      console.error('Failed to process and queue photo:', err);
      const errorMessage = err instanceof Error ? err.message : 'Failed to process photo';
      setError(errorMessage);
      toast.error(errorMessage);
      
      // Remove from uploading set
      setUploadingPhotos(prev => {
        const newSet = new Set(prev);
        newSet.delete(photoId);
        return newSet;
      });
    } finally {
      setIsExporting(false);
      setTimeout(() => setIsCapturing(false), 500);
    }
  }, [
    isCapturing,
    isExporting,
    currentEvent,
    currentGuestSession,
    currentFilters,
    textOverlays,
    propOverlays,
    selectedFrame,
    isRealTimeEnabled,
    previewQuality,
    selectedPreset,
    addPhoto,
    uploadQueue,
  ]);

  // Handle frame selection
  const handleFrameSelect = useCallback((frameId: string | null) => {
    setEffectsFrame(WEDDING_FRAMES.find(f => f.id === frameId) || null);
  }, [setEffectsFrame]);

  // Clear error
  const clearError = useCallback(() => {
    setError(null);
  }, []);

  // Handle mobile view switching
  const handleMobileViewChange = useCallback((view: 'camera' | 'effects' | 'props') => {
    setCurrentView(view);
    if (view === 'effects') {
      setShowEffectsPanel(true);
      setShowPropsOverlay(false);
    } else if (view === 'props') {
      setShowEffectsPanel(false);
      setShowPropsOverlay(true);
    } else {
      setShowEffectsPanel(false);
      setShowPropsOverlay(false);
    }
  }, []);

  // Get video element reference
  const handleVideoRef = useCallback((video: HTMLVideoElement | null) => {
    videoRef.current = video;
  }, []);

  // Show session setup loading
  if (!currentSession || !currentEvent) {
    return (
      <div className="max-w-4xl mx-auto">
        <div className="flex items-center justify-center h-96">
          <div className="text-center">
            <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-wedding-gold mx-auto mb-4"></div>
            <p className="text-gray-600">
              {!currentEvent 
                ? 'Connecting to wedding event...' 
                : 'Setting up your photo booth session...'
              }
            </p>
            {error && (
              <div className="mt-4 text-red-600 text-sm">
                <p>{error}</p>
                <button
                  onClick={() => navigate('/event-setup')}
                  className="mt-2 btn-secondary text-sm"
                >
                  Setup New Event
                </button>
              </div>
            )}
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className={`max-w-6xl mx-auto ${className}`}>
      {/* Header */}
      <div className="text-center mb-6 md:mb-8">
        <h1 className="text-2xl md:text-3xl font-elegant font-bold text-gray-900 mb-2">
          Wedding Photo Booth
        </h1>
        <div className="flex flex-col sm:flex-row items-center justify-center gap-2 sm:gap-4 text-gray-600">
          <span className="font-medium">{currentSession.eventName}</span>
          <span className="hidden sm:inline">•</span>
          <span>{currentSession.photos.length} photos taken</span>
          
          {/* Upload queue status */}
          {uploadQueue.stats.processing > 0 && (
            <>
              <span className="hidden sm:inline">•</span>
              <span className="inline-flex items-center gap-1 text-blue-600">
                <div className="animate-spin rounded-full h-4 w-4 border-2 border-blue-600 border-t-transparent"></div>
                {uploadQueue.stats.processing} uploading
              </span>
            </>
          )}
          
          {uploadQueue.stats.failed > 0 && (
            <>
              <span className="hidden sm:inline">•</span>
              <span className="inline-flex items-center gap-1 text-red-600">
                <svg className="w-4 h-4" fill="currentColor" viewBox="0 0 20 20">
                  <path fillRule="evenodd" d="M18 10a8 8 0 11-16 0 8 8 0 0116 0zm-7 4a1 1 0 11-2 0 1 1 0 012 0zm-1-9a1 1 0 00-1 1v4a1 1 0 102 0V6a1 1 0 00-1-1z" clipRule="evenodd" />
                </svg>
                {uploadQueue.stats.failed} failed
              </span>
            </>
          )}
          
          {isCameraReady && uploadQueue.stats.processing === 0 && (
            <>
              <span className="hidden sm:inline">•</span>
              <span className="inline-flex items-center gap-1 text-green-600">
                <svg className="w-4 h-4" fill="currentColor" viewBox="0 0 20 20">
                  <path fillRule="evenodd" d="M10 18a8 8 0 100-16 8 8 0 000 16zm3.707-9.293a1 1 0 00-1.414-1.414L9 10.586 7.707 9.293a1 1 0 00-1.414 1.414l2 2a1 1 0 001.414 0l4-4z" clipRule="evenodd" />
                </svg>
                Ready with Effects
              </span>
            </>
          )}
          
          {!uploadQueue.isOnline && (
            <>
              <span className="hidden sm:inline">•</span>
              <span className="inline-flex items-center gap-1 text-orange-600">
                <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 8v4m0 4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
                </svg>
                Offline Mode
              </span>
            </>
          )}
        </div>
      </div>

      {/* Error Banner */}
      {(error || effectsError) && (
        <div className="mb-6 bg-red-50 border border-red-200 rounded-lg p-4">
          <div className="flex items-center justify-between">
            <div className="flex items-center">
              <svg className="w-5 h-5 text-red-600 mr-3" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} 
                      d="M12 8v4m0 4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
              </svg>
              <span className="text-red-800 text-sm font-medium">{error || effectsError}</span>
            </div>
            <button
              onClick={clearError}
              className="text-red-600 hover:text-red-800 transition-colors"
            >
              <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
              </svg>
            </button>
          </div>
        </div>
      )}

      {/* Main Content - Desktop Layout */}
      {!isMobile && (
        <div className="grid grid-cols-1 lg:grid-cols-4 gap-6 mb-6">
          {/* Camera and Preview */}
          <div className="lg:col-span-3 space-y-4">
            <div className="relative">
              <CameraCapture
                ref={cameraRef}
                settings={cameraSettings}
                onPhotoCapture={handlePhotoCapture}
                onError={handleCameraError}
                onCameraReady={handleCameraReady}
                className="w-full"
                autoStart={true}
                showControls={true}
                showDeviceSelector={false}
                captureButtonSize="large"
              />
              
              {/* Real-time Effects Preview Overlay */}
              {isRealTimeEnabled && isCameraReady && (
                <div className="absolute inset-0 pointer-events-none">
                  <FilterPreview
                    videoSource={videoRef.current}
                    imageSource={null}
                    filters={currentFilters}
                    enabled={true}
                    quality={previewQuality}
                    className="w-full h-full"
                    adaptiveQuality={performanceInfo.canHandleRealTime}
                    showPerformanceInfo={false}
                  />
                </div>
              )}

              {/* Props Overlay */}
              {(textOverlays.length > 0 || propOverlays.length > 0) && (
                <div className="absolute inset-0">
                  <PropsOverlay
                    propOverlays={propOverlays}
                    textOverlays={textOverlays}
                    onPropUpdate={updatePropOverlay}
                    onPropRemove={removePropOverlay}
                    onTextUpdate={updateTextOverlay}
                    onTextRemove={removeTextOverlay}
                    canvasWidth={1920}
                    canvasHeight={1080}
                    disabled={isProcessing || isExporting}
                    showControls={true}
                    isMobile={false}
                  />
                </div>
              )}

              {/* Processing Overlay */}
              {isExporting && (
                <div className="absolute inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50">
                  <div className="bg-white rounded-lg p-6 text-center">
                    <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-wedding-gold mx-auto mb-4"></div>
                    <p className="text-gray-700 font-medium">Processing photo with effects...</p>
                  </div>
                </div>
              )}
            </div>
          </div>

          {/* Effects Panel */}
          <div className="lg:col-span-1">
            <EffectsPanel
              currentFilters={currentFilters}
              selectedPreset={selectedPreset}
              onFilterChange={updateFilter}
              onFiltersChange={updateFilters}
              onPresetChange={applyFilterPreset}
              onFrameSelect={handleFrameSelect}
              onPropAdd={addPropOverlay}
              onTextAdd={addTextOverlay}
              selectedFrame={selectedFrame}
              className="sticky top-4"
              isMobile={false}
              isRealTimeEnabled={isRealTimeEnabled}
              onRealTimeToggle={toggleRealTimePreview}
            />
          </div>
        </div>
      )}

      {/* Mobile Layout */}
      {isMobile && (
        <div className="space-y-4">
          {/* Mobile Navigation */}
          <div className="flex space-x-1 bg-gray-100 rounded-lg p-1">
            {[
              { id: 'camera', label: 'Camera', icon: '📷' },
              { id: 'effects', label: 'Effects', icon: '🎨' },
              { id: 'props', label: 'Props', icon: '💍' },
            ].map((tab) => (
              <button
                key={tab.id}
                onClick={() => handleMobileViewChange(tab.id as any)}
                className={`flex-1 flex items-center justify-center space-x-2 py-2 px-3 rounded-md text-sm font-medium transition-colors ${
                  currentView === tab.id
                    ? 'bg-wedding-gold text-white shadow-sm'
                    : 'text-gray-600 hover:text-gray-900'
                }`}
              >
                <span>{tab.icon}</span>
                <span>{tab.label}</span>
              </button>
            ))}
          </div>

          {/* Mobile Content */}
          {currentView === 'camera' && (
            <div className="relative">
              <CameraCapture
                settings={cameraSettings}
                onPhotoCapture={handlePhotoCapture}
                onError={handleCameraError}
                onCameraReady={handleCameraReady}
                className="w-full"
                autoStart={true}
                showControls={true}
                captureButtonSize="large"
              />
              
              {/* Mobile Effects Overlay */}
              {isRealTimeEnabled && (
                <div className="absolute inset-0 pointer-events-none">
                  <FilterPreview
                    videoSource={videoRef.current}
                    imageSource={null}
                    filters={currentFilters}
                    enabled={true}
                    quality={MOBILE_CONFIG.performance.reducedQuality}
                    className="w-full h-full"
                    adaptiveQuality={true}
                    showPerformanceInfo={false}
                  />
                </div>
              )}

              {/* Quick Effects Toggle */}
              <div className="absolute top-4 right-4">
                <button
                  onClick={toggleRealTimePreview}
                  className={`p-2 rounded-full ${
                    isRealTimeEnabled 
                      ? 'bg-wedding-gold text-white' 
                      : 'bg-black bg-opacity-50 text-white'
                  }`}
                >
                  <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 12a3 3 0 11-6 0 3 3 0 016 0z" />
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M2.458 12C3.732 7.943 7.523 5 12 5c4.478 0 8.268 2.943 9.542 7-1.274 4.057-5.064 7-9.542 7-4.477 0-8.268-2.943-9.542-7z" />
                  </svg>
                </button>
              </div>
            </div>
          )}

          {currentView === 'effects' && (
            <EffectsPanel
              currentFilters={currentFilters}
              selectedPreset={selectedPreset}
              onFilterChange={updateFilter}
              onFiltersChange={updateFilters}
              onPresetChange={applyFilterPreset}
              onFrameSelect={handleFrameSelect}
              onPropAdd={addPropOverlay}
              onTextAdd={addTextOverlay}
              selectedFrame={selectedFrame}
              className="w-full"
              isMobile={true}
              isRealTimeEnabled={isRealTimeEnabled}
              onRealTimeToggle={toggleRealTimePreview}
            />
          )}

          {currentView === 'props' && (
            <div className="space-y-4">
              <div className="bg-gray-100 rounded-lg p-4 text-center">
                <h3 className="font-medium text-gray-900 mb-2">Props & Text Overlays</h3>
                <p className="text-sm text-gray-600 mb-4">
                  Add wedding props and text to your photos. Switch back to Camera to see them in action!
                </p>
                <div className="grid grid-cols-2 gap-3">
                  <button
                    onClick={addTextOverlay}
                    className="flex items-center justify-center space-x-2 py-3 bg-wedding-gold text-white rounded-lg font-medium"
                  >
                    <span>📝</span>
                    <span>Add Text</span>
                  </button>
                  <button
                    onClick={() => addPropOverlay('heart-classic')}
                    className="flex items-center justify-center space-x-2 py-3 bg-pink-500 text-white rounded-lg font-medium"
                  >
                    <span>💕</span>
                    <span>Add Heart</span>
                  </button>
                </div>
              </div>
              
              {(textOverlays.length > 0 || propOverlays.length > 0) && (
                <div className="space-y-3">
                  <h4 className="font-medium text-gray-900">Active Overlays</h4>
                  {textOverlays.map((text) => (
                    <div key={text.id} className="flex items-center justify-between p-3 bg-white rounded-lg border">
                      <span className="truncate">📝 {text.text}</span>
                      <button
                        onClick={() => removeTextOverlay(text.id)}
                        className="text-red-500 hover:text-red-700"
                      >
                        ✕
                      </button>
                    </div>
                  ))}
                  {propOverlays.map((prop) => (
                    <div key={prop.id} className="flex items-center justify-between p-3 bg-white rounded-lg border">
                      <span className="truncate">🎨 {prop.type}</span>
                      <button
                        onClick={() => removePropOverlay(prop.id)}
                        className="text-red-500 hover:text-red-700"
                      >
                        ✕
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}
        </div>
      )}

      {/* Upload Queue Status Panel */}
      {(uploadQueue.stats.processing > 0 || uploadQueue.stats.failed > 0) && (
        <div className="bg-white rounded-lg border border-gray-200 p-4 mb-6">
          <div className="flex items-center justify-between mb-3">
            <h3 className="text-sm font-medium text-gray-900">Upload Status</h3>
            <div className="flex items-center gap-2">
              {uploadQueue.stats.processing > 0 && (
                <span className="text-xs text-blue-600 bg-blue-50 px-2 py-1 rounded">
                  {uploadQueue.stats.processing} uploading
                </span>
              )}
              {uploadQueue.stats.failed > 0 && (
                <span className="text-xs text-red-600 bg-red-50 px-2 py-1 rounded">
                  {uploadQueue.stats.failed} failed
                </span>
              )}
            </div>
          </div>
          
          {uploadQueue.stats.failed > 0 && (
            <div className="flex items-center justify-between">
              <p className="text-xs text-gray-600">
                Some uploads failed. They will retry automatically when online.
              </p>
              <div className="flex gap-2">
                <button
                  onClick={uploadQueue.clearFailed}
                  className="text-xs text-gray-500 hover:text-gray-700"
                >
                  Clear Failed
                </button>
                <button
                  onClick={uploadQueue.resumeProcessing}
                  className="text-xs text-blue-600 hover:text-blue-700"
                >
                  Retry All
                </button>
              </div>
            </div>
          )}
        </div>
      )}

      {/* Action Bar */}
      <div className="flex flex-col sm:flex-row gap-4 mb-6">
        {/* Gallery Button */}
        <button
          onClick={() => navigate(ROUTES.GALLERY + `?event=${currentEvent?.code}`)}
          className="flex-1 flex items-center justify-center gap-3 bg-gray-100 hover:bg-gray-200 text-gray-800 font-medium py-3 px-6 rounded-xl transition-all duration-200 hover:shadow-md"
        >
          <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} 
                  d="M4 16l4.586-4.586a2 2 0 012.828 0L16 16m-2-2l1.586-1.586a2 2 0 012.828 0L20 14m-6-6h.01M6 20h12a2 2 0 002-2V6a2 2 0 00-2-2H6a2 2 0 00-2 2v12a2 2 0 002 2z" />
          </svg>
          View Gallery ({currentSession.photos.length})
        </button>

        {/* Reset Effects Button */}
        {(selectedPreset !== 'original' || textOverlays.length > 0 || propOverlays.length > 0 || selectedFrame) && (
          <button
            onClick={resetAllEffects}
            className="flex-1 sm:flex-none flex items-center justify-center gap-3 bg-orange-100 hover:bg-orange-200 text-orange-800 font-medium py-3 px-6 rounded-xl transition-all duration-200 hover:shadow-md"
          >
            <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15" />
            </svg>
            Reset Effects
          </button>
        )}

        {/* Event Info Button */}
        <button
          onClick={() => {
            toast.info(
              `Event: ${currentEvent?.name}\nCode: ${currentEvent?.code}\nVenue: ${currentEvent?.venue || 'Not specified'}`,
              { duration: 5000 }
            );
          }}
          className="flex-1 sm:flex-none flex items-center justify-center gap-3 bg-blue-100 hover:bg-blue-200 text-blue-800 font-medium py-3 px-6 rounded-xl transition-all duration-200 hover:shadow-md"
        >
          <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13 16h-1v-4h-1m1-4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
          </svg>
          Event Info
        </button>

        {/* Home Button */}
        <button
          onClick={() => navigate(ROUTES.HOME)}
          className="flex-1 sm:flex-none flex items-center justify-center gap-3 bg-wedding-gold hover:bg-yellow-600 text-white font-medium py-3 px-6 rounded-xl transition-all duration-200 hover:shadow-md"
        >
          <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} 
                  d="M3 12l2-2m0 0l7-7 7 7M5 10v10a1 1 0 001 1h3m0 0V11a1 1 0 011-1h2a1 1 0 011 1v10m0 0h3a1 1 0 001-1V10" />
          </svg>
          Home
        </button>
      </div>

      {/* Performance Info for Debug */}
      {performanceInfo && !performanceInfo.canHandleRealTime && (
        <div className="text-center text-sm text-gray-500">
          <p>Performance optimized for your device • Quality: {(performanceInfo.currentQuality * 100).toFixed(0)}%</p>
        </div>
      )}

      {/* Hidden canvases for processing */}
      <canvas ref={previewCanvasRef} className="hidden" />
      <canvas ref={outputCanvasRef} className="hidden" />
    </div>
  );
};

export default CameraWithEffects;