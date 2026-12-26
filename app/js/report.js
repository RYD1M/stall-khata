// For improving the voice, and only on this computer: one tap keeps what was heard, so a mistake can be looked at.
// It goes into the folder "voice-reports" next to the app and nowhere else. Phones and the public app never load this.
import { evidence, to16k } from './offline-voice.js';

evidence.keep = true;

async function wav({ samples, rate }) {
  const sound = await to16k(samples, rate), bytes = new DataView(new ArrayBuffer(44 + sound.length * 2));
  const text = (at, s) => [...s].forEach((c, i) => bytes.setUint8(at + i, c.charCodeAt(0)));
  text(0, 'RIFF'); bytes.setUint32(4, 36 + sound.length * 2, true); text(8, 'WAVEfmt '); bytes.setUint32(16, 16, true);
  bytes.setUint16(20, 1, true); bytes.setUint16(22, 1, true); bytes.setUint32(24, 16000, true); bytes.setUint32(28, 32000, true);
  bytes.setUint16(32, 2, true); bytes.setUint16(34, 16, true); text(36, 'data'); bytes.setUint32(40, sound.length * 2, true);
  sound.forEach((v, i) => bytes.setInt16(44 + i * 2, Math.max(-1, Math.min(1, v)) * 32767, true));
  const all = new Uint8Array(bytes.buffer), parts = [];
  for (let i = 0; i < all.length; i += 30000) parts.push(String.fromCharCode(...all.subarray(i, i + 30000)));
  return btoa(parts.join(''));
}

/** about: { id, words, items, menu… }. withSound: also what was recorded, if there is any. */
export async function send(about, withSound = true) {
  const sound = withSound && evidence.sound ? await wav(evidence.sound) : null;
  const version = (await caches.keys()).find((k) => k.startsWith('stall-khata-')) ?? '';
  const res = await fetch('/voice-report', { method: 'POST', headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ ...about, version, browser: navigator.userAgent, ...(withSound ? { heard: evidence.trace, sound } : {}) }) });
  if (!res.ok) throw new Error(`not saved: ${res.status}`);
}
