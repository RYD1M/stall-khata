// The offline voice AI: getting it, removing it, and hearing one sentence with it.
// Its files are kept in one browser cache of their own, so removing it leaves nothing behind.
export const CACHE = 'stall-voice-1';
const BASE = new URL('../voice-ai/', import.meta.url).href;
const FILES = {
  'ort.wasm.min.mjs': 53725, 'ort-wasm-simd-threaded.mjs': 24738, 'ort-wasm-simd-threaded.wasm': 14848852, 'shruti-onnx.mjs': 15877,
  'bn/shruti.json': 103217, 'bn/frontend.onnx': 911143, 'bn/encoder.onnx': 19633861, 'bn/decoder.onnx': 32846775,
};
const PARTS = { 'bn/decoder.onnx': ['bn/decoder.onnx.1', 'bn/decoder.onnx.2'] }; // free hosts refuse files over 25 MB
const TOTAL = Object.values(FILES).reduce((a, b) => a + b, 0);
export const SIZE_MB = Math.round(TOTAL / 1e6);
const LANGUAGE = { 'bn-BD': 'bn', 'en-IN': 'en' };

/** In the Android app the AI came with the app itself: nothing to download, and nothing to remove. */
export const BUILT_IN = 'StallPhone' in globalThis;
let have = BUILT_IN;
export const ready = (lang) => have && lang in LANGUAGE;
export const downloaded = () => have;
export async function check() {
  if (BUILT_IN) return true;
  if (!('caches' in globalThis) || !await caches.has(CACHE)) return (have = false);
  const cache = await caches.open(CACHE);
  const found = await Promise.all(Object.keys(FILES).map((f) => cache.match(BASE + f)));
  return (have = found.every(Boolean));
}

/** Saves the AI on this device. Files already fetched are kept, so a broken download carries on where it stopped. */
export async function download(onProgress) {
  if (!('caches' in globalThis)) throw new Error('Offline voice needs the app to be opened from a secure (https) address.');
  const { quota, usage } = await navigator.storage?.estimate?.() ?? {};
  if (quota && quota - usage < TOTAL * 1.2) throw new Error(`Not enough free space. Offline voice needs about ${SIZE_MB} MB.`);
  const cache = await caches.open(CACHE);
  let done = 0;
  for (const [name, size] of Object.entries(FILES)) {
    if (await cache.match(BASE + name)) { done += size; onProgress(done / TOTAL); continue; }
    const parts = [];
    let got = 0, type = '';
    for (const file of PARTS[name] ?? [name]) {
      const res = await fetch(BASE + file, { cache: 'no-store' });
      if (!res.ok) throw new Error('The download is not available right now.');
      type = res.headers.get('Content-Type') ?? '';
      const reader = res.body.getReader();
      for (let r = await reader.read(); !r.done; r = await reader.read()) {
        parts.push(r.value); got += r.value.length;
        onProgress((done + got) / TOTAL);
      }
    }
    if (got !== size) throw new Error('The download was cut short. Try again to continue.');
    await cache.put(BASE + name, new Response(new Blob(parts), { headers: { 'Content-Type': type } }));
    done += size;
  }
  have = true;
}

export async function remove() {
  sleep();
  have = false;
  await caches.delete(CACHE);
}

/* ---------- the AI itself ---------- */

let worker = null, idle, nextId = 1, told = null; // told: the list of words this worker already has
globalThis.document?.addEventListener('visibilitychange', () => { if (document.hidden && worker) { clearTimeout(idle); idle = setTimeout(sleep, 120000); } });
const waiting = new Map();
function sleep() {
  clearTimeout(idle);
  worker?.terminate(); worker = told = null;
  waiting.forEach(({ reject }) => reject(new Error('stopped')));
  waiting.clear();
}
function ask(message, transfer = []) {
  if (!worker) {
    worker = new Worker(new URL('./ai-worker.js', import.meta.url), { type: 'module' });
    worker.onmessage = ({ data }) => {
      const w = waiting.get(data.id);
      waiting.delete(data.id);
      // A start that failed, for example for lack of memory, is remembered inside the worker, so the next try needs a new one.
      if (data.error) { sleep(); w?.reject(new Error(data.error)); } else w?.resolve(data.texts);
    };
    worker.onerror = (e) => { console.error(e.message); sleep(); };
  }
  clearTimeout(idle);
  idle = setTimeout(sleep, 600000); // sales come a few minutes apart; after ten without one, give the memory back
  return new Promise((resolve, reject) => {
    const id = nextId++;
    if (message.samples) { if (message.expect && message.expect === told) message.expect = 'same'; else told = message.expect; } // sent once
    waiting.set(id, { resolve, reject });
    worker.postMessage({ id, ...message }, transfer);
  });
}
/** samples: 16 kHz mono Float32Array. expect: the words of this stall, see expected.js. Returns a few guesses, the likeliest first. */
export const guesses = (samples, lang, expect = null) => ask({ samples, language: LANGUAGE[lang], expect }, [samples.buffer]);

