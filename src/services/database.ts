import { supabase, TABLES } from './supabase';
import type { Database } from '../types/database';

type WeddingEvent = Database['public']['Tables']['wedding_events']['Row'];
type WeddingEventInsert = Database['public']['Tables']['wedding_events']['Insert'];
type WeddingPhoto = Database['public']['Tables']['wedding_photos']['Row'];
type WeddingPhotoInsert = Database['public']['Tables']['wedding_photos']['Insert'];
type GuestSession = Database['public']['Tables']['guest_sessions']['Row'];
type GuestSessionInsert = Database['public']['Tables']['guest_sessions']['Insert'];

// Event code generation
const generateEventCode = (): string => {
  const chars = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789';
  let result = '';
  for (let i = 0; i < 6; i++) {
    result += chars.charAt(Math.floor(Math.random() * chars.length));
  }
  return result;
};

// Session token generation
const generateSessionToken = (): string => {
  return crypto.randomUUID();
};

// Wedding Event Management
export const eventService = {
  /**
   * Create a new wedding event
   */
  async create(eventData: {
    name: string;
    date: string;
    venue?: string;
    coupleNames?: string;
    hashtag?: string;
    maxGuests?: number;
    settings?: any;
  }): Promise<WeddingEvent> {
    const code = generateEventCode();
    
    // Ensure code is unique
    const { data: existingEvent } = await supabase
      .from(TABLES.EVENTS)
      .select('id')
      .eq('code', code)
      .single();

    if (existingEvent) {
      // Retry with new code if collision occurs
      return this.create(eventData);
    }

    const eventInsert: WeddingEventInsert = {
      name: eventData.name,
      date: eventData.date,
      code,
      venue: eventData.venue || null,
      couple_names: eventData.coupleNames || null,
      hashtag: eventData.hashtag || null,
      max_guests: eventData.maxGuests || null,
      settings: eventData.settings || {},
      is_active: true,
    };

    const { data, error } = await supabase
      .from(TABLES.EVENTS)
      .insert(eventInsert)
      .select()
      .single();

    if (error) {
      throw new Error(`Failed to create event: ${error.message}`);
    }

    return data;
  },

  /**
   * Find event by code
   */
  async findByCode(code: string): Promise<WeddingEvent | null> {
    const { data, error } = await supabase
      .from(TABLES.EVENTS)
      .select('*')
      .eq('code', code.toUpperCase())
      .eq('is_active', true)
      .single();

    if (error) {
      if (error.code === 'PGRST116') {
        return null; // No rows returned
      }
      throw new Error(`Failed to find event: ${error.message}`);
    }

    return data;
  },

  /**
   * Get event by ID
   */
  async getById(eventId: string): Promise<WeddingEvent | null> {
    const { data, error } = await supabase
      .from(TABLES.EVENTS)
      .select('*')
      .eq('id', eventId)
      .single();

    if (error) {
      if (error.code === 'PGRST116') {
        return null;
      }
      throw new Error(`Failed to get event: ${error.message}`);
    }

    return data;
  },

  /**
   * Update event settings
   */
  async updateSettings(eventId: string, settings: any): Promise<WeddingEvent> {
    const { data, error } = await supabase
      .from(TABLES.EVENTS)
      .update({ 
        settings,
        updated_at: new Date().toISOString(),
      })
      .eq('id', eventId)
      .select()
      .single();

    if (error) {
      throw new Error(`Failed to update event settings: ${error.message}`);
    }

    return data;
  },

  /**
   * Deactivate event
   */
  async deactivate(eventId: string): Promise<void> {
    const { error } = await supabase
      .from(TABLES.EVENTS)
      .update({ 
        is_active: false,
        updated_at: new Date().toISOString(),
      })
      .eq('id', eventId);

    if (error) {
      throw new Error(`Failed to deactivate event: ${error.message}`);
    }
  },

  /**
   * Get event statistics
   */
  async getStats(eventId: string): Promise<{
    photoCount: number;
    sessionCount: number;
    activeSessionCount: number;
  }> {
    const [photoCountResult, sessionCountResult, activeSessionCountResult] = await Promise.all([
      supabase
        .from(TABLES.PHOTOS)
        .select('id', { count: 'exact', head: true })
        .eq('event_id', eventId),
      supabase
        .from(TABLES.SESSIONS)
        .select('id', { count: 'exact', head: true })
        .eq('event_id', eventId),
      supabase
        .from(TABLES.SESSIONS)
        .select('id', { count: 'exact', head: true })
        .eq('event_id', eventId)
        .eq('is_active', true),
    ]);

    return {
      photoCount: photoCountResult.count || 0,
      sessionCount: sessionCountResult.count || 0,
      activeSessionCount: activeSessionCountResult.count || 0,
    };
  },
};

