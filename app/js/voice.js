// Turns speech into text, with the browser's own speech service or the offline AI. It never saves anything itself.
import * as offline from './offline-voice.js';
import { inBangla } from './sound.js';
export { offline };

export const LANGUAGES = { 'bn-BD': 'বাংলা', 'en-IN': 'English', 'hi-IN': 'हिन्दी', 'ur-PK': 'اردو' };

const service = () => (offline.BUILT_IN ? null : window.SpeechRecognition ?? window.webkitSpeechRecognition); // the Android app never goes online
const KEYBOARD = 'Tap the box and use the mic on your keyboard instead.';
const WHY = {
  'not-allowed': 'The microphone is blocked. Allow it for this app in your phone or browser settings.',
  'audio-capture': 'No microphone was found.',
  'mic-busy': 'Something else is using the microphone, maybe a call. Try again when it is free.',
  slow: 'That took too long. Try again, or type the sale.',
  'no-speech': 'Nothing was heard. Tap the mic and try again.',
  'language-not-supported': `Voice is not available in this language here. ${KEYBOARD}`,
  'service-not-allowed': `Voice is not available here. ${KEYBOARD}`,
  'offline-ai': `Offline voice stopped working. Try again, or type the sale.`,
  network: `Voice needs internet right now. ${KEYBOARD}`,
};

let current = null;
let refused = false; // this device has already said it cannot do it
const onDevice = new Map();
let noNetwork = false; // the speech service could not be reached; try the offline AI until we are back online
window.addEventListener('online', () => { noNetwork = false; });
let alwaysOffline = false;
export const preferOffline = (on) => { alwaysOffline = on; };

/** Which one will listen: the offline AI when chosen, or whenever the online service cannot be used. */
function useOffline(lang) {
  if (!offline.ready(lang)) return false;
  if (alwaysOffline || !service() || refused) return true;
  return !isOnDevice(lang) && (noNetwork || navigator.onLine === false);
}
/** True when a tap on the mic would send speech to an online service. */
export const goesOnline = (lang) => !!service() && !refused && !useOffline(lang) && !isOnDevice(lang);

export const listening = () => !!current;
export const supported = (lang) => (!!service() && !refused) || offline.ready(lang);
/** True when this language can be understood on the device itself, so no audio leaves it. */
export const isOnDevice = (lang) => onDevice.get(lang) === true;

/** Asks ahead of time, because a tap on the mic has to start listening straight away. */
export async function checkOnDevice(lang) {
  try {
    onDevice.set(lang, await window.SpeechRecognition?.available?.({ langs: [lang], processLocally: true }) === 'available');
  } catch { onDevice.set(lang, false); }
}

const GIVE_UP = 60000; // nothing said for this long: the mic was left on
const TAIL = 300, PATIENCE = 4000; // ms: the last word is often still being said at stop; some phones never say they have ended
/** Often over in a moment once listening has worked, for example "the recogniser is still busy". */
const PASSING = ['audio-capture', 'aborted', 'not-allowed', 'network'];

/** Android can listen through pauses since Chrome 157. Before that it repeats words, so it is started again after each pause. */
function listensOn() {
  const ua = navigator.userAgent, chrome = Number(/Chrome\/(\d+)/.exec(ua)?.[1] ?? 0);
  return !/android/i.test(ua) || (chrome >= 157 && !/SamsungBrowser|OPR\/|; wv\)/i.test(ua));
}

/**
 * Listens until stop() is called; pauses do not end it. A second stop() does not wait any longer.
 * expect: the words of this stall, from expected.js; only the offline voice can use them.
 * fits(text): every item is in the menu. clear(text): every word makes sense, even if the item is new. found(text): how many are on the menu. choose(texts, more): the best of several guesses; more = the one with more of the menu in it.
 * onListening(): speak now. onThinking(): finished listening, working it out. onText(text): words so far.
 * onDone(text, cutShort, others): cutShort means it stopped by itself. others: what the offline voice made of the same sound, when the online one heard something that is not on the menu. onFail(message). onEnd(): always, last.
 */
