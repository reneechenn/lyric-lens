/**
 * Spotify OAuth 2.0 flow
 *
 * GET /auth/login    → redirects user to Spotify authorization page
 * GET /auth/callback → Spotify calls this back with a code; we exchange it for tokens
 * POST /auth/refresh → exchanges a refresh token for a new access token
 */

const express = require('express');
const axios = require('axios');
const router = express.Router();

const {
  SPOTIFY_CLIENT_ID,
  SPOTIFY_CLIENT_SECRET,
  SPOTIFY_REDIRECT_URI,
  CLIENT_URL = 'http://localhost:3000',
} = process.env;

const SCOPES = [
  'user-read-currently-playing',
  'user-read-playback-state',
  'user-modify-playback-state',
].join(' ');

// Step 1: redirect user to Spotify's login page
router.get('/login', (_req, res) => {
  const params = new URLSearchParams({
    response_type: 'code',
    client_id: SPOTIFY_CLIENT_ID,
    scope: SCOPES,
    redirect_uri: SPOTIFY_REDIRECT_URI,
  });
  res.redirect(`https://accounts.spotify.com/authorize?${params}`);
});

// Step 2: Spotify redirects here with ?code=...
router.get('/callback', async (req, res) => {
  const { code, error } = req.query;

  if (error) {
    return res.redirect(`${CLIENT_URL}?error=${error}`);
  }

  try {
    const credentials = Buffer.from(
      `${SPOTIFY_CLIENT_ID}:${SPOTIFY_CLIENT_SECRET}`
    ).toString('base64');

    const { data } = await axios.post(
      'https://accounts.spotify.com/api/token',
      new URLSearchParams({
        grant_type: 'authorization_code',
        code,
        redirect_uri: SPOTIFY_REDIRECT_URI,
      }),
      {
        headers: {
          Authorization: `Basic ${credentials}`,
          'Content-Type': 'application/x-www-form-urlencoded',
        },
      }
    );

    // Pass tokens to the frontend via URL hash (never exposed to server logs)
    const params = new URLSearchParams({
      access_token: data.access_token,
      refresh_token: data.refresh_token,
      expires_in: data.expires_in,
    });

    res.redirect(`${CLIENT_URL}#${params}`);
  } catch (err) {
    console.error('Auth callback error:', err.response?.data || err.message);
    res.redirect(`${CLIENT_URL}?error=auth_failed`);
  }
});

// Exchange a refresh token for a fresh access token.
// The client keeps tokens in localStorage; only the server knows the client
// secret, so the client calls this ~1 minute before its token expires.
router.post('/refresh', async (req, res) => {
  const refreshToken = req.body?.refresh_token;
  if (!refreshToken) return res.status(400).json({ error: 'Missing refresh_token' });

  try {
    const credentials = Buffer.from(
      `${SPOTIFY_CLIENT_ID}:${SPOTIFY_CLIENT_SECRET}`
    ).toString('base64');

    const { data } = await axios.post(
      'https://accounts.spotify.com/api/token',
      new URLSearchParams({ grant_type: 'refresh_token', refresh_token: refreshToken }),
      {
        headers: {
          Authorization: `Basic ${credentials}`,
          'Content-Type': 'application/x-www-form-urlencoded',
        },
        timeout: 10000,
      }
    );

    res.json({
      access_token: data.access_token,
      expires_in: data.expires_in,
      // Spotify sometimes rotates the refresh token; pass the new one along if so.
      refresh_token: data.refresh_token || null,
    });
  } catch (err) {
    console.error('Token refresh error:', err.response?.data || err.message);
    res.status(401).json({ error: 'Refresh failed, please log in again' });
  }
});

module.exports = router;
