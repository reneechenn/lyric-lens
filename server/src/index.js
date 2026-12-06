require('dotenv').config();
const express = require('express');
const cors = require('cors');

const authRouter = require('./routes/auth');
const lyricsRouter = require('./routes/lyrics');
const translateRouter = require('./routes/translate');
const songRouter = require('./routes/song');

const app = express();
const PORT = process.env.PORT || 3001;

const CLIENT_URL = process.env.CLIENT_URL || null;

const ALLOWED_ORIGINS = [
  'http://localhost:3000',
  'http://127.0.0.1:3000',
];
if (CLIENT_URL) ALLOWED_ORIGINS.push(CLIENT_URL.replace(/\/$/, ''));

app.use(cors({
  origin: (origin, callback) => {
    if (!origin) return callback(null, true);
    const clean = origin.replace(/\/$/, '');
    if (ALLOWED_ORIGINS.includes(clean)) return callback(null, true);
    callback(new Error('Not allowed by CORS'));
  },
  credentials: true,
}));

app.set('trust proxy', 1);

app.use(express.json({ limit: '200kb' }));

app.use('/auth', authRouter);
app.use('/lyrics', lyricsRouter);
app.use('/translate', translateRouter);
app.use('/song', songRouter);

app.get('/health', (_req, res) => res.json({ status: 'ok' }));

app.listen(PORT, () => {
  console.log(`LyricLens server running on http://localhost:${PORT}`);
});
