// Wedding Photo Booth - Custom Service Worker
// Provides advanced PWA features including background sync and push notifications

const CACHE_NAME = 'wedding-frame-v1.0.0';
const STATIC_CACHE_NAME = 'wedding-frame-static-v1.0.0';
const DYNAMIC_CACHE_NAME = 'wedding-frame-dynamic-v1.0.0';
const IMAGE_CACHE_NAME = 'wedding-frame-images-v1.0.0';

// Assets to cache on install
const STATIC_ASSETS = [
  '/',
  '/index.html',
  '/src/main.tsx',
  '/src/App.tsx',
  '/src/index.css',
  '/manifest.json',
  // Add key app routes for offline access
  '/camera',
  '/gallery', 
  '/join',
  '/setup'
];

// Install event - cache static assets
self.addEventListener('install', (event) => {
  console.log('[SW] Install event');
  
  event.waitUntil(
    Promise.all([
      // Cache static assets
      caches.open(STATIC_CACHE_NAME).then((cache) => {
        console.log('[SW] Caching static assets');
        return cache.addAll(STATIC_ASSETS);
      }),
      // Skip waiting to activate immediately
      self.skipWaiting()
    ])
  );
});

// Activate event - cleanup old caches
self.addEventListener('activate', (event) => {
  console.log('[SW] Activate event');
  
  event.waitUntil(
    Promise.all([
      // Clean up old caches
      caches.keys().then((cacheNames) => {
        return Promise.all(
          cacheNames
            .filter((cacheName) => {
              return cacheName.startsWith('wedding-frame-') && 
                     cacheName !== STATIC_CACHE_NAME &&
                     cacheName !== DYNAMIC_CACHE_NAME &&
                     cacheName !== IMAGE_CACHE_NAME;
            })
            .map((cacheName) => {
              console.log('[SW] Deleting old cache:', cacheName);
              return caches.delete(cacheName);
            })
        );
      }),
      // Claim all clients
      self.clients.claim()
    ])
  );
});

// Fetch event - handle all network requests
self.addEventListener('fetch', (event) => {
  const { request } = event;
  const url = new URL(request.url);

  // Handle different types of requests
  if (request.method === 'GET') {
    // Static assets - Cache First
    if (STATIC_ASSETS.some(asset => url.pathname === asset) || 
        request.destination === 'script' || 
        request.destination === 'style') {
      event.respondWith(cacheFirst(request, STATIC_CACHE_NAME));
    }
    // Images - Cache First with fallback
    else if (request.destination === 'image') {
      event.respondWith(imageCache(request));
    }
    // API requests - Network First
    else if (url.hostname.includes('supabase.co') || url.pathname.startsWith('/api')) {
      event.respondWith(networkFirst(request, DYNAMIC_CACHE_NAME));
    }
    // Navigation requests - Network First with offline fallback
    else if (request.mode === 'navigate') {
      event.respondWith(navigationHandler(request));
    }
    // Everything else - Network First
    else {
      event.respondWith(networkFirst(request, DYNAMIC_CACHE_NAME));
    }
  }
  // Handle POST requests for background sync
  else if (request.method === 'POST') {
    // Photo upload requests
    if (url.pathname.includes('/storage/') || url.pathname.includes('/upload')) {
      event.respondWith(handlePhotoUpload(request));
    }
  }
});

// Background Sync for offline photo uploads
self.addEventListener('sync', (event) => {
  console.log('[SW] Background sync event:', event.tag);
  
  if (event.tag === 'photo-upload') {
    event.waitUntil(syncPhotoUploads());
  } else if (event.tag === 'photo-metadata') {
    event.waitUntil(syncPhotoMetadata());
  }
});

