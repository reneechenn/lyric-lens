# Lyric Lens

Lyric Lens follows what you're playing on Spotify and shows the lyrics line by line:
translated into your language, romanized so you can read any script, with "sounds like"
hints so you can sing along. Lines light up in time with the song when synced lyrics exist.

## How it works

- **Lyrics** are looked up by track title, artist, album and duration from
  [lrclib.net](https://lrclib.net) (often time-synced) with [lyrics.ovh](https://lyrics.ovh) as a fallback.
  Spotify's API does not expose audio, so songs with no published lyrics can't be transcribed.
- **Translation** uses Google Translate's free public endpoint, line by line.
- **Romanization** (all free, open-source):
  - Cantonese → Jyutping with [`to-jyutping`](https://www.npmjs.com/package/to-jyutping)
  - Mandarin → Pinyin with [`pinyin-pro`](https://www.npmjs.com/package/pinyin-pro) (+ [`opencc-js`](https://www.npmjs.com/package/opencc-js) for Traditional characters)
  - Korean → Revised Romanization with [`@romanize/korean`](https://www.npmjs.com/package/@romanize/korean)
  - Japanese, Russian, Hindi, Arabic, Thai, Greek… → Google's transliteration ([`wanakana`](https://www.npmjs.com/package/wanakana) as an offline kana fallback)
- **Sounds-like hints** (`client/src/lib/respell.js`) respell Jyutping, Pinyin, romaji and Korean
  using English or Spanish spelling, based on the language picked during onboarding.

## Project layout

```
client/   React app (Create React App)
server/   Express API, deployed on Render (render.yaml)
```

### Server endpoints

| Route | What it does |
| --- | --- |
| `GET /auth/login`, `GET /auth/callback` | Spotify OAuth; tokens are handed to the client in the URL hash |
| `POST /auth/refresh` | Exchanges a refresh token for a new access token (Spotify tokens last 1 hour) |
| `GET /song?artist&title&album&durationMs&target` | Lyrics + translation + romanization in one cached call |
| `POST /song/annotate` | Translation + romanization for given lines (used by the demo) |
| `GET /lyrics`, `POST /translate` | Lower-level helpers |

Results are cached in memory on the server and in `localStorage` on the client, and repeated
chorus lines are only translated once.

## Running locally

1. Create an app at <https://developer.spotify.com/dashboard> and add
   `http://127.0.0.1:3001/auth/callback` as a redirect URI.
2. Server:
   ```bash
   cd server
   cp .env.example .env   # fill in SPOTIFY_CLIENT_ID / SECRET
   npm install
   npm run dev
   ```
3. Client:
   ```bash
   cd client
   cp .env.example .env
   npm install
   npm start
   ```
4. Open <http://127.0.0.1:3000>. Add `?demo` to the URL to try it without Spotify.

Run the client tests with `cd client && npm test`.

## Deploying

- **Server**: Render, using `render.yaml`. Set `SPOTIFY_CLIENT_ID`, `SPOTIFY_CLIENT_SECRET`,
  `SPOTIFY_REDIRECT_URI` (your Render URL + `/auth/callback`) and `CLIENT_URL` (your frontend URL).
- **Client**: any static host (e.g. Vercel). Set `REACT_APP_API_URL` to the Render URL.