// Guest Session Management
export const sessionService = {
  /**
   * Create a new guest session
   */
  async create(eventId: string, guestNames?: string[], deviceInfo?: any): Promise<GuestSession> {
    const sessionToken = generateSessionToken();

    const sessionInsert: GuestSessionInsert = {
      event_id: eventId,
      session_token: sessionToken,
      guest_names: guestNames || null,
      device_info: deviceInfo || null,
      is_active: true,
      photo_count: 0,
    };

    const { data, error } = await supabase
      .from(TABLES.SESSIONS)
      .insert(sessionInsert)
      .select()
      .single();

    if (error) {
      throw new Error(`Failed to create session: ${error.message}`);
    }

    return data;
  },

  /**
   * Get session by token
   */
  async getByToken(sessionToken: string): Promise<GuestSession | null> {
    const { data, error } = await supabase
      .from(TABLES.SESSIONS)
      .select('*')
      .eq('session_token', sessionToken)
      .single();

    if (error) {
      if (error.code === 'PGRST116') {
        return null;
      }
      throw new Error(`Failed to get session: ${error.message}`);
    }

    return data;
  },

  /**
   * Update last activity timestamp
   */
  async updateActivity(sessionId: string): Promise<void> {
    const { error } = await supabase
      .from(TABLES.SESSIONS)
      .update({
        last_activity: new Date().toISOString(),
      })
      .eq('id', sessionId);

    if (error) {
      throw new Error(`Failed to update session activity: ${error.message}`);
    }
  },

  /**
   * Increment photo count
   */
  async incrementPhotoCount(sessionId: string): Promise<void> {
    const { error } = await supabase
      .rpc('increment_photo_count', {
        session_id: sessionId,
      });

    if (error) {
      // Fallback to manual increment if RPC doesn't exist
      const { data: session } = await supabase
        .from(TABLES.SESSIONS)
        .select('photo_count')
        .eq('id', sessionId)
        .single();

      if (session) {
        await supabase
          .from(TABLES.SESSIONS)
          .update({
            photo_count: (session.photo_count || 0) + 1,
            last_activity: new Date().toISOString(),
          })
          .eq('id', sessionId);
      }
    }
  },

  /**
   * End session
   */
  async end(sessionId: string): Promise<void> {
    const { error } = await supabase
      .from(TABLES.SESSIONS)
      .update({
        is_active: false,
        last_activity: new Date().toISOString(),
      })
      .eq('id', sessionId);

    if (error) {
      throw new Error(`Failed to end session: ${error.message}`);
    }
  },
};

// Photo Metadata Management
export const photoService = {
  /**
   * Create photo record in database
   */
  async create(photoData: {
    eventId: string;
    sessionId: string;
    filename: string;
    originalFilename: string;
    filePath: string;
    thumbnailPath?: string;
    fileSize: number;
    mimeType: string;
    width?: number;
    height?: number;
    metadata?: any;
    effectsApplied?: any;
    guestInfo?: any;
  }): Promise<WeddingPhoto> {
    const photoInsert: WeddingPhotoInsert = {
      event_id: photoData.eventId,
      session_id: photoData.sessionId,
      filename: photoData.filename,
      original_filename: photoData.originalFilename,
      file_path: photoData.filePath,
      thumbnail_path: photoData.thumbnailPath || null,
      file_size: photoData.fileSize,
      mime_type: photoData.mimeType,
      width: photoData.width || null,
      height: photoData.height || null,
      metadata: photoData.metadata || {},
      effects_applied: photoData.effectsApplied || null,
      guest_info: photoData.guestInfo || null,
      processing_status: 'completed',
    };

    const { data, error } = await supabase
      .from(TABLES.PHOTOS)
      .insert(photoInsert)
      .select()
      .single();

    if (error) {
      throw new Error(`Failed to create photo record: ${error.message}`);
    }

    // Update session photo count
    await sessionService.incrementPhotoCount(photoData.sessionId);

    return data;
  },

  /**
   * Get photos for an event with pagination
   */
  async getByEvent(
    eventId: string,
    options: {
      page?: number;
      limit?: number;
      sortBy?: 'created_at' | 'filename';
      sortOrder?: 'asc' | 'desc';
    } = {}
  ): Promise<{ photos: WeddingPhoto[]; totalCount: number }> {
    const { page = 1, limit = 50, sortBy = 'created_at', sortOrder = 'desc' } = options;
    const offset = (page - 1) * limit;

    const [photosResult, countResult] = await Promise.all([
      supabase
        .from(TABLES.PHOTOS)
        .select('*')
        .eq('event_id', eventId)
        .order(sortBy, { ascending: sortOrder === 'asc' })
        .range(offset, offset + limit - 1),
      supabase
        .from(TABLES.PHOTOS)
        .select('id', { count: 'exact', head: true })
        .eq('event_id', eventId),
    ]);

    if (photosResult.error) {
      throw new Error(`Failed to fetch photos: ${photosResult.error.message}`);
    }

    return {
      photos: photosResult.data || [],
      totalCount: countResult.count || 0,
    };
  },

  /**
   * Get photos for a session
   */
  async getBySession(sessionId: string): Promise<WeddingPhoto[]> {
    const { data, error } = await supabase
      .from(TABLES.PHOTOS)
      .select('*')
      .eq('session_id', sessionId)
      .order('created_at', { ascending: false });

    if (error) {
      throw new Error(`Failed to fetch session photos: ${error.message}`);
    }

    return data || [];
  },

  /**
   * Update photo processing status
   */
  async updateProcessingStatus(
    photoId: string,
    status: 'pending' | 'processing' | 'completed' | 'failed',
    thumbnailPath?: string
  ): Promise<void> {
    const updates: any = { processing_status: status };
    if (thumbnailPath) {
      updates.thumbnail_path = thumbnailPath;
    }

    const { error } = await supabase
      .from(TABLES.PHOTOS)
      .update(updates)
      .eq('id', photoId);

    if (error) {
      throw new Error(`Failed to update photo status: ${error.message}`);
    }
  },

  /**
   * Delete photo record
   */
  async delete(photoId: string): Promise<void> {
    const { error } = await supabase
      .from(TABLES.PHOTOS)
      .delete()
      .eq('id', photoId);

    if (error) {
      throw new Error(`Failed to delete photo: ${error.message}`);
    }
  },
};