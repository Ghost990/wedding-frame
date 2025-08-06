import React, { useEffect, useState, ErrorInfo } from 'react';
import { BrowserRouter as Router, Routes, Route, Navigate } from 'react-router-dom';
import Layout from './components/Layout';
import MobileLayout from './components/Layout/MobileLayout';
import Home from './components/Home';
import CameraWithEffects from './components/CameraWithEffects';
import Gallery from './components/Gallery';
import EventSetup from './components/EventSetup';
import EventJoin from './components/EventJoin';
import { ToastContainer, toast } from './components/UI/Toast';
import { useEvent } from './hooks/useEvent';
import { ROUTES } from './utils/constants';
import { addResourceHints } from './utils/performance.tsx';

// Error Boundary Component
class ErrorBoundary extends React.Component<
  { children: React.ReactNode },
  { hasError: boolean; error: Error | null; errorInfo: ErrorInfo | null }
> {
  constructor(props: { children: React.ReactNode }) {
    super(props);
    this.state = { hasError: false, error: null, errorInfo: null };
  }

  static getDerivedStateFromError(error: Error) {
    return { hasError: true };
  }

  componentDidCatch(error: Error, errorInfo: ErrorInfo) {
    this.setState({
      error,
      errorInfo,
    });
    
    // Log error to console and potentially to error reporting service
    console.error('Error Boundary caught an error:', error, errorInfo);
    
    // Show user-friendly error message
    toast.error('An unexpected error occurred. Please refresh the page.');
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen bg-gradient-to-br from-yellow-50 to-pink-50 flex items-center justify-center p-4">
          <div className="max-w-md mx-auto text-center">
            <div className="w-24 h-24 bg-red-50 rounded-full mx-auto mb-6 flex items-center justify-center">
              <svg className="w-12 h-12 text-red-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 8v4m0 4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
              </svg>
            </div>
            <h1 className="text-2xl font-bold text-gray-900 mb-4">Oops! Something went wrong</h1>
            <p className="text-gray-600 mb-6">
              We're sorry, but something unexpected happened. Please try refreshing the page.
            </p>
            <div className="space-y-3">
              <button
                onClick={() => window.location.reload()}
                className="w-full btn-primary"
              >
                Refresh Page
              </button>
              <button
                onClick={() => {
                  localStorage.clear();
                  window.location.href = '/';
                }}
                className="w-full btn-secondary"
              >
                Reset & Go Home
              </button>
            </div>
            
            {process.env.NODE_ENV === 'development' && this.state.error && (
              <details className="mt-6 text-left">
                <summary className="cursor-pointer text-sm text-gray-500 hover:text-gray-700">
                  Technical Details (Development)
                </summary>
                <div className="mt-2 p-3 bg-gray-100 rounded text-xs font-mono text-red-800 whitespace-pre-wrap">
                  {this.state.error.toString()}
                  {this.state.errorInfo?.componentStack}
                </div>
              </details>
            )}
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}

// Protected Route Component
const ProtectedRoute: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const { currentEvent, isLoading } = useEvent();
  
  if (isLoading) {
    return (
      <div className="min-h-screen bg-gradient-to-br from-yellow-50 to-pink-50 flex items-center justify-center">
        <div className="text-center">
          <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-wedding-gold mx-auto mb-4"></div>
          <p className="text-gray-600">Loading...</p>
        </div>
      </div>
    );
  }
  
  if (!currentEvent) {
    return <Navigate to="/event-setup" replace />;
  }
  
  return <>{children}</>;
};

