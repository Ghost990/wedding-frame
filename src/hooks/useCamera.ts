import { useState, useRef, useEffect, useCallback } from 'react';
import type { CameraSettings } from '../types';
import { cameraService, type MediaDeviceInfo, type ImageProcessingOptions } from '../services/camera';

export interface CameraHookState {
  isActive: boolean;
  isLoading: boolean;
  error: string | null;
  devices: MediaDeviceInfo[];
  currentDevice: MediaDeviceInfo | null;
  hasMultipleCameras: boolean;
  isMobile: boolean;
  torchEnabled: boolean;
  torchSupported: boolean;
}

export const useCamera = () => {
  const videoRef = useRef<HTMLVideoElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [stream, setStream] = useState<MediaStream | null>(null);
  const [state, setState] = useState<CameraHookState>({
    isActive: false,
    isLoading: false,
    error: null,
    devices: [],
    currentDevice: null,
    hasMultipleCameras: false,
    isMobile: cameraService.isMobile(),
    torchEnabled: false,
    torchSupported: false,
  });

  /**
   * Update state partially
   */
  const updateState = useCallback((updates: Partial<CameraHookState>) => {
    setState(prev => ({ ...prev, ...updates }));
  }, []);

  /**
   * Initialize camera devices
   */
  const initializeDevices = useCallback(async () => {
    try {
      if (!cameraService.isSupported()) {
        throw new Error('Camera API not supported on this device');
      }

      updateState({ isLoading: true, error: null });
      const devices = await cameraService.getVideoDevices();
      
      updateState({
        devices,
        hasMultipleCameras: devices.length > 1,
        isLoading: false,
      });

      return devices;
    } catch (error) {
      const errorMessage = error instanceof Error ? error.message : 'Failed to initialize camera devices';
      updateState({ error: errorMessage, isLoading: false });
      throw error;
    }
  }, [updateState]);

  /**
   * Start camera with enhanced settings
   */
  const startCamera = useCallback(async (settings: CameraSettings) => {
    try {
      updateState({ isLoading: true, error: null });

      // Stop existing stream
      cameraService.stopStream();

      // Get optimal constraints
      const constraints = cameraService.getOptimalConstraints(
        settings.facingMode,
        settings.resolution
      );

      // Start new stream
      const mediaStream = await cameraService.startStream(constraints);
      setStream(mediaStream);

      // Set video source
      if (videoRef.current) {
        videoRef.current.srcObject = mediaStream;
        
        // Wait for video to load to get actual dimensions
        await new Promise<void>((resolve) => {
          if (videoRef.current) {
            videoRef.current.onloadedmetadata = () => resolve();
          }
        });
      }

      // Check torch support
      const capabilities = cameraService.getCameraCapabilities();
      const torchSupported = capabilities?.torch === true;

      // Find current device
      const cameraSettings = cameraService.getCameraSettings();
      const currentDevice = state.devices.find(
        device => device.deviceId === cameraSettings?.deviceId
      ) || null;

      updateState({
        isActive: true,
        isLoading: false,
        currentDevice,
        torchSupported,
        torchEnabled: false,
      });
    } catch (error) {
      let errorMessage = 'Failed to access camera';
      
      if (error instanceof Error) {
        errorMessage = error.message;
      }

      updateState({ 
        error: errorMessage, 
        isActive: false, 
        isLoading: false 
      });
      console.error('Camera start error:', error);
      throw error;
    }
  }, [state.devices, updateState]);

  /**
   * Stop camera
   */
  const stopCamera = useCallback(() => {
    cameraService.stopStream();
    setStream(null);
    updateState({ 
      isActive: false, 
      torchEnabled: false 
    });
  }, [updateState]);

  /**
   * Switch between available cameras
   */
  const switchCamera = useCallback(async (settings: CameraSettings) => {
    if (!state.hasMultipleCameras) return;

    try {
      const newFacingMode = settings.facingMode === 'user' ? 'environment' : 'user';
      await startCamera({
        ...settings,
        facingMode: newFacingMode,
      });
    } catch (error) {
      console.error('Failed to switch camera:', error);
    }
  }, [state.hasMultipleCameras, startCamera]);

  /**
   * Switch to specific device
   */
  const switchToDevice = useCallback(async (deviceId: string, settings: CameraSettings) => {
    try {
      updateState({ isLoading: true });

      const constraints = cameraService.getOptimalConstraints(
        settings.facingMode,
        settings.resolution
      );
      constraints.deviceId = deviceId;

      const mediaStream = await cameraService.startStream(constraints);
      setStream(mediaStream);

      if (videoRef.current) {
        videoRef.current.srcObject = mediaStream;
      }

      const currentDevice = state.devices.find(device => device.deviceId === deviceId) || null;
      updateState({ 
        isActive: true, 
        isLoading: false, 
        currentDevice 
      });
    } catch (error) {
      const errorMessage = error instanceof Error ? error.message : 'Failed to switch camera';
      updateState({ error: errorMessage, isLoading: false });
      throw error;
    }
  }, [state.devices, updateState]);

  /**
   * Toggle flashlight/torch
   */
  const toggleTorch = useCallback(async () => {
    if (!state.torchSupported) return false;

    try {
      const newTorchState = await cameraService.toggleTorch();
      updateState({ torchEnabled: newTorchState });
      return newTorchState;
    } catch (error) {
      console.error('Failed to toggle torch:', error);
      return state.torchEnabled;
    }
  }, [state.torchSupported, state.torchEnabled, updateState]);

  /**
   * Capture photo with enhanced processing
   */
  const capturePhoto = useCallback(async (
    options: Partial<ImageProcessingOptions> = {}
  ): Promise<Blob | null> => {
    if (!videoRef.current || !state.isActive) {
      console.error('Video not ready for capture');
      return null;
    }

    try {
      const defaultOptions: Partial<ImageProcessingOptions> = {
        quality: 0.92,
        format: 'jpeg',
        maxWidth: 1920,
        maxHeight: 1080,
        maintainAspectRatio: true,
      };

      const finalOptions = { ...defaultOptions, ...options };
      
      const blob = await cameraService.captureImageFromVideo(
        videoRef.current,
        finalOptions
      );

      return blob;
    } catch (error) {
      console.error('Photo capture failed:', error);
      return null;
    }
  }, [state.isActive]);

  /**
   * Capture high-quality photo
   */
  const captureHighQualityPhoto = useCallback(async (): Promise<Blob | null> => {
    return capturePhoto({
      quality: 0.95,
      format: 'jpeg',
      maxWidth: 2560,
      maxHeight: 1440,
    });
  }, [capturePhoto]);

  /**
   * Get camera info
   */
  const getCameraInfo = useCallback(() => {
    const settings = cameraService.getCameraSettings();
    const capabilities = cameraService.getCameraCapabilities();
    
    return {
      settings,
      capabilities,
      actualResolution: settings ? {
        width: settings.width,
        height: settings.height,
      } : null,
    };
  }, []);

  /**
   * Retry camera initialization
   */
  const retry = useCallback(async (settings: CameraSettings) => {
    try {
      await initializeDevices();
      await startCamera(settings);
    } catch (error) {
      console.error('Retry failed:', error);
    }
  }, [initializeDevices, startCamera]);

  // Initialize devices on mount
  useEffect(() => {
    initializeDevices().catch(console.error);
  }, [initializeDevices]);

  // Cleanup on unmount
  useEffect(() => {
    return () => {
      stopCamera();
      cameraService.cleanup();
    };
  }, [stopCamera]);

  return {
    // Refs
    videoRef,
    canvasRef,
    
    // State
    ...state,
    
    // Stream
    stream,
    
    // Actions
    startCamera,
    stopCamera,
    switchCamera,
    switchToDevice,
    toggleTorch,
    capturePhoto,
    captureHighQualityPhoto,
    initializeDevices,
    getCameraInfo,
    retry,
  };
};