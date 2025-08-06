import { offlineService } from './offline';

export interface PushSubscription {
  endpoint: string;
  keys: {
    p256dh: string;
    auth: string;
  };
}

export interface NotificationPayload {
  title: string;
  body: string;
  icon?: string;
  badge?: string;
  image?: string;
  tag?: string;
  data?: any;
  actions?: NotificationAction[];
  requireInteraction?: boolean;
  silent?: boolean;
  vibrate?: number[];
}

export interface NotificationAction {
  action: string;
  title: string;
  icon?: string;
}

export interface WeddingNotificationTypes {
  PHOTO_UPLOADED: 'photo_uploaded';
  EVENT_REMINDER: 'event_reminder';
  GUEST_JOINED: 'guest_joined';
  ALBUM_READY: 'album_ready';
  SHARING_INVITE: 'sharing_invite';
  EVENT_UPDATE: 'event_update';
}

/**
 * Push notification service for wedding events
 * Handles push subscriptions, notifications, and wedding-specific events
 */
export class PushNotificationService {
  private readonly VAPID_PUBLIC_KEY = 'YOUR_VAPID_PUBLIC_KEY'; // Replace with actual VAPID key
  private subscription: PushSubscription | null = null;
  private permission: NotificationPermission = 'default';

  constructor() {
    this.checkPermission();
    this.loadStoredSubscription();
  }

  /**
   * Request notification permission from user
   */
  async requestPermission(): Promise<NotificationPermission> {
    if (!('Notification' in window)) {
      console.warn('[PushNotifications] Notifications not supported');
      return 'denied';
    }

    if (this.permission === 'granted') {
      return 'granted';
    }

    try {
      this.permission = await Notification.requestPermission();
      console.log('[PushNotifications] Permission status:', this.permission);
      
      if (this.permission === 'granted') {
        await this.subscribeToNotifications();
      }
      
      return this.permission;
    } catch (error) {
      console.error('[PushNotifications] Permission request failed:', error);
      return 'denied';
    }
  }

  /**
   * Subscribe to push notifications
   */
  async subscribeToNotifications(): Promise<PushSubscription | null> {
    if (!('serviceWorker' in navigator) || !('PushManager' in window)) {
      console.warn('[PushNotifications] Push messaging not supported');
      return null;
    }

    try {
      const registration = await navigator.serviceWorker.ready;
      
      // Check if already subscribed
      const existingSubscription = await registration.pushManager.getSubscription();
      if (existingSubscription) {
        console.log('[PushNotifications] Already subscribed');
        this.subscription = this.formatSubscription(existingSubscription);
        return this.subscription;
      }

      // Subscribe to push notifications
      const pushSubscription = await registration.pushManager.subscribe({
        userVisibleOnly: true,
        applicationServerKey: this.urlBase64ToUint8Array(this.VAPID_PUBLIC_KEY)
      });

      this.subscription = this.formatSubscription(pushSubscription);
      
      // Store subscription
      await this.storeSubscription(this.subscription);
      
      // Send subscription to server
      await this.sendSubscriptionToServer(this.subscription);
      
      console.log('[PushNotifications] Successfully subscribed:', this.subscription);
      return this.subscription;
      
    } catch (error) {
      console.error('[PushNotifications] Subscription failed:', error);
      return null;
    }
  }

  /**
   * Unsubscribe from push notifications
   */
  async unsubscribe(): Promise<boolean> {
    if (!this.subscription) {
      console.log('[PushNotifications] No active subscription');
      return true;
    }

    try {
      const registration = await navigator.serviceWorker.ready;
      const pushSubscription = await registration.pushManager.getSubscription();
      
      if (pushSubscription) {
        const success = await pushSubscription.unsubscribe();
        
        if (success) {
          // Notify server about unsubscription
          await this.removeSubscriptionFromServer(this.subscription);
          
          // Clear local storage
          await this.clearStoredSubscription();
          this.subscription = null;
          
          console.log('[PushNotifications] Successfully unsubscribed');
          return true;
        }
      }
      
      return false;
    } catch (error) {
      console.error('[PushNotifications] Unsubscription failed:', error);
      return false;
    }
  }

