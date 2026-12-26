// Compares words by how they sound, so that "শার্ট", "शर्ट" and "شرٹ" are all recognised as "Shirt".
const GROUPS = {
  k: 'কখকखکقخ', g: 'গঘगघگغ', c: 'চছचछچ', j: 'জঝযजझجزذضظژ', t: 'টঠতথৎटठतथتٹط', d: 'ডঢদধडढदधدڈ',
  n: 'ণনঙঞংणनङञंن', p: 'পपپ', f: 'ফफف', b: 'বভबभवب', m: 'মमم', r: 'ররरرڑ', l: 'লलل', s: 'শষসशषसسشصث', h: 'হहہح',
};
const LETTER = new Map(Object.entries(GROUPS).flatMap(([sound, letters]) => [...letters].map((ch) => [ch, sound])));
LETTER.set('क', 'k');
// A full vowel letter after a consonant means that consonant kept its own "o": "দই" = doi.
const VOWEL = new Map(Object.entries({ "'a": '\u0986', "'i": '\u0987\u0988', "'u": '\u0989\u098a', "'e": '\u098f', "'o": '\u0985\u0993', "'oi": '\u0990', "'ou": '\u0994',
  a: '\u09be', i: '\u09bf\u09c0', u: '\u09c1\u09c2', e: '\u09c7', o: '\u09cb', oi: '\u09c8', ou: '\u09cc' }).flatMap(([v, letters]) => [...letters].map((ch) => [ch, v])));
const LATIN = [[/igh/g, 'ai'], [/tch/g, 'C'], [/sh/g, 's'], [/ch/g, 'C'], [/ck/g, 'k'], [/ph/g, 'f'], [/([tkgdbj])h/g, '$1'], [/c(?=[eiy])/g, 's'], [/[cq]/g, 'k'],
  [/C/g, 'c'], [/x/g, 'ks'], [/z/g, 'j'], [/[vw]/g, 'b'], [/([^aeiou])\1/g, '$1']];
// Then the vowels, as Bangla writes them: "shirt" = shart, "cake" = kek, "coke" = kok, "saree" = sari.
const TUNE = [[/([aeiou]{2}[^aeiouy])e$/, '$1'], [/(..)(ie|ey)$/, '$1i'], [/dg/g, 'j'], [/all/g, 'ol'], [/ui(?=[^aeiouy])/g, 'u'], [/a([^aeiouy])e$/, 'e$1'], [/i([^aeiouy])e$/, 'ai$1'], [/([ou][^aeiouy])e$/, '$1'], [/([^aeiouy]{2})e$/, '$1'],
  [/ee|ea|ie(?=.)/g, 'i'], [/oo|ou/g, 'u'], [/oa|ow|au|aw/g, 'o'], [/ay|ai|ey|ei/g, 'ai'], [/[eiu]r(?![aeiouy])/g, 'ar'], [/y/g, 'i'], [/([aeiou])\1/g, '$1']];

const TWINS = { 'व': 'ব', 'ळ': 'ল', 'ॅ': 'া', 'ॉ': 'ো', 'ऑ': 'অ', 'ऍ': 'এ', 'ऎ': 'এ', 'ऒ': 'ও', 'ॆ': 'ে', 'ॊ': 'ো', 'ऽ': '', '।': '।', '॥': '॥' };
/** Hindi and Bangla letters come in the same order, so every Hindi letter has a Bangla twin: "दुइटा" = "দুইটা". */
export const inBangla = (text) => (/[\u0900-\u097f]/.test(text) ? text.normalize('NFD')
  .replace(/[\u0900-\u097f]/g, (ch) => TWINS[ch] ?? String.fromCharCode(ch.charCodeAt(0) + 0x80))
  .replace(/([^\u09a1\u09a2\u09af])\u09bc/g, '$1').normalize('NFC') : text);

export const isLatin = (word) => /^[a-z]/.test(word);
const isBangla = (word) => /^[\u0980-\u09ff]/.test(word);

