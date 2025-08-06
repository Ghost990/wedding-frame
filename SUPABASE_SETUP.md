# Supabase Setup Guide for Wedding Photo Booth

This guide will help you set up Supabase backend for your wedding photo booth application.

## 1. Create a Supabase Project

1. Go to [supabase.com](https://supabase.com) and sign up/sign in
2. Click "New Project"
3. Choose your organization
4. Enter project name (e.g., "wedding-photo-booth")
5. Enter a secure database password
6. Select a region close to your users
7. Click "Create new project"

## 2. Get Your Project Credentials

1. Go to Project Settings > API
2. Copy your:
   - **Project URL** (looks like `https://xxxxx.supabase.co`)
   - **Anon/Public key** (starts with `eyJ`)

## 3. Configure Environment Variables

1. Copy `.env.example` to `.env.local`:
   ```bash
   cp .env.example .env.local
   ```

2. Update `.env.local` with your credentials:
   ```env
   VITE_SUPABASE_URL=https://your-project-ref.supabase.co
   VITE_SUPABASE_ANON_KEY=your-anon-key-here
   ```

## 4. Create Database Schema

In your Supabase project, go to SQL Editor and run these commands:

### Create Tables

```sql
-- Enable Row Level Security
ALTER DATABASE postgres SET row_security = on;

-- Wedding Events Table
CREATE TABLE wedding_events (
  id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  name TEXT NOT NULL,
  date DATE NOT NULL,
  code TEXT UNIQUE NOT NULL,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW(),
  settings JSONB DEFAULT '{}',
  is_active BOOLEAN DEFAULT TRUE,
  max_guests INTEGER,
  venue TEXT,
  couple_names TEXT,
  hashtag TEXT,
  theme_id TEXT
);

-- Guest Sessions Table
CREATE TABLE guest_sessions (
  id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  event_id UUID REFERENCES wedding_events(id) ON DELETE CASCADE,
  session_token UUID DEFAULT gen_random_uuid() UNIQUE NOT NULL,
  guest_names TEXT[],
  device_info JSONB,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  last_activity TIMESTAMPTZ DEFAULT NOW(),
  photo_count INTEGER DEFAULT 0,
  is_active BOOLEAN DEFAULT TRUE
);

-- Wedding Photos Table
CREATE TABLE wedding_photos (
  id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  event_id UUID REFERENCES wedding_events(id) ON DELETE CASCADE,
  session_id UUID REFERENCES guest_sessions(id) ON DELETE CASCADE,
  filename TEXT NOT NULL,
  original_filename TEXT NOT NULL,
  file_path TEXT NOT NULL,
  thumbnail_path TEXT,
  metadata JSONB DEFAULT '{}',
  effects_applied JSONB,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  file_size BIGINT NOT NULL,
  mime_type TEXT NOT NULL,
  width INTEGER,
  height INTEGER,
  processing_status TEXT DEFAULT 'completed' CHECK (processing_status IN ('pending', 'processing', 'completed', 'failed')),
  guest_info JSONB
);
```

### Create Indexes

```sql
-- Performance indexes
CREATE INDEX idx_wedding_events_code ON wedding_events(code);
CREATE INDEX idx_wedding_events_is_active ON wedding_events(is_active);
CREATE INDEX idx_guest_sessions_event_id ON guest_sessions(event_id);
CREATE INDEX idx_guest_sessions_token ON guest_sessions(session_token);
CREATE INDEX idx_wedding_photos_event_id ON wedding_photos(event_id);
CREATE INDEX idx_wedding_photos_session_id ON wedding_photos(session_id);
CREATE INDEX idx_wedding_photos_created_at ON wedding_photos(created_at DESC);
```

### Create Functions

```sql
-- Function to increment photo count
CREATE OR REPLACE FUNCTION increment_photo_count(session_id UUID)
RETURNS VOID AS $$
BEGIN
  UPDATE guest_sessions 
  SET 
    photo_count = photo_count + 1,
    last_activity = NOW()
  WHERE id = session_id;
END;
$$ LANGUAGE plpgsql;
```

### Row Level Security Policies

```sql
-- Wedding Events Policies
ALTER TABLE wedding_events ENABLE ROW LEVEL SECURITY;

-- Anyone can read active events by code
CREATE POLICY "Anyone can read active events by code" ON wedding_events
  FOR SELECT USING (is_active = true);

-- Anyone can insert new events (for demo/testing)
CREATE POLICY "Anyone can create events" ON wedding_events
  FOR INSERT WITH CHECK (true);

-- Event creators can update their events (simplified - in production, add proper auth)
CREATE POLICY "Event creators can update" ON wedding_events
  FOR UPDATE USING (true);

-- Guest Sessions Policies
ALTER TABLE guest_sessions ENABLE ROW LEVEL SECURITY;

-- Anyone can read sessions for active events
CREATE POLICY "Anyone can read sessions for active events" ON guest_sessions
  FOR SELECT USING (
    EXISTS (
      SELECT 1 FROM wedding_events 
      WHERE id = guest_sessions.event_id AND is_active = true
    )
  );

-- Anyone can create sessions for active events
CREATE POLICY "Anyone can create sessions" ON guest_sessions
  FOR INSERT WITH CHECK (
    EXISTS (
      SELECT 1 FROM wedding_events 
      WHERE id = event_id AND is_active = true
    )
  );

-- Session owners can update their sessions
CREATE POLICY "Session owners can update" ON guest_sessions
  FOR UPDATE USING (true);

-- Wedding Photos Policies
ALTER TABLE wedding_photos ENABLE ROW LEVEL SECURITY;

-- Anyone can read photos for active events
CREATE POLICY "Anyone can read photos for active events" ON wedding_photos
  FOR SELECT USING (
    EXISTS (
      SELECT 1 FROM wedding_events 
      WHERE id = wedding_photos.event_id AND is_active = true
    )
  );

-- Anyone can insert photos for active events
CREATE POLICY "Anyone can insert photos" ON wedding_photos
  FOR INSERT WITH CHECK (
    EXISTS (
      SELECT 1 FROM wedding_events 
      WHERE id = event_id AND is_active = true
    )
  );

-- Photo owners can update their photos
CREATE POLICY "Photo owners can update" ON wedding_photos
  FOR UPDATE USING (true);

-- Photo owners can delete their photos
CREATE POLICY "Photo owners can delete" ON wedding_photos
  FOR DELETE USING (true);
```

## 5. Create Storage Buckets

In your Supabase project, go to Storage and create these buckets:

### Create Buckets

1. **wedding-photos** bucket:
   - Name: `wedding-photos`
   - Public: ✅ (checked)
   - File size limit: 50MB
   - Allowed MIME types: `image/jpeg,image/jpg,image/png,image/webp`

2. **wedding-thumbnails** bucket:
   - Name: `wedding-thumbnails`
   - Public: ✅ (checked)
   - File size limit: 5MB
   - Allowed MIME types: `image/jpeg,image/jpg`

### Storage Policies

Run these SQL commands to set up storage policies:

```sql
-- Wedding Photos Bucket Policies
CREATE POLICY "Anyone can view wedding photos" ON storage.objects
  FOR SELECT USING (bucket_id = 'wedding-photos');

CREATE POLICY "Anyone can upload wedding photos" ON storage.objects
  FOR INSERT WITH CHECK (
    bucket_id = 'wedding-photos' AND
    (storage.foldername(name))[1] = 'events'
  );

CREATE POLICY "Anyone can update wedding photos" ON storage.objects
  FOR UPDATE USING (bucket_id = 'wedding-photos');

CREATE POLICY "Anyone can delete wedding photos" ON storage.objects
  FOR DELETE USING (bucket_id = 'wedding-photos');

-- Wedding Thumbnails Bucket Policies
CREATE POLICY "Anyone can view thumbnails" ON storage.objects
  FOR SELECT USING (bucket_id = 'wedding-thumbnails');

CREATE POLICY "Anyone can upload thumbnails" ON storage.objects
  FOR INSERT WITH CHECK (
    bucket_id = 'wedding-thumbnails' AND
    (storage.foldername(name))[1] = 'events'
  );

CREATE POLICY "Anyone can update thumbnails" ON storage.objects
  FOR UPDATE USING (bucket_id = 'wedding-thumbnails');

CREATE POLICY "Anyone can delete thumbnails" ON storage.objects
  FOR DELETE USING (bucket_id = 'wedding-thumbnails');
```

## 6. Test Your Setup

1. Start your development server:
   ```bash
   npm run dev
   ```

2. Create a test event using the EventSetup component
3. Join the event using the EventJoin component with the generated code
4. Try uploading a photo to verify everything works

## 7. Production Considerations

### Security Enhancements

For production deployment, consider implementing:

1. **Proper Authentication**: Replace the simplified RLS policies with user-based authentication
2. **Rate Limiting**: Implement upload rate limits to prevent abuse
3. **Content Moderation**: Add automatic content filtering for uploaded images
4. **Data Retention**: Set up automatic cleanup of old events and photos

### Performance Optimizations

1. **CDN**: Enable Supabase CDN for faster image delivery
2. **Caching**: Implement proper caching headers for static assets
3. **Image Optimization**: Consider using Supabase Image Optimization features
4. **Database Maintenance**: Set up regular database maintenance tasks

### Monitoring

1. **Analytics**: Enable Supabase Analytics to monitor usage
2. **Alerts**: Set up alerts for storage usage and database performance
3. **Backups**: Configure automated database backups
4. **Logs**: Monitor error logs and usage patterns

## 8. Environment Variables Reference

```env
# Required
VITE_SUPABASE_URL=your-project-url
VITE_SUPABASE_ANON_KEY=your-anon-key

# Optional
VITE_SUPABASE_SERVICE_ROLE_KEY=your-service-role-key
VITE_MAX_FILE_SIZE_MB=50
VITE_MAX_PHOTOS_PER_SESSION=100
VITE_THUMBNAIL_SIZE=300
VITE_ENABLE_ANALYTICS=false
VITE_ENABLE_ERROR_REPORTING=false
```

## Troubleshooting

### Common Issues

1. **"Missing environment variables" error**:
   - Make sure `.env.local` exists and contains valid values
   - Restart your development server after changing environment variables

2. **"RLS policy violation" errors**:
   - Check that RLS policies are created correctly
   - Verify table permissions in Supabase dashboard

3. **Upload failures**:
   - Verify storage buckets exist and are public
   - Check storage policies allow uploads
   - Ensure file size and type restrictions are met

4. **CORS errors**:
   - Add your local development URL to allowed origins in Supabase dashboard
   - Check that URLs in environment variables are correct

### Getting Help

- Check the [Supabase Documentation](https://supabase.com/docs)
- Visit the [Supabase GitHub Discussions](https://github.com/supabase/supabase/discussions)
- Join the [Supabase Discord Community](https://discord.supabase.com)

---

Your wedding photo booth backend is now ready! 🎉