  /**
   * Show local notification
   */
  async showNotification(payload: NotificationPayload): Promise<void> {
    if (!('serviceWorker' in navigator)) {
      // Fallback to browser notification
      if ('Notification' in window && this.permission === 'granted') {
        new Notification(payload.title, {
          body: payload.body,
          icon: payload.icon || '/icons/icon-192x192.png',
          badge: payload.badge || '/icons/badge-72x72.png',
          tag: payload.tag,
          data: payload.data,
          requireInteraction: payload.requireInteraction,
          silent: payload.silent,
          vibrate: payload.vibrate
        });
      }
      return;
    }

    try {
      const registration = await navigator.serviceWorker.ready;
      
      await registration.showNotification(payload.title, {
        body: payload.body,
        icon: payload.icon || '/icons/icon-192x192.png',
        badge: payload.badge || '/icons/badge-72x72.png',
        image: payload.image,
        tag: payload.tag || 'wedding-notification',
        data: payload.data || {},
        actions: payload.actions || [],
        requireInteraction: payload.requireInteraction || false,
        silent: payload.silent || false,
        vibrate: payload.vibrate || [200, 100, 200]
      });
      
      console.log('[PushNotifications] Notification shown:', payload.title);
    } catch (error) {
      console.error('[PushNotifications] Failed to show notification:', error);
    }
  }

  /**
   * Send wedding-specific notifications
   */
  async notifyPhotoUploaded(eventId: string, photoId: string, uploaderName?: string): Promise<void> {
    await this.showNotification({
      title: 'New Wedding Photo! 📸',
      body: uploaderName 
        ? `${uploaderName} just shared a beautiful moment`
        : 'A new photo has been added to your wedding album',
      icon: '/icons/camera-notification.png',
      tag: 'photo-upload',
      data: {
        type: 'photo_uploaded',
        eventId,
        photoId,
        url: `/gallery?photo=${photoId}`
      },
      actions: [
        {
          action: 'view',
          title: 'View Photo',
          icon: '/icons/view-action.png'
        },
        {
          action: 'share',
          title: 'Share',
          icon: '/icons/share-action.png'
        }
      ],
      requireInteraction: true,
      vibrate: [200, 100, 200, 100, 200]
    });
  }

  async notifyEventReminder(eventName: string, timeUntilEvent: string): Promise<void> {
    await this.showNotification({
      title: `Wedding Reminder 💒`,
      body: `${eventName} is starting ${timeUntilEvent}!`,
      icon: '/icons/wedding-bell.png',
      tag: 'event-reminder',
      data: {
        type: 'event_reminder',
        eventName,
        url: '/camera'
      },
      actions: [
        {
          action: 'camera',
          title: 'Open Camera',
          icon: '/icons/camera-action.png'
        }
      ],
      requireInteraction: true,
      vibrate: [300, 100, 300]
    });
  }

  async notifyGuestJoined(guestName: string, eventId: string): Promise<void> {
    await this.showNotification({
      title: 'New Guest Joined! 🎉',
      body: `${guestName} has joined your wedding photo booth`,
      icon: '/icons/guest-notification.png',
      tag: 'guest-joined',
      data: {
        type: 'guest_joined',
        eventId,
        guestName,
        url: `/event/${eventId}`
      },
      vibrate: [100, 50, 100]
    });
  }

  async notifyAlbumReady(eventName: string, photoCount: number): Promise<void> {
    await this.showNotification({
      title: 'Wedding Album Ready! 💝',
      body: `Your ${eventName} album with ${photoCount} photos is ready to download`,
      icon: '/icons/album-notification.png',
      image: '/icons/album-preview.jpg',
      tag: 'album-ready',
      data: {
        type: 'album_ready',
        eventName,
        photoCount,
        url: '/gallery'
      },
      actions: [
        {
          action: 'download',
          title: 'Download Album',
          icon: '/icons/download-action.png'
        },
        {
          action: 'share',
          title: 'Share Album',
          icon: '/icons/share-action.png'
        }
      ],
      requireInteraction: true,
      vibrate: [200, 100, 200, 100, 200, 100, 200]
    });
  }

  async notifySharingInvite(inviterName: string, eventName: string, shareCode: string): Promise<void> {
    await this.showNotification({
      title: 'Wedding Sharing Invite! 💌',
      body: `${inviterName} invited you to view ${eventName} photos`,
      icon: '/icons/invite-notification.png',
      tag: 'sharing-invite',
      data: {
        type: 'sharing_invite',
        inviterName,
        eventName,
        shareCode,
        url: `/join?code=${shareCode}`
      },
      actions: [
        {
          action: 'join',
          title: 'Join Event',
          icon: '/icons/join-action.png'
        }
      ],
      requireInteraction: true
    });
  }

