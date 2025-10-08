-- create DB (run outside or create DB before)
-- CREATE DATABASE lovegame;

-- users table: stores TikTok open_id + token info (very simple)
CREATE TABLE IF NOT EXISTS users (
  id SERIAL PRIMARY KEY,
  open_id TEXT UNIQUE NOT NULL,
  union_id TEXT,
  display_name TEXT,
  avatar_url TEXT,
  access_token TEXT,
  refresh_token TEXT,
  token_expires_at TIMESTAMP,
  created_at TIMESTAMP DEFAULT now()
);

-- shares table: stores share tokens & payload
CREATE TABLE IF NOT EXISTS shares (
  id SERIAL PRIMARY KEY,
  token UUID NOT NULL UNIQUE,
  open_id TEXT, -- user who shared (nullable)
  player_name TEXT,
  love_pct INTEGER,
  foot_pct INTEGER,
  affirmation TEXT,
  created_at TIMESTAMP DEFAULT now()
);

-- index for quick lookup
CREATE INDEX IF NOT EXISTS idx_shares_token ON shares(token);
