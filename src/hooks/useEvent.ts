/**
 * Event Management Hook
 * Manages wedding event creation, joining, and guest session management
 */

import { useState, useEffect, useCallback } from 'react';
import { eventService, sessionService } from '../services/database';
import type { WeddingEvent, GuestSession, WeddingEventSettings } from '../types';
import { toast } from '../components/UI/Toast';

interface UseEventOptions {
  autoReconnect?: boolean;
  persistSession?: boolean;
}

export const useEvent = (options: UseEventOptions = {}) => {
  const { autoReconnect = true, persistSession = true } = options;

  // State
  const [currentEvent, setCurrentEvent] = useState<WeddingEvent | null>(null);
  const [currentGuestSession, setCurrentGuestSession] = useState<GuestSession | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Storage keys
  const EVENT_STORAGE_KEY = 'wedding-frame-current-event';
  const SESSION_STORAGE_KEY = 'wedding-frame-guest-session';

  // Load persisted event and session on mount
  useEffect(() => {
    if (persistSession) {
      loadPersistedSession();
    }
  }, [persistSession]);

  // Auto-reconnect to event if session exists
  useEffect(() => {
    if (autoReconnect && currentGuestSession && !currentEvent) {
      reconnectToEvent();
    }
  }, [autoReconnect, currentGuestSession, currentEvent]);

  // Persist session changes
  useEffect(() => {
    if (persistSession) {
      persistSessionData();
    }
  }, [currentEvent, currentGuestSession, persistSession]);

  // Load persisted session from storage
  const loadPersistedSession = useCallback(() => {
    try {
      const eventData = localStorage.getItem(EVENT_STORAGE_KEY);
      const sessionData = localStorage.getItem(SESSION_STORAGE_KEY);

      if (eventData) {
        const event = JSON.parse(eventData) as WeddingEvent;
        setCurrentEvent(event);
      }

      if (sessionData) {
        const session = JSON.parse(sessionData) as GuestSession;
        setCurrentGuestSession(session);
      }
    } catch (error) {
      console.error('Failed to load persisted session:', error);
    }
  }, []);

  // Persist current session data
  const persistSessionData = useCallback(() => {
    try {
      if (currentEvent) {
        localStorage.setItem(EVENT_STORAGE_KEY, JSON.stringify(currentEvent));
      } else {
        localStorage.removeItem(EVENT_STORAGE_KEY);
      }

      if (currentGuestSession) {
        localStorage.setItem(SESSION_STORAGE_KEY, JSON.stringify(currentGuestSession));
      } else {
        localStorage.removeItem(SESSION_STORAGE_KEY);
      }
    } catch (error) {
      console.error('Failed to persist session data:', error);
    }
  }, [currentEvent, currentGuestSession]);

  // Reconnect to event using existing session
  const reconnectToEvent = useCallback(async () => {
    if (!currentGuestSession) return;

    setIsLoading(true);
    setError(null);

    try {
      // Get event by ID from session
      const event = await eventService.getById(currentGuestSession.event_id);
      
      if (!event) {
        throw new Error('Event no longer exists');
      }

      if (!event.isActive) {
        throw new Error('Event is no longer active');
      }

      setCurrentEvent(event);
      
      // Update session activity
      await sessionService.updateActivity(currentGuestSession.id);
      
    } catch (error) {
      console.error('Failed to reconnect to event:', error);
      setError(error instanceof Error ? error.message : 'Failed to reconnect');
      
      // Clear invalid session
      setCurrentGuestSession(null);
      setCurrentEvent(null);
      
    } finally {
      setIsLoading(false);
    }
  }, [currentGuestSession]);

  // Create a new wedding event
  const createEvent = useCallback(async (eventData: {
    name: string;
    date: string;
    venue?: string;
    coupleNames?: string;
    hashtag?: string;
    maxGuests?: number;
    settings?: Partial<WeddingEventSettings>;
  }): Promise<WeddingEvent> => {
    setIsLoading(true);
    setError(null);

    try {
      const defaultSettings: WeddingEventSettings = {
        enableRealTimeGallery: true,
        allowGuestDownloads: true,
        moderatePhotos: false,
        enableGuestNames: true,
        enableEffects: true,
        enableProps: true,
        theme: 'classic',
        maxPhotosPerSession: 50,
        autoDeleteAfterDays: 30,
        requireGuestApproval: false,
        ...eventData.settings,
      };

      const event = await eventService.create({
        ...eventData,
        settings: defaultSettings,
      });

      setCurrentEvent(event);
      
      toast.success(`Event "${event.name}" created successfully! Code: ${event.code}`);
      
      return event;
    } catch (error) {
      const errorMessage = error instanceof Error ? error.message : 'Failed to create event';
      setError(errorMessage);
      toast.error(errorMessage);
      throw error;
    } finally {
      setIsLoading(false);
    }
  }, []);

  // Join an existing event by code
  const joinEvent = useCallback(async (eventCode: string): Promise<WeddingEvent> => {
    setIsLoading(true);
    setError(null);

    try {
      const event = await eventService.findByCode(eventCode.toUpperCase());
      
      if (!event) {
        throw new Error('Event not found. Please check the event code.');
      }

      if (!event.isActive) {
        throw new Error('This event is no longer active.');
      }

      setCurrentEvent(event);
      
      toast.success(`Joined "${event.name}"!`);
      
      return event;
    } catch (error) {
      const errorMessage = error instanceof Error ? error.message : 'Failed to join event';
      setError(errorMessage);
      toast.error(errorMessage);
      throw error;
    } finally {
      setIsLoading(false);
    }
  }, []);

  // Create guest session for current event
  const createGuestSession = useCallback(async (
    eventCodeOrId?: string,
    guestNames?: string[]
  ): Promise<GuestSession> => {
    setIsLoading(true);
    setError(null);

    try {
      let event = currentEvent;
      
      // If event code/ID provided, join that event first
      if (eventCodeOrId && !event) {
        // Try as code first, then as ID
        try {
          event = await eventService.findByCode(eventCodeOrId.toUpperCase());
        } catch {
          event = await eventService.getById(eventCodeOrId);
        }
        
        if (!event) {
          throw new Error('Event not found');
        }
        
        setCurrentEvent(event);
      }

      if (!event) {
        throw new Error('No event selected to join');
      }

      // Get device info
      const deviceInfo = {
        userAgent: navigator.userAgent,
        platform: navigator.platform,
        isMobile: /Android|webOS|iPhone|iPad|iPod|BlackBerry|IEMobile|Opera Mini/i.test(navigator.userAgent),
      };

      const session = await sessionService.create(event.id, guestNames, deviceInfo);
      
      setCurrentGuestSession(session);
      
      toast.success('Session started! You can now take photos.');
      
      return session;
    } catch (error) {
      const errorMessage = error instanceof Error ? error.message : 'Failed to create session';
      setError(errorMessage);
      toast.error(errorMessage);
      throw error;
    } finally {
      setIsLoading(false);
    }
  }, [currentEvent]);

  // Update guest names for current session
  const updateGuestNames = useCallback(async (names: string[]): Promise<void> => {
    if (!currentGuestSession) {
      throw new Error('No active session');
    }

    setIsLoading(true);
    setError(null);

    try {
      // Update session activity and guest names
      await sessionService.updateActivity(currentGuestSession.id);
      
      // Update local session data
      const updatedSession = {
        ...currentGuestSession,
        guest_names: names,
        last_activity: new Date().toISOString(),
      };
      
      setCurrentGuestSession(updatedSession);
      
      toast.success('Guest names updated!');
    } catch (error) {
      const errorMessage = error instanceof Error ? error.message : 'Failed to update guest names';
      setError(errorMessage);
      toast.error(errorMessage);
      throw error;
    } finally {
      setIsLoading(false);
    }
  }, [currentGuestSession]);

  // End current session
  const endSession = useCallback(async (): Promise<void> => {
    if (!currentGuestSession) return;

    setIsLoading(true);
    
    try {
      await sessionService.end(currentGuestSession.id);
      
      setCurrentGuestSession(null);
      
      toast.success('Session ended successfully!');
    } catch (error) {
      console.error('Failed to end session:', error);
      toast.error('Failed to end session properly');
    } finally {
      setIsLoading(false);
    }
  }, [currentGuestSession]);

  // Leave current event (clears both event and session)
  const leaveEvent = useCallback(async (): Promise<void> => {
    await endSession();
    setCurrentEvent(null);
    setError(null);
    
    if (persistSession) {
      localStorage.removeItem(EVENT_STORAGE_KEY);
      localStorage.removeItem(SESSION_STORAGE_KEY);
    }
    
    toast.info('Left the event');
  }, [endSession, persistSession]);

  // Get event statistics
  const getEventStats = useCallback(async () => {
    if (!currentEvent) return null;

    try {
      const stats = await eventService.getStats(currentEvent.id);
      return stats;
    } catch (error) {
      console.error('Failed to get event stats:', error);
      return null;
    }
  }, [currentEvent]);

  // Update session activity (heartbeat)
  const updateActivity = useCallback(async (): Promise<void> => {
    if (!currentGuestSession) return;

    try {
      await sessionService.updateActivity(currentGuestSession.id);
      
      // Update local session data
      setCurrentGuestSession(prev => prev ? {
        ...prev,
        last_activity: new Date().toISOString(),
      } : null);
    } catch (error) {
      console.error('Failed to update session activity:', error);
    }
  }, [currentGuestSession]);

  // Set up activity heartbeat
  useEffect(() => {
    if (!currentGuestSession) return;

    // Update activity every 5 minutes
    const interval = setInterval(updateActivity, 5 * 60 * 1000);
    
    // Also update on page visibility change
    const handleVisibilityChange = () => {
      if (!document.hidden) {
        updateActivity();
      }
    };
    
    document.addEventListener('visibilitychange', handleVisibilityChange);
    
    return () => {
      clearInterval(interval);
      document.removeEventListener('visibilitychange', handleVisibilityChange);
    };
  }, [currentGuestSession, updateActivity]);

  return {
    // State
    currentEvent,
    currentGuestSession,
    isLoading,
    error,

    // Event actions
    createEvent,
    joinEvent,
    leaveEvent,
    getEventStats,

    // Session actions
    createGuestSession,
    updateGuestNames,
    endSession,
    updateActivity,

    // Utilities
    isInEvent: !!currentEvent,
    hasActiveSession: !!currentGuestSession,
    eventCode: currentEvent?.code,
    sessionToken: currentGuestSession?.session_token,
    
    // Clear error
    clearError: () => setError(null),
  };
};