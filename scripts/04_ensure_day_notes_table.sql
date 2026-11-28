-- Ensuring day_notes table exists with proper schema
CREATE TABLE IF NOT EXISTS day_notes (
  id TEXT PRIMARY KEY,
  date TEXT NOT NULL UNIQUE,
  note TEXT NOT NULL,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- Add index for faster lookups by date
CREATE INDEX IF NOT EXISTS idx_day_notes_date ON day_notes(date);
