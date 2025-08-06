import React from 'react';
import { useNavigate, useLocation } from 'react-router-dom';
import { usePhotoStore } from '../../hooks/usePhotoStore';
import { ROUTES } from '../../utils/constants';

interface TabItem {
  id: string;
  label: string;
  route: string;
  icon: React.ReactNode;
  activeIcon: React.ReactNode;
  badge?: number;
}

const TabNavigation: React.FC = () => {
  const navigate = useNavigate();
  const location = useLocation();
  const { currentSession } = usePhotoStore();

  const tabs: TabItem[] = [
    {
      id: 'home',
      label: 'Home',
      route: ROUTES.HOME,
      icon: (
        <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M3 12l2-2m0 0l7-7 7 7M5 10v10a1 1 0 001 1h3m10-11l2 2m-2-2v10a1 1 0 01-1 1h-3m-6 0a1 1 0 001-1v-4a1 1 0 011-1h2a1 1 0 011 1v4a1 1 0 001 1m-6 0h6" />
        </svg>
      ),
      activeIcon: (
        <svg className="w-5 h-5" fill="currentColor" viewBox="0 0 20 20">
          <path d="M10.707 2.293a1 1 0 00-1.414 0l-7 7a1 1 0 001.414 1.414L4 10.414V17a1 1 0 001 1h2a1 1 0 001-1v-2a1 1 0 011-1h2a1 1 0 011 1v2a1 1 0 001 1h2a1 1 0 001-1v-6.586l.293.293a1 1 0 001.414-1.414l-7-7z" />
        </svg>
      )
    },
    {
      id: 'camera',
      label: 'Camera',
      route: ROUTES.CAMERA,
      icon: (
        <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M3 9a2 2 0 012-2h.93a2 2 0 001.664-.89l.812-1.22A2 2 0 0110.07 4h3.86a2 2 0 011.664.89l.812 1.22A2 2 0 0018.07 7H19a2 2 0 012 2v9a2 2 0 01-2 2H5a2 2 0 01-2-2V9z" />
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 13a3 3 0 11-6 0 3 3 0 016 0z" />
        </svg>
      ),
      activeIcon: (
        <svg className="w-5 h-5" fill="currentColor" viewBox="0 0 20 20">
          <path fillRule="evenodd" d="M4 5a2 2 0 00-2 2v8a2 2 0 002 2h12a2 2 0 002-2V7a2 2 0 00-2-2h-1.586a1 1 0 01-.707-.293l-1.121-1.121A2 2 0 0011.172 3H8.828a2 2 0 00-1.414.586L6.293 4.707A1 1 0 015.586 5H4zm6 9a3 3 0 100-6 3 3 0 000 6z" clipRule="evenodd" />
        </svg>
      )
    },
    {
      id: 'gallery',
      label: 'Gallery',
      route: ROUTES.GALLERY,
      icon: (
        <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 16l4.586-4.586a2 2 0 012.828 0L16 16m-2-2l1.586-1.586a2 2 0 012.828 0L20 14m-6-6h.01M6 20h12a2 2 0 002-2V6a2 2 0 00-2-2H6a2 2 0 00-2 2v12a2 2 0 002 2z" />
        </svg>
      ),
      activeIcon: (
        <svg className="w-5 h-5" fill="currentColor" viewBox="0 0 20 20">
          <path fillRule="evenodd" d="M4 3a2 2 0 00-2 2v10a2 2 0 002 2h12a2 2 0 002-2V5a2 2 0 00-2-2H4zm12 12H4l4-8 3 6 2-4 3 6z" clipRule="evenodd" />
        </svg>
      ),
      badge: currentSession?.photos.length
    }
  ];

  const handleTabPress = (route: string) => {
    // Add haptic feedback for supported devices
    if ('vibrate' in navigator) {
      navigator.vibrate(10);
    }
    
    navigate(route);
  };

  const isActive = (route: string) => location.pathname === route;

  return (
    <>
      {/* Safe area spacer for devices with home indicator */}
      <div className="bg-white pb-safe">
        <div className="bg-white border-t border-gray-200 shadow-lg">
          <div className="grid grid-cols-3 h-16">
            {tabs.map((tab) => (
              <button
                key={tab.id}
                onClick={() => handleTabPress(tab.route)}
                className={`
                  relative flex flex-col items-center justify-center space-y-1 
                  transition-all duration-200 transform active:scale-95
                  ${isActive(tab.route) 
                    ? 'text-yellow-600' 
                    : 'text-gray-500 hover:text-gray-700 active:text-gray-800'
                  }
                `}
                style={{
                  touchAction: 'manipulation',
                  WebkitTapHighlightColor: 'transparent'
                }}
                aria-label={tab.label}
              >
                {/* Icon */}
                <div className="relative">
                  {isActive(tab.route) ? tab.activeIcon : tab.icon}
                  
                  {/* Badge */}
                  {tab.badge && tab.badge > 0 && (
                    <div className="absolute -top-2 -right-2 min-w-[18px] h-4 bg-red-500 text-white text-xs font-medium rounded-full flex items-center justify-center px-1">
                      {tab.badge > 99 ? '99+' : tab.badge}
                    </div>
                  )}
                </div>
                
                {/* Label */}
                <span className={`text-xs font-medium ${isActive(tab.route) ? 'font-semibold' : ''}`}>
                  {tab.label}
                </span>
                
                {/* Active indicator */}
                {isActive(tab.route) && (
                  <div className="absolute top-0 left-1/2 transform -translate-x-1/2 w-8 h-1 bg-yellow-600 rounded-full" />
                )}
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* Floating Camera Button (alternative design) */}
      {/* Uncomment to use floating camera button instead */}
      {/*
      <div className="fixed bottom-6 left-1/2 transform -translate-x-1/2 z-50 md:hidden">
        <button
          onClick={() => handleTabPress(ROUTES.CAMERA)}
          className={`
            w-16 h-16 rounded-full shadow-lg transform transition-all duration-200
            ${isActive(ROUTES.CAMERA)
              ? 'bg-yellow-600 text-white scale-110 shadow-xl'
              : 'bg-white text-yellow-600 hover:bg-yellow-50 active:scale-95'
            }
          `}
          style={{
            touchAction: 'manipulation',
            WebkitTapHighlightColor: 'transparent'
          }}
        >
          <svg className="w-8 h-8 mx-auto" fill="currentColor" viewBox="0 0 20 20">
            <path fillRule="evenodd" d="M4 5a2 2 0 00-2 2v8a2 2 0 002 2h12a2 2 0 002-2V7a2 2 0 00-2-2h-1.586a1 1 0 01-.707-.293l-1.121-1.121A2 2 0 0011.172 3H8.828a2 2 0 00-1.414.586L6.293 4.707A1 1 0 015.586 5H4zm6 9a3 3 0 100-6 3 3 0 000 6z" clipRule="evenodd" />
          </svg>
        </button>
      </div>
      */}
    </>
  );
};

export default TabNavigation;