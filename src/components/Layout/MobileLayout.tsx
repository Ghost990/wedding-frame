import React, { useState, useEffect } from 'react';
import { Outlet, useLocation, useNavigate } from 'react-router-dom';
import TabNavigation from './TabNavigation';
import StatusBar from './StatusBar';
import { usePhotoStore } from '../../hooks/usePhotoStore';
import { ROUTES } from '../../utils/constants';

interface MobileLayoutProps {
  children?: React.ReactNode;
}

const MobileLayout: React.FC<MobileLayoutProps> = ({ children }) => {
  const location = useLocation();
  const navigate = useNavigate();
  const { currentSession } = usePhotoStore();
  const [isPortrait, setIsPortrait] = useState(window.innerHeight > window.innerWidth);
  const [viewportHeight, setViewportHeight] = useState(window.innerHeight);

  useEffect(() => {
    const handleOrientationChange = () => {
      setIsPortrait(window.innerHeight > window.innerWidth);
      setViewportHeight(window.innerHeight);
    };

    const handleResize = () => {
      setViewportHeight(window.innerHeight);
    };

    window.addEventListener('orientationchange', handleOrientationChange);
    window.addEventListener('resize', handleResize);
    
    return () => {
      window.removeEventListener('orientationchange', handleOrientationChange);
      window.removeEventListener('resize', handleResize);
    };
  }, []);

  // Get current page title
  const getPageTitle = () => {
    switch (location.pathname) {
      case ROUTES.HOME:
        return 'Wedding Frame';
      case ROUTES.CAMERA:
        return 'Camera';
      case ROUTES.GALLERY:
        return 'Gallery';
      default:
        return 'Wedding Frame';
    }
  };

  // Check if we should show the status bar
  const shouldShowStatusBar = () => {
    return currentSession && location.pathname !== ROUTES.HOME;
  };

  // Check if we should show tab navigation
  const shouldShowTabNav = () => {
    return true; // Always show for now, can be customized per route
  };

  const isCameraPage = location.pathname === ROUTES.CAMERA;
  const isLandscape = !isPortrait;

  return (
    <div 
      className={`
        flex flex-col relative overflow-hidden
        ${isCameraPage ? 'bg-black' : 'bg-gradient-to-br from-yellow-50 via-white to-pink-50'}
        ${isLandscape ? 'landscape-compact' : ''}
      `}
      style={{ 
        height: '100vh',
        maxHeight: '100vh',
        minHeight: '100vh'
      }}
    >
      {/* Status Bar */}
      {shouldShowStatusBar() && !isCameraPage && (
        <div className="flex-shrink-0">
          <StatusBar 
            eventName={currentSession?.eventName}
            photoCount={currentSession?.photos.length || 0}
            isCompact={isLandscape}
          />
        </div>
      )}

      {/* Main Content Area */}
      <div 
        className={`
          flex-1 relative overflow-hidden
          ${shouldShowTabNav() && !isCameraPage ? 'pb-16 md:pb-0' : ''}
          ${shouldShowStatusBar() && !isCameraPage ? '' : ''}
        `}
      >
        {/* Page Header (non-camera pages) */}
        {!isCameraPage && (
          <div className="flex-shrink-0 bg-white/80 backdrop-blur-sm border-b border-yellow-200 shadow-sm md:hidden">
            <div className="px-4 py-3 flex items-center justify-between">
              <h1 className="text-lg font-elegant font-semibold text-gray-900 truncate">
                {getPageTitle()}
              </h1>
              
              {/* Optional header actions */}
              {location.pathname === ROUTES.GALLERY && currentSession && (
                <div className="text-sm text-gray-600">
                  {currentSession.photos.length} photos
                </div>
              )}
            </div>
          </div>
        )}

        {/* Main content */}
        <div 
          className={`
            h-full overflow-auto
            ${isCameraPage ? '' : 'px-4 py-4 md:px-6 md:py-8'}
          `}
          style={{
            // Prevent overscroll bounce on iOS
            WebkitOverflowScrolling: 'touch',
            overscrollBehavior: 'contain'
          }}
        >
          {children || <Outlet />}
        </div>
      </div>

      {/* Bottom Tab Navigation */}
      {shouldShowTabNav() && (
        <div className="flex-shrink-0 md:hidden">
          <TabNavigation />
        </div>
      )}

      {/* Desktop Navigation (hidden on mobile) */}
      <div className="hidden md:block fixed top-0 left-0 right-0 z-30">
        <header className="bg-white/80 backdrop-blur-sm border-b border-yellow-200 shadow-sm">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
            <div className="flex justify-between items-center h-16">
              <div className="flex items-center space-x-2">
                <div className="w-8 h-8 bg-yellow-600 rounded-full flex items-center justify-center">
                  <span className="text-white font-bold text-sm">W</span>
                </div>
                <h1 className="text-xl font-elegant font-semibold text-gray-900">
                  Wedding Frame
                </h1>
              </div>

              <nav className="flex space-x-8">
                <button
                  onClick={() => navigate(ROUTES.HOME)}
                  className={`px-3 py-2 rounded-md text-sm font-medium transition-colors ${
                    location.pathname === ROUTES.HOME
                      ? 'text-yellow-600 border-b-2 border-yellow-600'
                      : 'text-gray-700 hover:text-yellow-600'
                  }`}
                >
                  Home
                </button>
                <button
                  onClick={() => navigate(ROUTES.CAMERA)}
                  className={`px-3 py-2 rounded-md text-sm font-medium transition-colors ${
                    location.pathname === ROUTES.CAMERA
                      ? 'text-yellow-600 border-b-2 border-yellow-600'
                      : 'text-gray-700 hover:text-yellow-600'
                  }`}
                >
                  Camera
                </button>
                <button
                  onClick={() => navigate(ROUTES.GALLERY)}
                  className={`px-3 py-2 rounded-md text-sm font-medium transition-colors ${
                    location.pathname === ROUTES.GALLERY
                      ? 'text-yellow-600 border-b-2 border-yellow-600'
                      : 'text-gray-700 hover:text-yellow-600'
                  }`}
                >
                  Gallery
                </button>
              </nav>
            </div>
          </div>
        </header>
      </div>

      {/* Desktop content wrapper */}
      <div className="hidden md:block" style={{ paddingTop: '4rem' }}>
        {/* This ensures desktop content starts below the fixed header */}
      </div>
    </div>
  );
};

export default MobileLayout;