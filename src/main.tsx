import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import './index.css'
import App from './App.working.tsx'

// TODO: Re-enable PWA features after fixing compatibility
// import { registerSW } from 'virtual:pwa-register'
// import { offlineService } from './services/offline'

// Initialize offline service
// offlineService.initialize().catch(console.error);

// Register service worker
/* TODO: Re-enable after fixing PWA compatibility
if ('serviceWorker' in navigator) {
  // Register the service worker using vite-plugin-pwa
  const updateSW = registerSW({
    onNeedRefresh() {
      console.log('[PWA] App update available');
      // The AppUpdateNotification component will handle this
      window.dispatchEvent(new CustomEvent('sw-update-available'));
    },
    onOfflineReady() {
      console.log('[PWA] App ready to work offline');
      window.dispatchEvent(new CustomEvent('sw-offline-ready'));
    },
    onRegistered(registration) {
      console.log('[PWA] Service worker registered', registration);
      
      // Check for updates periodically
      setInterval(() => {
        registration?.update();
      }, 60000); // Check every minute
    },
    onRegisterError(error) {
      console.error('[PWA] Service worker registration failed', error);
    }
  });

  // Listen for service worker messages
  navigator.serviceWorker.addEventListener('message', (event) => {
    if (event.data && event.data.type === 'SKIP_WAITING') {
      updateSW(true);
    }
  });

  // Handle background sync messages
  navigator.serviceWorker.addEventListener('message', (event) => {
    if (event.data?.type === 'SYNC_SUCCESS') {
      console.log('[PWA] Background sync completed successfully');
      window.dispatchEvent(new CustomEvent('sync-success', { detail: event.data }));
    } else if (event.data?.type === 'SYNC_ERROR') {
      console.error('[PWA] Background sync failed', event.data);
      window.dispatchEvent(new CustomEvent('sync-error', { detail: event.data }));
    }
  });

  // Handle push notifications
  navigator.serviceWorker.addEventListener('message', (event) => {
    if (event.data?.type === 'PUSH_NOTIFICATION') {
      console.log('[PWA] Push notification received', event.data);
      window.dispatchEvent(new CustomEvent('push-notification', { detail: event.data }));
    }
  });

  // Handle shared content from other apps
  navigator.serviceWorker.addEventListener('message', (event) => {
    if (event.data?.type === 'SHARED_CONTENT') {
      console.log('[PWA] Shared content received', event.data);
      window.dispatchEvent(new CustomEvent('shared-content', { detail: event.data }));
    }
  });
}
*/

/* TODO: Re-enable PWA event handlers
// Handle connection changes
window.addEventListener('online', () => {
  console.log('[PWA] Connection restored');
  // Trigger background sync when coming back online
  if ('serviceWorker' in navigator && navigator.serviceWorker.controller) {
    navigator.serviceWorker.controller.postMessage({
      type: 'FORCE_SYNC'
    });
  }
});

window.addEventListener('offline', () => {
  console.log('[PWA] Connection lost');
});

// Handle app visibility changes to optimize performance
document.addEventListener('visibilitychange', () => {
  if (document.visibilityState === 'visible') {
    // App became visible - check for updates
    if ('serviceWorker' in navigator) {
      navigator.serviceWorker.ready.then(registration => {
        registration.update();
      });
    }
  }
});
*/

// Initialize app
createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
)
