import React, { useState, useEffect } from 'react';
import { Button } from './UI';

interface UpdateState {
  available: boolean;
  installing: boolean;
  ready: boolean;
  error: string | null;
}

interface AppUpdateNotificationProps {
  onUpdate?: () => void;
  onDismiss?: () => void;
  autoCheck?: boolean;
  checkInterval?: number;
}

/**
 * App update notification component
 * Handles service worker updates and provides user feedback
 */
export function AppUpdateNotification({
  onUpdate,
  onDismiss,
  autoCheck = true,
  checkInterval = 30000 // 30 seconds
}: AppUpdateNotificationProps) {
  const [updateState, setUpdateState] = useState<UpdateState>({
    available: false,
    installing: false,
    ready: false,
    error: null
  });
  const [showNotification, setShowNotification] = useState(false);
  const [waitingWorker, setWaitingWorker] = useState<ServiceWorker | null>(null);

  useEffect(() => {
    if ('serviceWorker' in navigator) {
      setupServiceWorkerListeners();
      
      if (autoCheck) {
        checkForUpdates();
        
        // Set up periodic update checks
        const interval = setInterval(checkForUpdates, checkInterval);
        return () => clearInterval(interval);
      }
    }
  }, [autoCheck, checkInterval]);

  const setupServiceWorkerListeners = async () => {
    try {
      const registration = await navigator.serviceWorker.ready;

      // Listen for new service worker installations
      registration.addEventListener('updatefound', () => {
        console.log('[AppUpdate] New service worker installing');
        
        const newWorker = registration.installing;
        if (!newWorker) return;

        setUpdateState(prev => ({ ...prev, installing: true, available: true }));

        newWorker.addEventListener('statechange', () => {
          console.log('[AppUpdate] Service worker state changed:', newWorker.state);
          
          if (newWorker.state === 'installed') {
            if (navigator.serviceWorker.controller) {
              // New update available
              console.log('[AppUpdate] New content is available and will be used when all tabs are closed');
              setWaitingWorker(newWorker);
              setUpdateState(prev => ({ 
                ...prev, 
                installing: false, 
                ready: true 
              }));
              setShowNotification(true);
            } else {
              // Content is cached for first time
              console.log('[AppUpdate] Content is cached for offline use');
              setUpdateState(prev => ({ 
                ...prev, 
                installing: false 
              }));
            }
          } else if (newWorker.state === 'redundant') {
            console.log('[AppUpdate] New service worker was redundant');
            setUpdateState(prev => ({ 
              ...prev, 
              installing: false,
              error: 'Update failed - please refresh manually'
            }));
          }
        });
      });

      // Check if there's already a waiting worker
      if (registration.waiting) {
        console.log('[AppUpdate] Service worker waiting');
        setWaitingWorker(registration.waiting);
        setUpdateState(prev => ({ 
          ...prev, 
          available: true, 
          ready: true 
        }));
        setShowNotification(true);
      }

      // Listen for controlling service worker changes
      navigator.serviceWorker.addEventListener('controllerchange', () => {
        console.log('[AppUpdate] Controller changed, reloading page');
        window.location.reload();
      });

    } catch (error) {
      console.error('[AppUpdate] Service worker setup failed:', error);
      setUpdateState(prev => ({ 
        ...prev, 
        error: 'Failed to set up app updates'
      }));
    }
  };

  const checkForUpdates = async () => {
    if (!('serviceWorker' in navigator)) return;

    try {
      console.log('[AppUpdate] Checking for updates...');
      const registration = await navigator.serviceWorker.ready;
      await registration.update();
    } catch (error) {
      console.error('[AppUpdate] Update check failed:', error);
    }
  };

  const handleUpdate = async () => {
    if (!waitingWorker) {
      console.warn('[AppUpdate] No waiting worker available');
      return;
    }

    try {
      console.log('[AppUpdate] Applying update...');
      
      // Tell the waiting service worker to skip waiting
      waitingWorker.postMessage({ type: 'SKIP_WAITING' });
      
      setUpdateState(prev => ({ 
        ...prev, 
        installing: true 
      }));
      
      onUpdate?.();
      
    } catch (error) {
      console.error('[AppUpdate] Failed to apply update:', error);
      setUpdateState(prev => ({ 
        ...prev, 
        error: 'Failed to apply update'
      }));
    }
  };

  const handleDismiss = () => {
    setShowNotification(false);
    onDismiss?.();
    
    // Store dismissal time to avoid showing again too soon
    localStorage.setItem('update-dismissed', Date.now().toString());
  };

  const handleRefresh = () => {
    window.location.reload();
  };

  // Don't show notification if user recently dismissed it (within 1 hour)
  const dismissedTime = localStorage.getItem('update-dismissed');
  if (dismissedTime) {
    const hoursSinceDismissal = (Date.now() - parseInt(dismissedTime)) / (1000 * 60 * 60);
    if (hoursSinceDismissal < 1) {
      return null;
    }
  }

  if (!showNotification || !updateState.available) {
    return null;
  }

  return (
    <>
      {/* Update notification banner */}
      <div className="fixed top-0 left-0 right-0 z-50 bg-blue-600 text-white shadow-lg">
        <div className="max-w-7xl mx-auto px-4 py-3">
          <div className="flex items-center justify-between">
            <div className="flex items-center">
              <div className="flex-shrink-0">
                {updateState.installing ? (
                  <div className="animate-spin rounded-full h-5 w-5 border-b-2 border-white"></div>
                ) : (
                  <svg className="h-5 w-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 16v1a3 3 0 003 3h10a3 3 0 003-3v-1m-4-8l-4-4m0 0L8 8m4-4v12" />
                  </svg>
                )}
              </div>
              <div className="ml-3">
                <p className="text-sm font-medium">
                  {updateState.installing 
                    ? 'Updating app...' 
                    : 'App update available'
                  }
                </p>
                <p className="text-xs text-blue-100">
                  {updateState.installing 
                    ? 'Please wait while we apply the latest updates'
                    : 'New features and improvements are ready to install'
                  }
                </p>
              </div>
            </div>

            <div className="flex items-center space-x-2">
              {!updateState.installing && (
                <>
                  <Button
                    onClick={handleUpdate}
                    size="sm"
                    className="bg-white text-blue-600 hover:bg-blue-50"
                  >
                    Update Now
                  </Button>
                  <button
                    onClick={handleDismiss}
                    className="text-blue-100 hover:text-white p-1"
                  >
                    <svg className="h-4 w-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                    </svg>
                  </button>
                </>
              )}
            </div>
          </div>
        </div>
      </div>

      {/* Error notification */}
      {updateState.error && (
        <div className="fixed bottom-4 right-4 bg-red-600 text-white rounded-lg shadow-lg p-4 max-w-sm">
          <div className="flex items-start">
            <svg className="h-5 w-5 text-red-200 mr-3 mt-0.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 8v4m0 4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
            </svg>
            <div className="flex-1">
              <h4 className="text-sm font-medium">Update Error</h4>
              <p className="text-xs text-red-100 mt-1">{updateState.error}</p>
              <div className="mt-2">
                <Button
                  onClick={handleRefresh}
                  size="sm"
                  className="bg-red-700 hover:bg-red-800 text-white text-xs"
                >
                  Refresh Page
                </Button>
              </div>
            </div>
            <button
              onClick={() => setUpdateState(prev => ({ ...prev, error: null }))}
              className="text-red-200 hover:text-white ml-2"
            >
              <svg className="h-4 w-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
              </svg>
            </button>
          </div>
        </div>
      )}
    </>
  );
}