const PAUSE = 0.9, FORGOTTEN = 60; // seconds
const TAIL = 400, PATIENCE = 15000; // ms: what is still being said when stop is pressed, and the longest wait after it
const WHOLE = 25; // seconds that can be listened to once more in one go

const join = (pieces) => {
  const all = new Float32Array(pieces.reduce((s, p) => s + p.data.length, 0));
  let at = 0;
  for (const { data } of pieces) { all.set(data, at); at += data.length; }
  return all;
};
export async function to16k(samples, rate) {
  const ctx = new OfflineAudioContext(1, Math.ceil((samples.length * 16000) / rate), 16000);
  const buffer = ctx.createBuffer(1, samples.length, rate), source = ctx.createBufferSource();
  buffer.copyToChannel(samples, 0);
  source.buffer = buffer; source.connect(ctx.destination); source.start();
  return (await ctx.startRendering()).getChannelData(0);
}
/** What was heard last, kept in memory for a report when that is switched on (see report.js). */
export const evidence = { keep: false, sound: null, trace: [] };

/** Gets the AI ready while the person starts speaking. */
export const wake = () => { ask({}).catch(() => {}); };
/**
 * The same sound once more, for this voice knows the menu and the online one does not.
 * Gives a few guesses for each language, the chosen one first.
 */
export async function listenTo({ samples, rate }, lang, expect) {
  const sound = await to16k(samples, rate), all = [];
  for (const language of [lang, lang === 'bn-BD' ? 'en-IN' : 'bn-BD']) {
    const texts = await guesses(sound.slice(), language, expect);
    if (evidence.keep) evidence.trace.push({ language, texts });
    all.push(texts.filter((t) => t && !NOISE.test(t)));
  }
  return all.filter((texts) => texts.length);
}

/** Keeps the sound while the online service listens. Computers only: on phones the two would fight over the mic. */
export function listenAlong(lang) {
  if (!(evidence.keep || ready(lang)) || /Android|iPhone|iPad/i.test(navigator.userAgent)) return () => {};
  let stream, context, over = false, total = 0;
  const pieces = [];
  (async () => {
    stream = await navigator.mediaDevices.getUserMedia({ audio: true });
    if (over) return stream.getTracks().forEach((t) => t.stop());
    context = new AudioContext();
    await context.audioWorklet.addModule(new URL('./mic-worklet.js', import.meta.url));
    const node = new AudioWorkletNode(context, 'mic-pieces', { numberOfOutputs: 0, channelCount: 1, channelCountMode: 'explicit' });
    node.port.onmessage = ({ data }) => { if (!over && total < context.sampleRate * WHOLE) { pieces.push({ data }); total += data.length; } };
    context.createMediaStreamSource(stream).connect(node);
  })().catch(() => {}); // only a help for reports
  return () => {
    if (over) return;
    over = true;
    if (pieces.length) evidence.sound = { samples: join(pieces), rate: context.sampleRate };
    stream?.getTracks().forEach((t) => t.stop());
    context?.close().catch(() => {});
  };
}

/** What the AI writes for a knock or a scrap of sound. */
const NOISE = /^\W*(you|thanks?|thank you\b.{0,25}|bye|ধন্যবাদ)[\s.!।]*$/iu;
let pace = 0; // seconds of work for one second of sound on this device, learnt as it goes

