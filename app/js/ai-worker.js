// Runs the offline voice AI away from the screen, so the app never freezes while it thinks.
import * as ort from '../voice-ai/ort.wasm.min.mjs';
import { createShruti } from '../voice-ai/shruti-onnx.mjs';

const at = (path) => new URL(`../voice-ai/${path}`, import.meta.url).href;
ort.env.wasm.wasmPaths = { mjs: at('ort-wasm-simd-threaded.mjs'), wasm: at('ort-wasm-simd-threaded.wasm') };
ort.env.wasm.numThreads = self.crossOriginIsolated ? Math.min(4, navigator.hardwareConcurrency || 1) : 1;

/**
 * The model also knows Hindi letters, and writes Bangla it is unsure of as English ("do he talk" for "দুইটা").
 * Keep it to the letters of the language it is listening for.
 */
function keepToAlphabet(asr) {
  const kind = asr.vocab.map((t) => {
    if (/^<0x[89A-F]/i.test(t)) return 'other'; // half letters could spell any alphabet
    if (/^<.*>$/.test(t)) return 'any';
    if (/[\u0980-\u09ff]/.test(t)) return /[a-z]/i.test(t) ? 'other' : 'bn';
    if (/[^\x00-\x7f▁।৳₹‘’“”–—…]/u.test(t)) return 'other';
    return /[a-z]/i.test(t) ? 'en' : 'any';
  });
  const ids = (test) => Int32Array.from(kind.flatMap((k, i) => (test(k) ? [i] : [])));
  const never = { bn: ids((k) => k === 'other' || k === 'en'), en: ids((k) => k === 'other' || k === 'bn') };
  const step = asr.step.bind(asr);
  asr.alphabet = 'bn';
  asr.step = async (tokens, ...rest) => {
    const [rows, state] = await step(tokens, ...rest);
    for (const row of rows) for (const i of never[asr.alphabet]) row[i] = -Infinity;
    return [rows, state];
  };
  return asr;
}

/**
 * Leans towards what this stall is likely to say. The model writes a word in pieces, the likeliest sound first;
 * pieces that begin or go on with an expected word get a head start, more so the more of the word is there.
 * expect: { items: [[word, weight]], share: { kind: part }, next: { kind: [[word, weight]] }, kinds: { word: kind } }.
 * share: how much of the weight an item keeps right after a word of that kind.
 * next: what may follow a word of that kind, so that "ninety" is followed by "taka" and not by "twelve". '' is everything else.
 */
function expectWords(asr) {
  const pieces = new Map(asr.vocab.map((t, i) => [t, i])), LAST = 24;
  const spell = (text) => `▁${text.toLowerCase().normalize('NFC').trim().replace(/[\s-]+/g, '▁')}`;
  const node = () => ({ next: new Map(), lean: 0, picks: null });
  function tree(list) {
    const top = node();
    for (const [text, weight] of list) {
      const word = [...spell(text)];
      let n = top;
      word.forEach((ch, i) => { if (!n.next.has(ch)) n.next.set(ch, node()); n = n.next.get(ch); n.lean = Math.max(n.lean, (weight * (i + 1)) / word.length); });
    }
    return top;
  }
  let items = null, after = {}, share = {}, kinds = new Map();
  const built = new WeakMap();
  asr.expect = (expect) => {
    if (!expect) { items = null; return; }
    if (!built.has(expect)) built.set(expect, {
      items: tree(expect.items), share: expect.share, kinds: new Map(Object.entries(expect.kinds)),
      after: Object.fromEntries(Object.entries(expect.next).map(([kind, list]) => [kind, tree(list)])),
    });
    ({ items, after, share, kinds } = built.get(expect));
  };
  const walk = (n, text) => { for (const ch of text) { n = n?.next.get(ch); if (!n) return null; } return n; };
  /** Every piece that can come next from here, with its head start. */
  function picks(n) {
    if (!n.picks) {
      n.picks = [];
      const go = (m, path) => { for (const [ch, c] of m.next) { const id = pieces.get(path + ch); if (id !== undefined) n.picks.push([id, c.lean]); if (path.length < 15) go(c, path + ch); } };
      go(n, '');
    }
    return n.picks;
  }
  const step = asr.step.bind(asr), T = asr.ort.Tensor;
  asr.step = async (tokens, cross, { written, ...state }) => {
    const [rows, next] = await step(tokens, cross, state);
    // What each line of guesses has written so far travels with the model's own state, so it is reordered together with it.
    const all = new Int32Array(rows.length * LAST);
    rows.forEach((row, b) => {
      const ids = [...(written ? written.data.subarray(b * LAST, (b + 1) * LAST) : new Int32Array(LAST)), ...tokens[b]].slice(-LAST);
      all.set(ids, b * LAST);
      if (!items) return;
      const text = ids.map((i) => (i > 2 && i < asr.text ? asr.vocab[i] : '')).join(''), lean = new Map();
      const said = text.split('▁'); // the last one may still be growing
      const from = (k) => { // a word that starts after the first k words of what was said
        const tail = k < said.length ? `▁${said.slice(k).join('▁')}` : '', kind = kinds.get(said[k - 1]) ?? '', follow = after[kind] ?? after[''];
        for (const top of [items, follow]) {
          const n = walk(top, tail);
          if (!n) continue;
          const part = top === items ? share[kind] ?? 1 : 1;
          for (const [id, full] of picks(n)) { const w = full * part; if (w > (lean.get(id) ?? 0)) lean.set(id, w); }
        }
      };
      for (let k = Math.max(1, said.length - 4); k <= said.length; k++) from(k);
      lean.forEach((w, id) => { row[id] += w; });
    });
    next.written = new T('int32', all, [rows.length, LAST]);
    return [rows, next];
  };
  return asr;
}

