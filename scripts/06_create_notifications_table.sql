CREATE TABLE IF NOT EXISTS user_notifications (
  id SERIAL PRIMARY KEY,
  user_identifier TEXT NOT NULL,
  notification_date DATE NOT NULL,
  notification_type TEXT NOT NULL,
  shown_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  UNIQUE(user_identifier, notification_date, notification_type)
);

CREATE INDEX IF NOT EXISTS idx_user_notifications_lookup 
ON user_notifications(user_identifier, notification_date, notification_type);
