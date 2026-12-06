/**
 * A short demo song (original lines written for Lyric Lens, not a real
 * song) so people can try the app before connecting Spotify.
 */
export const DEMO_TRACK = {
  id: 'demo',
  title: '街燈下 (Under the Streetlights)',
  artist: 'Lyric Lens Demo',
  album: 'Try it out',
  albumArt: null,
  durationMs: 48_000,
  demo: true,
};

const RAW = [
  [0, '夜晚嘅街燈好光'],
  [4500, '我喺耳筒入面聽到你把聲'],
  [9500, '每一句歌詞都係一道門'],
  [14500, '打開佢，我就明白多啲'],
  [19500, ''],
  [21500, '唔使識晒每個字'],
  [26000, '跟住節奏慢慢唱'],
  [31000, '有一日你會聽得明'],
  [36000, '有一日你會聽得明'],
  [41000, '啦啦啦，一齊唱'],
];

export const DEMO_LINES = RAW.map(([time, text]) => ({ time, text }));
