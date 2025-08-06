/**
 * Mock Event Hook for development without Supabase
 */

import { useState, useEffect, useCallback } from 'react';
import { eventService, sessionService, WeddingEvent, GuestSession } from '../services/database.mock';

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

  // Create new event
  const createEvent = useCallback(async (eventData: any) => {
    setIsLoading(true);
    setError(null);

    try {
      console.log('Creating mock event:', eventData);
      const event = await eventService.createEvent(eventData);
      setCurrentEvent(event);

      // Create host session
      const session = await sessionService.createSession(event.id, 'Host');
      setCurrentGuestSession(session);

      return event;
    } catch (err) {
      const errorMessage = err instanceof Error ? err.message : 'Failed to create event';
      setError(errorMessage);
      console.error('Error creating event:', err);
      throw err;
    } finally {
      setIsLoading(false);
    }
  }, []);

  // Join existing event
  const joinEvent = useCallback(async (eventCode: string, guestName?: string) => {
    setIsLoading(true);
    setError(null);

    try {
      console.log('Joining mock event with code:', eventCode);
      const event = await eventService.findByCode(eventCode);
      
      if (!event) {
        throw new Error('Event not found with code: ' + eventCode);
      }

      setCurrentEvent(event);

      // Create guest session
      const session = await sessionService.createSession(event.id, guestName);
      setCurrentGuestSession(session);

      return event;
    } catch (err) {
      const errorMessage = err instanceof Error ? err.message : 'Failed to join event';
      setError(errorMessage);
      console.error('Error joining event:', err);
      throw err;
    } finally {
      setIsLoading(false);
    }
  }, []);

  // Leave current event
  const leaveEvent = useCallback(() => {
    setCurrentEvent(null);
    setCurrentGuestSession(null);
    setError(null);
    
    if (persistSession) {
      localStorage.removeItem(EVENT_STORAGE_KEY);
      localStorage.removeItem(SESSION_STORAGE_KEY);
    }
  }, [persistSession]);

  // Persist session changes
  useEffect(() => {
    if (persistSession) {
      persistSessionData();
    }
  }, [currentEvent, currentGuestSession, persistSession]);

  return {
    // State
    currentEvent,
    currentGuestSession,
    isLoading,
    error,
    
    // Actions
    createEvent,
    joinEvent,
    leaveEvent,
    
    // Computed
    isHost: currentGuestSession?.guest_name === 'Host',
    eventCode: currentEvent?.event_code || null,
  };
};