-- Create day notes table for daily notes above schedule
CREATE TABLE IF NOT EXISTS day_notes (
  id TEXT PRIMARY KEY,
  date DATE NOT NULL UNIQUE,
  note TEXT NOT NULL,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX IF NOT EXISTS idx_day_notes_date ON day_notes(date);
