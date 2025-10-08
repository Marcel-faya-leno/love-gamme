// server.js
require('dotenv').config();
const express = require('express');
const session = require('express-session');
const fetch = require('node-fetch');
const bodyParser = require('body-parser');
const { Pool } = require('pg');
const { v4: uuidv4 } = require('uuid');
const cors = require('cors');

const app = express();
const port = process.env.PORT || 3000;

if (!process.env.TIKTOK_CLIENT_KEY || !process.env.TIKTOK_CLIENT_SECRET || !process.env.TIKTOK_CALLBACK_URL) {
  console.warn('Warning: TikTok env vars are not set. Fill .env from .env.example');
}

app.use(cors({ origin: true, credentials: true }));
app.use(bodyParser.json());
app.use(bodyParser.urlencoded({ extended: true }));
app.use(session({
  secret: process.env.SESSION_SECRET || 'dev_secret',
  resave: false,
  saveUninitialized: true,
  cookie: { secure: false } // set secure:true when using HTTPS
}));

// Postgres pool
const pool = new Pool({
  connectionString: process.env.DATABASE_URL || null
});

// Helper to upsert user
async function upsertUser({ open_id, union_id, display_name, avatar_url, access_token, refresh_token, expires_in }) {
  const expiresAt = expires_in ? new Date(Date.now() + expires_in * 1000) : null;
  const client = await pool.connect();
  try {
    const res = await client.query(
      `INSERT INTO users(open_id, union_id, display_name, avatar_url, access_token, refresh_token, token_expires_at)
       VALUES ($1,$2,$3,$4,$5,$6,$7)
       ON CONFLICT (open_id) DO UPDATE SET
         union_id = EXCLUDED.union_id,
         display_name = EXCLUDED.display_name,
         avatar_url = EXCLUDED.avatar_url,
         access_token = EXCLUDED.access_token,
         refresh_token = EXCLUDED.refresh_token,
         token_expires_at = EXCLUDED.token_expires_at
       RETURNING *;`,
      [open_id, union_id, display_name, avatar_url, access_token, refresh_token, expiresAt]
    );
    return res.rows[0];
  } finally {
    client.release();
  }
}

// ========== OAuth start: redirect user to TikTok ================
app.get('/auth/tiktok', (req, res) => {
  // TikTok v2 authorization endpoint (web)
  // scopes: request user.info.basic to read profile
  const clientKey = process.env.TIKTOK_CLIENT_KEY;
  const redirectUri = encodeURIComponent(process.env.TIKTOK_CALLBACK_URL);
  const scope = encodeURIComponent('user.info.basic'); // add more scopes if needed
  const state = encodeURIComponent(uuidv4());
  req.session.oauth_state = state;

  // Authorization URL - TikTok v2 (web)
  const authUrl = `https://www.tiktok.com/v2/auth/authorize/?client_key=${clientKey}&response_type=code&scope=${scope}&redirect_uri=${redirectUri}&state=${state}`;
  res.redirect(authUrl);
});

// ========== Callback: exchange code for access token ============
app.get('/auth/tiktok/callback', async (req, res) => {
  const { code, state } = req.query;
  if (!code) return res.status(400).send('Missing code');

  // verify state
  if (!req.session.oauth_state || req.session.oauth_state !== state) {
    // proceed but warn; in production reject
    console.warn('OAuth state mismatch (or missing) — continue with caution');
  }

  // Exchange code -> access token
  try {
    const tokenResp = await fetch('https://open.tiktokapis.com/v2/oauth/token/', {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: new URLSearchParams({
        client_key: process.env.TIKTOK_CLIENT_KEY,
        client_secret: process.env.TIKTOK_CLIENT_SECRET,
        code: code,
        grant_type: 'authorization_code',
        redirect_uri: process.env.TIKTOK_CALLBACK_URL
      })
    });

    if (!tokenResp.ok) {
      const text = await tokenResp.text();
      console.error('Token exchange failed', text);
      return res.status(500).send('Token exchange failed');
    }

    const tokenJson = await tokenResp.json();
    // tokenJson example fields: data.access_token (act...), data.refresh_token, data.expires_in, data.open_id, data.union_id
    const data = tokenJson.data || tokenJson;
    const access_token = data.access_token || data.act;
    const refresh_token = data.refresh_token;
    const expires_in = data.expires_in || null;
    const open_id = data.open_id || data.openId || null;
    const union_id = data.union_id || data.unionId || null;

    // fetch user info from TikTok v2
    const userInfoResp = await fetch(`https://open.tiktokapis.com/v2/user/info/?fields=open_id,union_id,avatar_url,display_name`, {
      method: 'GET',
      headers: { 'Authorization': `Bearer ${access_token}` }
    });
    const userInfoJson = await userInfoResp.json();
    const userObj = (userInfoJson.data && userInfoJson.data.user) ? userInfoJson.data.user : (userInfoJson.data || {});
    const display_name = userObj.display_name || userObj.displayName || '';
    const avatar_url = userObj.avatar_url || userObj.avatarUrl || '';

    // store or update user in DB
    const saved = await upsertUser({
      open_id: open_id || userObj.open_id || userObj.openId,
      union_id: union_id || userObj.union_id,
      display_name,
      avatar_url,
      access_token,
      refresh_token,
      expires_in
    });

    // set session
    req.session.user = {
      open_id: saved.open_id,
      display_name: saved.display_name,
      avatar_url: saved.avatar_url
    };

    // redirect to frontend app home (could include a success flag)
    return res.redirect('/?tiktok=success');
  } catch (err) {
    console.error('OAuth callback error', err);
    return res.status(500).send('OAuth callback error');
  }
});

// ========== Get current user info (frontend can poll) ============
app.get('/me', async (req, res) => {
  if (!req.session.user) return res.json({ authed: false });
  // optionally refresh token expiry, etc.
  res.json({ authed: true, user: req.session.user });
});

// ========== Share endpoint (frontend posts result) ============
app.post('/share', async (req, res) => {
  const { playerName, lovePct, footPct, affirmation } = req.body;
  if (!playerName) return res.status(400).json({ error: 'playerName required' });

  const token = uuidv4();
  const client = await pool.connect();
  try {
    await client.query(
      `INSERT INTO shares(token, open_id, player_name, love_pct, foot_pct, affirmation)
       VALUES ($1,$2,$3,$4,$5,$6)`,
      [token, req.session.user ? req.session.user.open_id : null, playerName, lovePct || 0, footPct || 0, affirmation || '']
    );
  } finally {
    client.release();
  }
  // return public challenge URL
  const url = `${req.protocol}://${req.get('host')}/challenge/${token}`;
  res.json({ ok: true, token, url });
});

// ========== Challenge lookup ============
app.get('/challenge/:token', async (req, res) => {
  const t = req.params.token;
  const client = await pool.connect();
  try {
    const r = await client.query('SELECT * FROM shares WHERE token = $1 LIMIT 1', [t]);
    if (!r.rows.length) return res.status(404).json({ error: 'Not found' });
    const row = r.rows[0];
    // return payload for front-end challenge view
    res.json({
      playerName: row.player_name,
      lovePct: row.love_pct,
      footPct: row.foot_pct,
      affirmation: row.affirmation,
      created_at: row.created_at
    });
  } finally {
    client.release();
  }
});

// ========== Simple health ============
app.get('/health', (req,res)=> res.json({ ok:true }));

// static front (OPTIONAL) - if you want to serve index.html from server
// app.use(express.static('public'));

app.listen(port, () => {
  console.log(`Server running on http://localhost:${port}`);
});