const App: React.FC = () => {
  const [isMobile, setIsMobile] = useState(false);
  const { currentEvent, isLoading: eventLoading } = useEvent();

  // Detect mobile device and screen size
  useEffect(() => {
    const checkMobile = () => {
      const isMobileDevice = /Android|webOS|iPhone|iPad|iPod|BlackBerry|IEMobile|Opera Mini/i.test(navigator.userAgent);
      const isSmallScreen = window.innerWidth < 768;
      setIsMobile(isMobileDevice || isSmallScreen);
    };

    checkMobile();
    window.addEventListener('resize', checkMobile);
    
    return () => window.removeEventListener('resize', checkMobile);
  }, []);

  // Add performance optimizations
  useEffect(() => {
    // Add resource hints for better performance
    addResourceHints([
      {
        url: 'https://fonts.googleapis.com',
        rel: 'preconnect'
      },
      {
        url: 'https://fonts.gstatic.com',
        rel: 'preconnect',
        crossorigin: 'anonymous'
      }
    ]);

    // Set up performance monitoring in development
    if (process.env.NODE_ENV === 'development') {
      // Monitor Core Web Vitals
      if ('PerformanceObserver' in window) {
        try {
          const observer = new PerformanceObserver((list) => {
            for (const entry of list.getEntries()) {
              console.log('Performance entry:', entry);
            }
          });
          
          observer.observe({ entryTypes: ['measure', 'navigation', 'paint'] });
        } catch (error) {
          console.warn('Performance monitoring not available:', error);
        }
      }
    }

    // Optimize for touch devices
    if ('ontouchstart' in window) {
      document.body.classList.add('touch-device');
    }

    // Handle orientation changes
    const handleOrientationChange = () => {
      // Force a reflow after orientation change to fix layout issues
      setTimeout(() => {
        window.dispatchEvent(new Event('resize'));
      }, 100);
    };

    window.addEventListener('orientationchange', handleOrientationChange);
    
    return () => {
      window.removeEventListener('orientationchange', handleOrientationChange);
    };
  }, []);

  const AppLayout = isMobile ? MobileLayout : Layout;

  return (
    <ErrorBoundary>
      <Router>
        <div className="App">
          <Routes>
            {/* Public routes */}
            <Route path="/" element={<AppLayout />}>
              <Route index element={<Home />} />
              <Route path="event-setup" element={<EventSetup />} />
              <Route path="event-join" element={<EventJoin />} />
              
              {/* Protected routes - require an active event */}
              <Route
                path={ROUTES.CAMERA}
                element={
                  <ProtectedRoute>
                    <CameraWithEffects />
                  </ProtectedRoute>
                }
              />
              <Route
                path={ROUTES.GALLERY}
                element={
                  <ProtectedRoute>
                    <Gallery />
                  </ProtectedRoute>
                }
              />
              
              {/* Catch all route */}
              <Route path="*" element={<Navigate to="/" replace />} />
            </Route>
          </Routes>
          
          {/* Global Toast Container */}
          <ToastContainer />
          
          {/* PWA Installation Prompt (for mobile) */}
          {isMobile && <PWAInstallPrompt />}
          
          {/* Network Status Indicator */}
          <NetworkStatusIndicator />
          
          {/* Event Status Indicator */}
          {currentEvent && <EventStatusIndicator event={currentEvent} />}
        </div>
      </Router>
    </ErrorBoundary>
  );
};