/**
 * Listens until stop() is called. Pauses do not end it: they only mark where one phrase can be worked out,
 * so the words appear while the person is still speaking.
 * fits(text): every item is in the menu. clear(text): every word makes sense, even if the item is new. found(text): how many are on the menu. choose(texts, more): the best of several; more = the one with more of the menu in it.
 * expect: the words of this stall, from expected.js.
 * onDone(text, cutShort): cutShort means the mic stopped by itself.
 */
export function hear(lang, { fits, clear, found, choose, expect = null, onListening, onThinking, onText, onDone, onFail }) {
  let stream, over = false, open = false, stopping = 0, stopped = false, cutShort = false, busy = false, awake = false, limit;
  let phrase = [], length = 0, spoken = false, quiet = 0, tried = 0; // the phrase being said now
  let all = [], total = 0, used = 0, anyVoice = false; // everything, to go over once more at the end
  const phrases = [], done = [], levels = [];
  let partly = '';
  evidence.sound = null; evidence.trace = [];
  const context = new AudioContext(), rate = context.sampleRate;
  context.resume().catch(() => {});
  const release = () => {
    clearTimeout(limit);
    stream?.getTracks().forEach((t) => { t.onended = null; t.stop(); });
    if (context.state !== 'closed') context.close().catch(() => {});
  };
  const end = (report, ...values) => { if (over) return; over = true; release(); report(...values); };

  /** A pause separates two things, so the 1500 before it and the "a dozen" after it stay two numbers. */
  function words() {
    const parts = partly ? [...done, { text: partly }] : done;
    const apart = parts.map((p, i) => p.text + (i === parts.length - 1 ? '' : p.pause ? ', ' : ' ')).join('');
    return apart.includes(', ') ? choose([apart, apart.replaceAll(', ', ' ')], true) : apart;
  }
  async function say(sound, language) {
    let texts;
    try { texts = await guesses(sound.slice(), language, expect); } catch (e) {
      if (over) throw e;
      texts = await guesses(sound.slice(), language, expect); // the AI was started afresh; once more
    }
    if (evidence.keep) evidence.trace.push({ language, texts });
    return !texts.length || NOISE.test(texts[0]) ? '' : choose(texts.filter((t) => !NOISE.test(t)));
  }
  async function toText(samples, live = false) {
    const sound = await to16k(samples, rate), seconds = sound.length / 16000, began = performance.now(), warm = awake;
    const first = await say(sound, lang);
    if (warm) { const now = (performance.now() - began) / 1000 / seconds; pace = pace ? (pace + now) / 2 : now; }
    if (!first || fits(first) || clear(first) || (live && pace * seconds > 0.5)) return first;
    if (lang === 'bn-BD') {
      if (live) return first;
      const english = await say(sound, 'en-IN'); // "two bottles", said while Bangla is chosen
      return fits(english) ? choose([first, english], true) : first; // only when all of it makes sense
    }
    // The chosen language stands, unless the other one finds more of the menu and all of it makes sense.
    const second = await say(sound, 'bn-BD');
    return found(second) > found(first) && fits(second) ? second : first;
  }
  /** Everything once more in one go: quiet words between the phrases are found, and each word has its neighbours. */
  async function finalWords() {
    const parts = words(), seconds = total / rate;
    const worthIt = !parts || done.length > 1 || (total - used) / rate > 1.2;
    if (!all?.length || !worthIt || pace * seconds > 6) return parts;
    const whole = await toText(join(all));
    return choose([parts, whole].filter(Boolean), true) ?? ''; // the parts first: they know where the pauses were
  }
  async function work() {
    if (busy || over) return;
    busy = true;
    try {
      while (!over) {
        if (phrases.length) {
          const next = phrases.shift(), text = await toText(next.sound);
          partly = '';
          if (text) done.push({ text, pause: next.pause });
        } else if (stopped) {
          const text = await finalWords();
          if (text) end(onDone, text, cutShort); else end(onFail, 'no-speech');
        } else if (!stopping && spoken && length - tried > rate * Math.max(0.7, pace * (length / rate) * 1.5)) {
          tried = length;
          partly = await toText(join(phrase), true);
        } else break;
        if (!over && words()) onText(words());
      }
    } catch (e) {
      if (!over) console.error(e);
      if (words()) end(onDone, words(), true); else end(onFail, 'offline-ai');
    }
    busy = false;
  }
  function keep(pieces, pause) { phrases.push({ sound: join(pieces), pause }); used += pieces.length * pieces[0].data.length; }
  const finishPhrase = (pause) => { if (spoken) keep(phrase, pause); phrase = []; length = tried = 0; spoken = false; };
  /** No pause for a long time: cut where it was quietest, not in the middle of a word. */
  function cutPhrase(size) {
    let k = phrase.length - Math.round((3 * rate) / size);
    for (let i = k; i < phrase.length; i++) if (phrase[i].level < phrase[k].level) k = i;
    keep(phrase.slice(0, k), false);
    phrase = phrase.slice(k); length = phrase.length * size; tried = 0;
  }

  function piece({ data }) {
    if (over || stopped) return;
    const size = data.length, level = Math.sqrt(data.reduce((s, v) => s + v * v, 0) / size);
    // The quietest moment of the last few seconds is the noise of the stall; a voice stands clear of it.
    levels.push(level);
    if (levels.length * size > rate * 6) levels.shift();
    const loud = level > Math.max(0.008, Math.min(...levels) * 3), part = { data, level };
    phrase.push(part); length += size;
    if (loud) { spoken = anyVoice = true; quiet = 0; } else quiet += size;
    if (all) {
      all.push(part); total += size;
      if (total > rate * WHOLE) { if (anyVoice) all = null; else { all.shift(); total -= size; } }
    }
    if (!spoken) while (length > rate * 0.5) length -= phrase.shift().data.length;
    const pause = quiet / rate, soFar = length / rate;
    if (spoken && pause > PAUSE) finishPhrase(true);
    else if (spoken && soFar > 10 && pause > 0.3) finishPhrase(false);
    else if (spoken && soFar > 20) cutPhrase(size);
    if (pause > FORGOTTEN) stop(true); // the mic was left on
    work();
  }
  function close() {
    if (over || stopped) return;
    stopped = true;
    if (evidence.keep && all?.length) evidence.sound = { samples: join(all), rate };
    finishPhrase(true);
    stream?.getTracks().forEach((t) => { t.onended = null; t.stop(); });
    limit = setTimeout(giveUp, awake ? PATIENCE : PATIENCE * 3);
    work();
  }
  /** Too slow, or the seller does not want to wait: use the words there are. */
  function giveUp() {
    const text = words(), waiting = busy;
    if (text) end(onDone, text, cutShort); else end(onFail, 'slow');
    if (waiting) sleep();
  }
  function stop(byItself = false) {
    if (over) return;
    if (stopping) { if (performance.now() - stopping > 600) giveUp(); return; }
    stopping = performance.now(); cutShort = byItself;
    if (!open) return end(onFail, 'no-speech');
    onThinking();
    setTimeout(close, byItself ? 0 : TAIL); // the last word is often still being said
  }

  (async () => {
    ask({}).then(() => { awake = true; }).catch(() => {}); // wake the AI while the person starts speaking
    const ready = context.audioWorklet.addModule(new URL('./mic-worklet.js', import.meta.url));
    ready.catch(() => {});
    stream = await navigator.mediaDevices.getUserMedia({ audio: { channelCount: 1, echoCancellation: true, noiseSuppression: true, autoGainControl: true } });
    if (over) return release();
    await ready;
    if (over) return release();
    const pieces = new AudioWorkletNode(context, 'mic-pieces', { numberOfOutputs: 0, channelCount: 1, channelCountMode: 'explicit' });
    pieces.port.onmessage = piece;
    context.createMediaStreamSource(stream).connect(pieces);
    stream.getTracks().forEach((t) => { t.onended = () => stop(true); }); // unplugged, or taken by a phone call
    open = true;
    onListening();
  })().catch((e) => end(onFail, { NotAllowedError: 'not-allowed', NotFoundError: 'audio-capture', NotReadableError: 'mic-busy', AbortError: 'mic-busy' }[e.name] ?? 'offline-ai'));

  return { stop: () => stop(), cancel: () => { if (over) return; over = true; release(); if (busy) sleep(); } };
}
