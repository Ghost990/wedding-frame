import React, { useState, useEffect } from 'react';
import { usePhotoStore } from '../../hooks/usePhotoStore';

interface StatusBarProps {
  eventName?: string;
  photoCount?: number;
  isCompact?: boolean;
}

const StatusBar: React.FC<StatusBarProps> = ({ 
  eventName, 
  photoCount = 0, 
  isCompact = false 
}) => {
  const { currentSession } = usePhotoStore();
  const [currentTime, setCurrentTime] = useState(new Date());
  const [batteryLevel, setBatteryLevel] = useState<number | null>(null);
  const [isCharging, setIsCharging] = useState(false);
  const [networkType, setNetworkType] = useState<string>('wifi');

  // Update time every minute
  useEffect(() => {
    const timer = setInterval(() => {
      setCurrentTime(new Date());
    }, 60000);

    return () => clearInterval(timer);
  }, []);

  // Battery API (if supported)
  useEffect(() => {
    const updateBattery = (battery: any) => {
      setBatteryLevel(Math.round(battery.level * 100));
      setIsCharging(battery.charging);
    };

    if ('getBattery' in navigator) {
      (navigator as any).getBattery().then(updateBattery).catch(() => {
        // Battery API not supported
      });
    }
  }, []);

  // Network type detection
  useEffect(() => {
    const updateNetworkInfo = () => {
      if ('connection' in navigator) {
        const connection = (navigator as any).connection;
        setNetworkType(connection.effectiveType || 'unknown');
      }
    };

    updateNetworkInfo();
    
    if ('connection' in navigator) {
      const connection = (navigator as any).connection;
      connection.addEventListener('change', updateNetworkInfo);
      
      return () => {
        connection.removeEventListener('change', updateNetworkInfo);
      };
    }
  }, []);

  const formatTime = (date: Date) => {
    return date.toLocaleTimeString('en-US', { 
      hour: 'numeric', 
      minute: '2-digit',
      hour12: true 
    });
  };

  const formatEventDuration = () => {
    if (!currentSession?.createdAt) return null;
    
    const sessionStart = new Date(currentSession.createdAt);
    const now = new Date();
    const diffMinutes = Math.floor((now.getTime() - sessionStart.getTime()) / (1000 * 60));
    
    if (diffMinutes < 60) {
      return `${diffMinutes}m`;
    } else {
      const hours = Math.floor(diffMinutes / 60);
      const minutes = diffMinutes % 60;
      return minutes > 0 ? `${hours}h ${minutes}m` : `${hours}h`;
    }
  };

  const getBatteryIcon = () => {
    if (batteryLevel === null) return null;
    
    const percentage = batteryLevel;
    let icon;
    
    if (percentage > 75) {
      icon = (
        <svg className="w-4 h-4" fill="currentColor" viewBox="0 0 20 20">
          <path fillRule="evenodd" d="M4 4a2 2 0 00-2 2v6a2 2 0 002 2h11a2 2 0 002-2v-.5a.5.5 0 01.5-.5.5.5 0 01.5.5v.5a2 2 0 002 2 .5.5 0 010 1 2 2 0 00-2-2v.5a.5.5 0 01-.5.5.5.5 0 01-.5-.5V12a2 2 0 00-2-2H4z" clipRule="evenodd" />
        </svg>
      );
    } else if (percentage > 50) {
      icon = (
        <svg className="w-4 h-4" fill="currentColor" viewBox="0 0 20 20">
          <path d="M4 4a2 2 0 00-2 2v6a2 2 0 002 2h11a2 2 0 002-2v-1.5a.5.5 0 01.5-.5.5.5 0 01.5.5V12a2 2 0 002 2 .5.5 0 010 1 2 2 0 00-2-2v-1.5a.5.5 0 01-.5-.5.5.5 0 01-.5-.5V6a2 2 0 00-2-2H4z" />
        </svg>
      );
    } else if (percentage > 25) {
      icon = (
        <svg className="w-4 h-4" fill="currentColor" viewBox="0 0 20 20">
          <path d="M4 4a2 2 0 00-2 2v6a2 2 0 002 2h11a2 2 0 002-2v-2.5a.5.5 0 01.5-.5.5.5 0 01.5.5V12a2 2 0 002 2 .5.5 0 010 1 2 2 0 00-2-2v-2.5a.5.5 0 01-.5-.5.5.5 0 01-.5-.5V6a2 2 0 00-2-2H4z" />
        </svg>
      );
    } else {
      icon = (
        <svg className="w-4 h-4" fill="currentColor" viewBox="0 0 20 20">
          <path d="M4 4a2 2 0 00-2 2v6a2 2 0 002 2h11a2 2 0 002-2v-3.5a.5.5 0 01.5-.5.5.5 0 01.5.5V12a2 2 0 002 2 .5.5 0 010 1 2 2 0 00-2-2v-3.5a.5.5 0 01-.5-.5.5.5 0 01-.5-.5V6a2 2 0 00-2-2H4z" />
        </svg>
      );
    }
    
    return (
      <div className={`flex items-center space-x-1 ${percentage <= 20 ? 'text-red-500' : 'text-gray-600'}`}>
        {isCharging && (
          <svg className="w-3 h-3" fill="currentColor" viewBox="0 0 20 20">
            <path fillRule="evenodd" d="M11.3 1.046A1 1 0 0112 2v5h4a1 1 0 01.82 1.573l-7 10A1 1 0 018 18v-5H4a1 1 0 01-.82-1.573l7-10a1 1 0 011.12-.38z" clipRule="evenodd" />
          </svg>
        )}
        {icon}
        {!isCompact && <span className="text-xs">{percentage}%</span>}
      </div>
    );
  };

  const getNetworkIcon = () => {
    switch (networkType) {
      case 'slow-2g':
      case '2g':
        return (
          <div className="flex items-center space-x-1">
            <div className="flex space-x-0.5">
              <div className="w-1 h-2 bg-gray-400 rounded-sm"></div>
              <div className="w-1 h-3 bg-gray-300 rounded-sm"></div>
              <div className="w-1 h-4 bg-gray-300 rounded-sm"></div>
              <div className="w-1 h-5 bg-gray-300 rounded-sm"></div>
            </div>
            {!isCompact && <span className="text-xs text-gray-600">2G</span>}
          </div>
        );
      case '3g':
        return (
          <div className="flex items-center space-x-1">
            <div className="flex space-x-0.5">
              <div className="w-1 h-2 bg-gray-400 rounded-sm"></div>
              <div className="w-1 h-3 bg-gray-400 rounded-sm"></div>
              <div className="w-1 h-4 bg-gray-300 rounded-sm"></div>
              <div className="w-1 h-5 bg-gray-300 rounded-sm"></div>
            </div>
            {!isCompact && <span className="text-xs text-gray-600">3G</span>}
          </div>
        );
      case '4g':
        return (
          <div className="flex items-center space-x-1">
            <div className="flex space-x-0.5">
              <div className="w-1 h-2 bg-gray-400 rounded-sm"></div>
              <div className="w-1 h-3 bg-gray-400 rounded-sm"></div>
              <div className="w-1 h-4 bg-gray-400 rounded-sm"></div>
              <div className="w-1 h-5 bg-gray-300 rounded-sm"></div>
            </div>
            {!isCompact && <span className="text-xs text-gray-600">4G</span>}
          </div>
        );
      default:
        return (
          <div className="flex items-center space-x-1">
            <svg className="w-4 h-4 text-gray-600" fill="currentColor" viewBox="0 0 20 20">
              <path fillRule="evenodd" d="M17.778 8.222c-4.296-4.296-11.26-4.296-15.556 0A1 1 0 01.808 6.808c5.076-5.077 13.308-5.077 18.384 0a1 1 0 01-1.414 1.414zM14.95 11.05a7 7 0 00-9.9 0 1 1 0 01-1.414-1.414 9 9 0 0112.728 0 1 1 0 01-1.414 1.414zM12.12 13.88a3 3 0 00-4.242 0 1 1 0 01-1.415-1.415 5 5 0 017.072 0 1 1 0 01-1.415 1.415zM9 16a1 1 0 011-1h.01a1 1 0 110 2H10a1 1 0 01-1-1z" clipRule="evenodd" />
            </svg>
            {!isCompact && <span className="text-xs text-gray-600">WiFi</span>}
          </div>
        );
    }
  };

  if (isCompact) {
    return (
      <div className="bg-yellow-50 border-b border-yellow-200 px-4 py-1">
        <div className="flex items-center justify-between text-xs">
          <div className="flex items-center space-x-3">
            {eventName && (
              <span className="font-medium text-yellow-800 truncate max-w-32">
                {eventName}
              </span>
            )}
            <span className="text-yellow-700">{photoCount} photos</span>
          </div>
          <div className="flex items-center space-x-2">
            {getBatteryIcon()}
            {getNetworkIcon()}
            <span className="text-gray-600 font-mono">{formatTime(currentTime)}</span>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="bg-gradient-to-r from-yellow-50 to-wedding-cream border-b border-yellow-200 px-4 py-3">
      <div className="flex items-center justify-between">
        {/* Event Info */}
        <div className="flex items-center space-x-4">
          <div className="flex items-center space-x-2">
            <div className="w-2 h-2 bg-green-500 rounded-full animate-pulse"></div>
            <span className="text-sm font-medium text-gray-800">Live Session</span>
          </div>
          
          {eventName && (
            <div className="text-sm text-gray-700">
              <span className="font-semibold">{eventName}</span>
            </div>
          )}
        </div>

        {/* Stats */}
        <div className="flex items-center space-x-4 text-sm">
          <div className="flex items-center space-x-2 text-yellow-700">
            <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 16l4.586-4.586a2 2 0 012.828 0L16 16m-2-2l1.586-1.586a2 2 0 012.828 0L20 14m-6-6h.01M6 20h12a2 2 0 002-2V6a2 2 0 00-2-2H6a2 2 0 00-2 2v12a2 2 0 002 2z" />
            </svg>
            <span className="font-medium">{photoCount}</span>
          </div>
          
          {formatEventDuration() && (
            <div className="flex items-center space-x-2 text-gray-600">
              <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z" />
              </svg>
              <span>{formatEventDuration()}</span>
            </div>
          )}

          {/* System indicators */}
          <div className="flex items-center space-x-3">
            {getBatteryIcon()}
            {getNetworkIcon()}
            <span className="text-gray-600 font-mono">{formatTime(currentTime)}</span>
          </div>
        </div>
      </div>
    </div>
  );
};

export default StatusBar;