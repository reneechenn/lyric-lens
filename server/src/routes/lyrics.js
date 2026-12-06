/**
 * GET /lyrics?artist=<name>&title=<title>[&durationMs=]
 * Lyrics only (no translation). The app uses /song; this stays for debugging.
 */

const express = require('express');
const { findLyrics } = require('../lib/lyrics');

const router = express.Router();

router.get('/', async (req, res) => {
  const { artist, title, album, durationMs } = req.query;
  if (!artist || !title) {
    return res.status(400).json({ error: 'Missing artist or title query params' });
  }
  try {
    const durationSec = durationMs ? Math.round(Number(durationMs) / 1000) : undefined;
    const result = await findLyrics({ artist, title, album, durationSec });
    if (!result) return res.json({ found: false, lyrics: null });
    res.json({
      found: true,
      synced: result.synced,
      lines: result.lines,
      lyrics: result.lines.map((l) => l.text).join('\n'),
    });
  } catch (err) {
    console.error('Lyrics fetch error:', err.message);
    res.status(500).json({ error: 'Failed to fetch lyrics' });
  }
});

module.exports = router;