/**
 * Hook for managing app update state
 */
export function useAppUpdate() {
  const [updateAvailable, setUpdateAvailable] = useState(false);
  const [updateReady, setUpdateReady] = useState(false);
  const [installing, setInstalling] = useState(false);

  useEffect(() => {
    if (!('serviceWorker' in navigator)) return;

    const setupUpdateHandlers = async () => {
      const registration = await navigator.serviceWorker.ready;

      registration.addEventListener('updatefound', () => {
        setUpdateAvailable(true);
        
        const newWorker = registration.installing;
        if (!newWorker) return;

        newWorker.addEventListener('statechange', () => {
          if (newWorker.state === 'installed' && navigator.serviceWorker.controller) {
            setUpdateReady(true);
          }
        });
      });

      if (registration.waiting) {
        setUpdateAvailable(true);
        setUpdateReady(true);
      }
    };

    setupUpdateHandlers();
  }, []);

  const applyUpdate = async () => {
    if (!('serviceWorker' in navigator)) return false;

    try {
      const registration = await navigator.serviceWorker.ready;
      const waitingWorker = registration.waiting;
      
      if (!waitingWorker) return false;

      setInstalling(true);
      waitingWorker.postMessage({ type: 'SKIP_WAITING' });
      
      return true;
    } catch (error) {
      console.error('[useAppUpdate] Failed to apply update:', error);
      setInstalling(false);
      return false;
    }
  };

  return {
    updateAvailable,
    updateReady,
    installing,
    applyUpdate
  };
}

/**
 * Simple update toast notification
 */
export function UpdateToast() {
  const { updateReady, applyUpdate } = useAppUpdate();
  const [isVisible, setIsVisible] = useState(false);

  useEffect(() => {
    if (updateReady) {
      setIsVisible(true);
    }
  }, [updateReady]);

  if (!isVisible) return null;

  return (
    <div className="fixed bottom-4 left-4 bg-white rounded-lg shadow-xl border p-4 max-w-sm">
      <div className="flex items-center">
        <div className="flex-shrink-0">
          <div className="w-8 h-8 bg-green-100 rounded-full flex items-center justify-center">
            <svg className="w-5 h-5 text-green-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 16v1a3 3 0 003 3h10a3 3 0 003-3v-1m-4-8l-4-4m0 0L8 8m4-4v12" />
            </svg>
          </div>
        </div>
        <div className="ml-3 flex-1">
          <p className="text-sm font-medium text-gray-900">Update Available</p>
          <p className="text-xs text-gray-500">Restart to get the latest version</p>
        </div>
      </div>
      <div className="mt-3 flex space-x-2">
        <Button
          onClick={applyUpdate}
          size="sm"
          className="bg-green-600 hover:bg-green-700 text-white"
        >
          Update
        </Button>
        <button
          onClick={() => setIsVisible(false)}
          className="text-sm text-gray-500 hover:text-gray-700"
        >
          Later
        </button>
      </div>
    </div>
  );
}