// Push notification handling
self.addEventListener('push', (event) => {
  console.log('[SW] Push notification received');
  
  let notificationData = {};
  
  if (event.data) {
    try {
      notificationData = event.data.json();
    } catch (e) {
      notificationData = { title: 'Wedding Update', body: event.data.text() };
    }
  }

  const options = {
    title: notificationData.title || 'Wedding Photo Booth',
    body: notificationData.body || 'New wedding moments are waiting!',
    icon: '/icons/icon-192x192.png',
    badge: '/icons/badge-72x72.png',
    tag: notificationData.tag || 'wedding-update',
    data: notificationData.data || {},
    actions: [
      {
        action: 'view',
        title: 'View Photos',
        icon: '/icons/view-action.png'
      },
      {
        action: 'camera',
        title: 'Take Photo', 
        icon: '/icons/camera-action.png'
      }
    ],
    vibrate: [200, 100, 200],
    requireInteraction: true
  };

  event.waitUntil(
    self.registration.showNotification(options.title, options)
  );
});

// Notification click handling
self.addEventListener('notificationclick', (event) => {
  console.log('[SW] Notification click:', event.action);
  
  event.notification.close();

  const urlToOpen = getNotificationClickUrl(event.action, event.notification.data);

  event.waitUntil(
    clients.matchAll({ type: 'window' }).then((clientList) => {
      // Check if app is already open
      for (const client of clientList) {
        if (client.url === urlToOpen && 'focus' in client) {
          return client.focus();
        }
      }
      
      // Open new window if app not already open
      if (clients.openWindow) {
        return clients.openWindow(urlToOpen);
      }
    })
  );
});

// Share target handling
self.addEventListener('message', (event) => {
  if (event.data && event.data.type === 'SHARE_TARGET') {
    console.log('[SW] Share target received:', event.data);
    // Handle shared photos from other apps
    handleSharedContent(event.data);
  }
});

// Caching strategies
async function cacheFirst(request, cacheName) {
  try {
    // Don't cache chrome-extension URLs or other unsupported schemes
    const url = new URL(request.url);
    if (url.protocol !== 'http:' && url.protocol !== 'https:') {
      return fetch(request);
    }

    const cache = await caches.open(cacheName);
    const cachedResponse = await cache.match(request);
    
    if (cachedResponse) {
      console.log('[SW] Cache hit:', request.url);
      return cachedResponse;
    }

    console.log('[SW] Cache miss, fetching:', request.url);
    const response = await fetch(request);
    
    if (response.status === 200) {
      cache.put(request, response.clone());
    }
    
    return response;
  } catch (error) {
    console.error('[SW] Cache first error:', error);
    return new Response('Offline', { status: 503 });
  }
}

async function networkFirst(request, cacheName) {
  try {
    const response = await fetch(request);
    
    if (response.status === 200) {
      const cache = await caches.open(cacheName);
      cache.put(request, response.clone());
    }
    
    return response;
  } catch (error) {
    console.log('[SW] Network failed, checking cache:', request.url);
    const cache = await caches.open(cacheName);
    const cachedResponse = await cache.match(request);
    
    if (cachedResponse) {
      return cachedResponse;
    }
    
    return new Response('Offline', { 
      status: 503, 
      statusText: 'Service Unavailable' 
    });
  }
}

async function imageCache(request) {
  try {
    const cache = await caches.open(IMAGE_CACHE_NAME);
    const cachedResponse = await cache.match(request);
    
    if (cachedResponse) {
      return cachedResponse;
    }

    const response = await fetch(request);
    
    if (response.status === 200) {
      cache.put(request, response.clone());
    }
    
    return response;
  } catch (error) {
    // Return a placeholder image for offline scenarios
    return fetch('/icons/offline-image-placeholder.png').catch(() => {
      return new Response('', { status: 404 });
    });
  }
}

async function navigationHandler(request) {
  try {
    const response = await fetch(request);
    return response;
  } catch (error) {
    // Return cached app shell for offline navigation
    const cache = await caches.open(STATIC_CACHE_NAME);
    return cache.match('/index.html');
  }
}

