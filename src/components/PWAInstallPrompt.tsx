import React, { useState, useEffect } from 'react';
import { Button } from './UI';

interface BeforeInstallPromptEvent extends Event {
  readonly platforms: string[];
  readonly userChoice: Promise<{
    outcome: 'accepted' | 'dismissed';
    platform: string;
  }>;
  prompt(): Promise<void>;
}

interface PWAInstallPromptProps {
  onInstall?: () => void;
  onDismiss?: () => void;
  autoShow?: boolean;
  showAfterDelay?: number;
}

/**
 * PWA Installation prompt component
 * Handles the native install banner and provides custom UI
 */
export function PWAInstallPrompt({
  onInstall,
  onDismiss,
  autoShow = true,
  showAfterDelay = 10000 // 10 seconds
}: PWAInstallPromptProps) {
  const [deferredPrompt, setDeferredPrompt] = useState<BeforeInstallPromptEvent | null>(null);
  const [showCustomPrompt, setShowCustomPrompt] = useState(false);
  const [isInstalled, setIsInstalled] = useState(false);
  const [isInstalling, setIsInstalling] = useState(false);
  const [userDismissed, setUserDismissed] = useState(false);

  useEffect(() => {
    // Check if app is already installed
    checkInstallationStatus();

    // Listen for beforeinstallprompt event
    const handleBeforeInstallPrompt = (e: Event) => {
      e.preventDefault();
      console.log('[PWA] beforeinstallprompt event fired');
      setDeferredPrompt(e as BeforeInstallPromptEvent);
      
      // Show custom prompt after delay if auto-show is enabled
      if (autoShow && !userDismissed) {
        setTimeout(() => {
          setShowCustomPrompt(true);
        }, showAfterDelay);
      }
    };

    // Listen for appinstalled event
    const handleAppInstalled = () => {
      console.log('[PWA] App installed successfully');
      setIsInstalled(true);
      setShowCustomPrompt(false);
      setDeferredPrompt(null);
      onInstall?.();
    };

    window.addEventListener('beforeinstallprompt', handleBeforeInstallPrompt);
    window.addEventListener('appinstalled', handleAppInstalled);

    return () => {
      window.removeEventListener('beforeinstallprompt', handleBeforeInstallPrompt);
      window.removeEventListener('appinstalled', handleAppInstalled);
    };
  }, [autoShow, showAfterDelay, userDismissed, onInstall]);

  const checkInstallationStatus = () => {
    // Check if running as PWA
    const isStandalone = window.matchMedia('(display-mode: standalone)').matches;
    const isInWebAppiOS = (window.navigator as any).standalone === true;
    const isInWebAppChrome = window.matchMedia('(display-mode: standalone)').matches;
    
    setIsInstalled(isStandalone || isInWebAppiOS || isInWebAppChrome);
  };

  const handleInstall = async () => {
    if (!deferredPrompt) {
      console.warn('[PWA] No deferred prompt available');
      return;
    }

    setIsInstalling(true);

    try {
      // Show native install prompt
      await deferredPrompt.prompt();
      
      // Wait for user choice
      const choiceResult = await deferredPrompt.userChoice;
      
      console.log('[PWA] User choice:', choiceResult);
      
      if (choiceResult.outcome === 'accepted') {
        console.log('[PWA] User accepted the install prompt');
      } else {
        console.log('[PWA] User dismissed the install prompt');
        handleDismiss();
      }
      
    } catch (error) {
      console.error('[PWA] Install prompt failed:', error);
    } finally {
      setIsInstalling(false);
      setDeferredPrompt(null);
      setShowCustomPrompt(false);
    }
  };

  const handleDismiss = () => {
    setShowCustomPrompt(false);
    setUserDismissed(true);
    
    // Store dismissal in localStorage to respect user choice
    localStorage.setItem('pwa-install-dismissed', Date.now().toString());
    
    onDismiss?.();
  };

  const handleManualShow = () => {
    if (deferredPrompt && !isInstalled) {
      setShowCustomPrompt(true);
    }
  };

  // Don't show anything if already installed
  if (isInstalled) {
    return null;
  }

  // Check if user previously dismissed (within last 7 days)
  const dismissedTime = localStorage.getItem('pwa-install-dismissed');
  if (dismissedTime) {
    const daysSinceDismissal = (Date.now() - parseInt(dismissedTime)) / (1000 * 60 * 60 * 24);
    if (daysSinceDismissal < 7) {
      return null;
    }
  }

  return (
    <>
      {/* Custom install prompt overlay */}
      {showCustomPrompt && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black bg-opacity-50 p-4">
          <div className="bg-white rounded-2xl p-6 max-w-sm w-full shadow-2xl">
            <div className="text-center">
              <div className="mb-4">
                <div className="w-16 h-16 mx-auto bg-rose-100 rounded-full flex items-center justify-center">
                  <svg className="w-8 h-8 text-rose-500" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 18h.01M8 21h8a2 2 0 002-2V5a2 2 0 00-2-2H8a2 2 0 00-2 2v14a2 2 0 002 2z" />
                  </svg>
                </div>
              </div>
              
              <h3 className="text-lg font-semibold text-gray-900 mb-2">
                Install Wedding Frame
              </h3>
              
              <p className="text-gray-600 text-sm mb-6">
                Install our app for the best wedding photo experience. Works offline and loads instantly!
              </p>
              
              <div className="space-y-3">
                <Button
                  onClick={handleInstall}
                  disabled={isInstalling}
                  className="w-full bg-rose-500 hover:bg-rose-600 text-white py-3"
                >
                  {isInstalling ? (
                    <div className="flex items-center justify-center">
                      <div className="animate-spin rounded-full h-4 w-4 border-b-2 border-white mr-2"></div>
                      Installing...
                    </div>
                  ) : (
                    'Install App'
                  )}
                </Button>
                
                <button
                  onClick={handleDismiss}
                  className="w-full text-gray-500 hover:text-gray-700 py-2 text-sm"
                >
                  Not now
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Manual install trigger (for components to use) */}
      {deferredPrompt && !showCustomPrompt && (
        <button
          onClick={handleManualShow}
          className="hidden"
          data-testid="manual-install-trigger"
        >
          Show Install Prompt
        </button>
      )}
    </>
  );
}

