import { createClient, SupabaseClient } from '@supabase/supabase-js';
import type { Database } from '../types/database';

// Environment variable validation
const validateEnvVars = () => {
  const url = import.meta.env.VITE_SUPABASE_URL;
  const key = import.meta.env.VITE_SUPABASE_ANON_KEY;

  if (!url) {
    throw new Error('Missing VITE_SUPABASE_URL environment variable');
  }

  if (!key) {
    throw new Error('Missing VITE_SUPABASE_ANON_KEY environment variable');
  }

  return { url, key };
};

// Initialize Supabase client with proper typing
const { url: supabaseUrl, key: supabaseAnonKey } = validateEnvVars();

export const supabase: SupabaseClient<Database> = createClient(
  supabaseUrl,
  supabaseAnonKey,
  {
    auth: {
      persistSession: false, // No user authentication required for wedding booth
      autoRefreshToken: false,
    },
    db: {
      schema: 'public',
    },
    global: {
      headers: {
        'X-Client-Info': 'wedding-photo-booth',
      },
    },
  }
);

// Storage bucket configuration
export const STORAGE_BUCKETS = {
  PHOTOS: 'wedding-photos',
  THUMBNAILS: 'wedding-thumbnails',
} as const;

// Photo upload policies
export const PHOTO_POLICIES = {
  MAX_FILE_SIZE: 50 * 1024 * 1024, // 50MB
  ALLOWED_TYPES: ['image/jpeg', 'image/jpg', 'image/png', 'image/webp'],
  QUALITY_SETTINGS: {
    HIGH: 0.95,
    MEDIUM: 0.8,
    LOW: 0.6,
  },
  THUMBNAIL_SIZE: 300,
} as const;

// Database table names
export const TABLES = {
  EVENTS: 'wedding_events',
  PHOTOS: 'wedding_photos',
  SESSIONS: 'guest_sessions',
} as const;

// Legacy function - kept for backward compatibility
export const uploadPhoto = async (file: File, sessionId: string) => {
  const fileExt = file.name.split('.').pop();
  const fileName = `${sessionId}/${Date.now()}.${fileExt}`;

  const { data, error } = await supabase.storage
    .from(STORAGE_BUCKETS.PHOTOS)
    .upload(fileName, file);

  if (error) {
    throw new Error(`Upload failed: ${error.message}`);
  }

  return data;
};

// Legacy function - kept for backward compatibility
export const getPhotoUrl = (path: string) => {
  const { data } = supabase.storage
    .from(STORAGE_BUCKETS.PHOTOS)
    .getPublicUrl(path);

  return data.publicUrl;
};