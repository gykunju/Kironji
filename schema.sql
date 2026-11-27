-- Enable UUID extension
CREATE EXTENSION IF NOT EXISTS "uuid-ossp";

-- Enable Row Level Security
ALTER DEFAULT PRIVILEGES REVOKE EXECUTE ON FUNCTIONS FROM PUBLIC;

-- Create profiles table (extends auth.users)
CREATE TABLE profiles (
    id UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
    username TEXT UNIQUE NOT NULL,
    full_name TEXT,
    avatar_url TEXT,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- Create memories table (photo albums/collections)
CREATE TABLE memories (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    user_id UUID NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
    title TEXT NOT NULL,
    thumbnail_url TEXT,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- Create photos/snaps table
CREATE TABLE photos (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    user_id UUID NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
    memory_id UUID REFERENCES memories(id) ON DELETE SET NULL,
    image_url TEXT NOT NULL,
    caption TEXT,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- Create events table
CREATE TABLE events (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    user_id UUID NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
    title TEXT NOT NULL,
    description TEXT,
    event_date DATE NOT NULL,
    color TEXT DEFAULT 'bg-pink-400',
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- Create wishlist items table
CREATE TABLE wishlist_items (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    user_id UUID NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
    person_name TEXT NOT NULL,
    item_name TEXT NOT NULL,
    priority TEXT CHECK (priority IN ('high', 'medium', 'low')) DEFAULT 'medium',
    completed BOOLEAN DEFAULT FALSE,
    icon TEXT DEFAULT 'TbGift',
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- Create chat rooms table (for one-on-one or group chats)
CREATE TABLE chat_rooms (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    name TEXT,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- Create chat room participants table
CREATE TABLE chat_room_participants (
    room_id UUID NOT NULL REFERENCES chat_rooms(id) ON DELETE CASCADE,
    user_id UUID NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
    joined_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    PRIMARY KEY (room_id, user_id)
);

-- Create messages table
CREATE TABLE messages (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    room_id UUID NOT NULL REFERENCES chat_rooms(id) ON DELETE CASCADE,
    user_id UUID NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
    content TEXT NOT NULL,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- Create indexes for better performance
CREATE INDEX idx_memories_user_id ON memories(user_id);
CREATE INDEX idx_photos_user_id ON photos(user_id);
CREATE INDEX idx_photos_memory_id ON photos(memory_id);
CREATE INDEX idx_events_user_id ON events(user_id);
CREATE INDEX idx_events_date ON events(event_date);
CREATE INDEX idx_wishlist_user_id ON wishlist_items(user_id);
CREATE INDEX idx_messages_room_id ON messages(room_id);
CREATE INDEX idx_messages_created_at ON messages(created_at);

-- Enable Row Level Security on all tables
ALTER TABLE profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE memories ENABLE ROW LEVEL SECURITY;
ALTER TABLE photos ENABLE ROW LEVEL SECURITY;
ALTER TABLE events ENABLE ROW LEVEL SECURITY;
ALTER TABLE wishlist_items ENABLE ROW LEVEL SECURITY;
ALTER TABLE chat_rooms ENABLE ROW LEVEL SECURITY;
ALTER TABLE chat_room_participants ENABLE ROW LEVEL SECURITY;
ALTER TABLE messages ENABLE ROW LEVEL SECURITY;

-- Profiles policies
CREATE POLICY "Users can view their own profile" ON profiles
    FOR SELECT USING (auth.uid() = id);

CREATE POLICY "Users can update their own profile" ON profiles
    FOR UPDATE USING (auth.uid() = id);

CREATE POLICY "Users can insert their own profile" ON profiles
    FOR INSERT WITH CHECK (auth.uid() = id);

-- Memories policies
CREATE POLICY "Users can view their own memories" ON memories
    FOR SELECT USING (auth.uid() = user_id);

CREATE POLICY "Users can create their own memories" ON memories
    FOR INSERT WITH CHECK (auth.uid() = user_id);

CREATE POLICY "Users can update their own memories" ON memories
    FOR UPDATE USING (auth.uid() = user_id);

CREATE POLICY "Users can delete their own memories" ON memories
    FOR DELETE USING (auth.uid() = user_id);

-- Photos policies
CREATE POLICY "Users can view their own photos" ON photos
    FOR SELECT USING (auth.uid() = user_id);

CREATE POLICY "Users can create their own photos" ON photos
    FOR INSERT WITH CHECK (auth.uid() = user_id);

CREATE POLICY "Users can delete their own photos" ON photos
    FOR DELETE USING (auth.uid() = user_id);

-- Events policies
CREATE POLICY "Users can view their own events" ON events
    FOR SELECT USING (auth.uid() = user_id);

CREATE POLICY "Users can create their own events" ON events
    FOR INSERT WITH CHECK (auth.uid() = user_id);

CREATE POLICY "Users can update their own events" ON events
    FOR UPDATE USING (auth.uid() = user_id);

CREATE POLICY "Users can delete their own events" ON events
    FOR DELETE USING (auth.uid() = user_id);

-- Wishlist policies
CREATE POLICY "Users can view their own wishlist items" ON wishlist_items
    FOR SELECT USING (auth.uid() = user_id);

CREATE POLICY "Users can create their own wishlist items" ON wishlist_items
    FOR INSERT WITH CHECK (auth.uid() = user_id);

CREATE POLICY "Users can update their own wishlist items" ON wishlist_items
    FOR UPDATE USING (auth.uid() = user_id);

CREATE POLICY "Users can delete their own wishlist items" ON wishlist_items
    FOR DELETE USING (auth.uid() = user_id);

-- Chat rooms policies
CREATE POLICY "Users can view rooms they are participants in" ON chat_rooms
    FOR SELECT USING (
        EXISTS (
            SELECT 1 FROM chat_room_participants
            WHERE chat_room_participants.room_id = chat_rooms.id
            AND chat_room_participants.user_id = auth.uid()
        )
    );

-- Chat room participants policies
CREATE POLICY "Users can view participants in their rooms" ON chat_room_participants
    FOR SELECT USING (
        EXISTS (
            SELECT 1 FROM chat_room_participants AS cp
            WHERE cp.room_id = chat_room_participants.room_id
            AND cp.user_id = auth.uid()
        )
    );

-- Messages policies
CREATE POLICY "Users can view messages in their rooms" ON messages
    FOR SELECT USING (
        EXISTS (
            SELECT 1 FROM chat_room_participants
            WHERE chat_room_participants.room_id = messages.room_id
            AND chat_room_participants.user_id = auth.uid()
        )
    );

CREATE POLICY "Users can send messages to their rooms" ON messages
    FOR INSERT WITH CHECK (
        auth.uid() = user_id AND
        EXISTS (
            SELECT 1 FROM chat_room_participants
            WHERE chat_room_participants.room_id = messages.room_id
            AND chat_room_participants.user_id = auth.uid()
        )
    );

-- Function to automatically create profile on signup
CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS TRIGGER AS $$
BEGIN
    INSERT INTO public.profiles (id, username, full_name, avatar_url)
    VALUES (
        NEW.id,
        COALESCE(NEW.raw_user_meta_data->>'username', SPLIT_PART(NEW.email, '@', 1)),
        COALESCE(NEW.raw_user_meta_data->>'full_name', ''),
        COALESCE(NEW.raw_user_meta_data->>'avatar_url', '')
    );
    RETURN NEW;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- Trigger to create profile on signup
CREATE TRIGGER on_auth_user_created
    AFTER INSERT ON auth.users
    FOR EACH ROW EXECUTE FUNCTION public.handle_new_user();

-- Function to update updated_at timestamp
CREATE OR REPLACE FUNCTION update_updated_at_column()
RETURNS TRIGGER AS $$
BEGIN
    NEW.updated_at = NOW();
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

-- Triggers for updated_at
CREATE TRIGGER update_profiles_updated_at BEFORE UPDATE ON profiles
    FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

CREATE TRIGGER update_memories_updated_at BEFORE UPDATE ON memories
    FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

CREATE TRIGGER update_events_updated_at BEFORE UPDATE ON events
    FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

CREATE TRIGGER update_wishlist_items_updated_at BEFORE UPDATE ON wishlist_items
    FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

-- ============================================================
-- Kironji Couples App — Extended Schema Additions
-- Run these in Supabase SQL Editor to enable cloud sync for
-- couple status, settings, smart gallery tags/reviews, & links.
-- ============================================================

-- 1. Couple Settings (anniversary, relationship start, widget prefs)
CREATE TABLE IF NOT EXISTS couple_settings (
    user_id UUID PRIMARY KEY REFERENCES profiles(id) ON DELETE CASCADE,
    partner_name TEXT DEFAULT 'My Love',
    relationship_start DATE DEFAULT '2024-02-14',
    anniversary_date DATE DEFAULT '2024-02-14',
    partner_code TEXT,
    widgets JSONB DEFAULT '{"loveTimer":true,"partnerPulse":true,"dailySnap":true}'::jsonb,
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

ALTER TABLE couple_settings ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Users manage own couple_settings" ON couple_settings
    FOR ALL USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);

-- 2. Live Couple Status (mood, battery, location, social energy)
CREATE TABLE IF NOT EXISTS couple_status (
    user_id UUID PRIMARY KEY REFERENCES profiles(id) ON DELETE CASCADE,
    mood TEXT DEFAULT 'happy',
    note TEXT DEFAULT '',
    battery INTEGER DEFAULT 100,
    charging BOOLEAN DEFAULT FALSE,
    location_name TEXT DEFAULT '',
    lat DOUBLE PRECISION,
    lng DOUBLE PRECISION,
    social_battery INTEGER DEFAULT 80,
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

ALTER TABLE couple_status ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Users manage own couple_status" ON couple_status
    FOR ALL USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);

-- 3. Smart Gallery extensions on memories & photos
ALTER TABLE memories
    ADD COLUMN IF NOT EXISTS category TEXT DEFAULT 'date',
    ADD COLUMN IF NOT EXISTS location TEXT DEFAULT '',
    ADD COLUMN IF NOT EXISTS event_date DATE;

ALTER TABLE photos
    ADD COLUMN IF NOT EXISTS tag TEXT DEFAULT 'Date',
    ADD COLUMN IF NOT EXISTS food_name TEXT DEFAULT '',
    ADD COLUMN IF NOT EXISTS place_name TEXT DEFAULT '',
    ADD COLUMN IF NOT EXISTS rating INTEGER DEFAULT 0,
    ADD COLUMN IF NOT EXISTS review TEXT DEFAULT '';

-- 4. WishList link sharing & tags
ALTER TABLE wishlist_items
    ADD COLUMN IF NOT EXISTS link_url TEXT DEFAULT '',
    ADD COLUMN IF NOT EXISTS source_platform TEXT DEFAULT '',
    ADD COLUMN IF NOT EXISTS tags TEXT[] DEFAULT ARRAY['Gift'],
    ADD COLUMN IF NOT EXISTS notes TEXT DEFAULT '';

-- 5. Fix Chat Room & Participant INSERT policies so Chats initializes cleanly
CREATE POLICY "Authenticated users can create chat rooms" ON chat_rooms
    FOR INSERT WITH CHECK (auth.role() = 'authenticated');

DROP POLICY IF EXISTS "Users can view participants in their rooms" ON chat_room_participants;
CREATE POLICY "Users can view own chat participations" ON chat_room_participants
    FOR SELECT USING (auth.uid() = user_id);

CREATE POLICY "Users can join chat rooms" ON chat_room_participants
    FOR INSERT WITH CHECK (auth.uid() = user_id);

-- ============================================================
-- KiMi 2-Account Shared Mode (You & Your Partner)
-- Run this block in Supabase SQL Editor so both accounts share
-- Snaps, Gallery, WishList, Events, Partner Status, & Chat.
-- ============================================================

-- Shared couple key-value store (Doodle, Time Capsules, Bucket List, Couple Settings)
CREATE TABLE IF NOT EXISTS couple_shared (
    key TEXT PRIMARY KEY,
    value JSONB NOT NULL,
    updated_by UUID REFERENCES profiles(id) ON DELETE SET NULL,
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

ALTER TABLE couple_shared ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "Couple shares couple_shared" ON couple_shared;
CREATE POLICY "Couple shares couple_shared" ON couple_shared
    FOR ALL USING (auth.role() = 'authenticated') WITH CHECK (auth.role() = 'authenticated');

-- Allow both partners to view each other's profile & live status
DROP POLICY IF EXISTS "Users can view their own profile" ON profiles;
DROP POLICY IF EXISTS "Couple views all profiles" ON profiles;
CREATE POLICY "Couple views all profiles" ON profiles
    FOR SELECT USING (auth.role() = 'authenticated');

DROP POLICY IF EXISTS "Users manage own couple_status" ON couple_status;
DROP POLICY IF EXISTS "Couple reads all statuses" ON couple_status;
CREATE POLICY "Couple reads all statuses" ON couple_status
    FOR SELECT USING (auth.role() = 'authenticated');
CREATE POLICY "Users update own couple_status" ON couple_status
    FOR INSERT WITH CHECK (auth.uid() = user_id);
CREATE POLICY "Users modify own couple_status" ON couple_status
    FOR UPDATE USING (auth.uid() = user_id);

-- Shared Memories (Albums)
DROP POLICY IF EXISTS "Users can view their own memories" ON memories;
CREATE POLICY "Couple views all memories" ON memories
    FOR SELECT USING (auth.role() = 'authenticated');
DROP POLICY IF EXISTS "Users can update their own memories" ON memories;
CREATE POLICY "Couple updates all memories" ON memories
    FOR UPDATE USING (auth.role() = 'authenticated');
DROP POLICY IF EXISTS "Users can delete their own memories" ON memories;
CREATE POLICY "Couple deletes all memories" ON memories
    FOR DELETE USING (auth.role() = 'authenticated');

-- Shared Photos & Snaps
DROP POLICY IF EXISTS "Users can view their own photos" ON photos;
CREATE POLICY "Couple views all photos" ON photos
    FOR SELECT USING (auth.role() = 'authenticated');
DROP POLICY IF EXISTS "Users can delete their own photos" ON photos;
CREATE POLICY "Couple deletes all photos" ON photos
    FOR DELETE USING (auth.role() = 'authenticated');

-- Shared Events
DROP POLICY IF EXISTS "Users can view their own events" ON events;
CREATE POLICY "Couple views all events" ON events
    FOR SELECT USING (auth.role() = 'authenticated');
DROP POLICY IF EXISTS "Users can update their own events" ON events;
CREATE POLICY "Couple updates all events" ON events
    FOR UPDATE USING (auth.role() = 'authenticated');
DROP POLICY IF EXISTS "Users can delete their own events" ON events;
CREATE POLICY "Couple deletes all events" ON events
    FOR DELETE USING (auth.role() = 'authenticated');

-- Shared WishList
DROP POLICY IF EXISTS "Users can view their own wishlist items" ON wishlist_items;
CREATE POLICY "Couple views all wishlist" ON wishlist_items
    FOR SELECT USING (auth.role() = 'authenticated');
DROP POLICY IF EXISTS "Users can update their own wishlist items" ON wishlist_items;
CREATE POLICY "Couple updates all wishlist" ON wishlist_items
    FOR UPDATE USING (auth.role() = 'authenticated');
DROP POLICY IF EXISTS "Users can delete their own wishlist items" ON wishlist_items;
CREATE POLICY "Couple deletes all wishlist" ON wishlist_items
    FOR DELETE USING (auth.role() = 'authenticated');

-- Single Shared Couple Chat Room
DROP POLICY IF EXISTS "Users can view rooms they are participants in" ON chat_rooms;
CREATE POLICY "Couple views shared chat rooms" ON chat_rooms
    FOR SELECT USING (auth.role() = 'authenticated');

DROP POLICY IF EXISTS "Users can view messages in their rooms" ON messages;
CREATE POLICY "Couple views shared messages" ON messages
    FOR SELECT USING (auth.role() = 'authenticated');

DROP POLICY IF EXISTS "Users can send messages to their rooms" ON messages;
CREATE POLICY "Couple sends shared messages" ON messages
    FOR INSERT WITH CHECK (auth.uid() = user_id);

-- Enable Supabase Realtime for live partner sync across all tables
DO $$
DECLARE
  t TEXT;
BEGIN
  FOREACH t IN ARRAY ARRAY['photos', 'memories', 'events', 'wishlist_items', 'messages', 'couple_status', 'couple_shared']
  LOOP
    IF NOT EXISTS (
      SELECT 1 FROM pg_publication_tables
      WHERE pubname = 'supabase_realtime' AND tablename = t
    ) THEN
      EXECUTE format('ALTER PUBLICATION supabase_realtime ADD TABLE public.%I', t);
    END IF;
  END LOOP;
END $$;
