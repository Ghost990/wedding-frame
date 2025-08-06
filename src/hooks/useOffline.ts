import { useState, useEffect, useCallback } from 'react';

interface OfflineState {
  isOnline: boolean;
  isOffline: boolean;
  wasOffline: boolean;
  connectionSpeed: 'slow' | 'fast' | 'unknown';
  effectiveType: string;
  downlink: number;
  rtt: number;
  saveData: boolean;
}

interface UseOfflineReturn extends OfflineState {
  checkConnection: () => Promise<boolean>;
  retryConnection: () => Promise<void>;
  getNetworkInfo: () => NetworkInformation | null;
}

interface NetworkInformation {
  downlink: number;
  effectiveType: string;
  rtt: number;
  saveData: boolean;
}

// Extend Navigator interface to include connection property
declare global {
  interface Navigator {
    connection?: NetworkInformation;
    mozConnection?: NetworkInformation;
    webkitConnection?: NetworkInformation;
  }
}

const PING_URL = '/ping.txt'; // Create a small ping file for connection testing
const SLOW_CONNECTION_THRESHOLD = 1.5; // Mbps
const HIGH_RTT_THRESHOLD = 300; // ms

/**
 * Hook for managing offline state and network connectivity
 * Provides comprehensive network status information and utilities
 */
export function useOffline(): UseOfflineReturn {
  const [state, setState] = useState<OfflineState>({
    isOnline: navigator.onLine,
    isOffline: !navigator.onLine,
    wasOffline: false,
    connectionSpeed: 'unknown',
    effectiveType: 'unknown',
    downlink: 0,
    rtt: 0,
    saveData: false
  });

  // Get network connection information
  const getNetworkInfo = useCallback((): NetworkInformation | null => {
    const connection = navigator.connection || 
                     navigator.mozConnection || 
                     navigator.webkitConnection;
    return connection || null;
  }, []);

  // Analyze connection speed based on network info
  const analyzeConnectionSpeed = useCallback((networkInfo: NetworkInformation | null): 'slow' | 'fast' | 'unknown' => {
    if (!networkInfo) return 'unknown';
    
    const { downlink, effectiveType, rtt } = networkInfo;
    
    // Check for explicit slow connection indicators
    if (effectiveType === 'slow-2g' || effectiveType === '2g') {
      return 'slow';
    }
    
    // Check downlink speed
    if (downlink < SLOW_CONNECTION_THRESHOLD) {
      return 'slow';
    }
    
    // Check round-trip time
    if (rtt > HIGH_RTT_THRESHOLD) {
      return 'slow';
    }
    
    // Check for fast connection indicators
    if (effectiveType === '4g' || downlink > 5) {
      return 'fast';
    }
    
    return 'unknown';
  }, []);

  // Update state based on current network information
  const updateNetworkState = useCallback(() => {
    const networkInfo = getNetworkInfo();
    const connectionSpeed = analyzeConnectionSpeed(networkInfo);
    
    setState(prevState => ({
      ...prevState,
      isOnline: navigator.onLine,
      isOffline: !navigator.onLine,
      connectionSpeed,
      effectiveType: networkInfo?.effectiveType || 'unknown',
      downlink: networkInfo?.downlink || 0,
      rtt: networkInfo?.rtt || 0,
      saveData: networkInfo?.saveData || false
    }));
  }, [analyzeConnectionSpeed, getNetworkInfo]);

  // Actively test connection by pinging server
  const checkConnection = useCallback(async (): Promise<boolean> => {
    if (!navigator.onLine) {
      return false;
    }

    try {
      const controller = new AbortController();
      const timeoutId = setTimeout(() => controller.abort(), 5000);
      
      const response = await fetch(PING_URL, {
        method: 'HEAD',
        cache: 'no-cache',
        signal: controller.signal
      });
      
      clearTimeout(timeoutId);
      return response.ok;
    } catch (error) {
      console.warn('[useOffline] Connection check failed:', error);
      return false;
    }
  }, []);

  // Retry connection with exponential backoff
  const retryConnection = useCallback(async (): Promise<void> => {
    const maxRetries = 3;
    const baseDelay = 1000;
    
    for (let attempt = 1; attempt <= maxRetries; attempt++) {
      const isConnected = await checkConnection();
      
      if (isConnected) {
        updateNetworkState();
        return;
      }
      
      if (attempt < maxRetries) {
        const delay = baseDelay * Math.pow(2, attempt - 1);
        await new Promise(resolve => setTimeout(resolve, delay));
      }
    }
    
    console.warn('[useOffline] Failed to establish connection after retries');
  }, [checkConnection, updateNetworkState]);

  // Handle online status changes
  useEffect(() => {
    const handleOnline = () => {
      console.log('[useOffline] Connection restored');
      
      setState(prevState => ({
        ...prevState,
        isOnline: true,
        isOffline: false,
        wasOffline: prevState.isOffline
      }));
      
      updateNetworkState();
      
      // Dispatch custom event for other parts of the app
      window.dispatchEvent(new CustomEvent('connection-restored', {
        detail: { wasOffline: true }
      }));
    };

    const handleOffline = () => {
      console.log('[useOffline] Connection lost');
      
      setState(prevState => ({
        ...prevState,
        isOnline: false,
        isOffline: true,
        wasOffline: false
      }));
      
      // Dispatch custom event for other parts of the app
      window.dispatchEvent(new CustomEvent('connection-lost'));
    };

    // Listen for browser online/offline events
    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);
    
    // Listen for network information changes
    const networkInfo = getNetworkInfo();
    if (networkInfo) {
      const handleConnectionChange = () => {
        console.log('[useOffline] Network connection changed');
        updateNetworkState();
      };
      
      networkInfo.addEventListener?.('change', handleConnectionChange);
      
      return () => {
        window.removeEventListener('online', handleOnline);
        window.removeEventListener('offline', handleOffline);
        networkInfo.removeEventListener?.('change', handleConnectionChange);
      };
    }
    
    return () => {
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
    };
  }, [updateNetworkState, getNetworkInfo]);

  // Initialize network state on mount
  useEffect(() => {
    updateNetworkState();
  }, [updateNetworkState]);

  // Periodically check connection health when online
  useEffect(() => {
    if (!state.isOnline) return;
    
    const interval = setInterval(async () => {
      const isReallyOnline = await checkConnection();
      
      if (!isReallyOnline && state.isOnline) {
        // Browser thinks we're online but we can't reach server
        console.warn('[useOffline] False positive online state detected');
        
        setState(prevState => ({
          ...prevState,
          connectionSpeed: 'slow'
        }));
      }
    }, 30000); // Check every 30 seconds
    
    return () => clearInterval(interval);
  }, [state.isOnline, checkConnection]);

  return {
    ...state,
    checkConnection,
    retryConnection,
    getNetworkInfo
  };
}

// Utility function to create a ping file for connection testing
export function createPingFile(): void {
  if (typeof window !== 'undefined') {
    // This would typically be handled by the build process
    // or server setup to ensure the ping file exists
    console.log('[useOffline] Ensure ping.txt exists in public directory');
  }
}