async function handlePhotoUpload(request) {
  try {
    const response = await fetch(request);
    return response;
  } catch (error) {
    // Store upload request for background sync
    console.log('[SW] Photo upload failed, queuing for background sync');
    
    // Clone request for background sync
    const requestClone = request.clone();
    const formData = await requestClone.formData();
    
    // Store in IndexedDB for later sync
    await storeFailedUpload({
      url: request.url,
      method: request.method,
      headers: Object.fromEntries(request.headers.entries()),
      formData: formData,
      timestamp: Date.now()
    });

    // Register for background sync
    await self.registration.sync.register('photo-upload');
    
    return new Response(JSON.stringify({ 
      success: false, 
      queued: true,
      message: 'Photo queued for upload when online' 
    }), {
      status: 202,
      headers: { 'Content-Type': 'application/json' }
    });
  }
}

async function syncPhotoUploads() {
  console.log('[SW] Syncing queued photo uploads');
  
  try {
    const failedUploads = await getFailedUploads();
    
    for (const upload of failedUploads) {
      try {
        const response = await fetch(upload.url, {
          method: upload.method,
          headers: upload.headers,
          body: upload.formData
        });

        if (response.ok) {
          await removeFailedUpload(upload.id);
          console.log('[SW] Successfully synced upload:', upload.id);
          
          // Notify client of successful sync
          broadcastMessage({
            type: 'SYNC_SUCCESS',
            uploadId: upload.id,
            response: await response.json()
          });
        }
      } catch (error) {
        console.error('[SW] Failed to sync upload:', error);
      }
    }
  } catch (error) {
    console.error('[SW] Error during photo sync:', error);
  }
}

async function syncPhotoMetadata() {
  console.log('[SW] Syncing photo metadata');
  // Implement metadata sync logic here
}

function getNotificationClickUrl(action, data) {
  switch (action) {
    case 'view':
      return data.photoId ? `/gallery?photo=${data.photoId}` : '/gallery';
    case 'camera':
      return '/camera';
    default:
      return '/';
  }
}

function handleSharedContent(data) {
  // Handle photos shared from other apps
  console.log('[SW] Handling shared content:', data);
  
  // Notify the main app about shared content
  broadcastMessage({
    type: 'SHARED_CONTENT',
    data: data
  });
}

function broadcastMessage(message) {
  self.clients.matchAll().then(clients => {
    clients.forEach(client => {
      client.postMessage(message);
    });
  });
}

// IndexedDB operations for background sync
async function storeFailedUpload(uploadData) {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open('WeddingFrameDB', 1);
    
    request.onerror = () => reject(request.error);
    request.onsuccess = () => {
      const db = request.result;
      const transaction = db.transaction(['failedUploads'], 'readwrite');
      const store = transaction.objectStore('failedUploads');
      
      uploadData.id = Date.now().toString();
      store.add(uploadData);
      
      transaction.oncomplete = () => resolve(uploadData.id);
      transaction.onerror = () => reject(transaction.error);
    };
    
    request.onupgradeneeded = () => {
      const db = request.result;
      if (!db.objectStoreNames.contains('failedUploads')) {
        db.createObjectStore('failedUploads', { keyPath: 'id' });
      }
    };
  });
}

async function getFailedUploads() {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open('WeddingFrameDB', 1);
    
    request.onerror = () => reject(request.error);
    request.onsuccess = () => {
      const db = request.result;
      const transaction = db.transaction(['failedUploads'], 'readonly');
      const store = transaction.objectStore('failedUploads');
      const getAllRequest = store.getAll();
      
      getAllRequest.onsuccess = () => resolve(getAllRequest.result);
      getAllRequest.onerror = () => reject(getAllRequest.error);
    };
  });
}

async function removeFailedUpload(id) {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open('WeddingFrameDB', 1);
    
    request.onerror = () => reject(request.error);
    request.onsuccess = () => {
      const db = request.result;
      const transaction = db.transaction(['failedUploads'], 'readwrite');
      const store = transaction.objectStore('failedUploads');
      
      store.delete(id);
      
      transaction.oncomplete = () => resolve();
      transaction.onerror = () => reject(transaction.error);
    };
  });
}