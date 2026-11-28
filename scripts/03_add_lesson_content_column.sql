-- Add lesson_content column to bookings table if not exists
ALTER TABLE bookings ADD COLUMN IF NOT EXISTS lesson_content TEXT;