// PWA Installation Component
const PWAInstallPrompt: React.FC = () => {
  const [deferredPrompt, setDeferredPrompt] = useState<any>(null);
  const [showPrompt, setShowPrompt] = useState(false);

  useEffect(() => {
    const handleBeforeInstallPrompt = (e: Event) => {
      e.preventDefault();
      setDeferredPrompt(e);
      setShowPrompt(true);
    };

    window.addEventListener('beforeinstallprompt', handleBeforeInstallPrompt);

    return () => {
      window.removeEventListener('beforeinstallprompt', handleBeforeInstallPrompt);
    };
  }, []);

  const handleInstall = async () => {
    if (!deferredPrompt) return;

    deferredPrompt.prompt();
    const { outcome } = await deferredPrompt.userChoice;
    
    if (outcome === 'accepted') {
      console.log('PWA installed');
    }
    
    setDeferredPrompt(null);
    setShowPrompt(false);
  };

  const handleDismiss = () => {
    setShowPrompt(false);
    // Don't show again for this session
    sessionStorage.setItem('pwa-prompt-dismissed', 'true');
  };

  if (!showPrompt || sessionStorage.getItem('pwa-prompt-dismissed')) {
    return null;
  }

  return (
    <div className="fixed bottom-20 left-4 right-4 z-50 md:hidden">
      <div className="bg-white rounded-lg shadow-lg border border-gray-200 p-4">
        <div className="flex items-start space-x-3">
          <div className="flex-shrink-0">
            <div className="w-10 h-10 bg-yellow-600 rounded-lg flex items-center justify-center">
              <span className="text-white font-bold text-sm">W</span>
            </div>
          </div>
          
          <div className="flex-1">
            <h3 className="text-sm font-semibold text-gray-900 mb-1">
              Install Wedding Frame
            </h3>
            <p className="text-xs text-gray-600 mb-3">
              Add to your home screen for a better experience
            </p>
            
            <div className="flex space-x-2">
              <button
                onClick={handleInstall}
                className="px-3 py-1.5 bg-yellow-600 text-white text-xs font-medium rounded hover:bg-yellow-700 transition-colors"
              >
                Install
              </button>
              <button
                onClick={handleDismiss}
                className="px-3 py-1.5 bg-gray-100 text-gray-700 text-xs font-medium rounded hover:bg-gray-200 transition-colors"
              >
                Later
              </button>
            </div>
          </div>
          
          <button
            onClick={handleDismiss}
            className="flex-shrink-0 p-1 text-gray-400 hover:text-gray-600"
          >
            <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
            </svg>
          </button>
        </div>
      </div>
    </div>
  );
};

// Network Status Component
const NetworkStatusIndicator: React.FC = () => {
  const [isOnline, setIsOnline] = useState(navigator.onLine);
  const [showOfflineMessage, setShowOfflineMessage] = useState(false);

  useEffect(() => {
    const handleOnline = () => {
      setIsOnline(true);
      setShowOfflineMessage(false);
      toast.success('Connection restored!');
    };

    const handleOffline = () => {
      setIsOnline(false);
      setShowOfflineMessage(true);
      toast.warning('You are now offline. Some features may not work.');
    };

    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);

    return () => {
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
    };
  }, []);

  if (!showOfflineMessage) return null;

  return (
    <div className="fixed top-0 left-0 right-0 z-50 bg-orange-500 text-white text-sm py-2 px-4 text-center">
      <div className="flex items-center justify-center space-x-2">
        <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 8v4m0 4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
        </svg>
        <span>You're offline. Photos will upload when connection is restored.</span>
        <button
          onClick={() => setShowOfflineMessage(false)}
          className="ml-2 text-orange-200 hover:text-white"
        >
          ×
        </button>
      </div>
    </div>
  );
};

// Event Status Component
const EventStatusIndicator: React.FC<{ event: any }> = ({ event }) => {
  const [stats, setStats] = useState<any>(null);
  const { getEventStats } = useEvent();

  useEffect(() => {
    const loadStats = async () => {
      try {
        const eventStats = await getEventStats();
        setStats(eventStats);
      } catch (error) {
        console.error('Failed to load event stats:', error);
      }
    };

    loadStats();
    const interval = setInterval(loadStats, 30000); // Update every 30 seconds

    return () => clearInterval(interval);
  }, [getEventStats]);

  return (
    <div className="fixed bottom-4 left-4 z-40 bg-white/90 backdrop-blur-sm rounded-lg shadow-md p-3 text-xs text-gray-600 border border-gray-200">
      <div className="flex items-center space-x-4">
        <div className="flex items-center space-x-1">
          <div className="w-2 h-2 bg-green-500 rounded-full"></div>
          <span className="font-medium">{event.name}</span>
        </div>
        <div>Code: <span className="font-mono font-bold text-wedding-gold">{event.code}</span></div>
        {stats && (
          <>
            <div>{stats.photoCount} photos</div>
            <div>{stats.activeSessionCount} active</div>
          </>
        )}
      </div>
    </div>
  );
};

export default App;
