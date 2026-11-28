CREATE TABLE IF NOT EXISTS teachers (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS halls (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS grades (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS lesson_hours (
  id TEXT PRIMARY KEY,
  start_time TEXT NOT NULL,
  end_time TEXT NOT NULL,
  label TEXT NOT NULL
);

-- Added lesson_content column for lesson descriptions
CREATE TABLE IF NOT EXISTS bookings (
  id TEXT PRIMARY KEY,
  date TEXT NOT NULL,
  hour_id TEXT NOT NULL,
  teacher_id TEXT NOT NULL,
  hall_id TEXT NOT NULL,
  grade_id TEXT NOT NULL,
  group_type TEXT NOT NULL,
  lesson_content TEXT
);

-- Added day_notes table for daily notes above each day column
CREATE TABLE IF NOT EXISTS day_notes (
  id TEXT PRIMARY KEY,
  date TEXT NOT NULL UNIQUE,
  note TEXT NOT NULL
);