const BEAMS = 5, CLOSE = 7; // how many ways are followed at once, and how much less likely one may be and still be offered

/** The likeliest ways to write what was said, best first. The app takes the one that makes the most sense at this stall. */
async function guess(asr, sound, language) {
  if (!sound.some((v) => Math.abs(v) > 1e-4)) return [];
  if (sound.length > 30 * 16000) return [(await asr.transcribe(sound, { language, loops: 'cut' })).text];
  const cross = await asr.encode(sound), most = Math.floor(Math.min(asr.cfg.max_tokens - 2, (sound.length / 16000) * 12 + 8));
  const each = (x) => x.score / (x.ids.length + 1), done = [];
  let lines = [{ ids: [], score: 0 }], [rows, state] = await asr.step([[asr.bos, asr.tags[language]]], cross, asr.initState(1));
  for (let i = 0; i < most; i++) {
    const top = []; // the best next pieces of all lines together
    rows.forEach((row, from) => {
      const likely = asr.constructor.logSoftmax(row.subarray(0, asr.text));
      for (let id = 0; id < likely.length; id++) {
        const score = lines[from].score + likely[id];
        if (top.length === 2 * BEAMS && score <= top[top.length - 1].score) continue;
        let at = top.length;
        while (at && top[at - 1].score < score) at--;
        top.splice(at, 0, { score, from, id });
        if (top.length > 2 * BEAMS) top.pop();
      }
    });
    const next = [];
    for (const { score, from, id } of top) {
      if (score === -Infinity || next.length === BEAMS) break;
      if (id === asr.eos) done.push({ ids: lines[from].ids, score }); else next.push({ ids: [...lines[from].ids, id], score, from });
    }
    if (!next.length || (done.length >= BEAMS && Math.max(...next.map(each)) < Math.max(...done.map(each)))) break;
    lines = next;
    [rows, state] = await asr.step(lines.map((x) => [x.ids[x.ids.length - 1]]), cross, asr.pick(state, lines.map((x) => x.from)));
  }
  const all = (done.length ? done : lines).sort((a, b) => each(b) - each(a));
  return [...new Set(all.filter((x) => x.score > all[0].score - CLOSE).map((x) => asr.detok(asr.constructor.cutLoops(x.ids, 16))))].slice(0, BEAMS);
}

let model, words = null; // words: what this stall is likely to say, until another list comes
self.onmessage = async ({ data: { id, samples, language, expect } }) => {
  try {
    // Straight from the app's own store, where the big file is already joined from its two parts.
    const stored = async (url) => {
      const kept = await caches.has('stall-voice-1') && await (await caches.open('stall-voice-1')).match(url);
      if (kept) return kept;
      if (!url.endsWith('/decoder.onnx')) return fetch(url);
      const parts = await Promise.all([1, 2].map((n) => fetch(`${url}.${n}`))); // in the Android app nothing is stored twice
      return parts.every((p) => p.ok) ? new Response(new Blob(await Promise.all(parts.map((p) => p.blob())))) : parts.find((p) => !p.ok);
    };
    model ??= createShruti({ ort, baseUrl: at('bn/'), fetchFn: stored }).then(keepToAlphabet).then(expectWords);
    const asr = await model;
    if (!samples) return self.postMessage({ id, texts: [] }); // just getting ready
    if (expect !== 'same') words = expect;
    asr.expect(words?.[language]);
    asr.alphabet = language;
    self.postMessage({ id, texts: await guess(asr, samples, language) });
  } catch (e) {
    model = undefined;
    self.postMessage({ id, error: String(e?.message ?? e) });
  }
};