  /**
   * Schedule future notifications
   */
  async scheduleEventReminders(eventId: string, eventDate: Date, eventName: string): Promise<void> {
    const now = new Date();
    const eventTime = eventDate.getTime();
    const currentTime = now.getTime();

    // Schedule reminders at different intervals
    const reminders = [
      { time: 24 * 60 * 60 * 1000, message: 'in 24 hours' }, // 1 day before
      { time: 2 * 60 * 60 * 1000, message: 'in 2 hours' },   // 2 hours before
      { time: 30 * 60 * 1000, message: 'in 30 minutes' },    // 30 minutes before
      { time: 0, message: 'now' }                             // Event time
    ];

    for (const reminder of reminders) {
      const reminderTime = eventTime - reminder.time;
      
      if (reminderTime > currentTime) {
        const delay = reminderTime - currentTime;
        
        setTimeout(() => {
          this.notifyEventReminder(eventName, reminder.message);
        }, delay);
        
        console.log(`[PushNotifications] Scheduled reminder for ${eventName} ${reminder.message}`);
      }
    }

    // Store scheduled reminders
    await offlineService.setSetting(`reminders_${eventId}`, {
      eventId,
      eventName,
      eventDate: eventTime,
      reminders: reminders.map(r => ({ ...r, scheduled: true }))
    });
  }

  /**
   * Get current subscription status
   */
  getSubscriptionStatus(): {
    permission: NotificationPermission;
    subscribed: boolean;
    subscription: PushSubscription | null;
  } {
    return {
      permission: this.permission,
      subscribed: this.subscription !== null,
      subscription: this.subscription
    };
  }

  // Private helper methods
  private checkPermission(): void {
    if ('Notification' in window) {
      this.permission = Notification.permission;
    }
  }

  private async loadStoredSubscription(): Promise<void> {
    try {
      const stored = await offlineService.getSetting('push_subscription');
      if (stored) {
        this.subscription = stored;
      }
    } catch (error) {
      console.error('[PushNotifications] Failed to load stored subscription:', error);
    }
  }

  private async storeSubscription(subscription: PushSubscription): Promise<void> {
    try {
      await offlineService.setSetting('push_subscription', subscription);
    } catch (error) {
      console.error('[PushNotifications] Failed to store subscription:', error);
    }
  }

  private async clearStoredSubscription(): Promise<void> {
    try {
      await offlineService.setSetting('push_subscription', null);
    } catch (error) {
      console.error('[PushNotifications] Failed to clear subscription:', error);
    }
  }

  private formatSubscription(pushSubscription: globalThis.PushSubscription): PushSubscription {
    const key = pushSubscription.getKey('p256dh');
    const token = pushSubscription.getKey('auth');
    
    return {
      endpoint: pushSubscription.endpoint,
      keys: {
        p256dh: key ? this.arrayBufferToBase64(key) : '',
        auth: token ? this.arrayBufferToBase64(token) : ''
      }
    };
  }

  private arrayBufferToBase64(buffer: ArrayBuffer): string {
    const bytes = new Uint8Array(buffer);
    let binary = '';
    for (let i = 0; i < bytes.byteLength; i++) {
      binary += String.fromCharCode(bytes[i]);
    }
    return btoa(binary);
  }

  private urlBase64ToUint8Array(base64String: string): Uint8Array {
    const padding = '='.repeat((4 - base64String.length % 4) % 4);
    const base64 = (base64String + padding)
      .replace(/-/g, '+')
      .replace(/_/g, '/');

    const rawData = atob(base64);
    const outputArray = new Uint8Array(rawData.length);

    for (let i = 0; i < rawData.length; ++i) {
      outputArray[i] = rawData.charCodeAt(i);
    }
    return outputArray;
  }

  private async sendSubscriptionToServer(subscription: PushSubscription): Promise<void> {
    try {
      // This would be your actual server endpoint
      const response = await fetch('/api/notifications/subscribe', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json'
        },
        body: JSON.stringify(subscription)
      });

      if (!response.ok) {
        throw new Error(`Server subscription failed: ${response.status}`);
      }
      
      console.log('[PushNotifications] Subscription sent to server');
    } catch (error) {
      console.error('[PushNotifications] Failed to send subscription to server:', error);
    }
  }

  private async removeSubscriptionFromServer(subscription: PushSubscription): Promise<void> {
    try {
      const response = await fetch('/api/notifications/unsubscribe', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json'
        },
        body: JSON.stringify({ endpoint: subscription.endpoint })
      });

      if (!response.ok) {
        throw new Error(`Server unsubscription failed: ${response.status}`);
      }
      
      console.log('[PushNotifications] Unsubscription sent to server');
    } catch (error) {
      console.error('[PushNotifications] Failed to remove subscription from server:', error);
    }
  }
}

// Export singleton instance
export const pushNotificationService = new PushNotificationService();