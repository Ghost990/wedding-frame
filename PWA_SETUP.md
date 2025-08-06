# Wedding Photo Booth PWA Setup Guide

This document provides a comprehensive guide for the PWA (Progressive Web App) implementation of the Wedding Photo Booth application.

## Overview

The Wedding Photo Booth has been implemented as a full-featured PWA with the following capabilities:

- **Offline-first architecture** - Works completely offline
- **Background sync** - Uploads photos when connection is restored
- **Push notifications** - Wedding event notifications and reminders
- **App installation** - Native app-like experience
- **Share target** - Receive photos from other apps
- **Automatic updates** - Seamless app updates

## Getting Started

### 1. Install Dependencies

```bash
npm install
```

### 2. Generate PWA Icons

```bash
npm run generate-icons
```

For production with PNG icons:
```bash
npm install sharp
npm run convert-icons
```

### 3. Development

```bash
npm run dev
```

The PWA service worker is enabled in development mode for testing.

### 4. Production Build

```bash
npm run build
npm run preview
```

## PWA Features

### Offline Capabilities

- **Photo Storage**: Photos are stored in IndexedDB using the `photoStorageService`
- **Background Sync**: Failed uploads are queued and retried when online
- **Offline Gallery**: Browse cached photos and thumbnails
- **Network Detection**: Real-time network status with the `useOffline` hook

### Service Worker Features

- **Caching Strategies**: 
  - Static assets: Cache First
  - API calls: Network First with fallback
  - Images: Cache First with offline placeholder
- **Background Sync**: Photo uploads when connection restored
- **Push Notifications**: Wedding event notifications
- **App Updates**: Automatic update detection and notification

### Installation & Updates

- **Install Prompt**: Custom PWA installation UI
- **Update Notifications**: Automatic update detection
- **App Shortcuts**: Quick access to camera, gallery, and join event

## File Structure

```
wedding-frame/
├── public/
│   ├── manifest.json              # PWA manifest
│   ├── sw.js                      # Custom service worker
│   ├── icons/                     # PWA icons
│   ├── browserconfig.xml          # Windows tile config
│   └── ping.txt                   # Connection testing
├── src/
│   ├── components/
│   │   ├── PWAInstallPrompt.tsx   # Installation UI
│   │   └── AppUpdateNotification.tsx # Update notifications
│   ├── hooks/
│   │   └── useOffline.ts          # Network status hook
│   └── services/
│       ├── offline.ts             # Offline data management
│       ├── photoStorage.ts        # Photo storage service
│       ├── backgroundSync.ts      # Background sync service
│       ├── pushNotifications.ts   # Push notification service
│       └── shareTarget.ts         # Share target API
└── scripts/
    ├── generateIcons.js           # Icon generation
    └── convertIconsToPng.js       # PNG conversion
```

## Configuration

### Manifest Configuration

The PWA manifest (`public/manifest.json`) includes:

- **Wedding Theme**: Rose color scheme with wedding-appropriate icons
- **Share Target**: Receive photos from other apps
- **App Shortcuts**: Quick access to key features
- **Display Mode**: Standalone for native app experience

### Service Worker Configuration

The service worker (`public/sw.js`) provides:

- **Comprehensive Caching**: All app resources cached for offline use
- **Background Sync**: Photo upload queue with retry logic
- **Push Notifications**: Wedding event notifications
- **Share Target**: Handle shared content from other apps

### Vite PWA Plugin

The Vite configuration includes optimized PWA settings:

- **Runtime Caching**: Supabase API and storage caching
- **Asset Optimization**: Efficient bundling and caching
- **Development Support**: Service worker enabled in dev mode

## Usage

### Basic PWA Features

1. **Installation**: Users see install prompts automatically
2. **Offline Mode**: App works completely offline
3. **Background Sync**: Photos upload when connection restored
4. **Updates**: Automatic update notifications

### Wedding-Specific Features

1. **Photo Sharing**: Share photos via native share API
2. **Event Notifications**: Push notifications for wedding events
3. **Guest Photos**: Receive photos shared from guest devices
4. **Offline Gallery**: Browse photos without internet connection

## Services Overview

### OfflineService (`services/offline.ts`)

Manages offline data storage and synchronization:

```typescript
import { offlineService } from './services/offline';

// Initialize
await offlineService.initialize();

// Store photo offline
await offlineService.savePhoto(photoData);

// Get photos by event
const photos = await offlineService.getPhotosByEvent(eventId);

// Process upload queue
await offlineService.processUploadQueue();
```

### BackgroundSyncService (`services/backgroundSync.ts`)

Handles background synchronization:

```typescript
import { backgroundSyncService } from './services/backgroundSync';

// Queue photo for background upload
await backgroundSyncService.queuePhotoUpload(photoId, eventId);

// Listen for sync status
const unsubscribe = backgroundSyncService.onSyncStatusChange((status) => {
  console.log('Sync status:', status);
});
```

### PhotoStorageService (`services/photoStorage.ts`)

Manages photo storage and processing:

```typescript
import { photoStorageService } from './services/photoStorage';

// Store photo with compression
const photoId = await photoStorageService.storePhoto(
  file,
  eventId,
  metadata,
  { maxWidth: 1920, quality: 0.8 }
);

// Get photos by event
const photos = await photoStorageService.getPhotosByEvent(eventId);
```