export function listen(lang, { fits, clear, found, choose, expect, onListening, onThinking, onText, onDone, onFail, onEnd }) {
  cancel();
  // Whatever goes wrong while using the words, the mic must be usable again.
  const last = (report) => { current = null; try { report(); } finally { onEnd(); } };
  if (useOffline(lang)) {
    const mine = offline.hear(lang, {
      fits, clear, found, choose, expect, onListening, onThinking, onText,
      onDone: (text, cutShort) => last(() => onDone(text, cutShort)),
      onFail: (why) => last(() => onFail(WHY[why])),
    });
    current = { stop: () => mine.stop(), cancel: () => { mine.cancel(); last(() => {}); } };
    return;
  }
  if (!supported(lang)) return last(() => onFail(WHY['service-not-allowed']));
  if (!isOnDevice(lang) && navigator.onLine === false) return last(() => onFail(WHY.network));
  const rec = new (service())();
  const heard = []; // from earlier rounds: the service may end by itself after a pause, and is started again
  let round = 0, now = [], failure = null, finished = false, stopping = 0, cancelled = false, began, lastWords = Date.now(), quick = 0, timer, again, worked = false, retries = 0, hush = () => {}, skip = null;
  offline.evidence.sound = null; offline.evidence.trace = [];
  rec.lang = lang;
  const inThisLanguage = (text) => (lang === 'bn-BD' ? inBangla(text) : text); // some services write Bangla in Hindi letters
  rec.interimResults = true;
  rec.continuous = listensOn();
  rec.maxAlternatives = 10; // the right one is often further down the list
  if (isOnDevice(lang)) rec.processLocally = true;
  /** A pause separates two things, so the 1500 before it and the "a dozen" after it stay two numbers. */
  const words = () => {
    const parts = [...heard, ...now], apart = parts.map((p, i) => p.text + (i === parts.length - 1 ? '' : p.pause ? ', ' : ' ')).join('');
    return apart.includes(', ') ? choose([apart, apart.replaceAll(', ', ' ')], true) : apart;
  };
  const finish = (cutShort = false) => {
    if (finished) return;
    finished = true;
    clearTimeout(timer); clearTimeout(again); hush();
    const text = words(), sound = offline.evidence.sound;
    const end = (others) => {
      if (current === mine) current = null;
      try {
        if (cancelled) { /* stopped on purpose */ }
        else if (text) onDone(text, cutShort, others);
        else if (['network', 'service-not-allowed'].includes(failure) && useOffline(lang)) onFail('Online voice is not reachable. Tap the mic again to use offline voice.');
        else onFail(WHY[failure ?? 'no-speech'] ?? `Voice stopped working. ${KEYBOARD}`);
      } finally { onEnd(); }
    };
    if (cancelled || !text || !sound || !offline.ready(lang) || fits(text) || clear(text)) return end([]);
    // Something in it makes no sense at this stall. The offline voice knows the menu, so it gets to hear the same sound.
    onThinking();
    const limit = setTimeout(() => skip(), 6000);
    skip = (others = []) => { skip = () => {}; clearTimeout(limit); end(others); };
    offline.listenTo(sound, lang, expect).then((others) => skip(others), (e) => { console.error(e); skip(); });
  };
  /** Finish without waiting for the service, and make sure it lets go of the mic. */
  const letGo = (cutShort) => { try { rec.abort(); } catch { /* already over */ } finish(cutShort); };
  const begin = () => {
    began = Date.now(); failure = null;
    try { rec.start(); } catch (e) { if (worked && ++retries <= 3) again = setTimeout(begin, 300); else { failure ??= worked ? null : 'service-not-allowed'; finish(worked); } }
  };
  rec.onstart = () => {
    if (finished) { try { rec.abort(); } catch { /* already over */ } return; } // allowed only after the seller gave up
    if (!worked) { hush = offline.listenAlong(lang); if (offline.ready(lang) && !/Android|iPhone|iPad/i.test(navigator.userAgent)) offline.wake(); }
    worked = true; onListening();
  };
  rec.onresult = (e) => {
    if (finished) return;
    const parts = [...e.results].map((r) => ({ guesses: [...r].map((alt) => inThisLanguage(alt.transcript.trim())).filter(Boolean), pause: r.isFinal === true }))
      .filter((r) => r.guesses.length).map((r) => ({ text: choose(r.guesses), pause: r.pause }));
    // Some Android versions send each result again with everything before it.
    now = parts.filter((p, i) => !parts.slice(i + 1).some((q) => q.text.length > p.text.length && q.text.toLowerCase().startsWith(`${p.text.toLowerCase()} `)));
    lastWords = Date.now(); retries = 0; noNetwork = false;
    if (offline.evidence.keep) offline.evidence.trace[round] = [...e.results].map((r) => ({ final: r.isFinal === true, guesses: [...r].map((alt) => alt.transcript) }));
    if (stopping) { clearTimeout(timer); timer = setTimeout(letGo, PATIENCE); }
    if (words()) onText(words());
  };
  rec.onerror = (e) => {
    failure = e.error;
    if (e.error === 'service-not-allowed') refused = true;
    if (e.error === 'network') noNetwork = true;
  };
  rec.onend = () => {
    if (finished) return;
    round++;
    quick = !now.length && Date.now() - began < 400 ? quick + 1 : 0;
    if (now.length) { heard.push(...now.slice(0, -1), { ...now.at(-1), pause: true }); now = []; }
    if (stopping) return finish();
    if (failure === 'language-not-supported' && rec.lang === 'bn-BD') { rec.lang = 'bn-IN'; return begin(); }
    if (failure && failure !== 'no-speech') {
      const passing = PASSING.includes(failure) && (failure === 'network' ? heard.length > 0 : worked);
      if (!passing || ++retries > 3) return finish(true);
      again = setTimeout(begin, 300);
      return;
    }
    if (quick > 4 || Date.now() - lastWords > GIVE_UP) return finish(true);
    begin();
  };
  const mine = {
    stop() {
      if (skip) return skip(); // do not wait for the offline voice
      if (stopping) { if (Date.now() - stopping > 600) letGo(); return; }
      stopping = Date.now(); onThinking();
      clearTimeout(again);
      timer = setTimeout(letGo, PATIENCE);
      setTimeout(() => { if (!finished) try { rec.stop(); } catch { finish(); } }, worked ? TAIL : 0);
    },
    cancel() { cancelled = true; if (skip) skip(); else letGo(); },
  };
  current = mine;
  begin();
}

/** Finish now and use what was heard. */
export function stop() { try { current?.stop(); } catch { current?.cancel(); } }
/** Finish now and throw it away. */
export function cancel() { current?.cancel(); }
