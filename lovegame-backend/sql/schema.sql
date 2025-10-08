CREATE TABLE users (
  id SERIAL PRIMARY KEY,
  tiktok_id TEXT UNIQUE,
  username TEXT,
  avatar TEXT,
  created_at TIMESTAMP DEFAULT NOW()
);

CREATE TABLE results (
  id SERIAL PRIMARY KEY,
  user_id INT REFERENCES users(id),
  level INT,
  love_score INT,
  foot_score INT,
  affirmation TEXT,
  created_at TIMESTAMP DEFAULT NOW()
);

CREATE TABLE shares (
  id SERIAL PRIMARY KEY,
  user_id INT REFERENCES users(id),
  token TEXT UNIQUE,
  result_id INT REFERENCES results(id),
  created_at TIMESTAMP DEFAULT NOW()
);