### PushNotificationService (`services/pushNotifications.ts`)

Handles push notifications:

```typescript
import { pushNotificationService } from './services/pushNotifications';

// Request permission
await pushNotificationService.requestPermission();

// Subscribe to notifications
await pushNotificationService.subscribeToNotifications();

// Send wedding notification
await pushNotificationService.notifyPhotoUploaded(eventId, photoId);
```

### ShareTargetService (`services/shareTarget.ts`)

Manages share target functionality:

```typescript
import { shareTargetService } from './services/shareTarget';

// Share photos
await shareTargetService.sharePhotos(photoIds, eventName);

// Handle shared content (automatic)
// Service automatically processes shared photos from other apps
```

## Hooks

### useOffline Hook

Monitor network connectivity:

```typescript
import { useOffline } from './hooks/useOffline';

function Component() {
  const { isOnline, isOffline, connectionSpeed } = useOffline();
  
  return (
    <div>
      Status: {isOnline ? 'Online' : 'Offline'}
      Speed: {connectionSpeed}
    </div>
  );
}
```

## Components

### PWAInstallPrompt

Provides installation UI:

```typescript
import { PWAInstallPrompt } from './components/PWAInstallPrompt';

function App() {
  return (
    <>
      <YourAppContent />
      <PWAInstallPrompt 
        onInstall={() => console.log('App installed')}
        autoShow={true}
      />
    </>
  );
}
```

### AppUpdateNotification

Shows update notifications:

```typescript
import { AppUpdateNotification } from './components/AppUpdateNotification';

function App() {
  return (
    <>
      <YourAppContent />
      <AppUpdateNotification 
        onUpdate={() => console.log('App updated')}
        autoCheck={true}
      />
    </>
  );
}
```

## Development Tips

### Testing PWA Features

1. **Service Worker**: Use Chrome DevTools > Application > Service Workers
2. **Offline Mode**: Use Network tab to simulate offline
3. **Storage**: Check Application > Storage for IndexedDB data
4. **Notifications**: Test using DevTools > Application > Notifications

### Debugging

1. **Service Worker Logs**: Check browser console for `[SW]` messages
2. **Offline Service**: Look for `[OfflineService]` logs
3. **Background Sync**: Monitor `[BackgroundSync]` messages
4. **Network Status**: Watch `[useOffline]` updates

### Performance Optimization

1. **Image Compression**: Photos auto-compressed before storage
2. **Thumbnail Generation**: Automatic thumbnail creation
3. **Cache Management**: Automatic cleanup of old data
4. **Battery Optimization**: Background sync respects device state

## Deployment Considerations

### HTTPS Requirement

PWAs require HTTPS in production:
- Service workers only work over HTTPS
- Push notifications require secure contexts
- Web Share API needs HTTPS

### Server Configuration

Ensure proper headers for PWA resources:

```nginx
# Service Worker
location /sw.js {
    add_header Cache-Control "no-cache, no-store, must-revalidate";
    add_header Service-Worker-Allowed "/";
}

# Manifest
location /manifest.json {
    add_header Cache-Control "public, max-age=86400";
}
```

### Push Notification Setup

1. **VAPID Keys**: Generate VAPID keys for push notifications
2. **Server Endpoint**: Implement server endpoint for subscription management
3. **Notification Server**: Set up server to send push notifications

### Share Target Registration

1. **Server Endpoint**: Implement `/share-photo` endpoint
2. **Form Handling**: Process multipart form data from shared content
3. **File Validation**: Validate shared images server-side

## Browser Support

### Supported Features

- **Chrome/Edge**: Full PWA support including background sync
- **Firefox**: Basic PWA support, no background sync
- **Safari**: Limited PWA support, install prompts differ
- **Mobile**: Full support on Android, limited on iOS

### Feature Detection

All services include feature detection:

```typescript
if ('serviceWorker' in navigator) {
  // Service worker supported
}

if ('share' in navigator) {
  // Web Share API supported
}

if ('Notification' in window) {
  // Notifications supported
}
```

## Troubleshooting

### Common Issues

1. **Service Worker Not Updating**: Clear browser cache and hard refresh
2. **Icons Not Loading**: Check file paths and manifest.json
3. **Offline Mode Not Working**: Verify service worker registration
4. **Background Sync Failing**: Check IndexedDB storage limits

### Debug Commands

```bash
# Clear all caches
localStorage.clear(); 
sessionStorage.clear();
indexedDB.deleteDatabase('WeddingFrameDB');

# Force service worker update
navigator.serviceWorker.getRegistrations()
  .then(regs => regs.forEach(reg => reg.unregister()));
```

## Production Checklist

- [ ] HTTPS enabled
- [ ] Service worker registered
- [ ] Icons generated (all sizes)
- [ ] Manifest.json configured
- [ ] Push notification keys configured
- [ ] Share target endpoint implemented
- [ ] Offline functionality tested
- [ ] Background sync verified
- [ ] App installation tested
- [ ] Update mechanism verified

## License

This PWA implementation follows the same license as the main Wedding Photo Booth application.