/**
 * Hook for managing PWA installation state
 */
export function usePWAInstall() {
  const [canInstall, setCanInstall] = useState(false);
  const [isInstalled, setIsInstalled] = useState(false);

  useEffect(() => {
    const checkInstallability = () => {
      // Check if running as PWA
      const isStandalone = window.matchMedia('(display-mode: standalone)').matches;
      const isInWebAppiOS = (window.navigator as any).standalone === true;
      
      setIsInstalled(isStandalone || isInWebAppiOS);
    };

    const handleBeforeInstallPrompt = () => {
      setCanInstall(true);
    };

    const handleAppInstalled = () => {
      setIsInstalled(true);
      setCanInstall(false);
    };

    checkInstallability();
    
    window.addEventListener('beforeinstallprompt', handleBeforeInstallPrompt);
    window.addEventListener('appinstalled', handleAppInstalled);

    return () => {
      window.removeEventListener('beforeinstallprompt', handleBeforeInstallPrompt);
      window.removeEventListener('appinstalled', handleAppInstalled);
    };
  }, []);

  return { canInstall, isInstalled };
}

/**
 * Compact install banner component for header/footer
 */
export function PWAInstallBanner({ className = '' }: { className?: string }) {
  const { canInstall, isInstalled } = usePWAInstall();
  const [isVisible, setIsVisible] = useState(false);

  useEffect(() => {
    // Show banner after 5 seconds if install is possible
    if (canInstall && !isInstalled) {
      const timer = setTimeout(() => setIsVisible(true), 5000);
      return () => clearTimeout(timer);
    }
  }, [canInstall, isInstalled]);

  if (!isVisible || isInstalled) return null;

  return (
    <div className={`bg-rose-50 border-l-4 border-rose-400 p-4 ${className}`}>
      <div className="flex items-center justify-between">
        <div className="flex items-center">
          <div className="flex-shrink-0">
            <svg className="h-5 w-5 text-rose-400" viewBox="0 0 20 20" fill="currentColor">
              <path fillRule="evenodd" d="M8.257 3.099c.765-1.36 2.722-1.36 3.486 0l5.58 9.92c.75 1.334-.213 2.98-1.742 2.98H4.42c-1.53 0-2.493-1.646-1.743-2.98l5.58-9.92zM11 13a1 1 0 11-2 0 1 1 0 012 0zm-1-8a1 1 0 00-1 1v3a1 1 0 002 0V6a1 1 0 00-1-1z" clipRule="evenodd" />
            </svg>
          </div>
          <div className="ml-3">
            <p className="text-sm text-rose-700">
              Install our app for the best experience
            </p>
          </div>
        </div>
        <div className="flex space-x-2">
          <button
            onClick={() => {
              // Trigger the install prompt
              const event = new Event('show-install-prompt');
              window.dispatchEvent(event);
            }}
            className="text-sm text-rose-600 hover:text-rose-800 font-medium"
          >
            Install
          </button>
          <button
            onClick={() => setIsVisible(false)}
            className="text-sm text-rose-400 hover:text-rose-600"
          >
            ×
          </button>
        </div>
      </div>
    </div>
  );
}