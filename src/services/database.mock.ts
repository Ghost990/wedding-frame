// Mock database service for development without Supabase setup

export interface WeddingEvent {
  id: string;
  name: string;
  date: string;
  event_code: string;
  settings: any;
  created_at: string;
}

export interface GuestSession {
  id: string;
  event_id: string;
  guest_name: string | null;
  created_at: string;
}

// Mock event service
export const eventService = {
  async createEvent(data: any): Promise<WeddingEvent> {
    const event = {
      id: Math.random().toString(36).substr(2, 9),
      name: data.name || 'Mock Wedding',
      date: data.date || new Date().toISOString(),
      event_code: 'MOCK01',
      settings: data.settings || {},
      created_at: new Date().toISOString()
    };
    console.log('Mock: Created event', event);
    return event;
  },

  async findByCode(code: string): Promise<WeddingEvent | null> {
    console.log('Mock: Finding event by code', code);
    if (code === 'MOCK01') {
      return {
        id: '1',
        name: 'Mock Wedding Event',
        date: new Date().toISOString(),
        event_code: 'MOCK01',
        settings: {},
        created_at: new Date().toISOString()
      };
    }
    return null;
  },

  async getStatistics(eventId: string) {
    console.log('Mock: Getting statistics for', eventId);
    return {
      total_photos: 12,
      active_sessions: 3,
      total_sessions: 8
    };
  }
};

// Mock session service
export const sessionService = {
  async createSession(eventId: string, guestName?: string): Promise<GuestSession> {
    const session = {
      id: Math.random().toString(36).substr(2, 9),
      event_id: eventId,
      guest_name: guestName || null,
      created_at: new Date().toISOString()
    };
    console.log('Mock: Created session', session);
    return session;
  },

  async updateActivity(sessionId: string) {
    console.log('Mock: Updated activity for session', sessionId);
  }
};