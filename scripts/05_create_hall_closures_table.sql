-- Create hall_closures table for storing facility closure information
CREATE TABLE IF NOT EXISTS hall_closures (
  id TEXT PRIMARY KEY,
  hall_id TEXT NOT NULL REFERENCES halls(id) ON DELETE CASCADE,
  closure_type TEXT NOT NULL CHECK (closure_type IN ('weekly', 'oneTime')),
  day_of_week INTEGER CHECK (day_of_week BETWEEN 0 AND 6),
  specific_date DATE,
  start_time TIME,
  end_time TIME,
  reason TEXT,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- Create index for faster queries
CREATE INDEX IF NOT EXISTS idx_hall_closures_hall_id ON hall_closures(hall_id);
CREATE INDEX IF NOT EXISTS idx_hall_closures_specific_date ON hall_closures(specific_date);