/** { c: its consonants, v: the vowels before, between and after them ("~" = inherent, null = not known in this script) } */
function shape(word) {
  if (isLatin(word)) {
    if (word.length === 1) return shape({ a: 'ei', e: 'i', f: 'ef', l: 'el', m: 'em', n: 'en', s: 'es', x: 'eks' }[word] ?? `${word}ee`); // the T of "T-shirt"
    const plain = LATIN.reduce((w, [from, to]) => w.replace(from, to), word);
    return split(TUNE.reduce((w, [from, to]) => w.replace(from, to), plain));
  }
  const w = word.normalize('NFD').replace(/\u09c7\u09be/g, '\u09cb').replace(/\u09c7\u09d7/g, '\u09cc') // NFD splits "ো" in two
    .replace(/[\u09a1\u09a2\u0921\u0922][\u09bc\u093c]/g, '\u09b0') // flapped r
    .replace(/\u0999(?!\u09cd)|\u0982(?![\u0995-\u0998])/g, '\u0999\u09cd\u0997') // "সিঙাড়া" = "সিঙ্গাড়া", "রং" = rong
    .replace(/\u09cd\u09af|\u09af\u09bc|[\u09bc\u093c]/g, ''); // Bangla "ya" written only for its vowel
  const all = [...w].map((ch) => ('\u09cd\u094d'.includes(ch) ? '+' : LETTER.get(ch) ?? VOWEL.get(ch) ?? '')).join('')
    .replace(/([a-z])\+\1/g, '$1'); // "পিজ্জা": a double letter is one sound
  if (!isBangla(word)) return { c: all.replace(/[+'aeiou]/g, ''), v: null };
  return split(all.replace(/([^aeiou+'])'/g, '$1o').replace(/'/g, '').replace(/([^aeiou+])(?=[^aeiou+])/g, '$1~').replace(/\+/g, ''));
}
function split(tune) { return { c: tune.replace(/[^bcdfghjklmnprst]/g, ''), v: tune.split(/[bcdfghjklmnprst]/) }; }

export const remember = (make) => { const known = new Map(); return (word) => { let x = known.get(word); if (!x) { if (known.size > 5000) known.clear(); known.set(word, x = make(word)); } return x; }; };
/** The spellings one written word can stand for: "charger" (soft g), "power" (silent w), "ফুসকা" for "ফুচকা". */
const shapes = remember((word) => {
  const all = isLatin(word) ? [word, word.replace(/g(?=[eiy])/g, 'j'), word.replace(/w/g, ''), word.replace(/se$/, 'ze')]
    : [word, word.replace(/\u0993(?:\u09df|\u09af\u09bc)(?=\u09be)/g, '\u09ac')]; // "ওয়াচ" = watch
  const out = new Map(all.map((w) => [JSON.stringify(shape(w)), { ...shape(w), cost: 0 }]));
  if (/ch|[চছ]/.test(word)) { const s = shape(word.replace(/ch|[চছ]/g, isLatin(word) ? 's' : 'স')); if (s.c.length >= 3) out.set(JSON.stringify(s), { ...s, cost: 1 }); }
  return [...out.values()];
});
export const sound = (word) => shapes(word)[0].c;

const NO = Infinity;
/** How far two written vowels are from being the same sound. n: consonants in the whole name; short names must agree closely. */
function vowel(a, b, n) {
  if (a === b) return 0;
  if (a === '~') [a, b] = [b, a];
  if (b === '~') return a === '' || a === 'o' ? 0 : a === 'u' || (a === 'a' && n >= 3) ? 1 : NO; // "বন" = bun
  if (a && b && ((a.length > 1 && b.length > 1) || a.includes(b) || b.includes(a))) return 1;
  const pair = [a, b].sort().join('');
  if (['au', 'o', 'e', 'aai', 'iai', 'aii', 'eai', 'aie'].includes(pair)) return 1;
  return n >= 3 && ['ei', 'ae', 'ou'].includes(pair) ? 1 : NO;
}
const joined = (parts) => parts.reduce((x, y) => ({ c: x.c + y.c, cost: x.cost + y.cost, v: x.v && y.v ? [...x.v.slice(0, -1), x.v.at(-1) + y.v[0], ...y.v.slice(1)] : null }));
const choices = remember((phrase) => phrase.split(' ').map(shapes).reduce((all, s) => all.flatMap((a) => s.map((x) => [...a, x])), [[]]).slice(0, 24).map(joined));

/** 0 = sounds the same, more = less sure, Infinity = different. Each side is a list of words; where the spaces fall does not matter. */
export function soundsApart(a, b, more = 0) {
  let best = NO;
  const said = choices(a.join(' ')), saved = choices(b.join(' '));
  for (const x of said) for (const y of saved) {
    if (!x.c || x.c !== y.c) continue;
    const n = x.c.length + more; // more: what already agreed, such as the 7 of "7up"
    let cost = x.cost + y.cost;
    if (!x.v || !y.v) { if (n < 2) continue; }
    else {
      const each = x.v.map((v, i) => vowel(v, y.v[i], n));
      if (n === 1 && (each.some(Boolean) || !x.v.join(''))) continue;
      if (n <= 3 && each.reduce((s, v) => s + v, 0) > 1) continue; // "সকালে" is not "Scale"
      cost += each.reduce((s, v) => s + Math.min(v, 2), 0);
    }
    best = Math.min(best, cost);
  }
  return best;
}

/* ---------- English names in Bangla letters ---------- */

const LETTERS = Object.fromEntries([...'kgcjtdnpfbmrlsShVN'].map((x, i) => [x, [...'কগচজটডনপফবমরলসশহভং'][i]]));
const SIGNS = { a: 'াআ', i: 'িই', u: 'ুউ', e: 'েএ', o: 'োও' };
/** How the same letters are read: as they stand, joined, the English way ("butter" = বাটার, "magic" = ম্যাজিক), and the Bangla way ("tehari" = তেহারি). */
const WAYS = [{}, { joined: true }, { joined: true, english: true }, { soft: true }];
/** "Eggy Garbanzo" → "এগি গারবানজো", "এগি গার্বান্জো": how the offline voice may write a name in Bangla. */
export function inBanglaLetters(name) {
  const words = name.toLowerCase().split(/[\s-]+/).filter((w) => /^[a-z']+$/.test(w));
  if (!words.length || words.length !== name.trim().split(/[\s-]+/).length) return [];
  const write = (word, { joined, english, soft }) => {
    let w = word.replace(/'/g, '').replace(/sh/g, 'S').replace(/v/g, 'V').replace(/[ao]w(?![aeiouy])/g, 'o').replace(/ew(?![aeiouy])/g, 'u').replace(/w(?=i)/g, 'W').replace(/w(?=[aeou])/g, 'O').replace(/ng(?![aeiouy])/g, 'N').replace(/n(?=[kg])/g, 'N');
    if (english) w = w.replace(/gg/g, 'G').replace(/g(?=[eiy])/g, 'j').replace(/G/g, 'g').replace(/u(?=[^aeiouy]{2}|[^aeiouy]$)/g, 'A').replace(/a(?=[^aeiouyrw]{2}|[^aeiouyrw]$|[^aeiouyrw]i)/g, 'E');
    const tune = TUNE.reduce((x, [from, to]) => x.replace(from, to), LATIN.reduce((x, [from, to]) => x.replace(from, to), w));
    let out = '', before = ''; // before: what the last letter was
    for (const x of english ? tune.replace(/ai/g, 'e') : tune) {
      const sign = { A: 'a', E: 'a' }[x] ?? x;
      if (x === 'O') { out += 'ওয়'; before = 'c'; } else if (x === 'W') { out += 'উ'; before = 'v'; } else if (x === 'N') { out += LETTERS.N; before = 'v'; }
      else if (SIGNS[sign]) { out += before === 'c' ? (x === 'E' ? '্যা' : SIGNS[sign][0]) : SIGNS[sign][1]; before = 'v'; }
      else if (LETTERS[x]) { out += (before === 'c' && (joined || out.length === 1) ? '্' : '') + ((soft && { t: 'ত', d: 'দ' }[x]) || LETTERS[x]); before = 'c'; }
    }
    return out;
  };
  return [...new Set(WAYS.map((way) => words.map((w) => write(w, way)).join(' ').normalize('NFC')))];
}

/* ---------- misheard names ---------- */

/** Consonants that are mistaken for each other, and how far apart they are: 1 = nothing alike. */
const STEPS = new Map();
for (const [far, pairs] of [[0.3, 'kg td bp cj cs bf fp mn lr'], [0.5, 'js dj ct ln dr'], [0.7, 'st hk kt pt kp nr dn rt bd bg dg fh bm gj gh fs']]) {
  for (const [a, b] of pairs.split(' ')) { STEPS.set(a + b, far); STEPS.set(b + a, far); }
}
const isVowel = (x) => 'aeiou~'.includes(x);
const NEXT_TO = ['ao', 'oa', 'ou', 'uo', 'ei', 'ie', 'ae', 'ea'];
function step(a, b) {
  if (a === b) return 0;
  if (!isVowel(a) || !isVowel(b)) return isVowel(a) || isVowel(b) ? ('ou'.includes(a) && b === 'b') || ('ou'.includes(b) && a === 'b') ? 0.4 : 9 : STEPS.get(a + b) ?? 1; // "wallet" = "ওয়ালেট"
  if (a === '~' || b === '~') return 'ao'.includes(a === '~' ? b : a) ? 0 : 0.15;
  return NEXT_TO.includes(a + b) ? 0.1 : 0.25;
}
/** Leaving a sound out, or hearing one too many. */
const skip = (x) => (x === '~' ? 0 : isVowel(x) ? 0.2 : { h: 0.3, r: 0.45, n: 0.6 }[x] ?? 0.85);
const weigh = (x) => (x === '~' ? 0 : isVowel(x) ? 0.3 : x === 'h' ? 0.5 : 1);

/** The sounds of a word one after the other: "গর্বন্স" is g ~ r b ~ n s. */
const phones = remember((word) => {
  const { c, v } = shape(word.replace(/[ao]w(?![aeiouy])/g, 'o').replace(/ew(?![aeiouy])/g, 'u')); // the w of "shawl" and "bowl" is not said
  return v ? [...v.map((x, i) => x + (c[i] ?? '')).join('')] : [...c];
});
export const weight = (words) => words.reduce((s, w) => s + phones(w).reduce((t, x) => t + weigh(x), 0), 0);
/** The least a name can be off, whatever the order of what was heard: a quick way to leave out names that cannot be meant. */
export function leastOff(heard) {
  const near = new Map(), all = [...new Set(heard.flatMap(phones))];
  const least = (x) => { let v = near.get(x); if (v === undefined) near.set(x, v = Math.min(skip(x), ...all.map((y) => step(x, y)))); return v; };
  return (name, size) => name.reduce((s, w) => s + phones(w).reduce((t, x) => t + least(x), 0), 0) / size;
}

/** Counts that get stuck to the word after them: "অনেকই গর্বন্স" is one eggy garbanzo, "টুসিং" two zing… */
const STUCK = [['on', 1], ['oan', 1], ['tu', 2], ['tri', 3], ['for', 4], ['faib', 5], ['ekta', 1], ['duita', 2], ['tinta', 3]];
const EDGE = 0.4; // sounds of the neighbours often end up on the first and the last word, so they count for less there

/**
 * How well a name fits the start of what was heard, wherever the spaces fell: "Ek hi ghar banjo" is close to "Eggy Garbanzo".
 * Gives { off, words, parts, count } for the best number of heard words. off: 0 = the same, 1 = nothing alike.
 * parts: [size, off] of each word of the name. count: a number that was stuck to the front.
 */
export function misheard(name, heard, stuck = false) {
  const a = name.flatMap(phones), b = heard.flatMap(phones), width = b.length + 1, full = weight(name);
  if (!a.length || !b.length || !full) return null;
  const D = new Float32Array((a.length + 1) * width), first = phones(heard[0]).length;
  for (let j = 1; j < width; j++) D[j] = D[j - 1] + skip(b[j - 1]) * (j < first ? EDGE : 1);
  let count = null, lead = 0;
  if (stuck) for (const [sounds, n] of STUCK) {
    let j = 0, k = 0;
    while (k < sounds.length && j < b.length && (b[j] === '~' || b[j] === sounds[k])) { if (b[j] !== '~') k++; j++; }
    if (k === sounds.length && j < first && D[j] > 0.15) { D[j] = 0.15; count = n; lead = j; for (let x = j + 1; x < width; x++) D[x] = Math.min(D[x], D[x - 1] + skip(b[x - 1])); }
  }
  for (let i = 1; i <= a.length; i++) {
    const row = i * width, up = row - width, lost = skip(a[i - 1]);
    D[row] = D[up] + lost;
    for (let j = 1; j < width; j++) D[row + j] = Math.min(D[up + j - 1] + step(a[i - 1], b[j - 1]), D[up + j] + lost, D[row + j - 1] + skip(b[j - 1]));
  }
  let end = 0, best = Infinity, words = 0, at = 0;
  const last = a.length * width;
  heard.forEach((w, k) => {
    const from = at; at += phones(w).length;
    for (let j = at, rest = 0; j > from; j--) { const cost = D[last + j] + rest * EDGE; if (cost < best - 1e-4) { best = cost; end = j; words = k + 1; } rest += skip(b[j - 1]); }
  });
  // Walk back to see how well each word of the name was heard.
  const left = new Array(a.length + 1), low = new Array(a.length + 1); // where in what was heard each sound of the name ended, and what was heard after it began
  let i = a.length, j = end;
  for (;;) {
    left[i] ??= j; low[i] = j;
    if (!i) break;
    const here = D[i * width + j];
    if (j && Math.abs(here - D[(i - 1) * width + j - 1] - step(a[i - 1], b[j - 1])) < 1e-3) { i--; j--; } else if (!j || Math.abs(here - D[(i - 1) * width + j] - skip(a[i - 1])) < 1e-3) i--; else j--;
  }
  const parts = [], cuts = []; // cuts: where the heard words end
  heard.reduce((s, w) => { cuts.push(s + phones(w).length); return cuts.at(-1); }, 0);
  let from = 0, before = D[left[0]];
  for (const w of name) {
    const to = from + phones(w).length, own = weight([w]);
    // Sounds between two words belong to the word they were heard in: the g of "chicken grill" is not part of "chicken".
    const until = to === a.length ? left[to] : cuts.find((x) => x >= low[to] && x <= left[to]) ?? left[to], so = D[to * width + until];
    if (own) parts.push([own, (so - before) / own]);
    from = to; before = so;
  }
  return { off: best / full, words, parts, count: count && left[0] >= lead ? count : null };
}
