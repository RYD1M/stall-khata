// Turns a sentence such as "3 shirts 450 each, Rahim baki" into a draft sale.
// The result is always shown for confirmation; nothing here writes data.
import { readNumber, normaliseDigits, numberWord, numberByEar, numberNear } from './numbers.js';
import { sound, soundsApart, isLatin, inBangla, misheard, weight, leastOff, remember } from './sound.js';
import { GOODS } from './goods.js';

const KEYWORDS = new Map();
const kw = (type, words) => words.trim().split(/\s+/).forEach((w) => { KEYWORDS.set(w.normalize('NFC'), type); if (inBangla(w) !== w && !KEYWORDS.has(inBangla(w))) KEYWORDS.set(inBangla(w), type); });
kw('sep', `, ; + & \n and then also next aur ar plus phir আর এবং ও তারপর তারপরে और फिर اور پھر । ، ۔`);
kw('each', `each apiece kore করে`);
kw('at', `at @ per rate protita proti প্রতিটা প্রতিটি প্রতি প্রত্যেকটা প্রত্যেকটি दर प्रति فی`);
kw('total', `total altogether mot টোটাল মোট kul कुल کل সর্বমোট`);
kw('for', `for ফর`);
kw('every', `every har হর हर ہر`);
kw('took', `took takes nilo nil niyeche নিল নিলো নিয়েছে নিছে নিসে নিলেন নিয়েছেন নিছেন খাইছে খেয়েছে খাইলো গেছে li liya liye ली लिया लिए लिये لی لیا لیے`);
kw('to', `to`);
kw('ko', `ko ne को ने کو نے`);
kw('ke', `ke কে`);
kw('money', `taka takay tk rupees rupee rupaye rupay rupiya rs inr bdt pkr ৳ ₹ $ ₨ টাকা টাকায় টাকার रुपये रुपए रुपया रु روپے روپیہ`);
kw('count', `টো গজ মিটার ta ti pcs pc piece pieces টা টি টে খানা পিস पीस پیس عدد kg kgs kilo kilos কেজি কিলো किलो کلو litre liter litres লিটার लीटर لیٹر jora জোড়া जोड़ी جوڑی`);
// Counting words only when something is being counted: "5 cups of tea", but "5 cups" sells cups.
kw('container', `সেট বক্স বাটি pair pairs set sets cup cups glass glasses plate plates packet packets bottle bottles কাপ গ্লাস প্লেট প্যাকেট বোতল कप गिलास प्लेट पैकेट बोतल کپ گلاس پلیٹ پیکٹ بوتل`);
kw('dozen', `dozen dozens dojon darjan ডজন ডজনের दर्जन درجن`);
kw('hali', `hali হালি`);
kw('gram', `gram grams gm গ্রাম ग्राम گرام`);
kw('poa', `poa powa পোয়া`);
const PACK = { dozen: 12, hali: 4, poa: 0.25, gram: 0.001 }; // weights are sold by the kilo
kw('paid', `paid gave cash dise dilo diyeche diche diya diye দিল দিলো দিয়েছে দিছে দিসে দিলেন দিয়েছেন দিছেন জমা নগদ नकद दिया दिए दिये दी نقد دیا دیے دی`);
kw('credit', `baki due credit udhaar udhar later bakite bakir বাকি বাকী বাকিতে বাকীতে বাকিটা ধার ধারে उधार बाकी ادھار باقی`);
kw('free', `free ফ্রি ফ্রী মাগনা`);
// "five hundred, no, four fifty": what came before was a slip of the tongue.
kw('fix', `no na sorry না সরি থুক্কু ভুল`);
kw('skip', `আ আা অ্যা এ্যা এ ইয়ে উম উমম এই যে এইযে এটা এইটা ওইটা সেটা জি জ্বি হ্যালো শোনেন দেখি তাহলে ঠিক আছে লিখো লেখো লিখেন যোগ করো করেন নেন কিনলো কিনছে কিনেছে hello hey hi yes yeah yep so actually right add write record put this that these those there it he she they customer item items আইটেম আইটেমস ok umm uhh den dao note আচ্ছা ওকে হ্যাঁ হুম মানে একটু তো ওই কাল গতকাল গতকালকে সব দেন দাও দেও নোট নোটটা দিছি দিসি দিয়েছি রাখছি রাখলাম নিলাম বেচছি বেচসি বিক্রি
  please okay um uh hmm today on just now was were is aj aaj ajke আজ আজকে এখন হয়েছে হলো হইছে आज अभी बिकी बिका बिके हुआ हुई हुए آج ابھی بکی بکا بکے ہوا ہوئی
  a an the of i we my sold sell selling sale sales buy bought x er r ka ki di main maine hai mein me se hisab hisaab dam daam price wala wale becha beche bechi bikri korlam dilam niye theke
  বিক্রি করলাম করেছি দিলাম বেচলাম করছি থেকে দাম হিসাবে হিসেবে আমি এর র बेचा बेचे बेची बिक्री बेच का के की है हैं मैंने मैं में से हिसाब दाम بیچا بیچی بیچے کا کے کی ہے میں سے حساب قیمت`);

/** How people are addressed: "ভাই দুইটা দেন" is said to someone, "রহিম ভাই" is someone's name. */
const TITLES = new Set('ভাই ভাইয়া আপা আপু চাচা চাচী খালা মামা মামী কাকা কাকু দাদা দিদি স্যার ম্যাডাম সাহেব মিয়া bhai bhaiya apa apu chacha khala mama kaka dada sir madam'.normalize('NFC').split(' '));
const CALLS = new Set('ভাই ভাইয়া স্যার ম্যাডাম bhai bhaiya sir madam'.normalize('NFC').split(' ')); // never a customer's name by themselves
/** Sentences that mean one of the words above. */
const PHRASES = [['সব মিলিয়ে|সব মিলে|সব মিলায়া|সব মিলায়ে|সর্বমোট', 'মোট'], ['বাকি (না|নাই|নেই|নয়)', ' '],
  ['(টাকা )?(দেয় নাই|দেয়নি|দেয় নি|দেই নাই|পরে দিবে|পরে দেবে|পরে দিব)', 'বাকি'], ['a couple of|couple of|a pair of', m => (/couple/.test(m) ? '2' : '1 pair')]]
  // No look-behind here: iPhones before iOS 16.4 cannot read it, and the whole app would fail to open.
  .map(([from, to]) => [new RegExp(`(^|[^\\p{L}\\p{M}])(?:${from.normalize('NFC')})(?![\\p{L}\\p{M}])`, 'gu'), (m, before) => before + (typeof to === 'function' ? to(m) : to)]);
const FUSED = /^(.{2,}?)(টাকার?|টাকায়|কেজি|প্লেট|পিস)$/u; // "দেড়শোটাকা"
/** Words that must never be learned as the name of an item. */
export const isCommon = (word, container = false) => (container ? KEYWORDS.get(word) === 'container' : KEYWORDS.has(word) || TITLES.has(word) || !!numberWord(word));
/** These words are how another item's name sounds. */
export const closeInSound = (words, p) => [p.name, ...(p.aliases ?? [])].some((n) => soundsApart(tokenize(words), tokenize(n)) <= 1 || soundsApart(tokenize(words).map(wordKey), tokenize(n).map(wordKey)) <= 1);

const TOKEN = /\d+(?:\.\d+)?|[\p{L}\p{M}'’]+|[৳₹₨$@,;\n।،۔&+]/gu;

export function tokenize(text) {
  const clean = normaliseDigits(String(text).normalize('NFC').toLowerCase())
    .replace(/[\u200b-\u200d\ufeff]/g, '')
    .replace(/(\d),(?=\d{2,3}(?!\d))/g, '$1')
    .replace(/(\d)টি(?![\p{L}\p{M}])/gu, '$1টা'); // "২টি শার্ট" is two shirts; "টি শার্ট" is a T-shirt
  const words = PHRASES.reduce((t, [from, to]) => t.replace(from, to), clean).match(TOKEN) ?? [];
  return words.flatMap((w) => { const m = w.match(FUSED); return m && numberWord(m[1]) ? [m[1], m[2]] : [w]; });
}

/** A comparable form of a word: plural and Bangla article endings removed. */
export function wordKey(w) {
  let k = w.replace(/['’]/g, '');
  const bn = k.replace(/(গুলো|গুলা|গুলি|টা|টি)$/u, '');
  if (bn.length >= 2) k = bn;
  if (/^[a-z]+$/.test(k) && k.length > 3) {
    if (/(scar|shel|loa|lea|hal|kni)ves$/.test(k)) k = k.replace(/ves$/, k.endsWith('knives') ? 'fe' : 'f');
    else if (/(ss|sh|ch|x)es$/.test(k)) k = k.slice(0, -2);
    else if (/[^s]s$/.test(k)) k = k.slice(0, -1);
  }
  return k;
}

function oneEditApart(a, b) {
  if (a === b) return true;
  if (Math.abs(a.length - b.length) > 1) return false;
  let i = 0;
  while (i < a.length && a[i] === b[i]) i++;
  if (a.length === b.length) return a.slice(i + 1) === b.slice(i + 1);
  return a.length > b.length ? a.slice(i + 1) === b.slice(i) : a.slice(i) === b.slice(i + 1);
}

/* The same thing by another name: "ডিম", "dim" and "egg". */
let things = null; // each word → the line of GOODS it stands on
function thing(key) {
  if (!things) {
    things = new Map();
    for (const line of GOODS) for (const w of line) { const k = tokenize(w).map(wordKey).join(''); if (!things.has(k)) things.set(k, line); }
  }
  return things.get(key);
}
const OF = new RegExp(`(?:${'য়ের'.normalize('NFC')}|ের|র|er|r)$`, 'u'); // "পানির", "panir" = of water
const thingOf = (key) => thing(key) ?? thing(key.replace(OF, ''));
/** What some words mean, whatever the language: "পানির বোতল" and "Water bottle" are both "water bottle". known: at least one word is a thing people sell. */
function meaning(keys) {
  const whole = thing(keys.join(''));
  if (whole) return { id: whole[0], known: true };
  const lines = keys.map(thingOf);
  return { id: keys.map((k, i) => lines[i]?.[0] ?? k).join(' '), known: lines.some(Boolean) };
}
/** The other ways to say a name, in both alphabets: "Egg roll" → "ডিম রোল", "এগ রোল"… */
export function otherNames(name) {
  const { raw, keys } = readName(name), whole = thing(keys.join(''));
  if (whole) return whole;
  const each = keys.map((k, i) => thingOf(k)?.slice(0, 6) ?? [raw[i]]);
  return each.reduce((all, words) => all.flatMap((a) => words.map((w) => [...a, w])).filter((a) => new Set(a.map((w) => isLatin(w))).size === 1).slice(0, 40), [[]]).map((a) => a.join(' '));
}
/** These words are another name for this product. */
export const sameThing = (words, p) => { const m = meaning(tokenize(words).map(wordKey)); return m.known && [p.name, ...(p.aliases ?? [])].some((n) => readName(n).means.id === m.id); };
/** Two different things people sell are never each other misheard: "orange juice" is not "Mango juice". */
function clash(a, b) {
  const x = [thing(a.join(''))].filter(Boolean), y = [thing(b.join(''))].filter(Boolean);
  if (x.length && y.length) return x[0] !== y[0];
  const p = a.map(thingOf), q = b.map(thingOf);
  if (p.length === q.length) return p.some((line, i) => line && q[i] && line !== q[i]);
  const known = p.filter(Boolean), other = q.filter(Boolean);
  return known.length > 0 && other.length > 0 && !known.some((line) => other.includes(line));
}

const written = new Map(); // the menu is read again for every word that is heard, so its words are worked out once
function readName(n) {
  if (!written.has(n)) { if (written.size > 5000) written.clear(); const raw = tokenize(n), keys = raw.map(wordKey); written.set(n, { raw, keys, means: meaning(keys) }); }
  return written.get(n);
}
function productNames(products) {
  const names = [];
  for (const p of products) {
    for (const n of [p.name, ...(p.aliases ?? [])]) {
      const { raw, keys, means } = readName(n);
      if (keys.length) names.push({ product: p, keys, raw, means });
    }
  }
  return names.sort((a, b) => b.keys.length - a.keys.length);
}
/** Words that were misheard before and corrected by the seller. */
const learnedNames = (products) => productNames(products.map((p) => ({ name: '', aliases: p.learned, real: p })))
  .filter(({ raw }) => !raw.every((w) => isCommon(w) && KEYWORDS.get(w) !== 'container'))
  .map(({ product, keys, raw }) => ({ product: product.real, keys, raw }));

/** How many words make no sense at a stall: not a number, a price, a counting word, a thing people sell or a name on the menu. */
export function strangeWords(text, products) {
  const names = new Set(productNames(products).flatMap((n) => [...n.keys, ...n.raw]));
  return spelledByEar(tokenize(asSpoken(text)), products).filter((t) => !names.has(t) && !names.has(wordKey(t)) && !isCommon(t) && !thingOf(wordKey(t)) && !t.includes('~')).length;
}

/** Two phrases with the same key are recognised as the same words. */
export const phraseKey = (text) => tokenize(text).map(wordKey).join(' ');

/** The menu, most similar name first: what misheard words probably were. */
export const closest = (words, products) => { const far = howFar(words); return products.map((p) => ({ p, off: far(p) })).sort((a, b) => a.off - b.off).map((x) => x.p); };

/** The same words, heard twice: "Hi ghar banjo" and "এগ্রিকার বন্ধু". */
export const soundsLike = (a, b) => (misheard(tokenize(a), tokenize(b), true)?.off ?? 1) <= 0.4;

/** How far these words are from a product: 0 = its name, 1 = nothing alike, below 0 = the same kind of thing. */
export function howFar(words) {
  const said = tokenize(words).map(wordKey).join('');
  const apart = (a, b) => editsBetween(a, b) / Math.max(a.length, b.length, 1);
  const means = meaning(tokenize(words).map(wordKey)), parts = new Set(means.id.split(' '));
  const heard = tokenize(words).filter((t) => /^\p{L}/u.test(t)), size = weight(heard) || 1;
  return (p) => Math.min(...productNames([{ ...p, aliases: [...(p.aliases ?? []), ...(p.learned ?? [])] }]).map(({ raw, keys, means: own }) => {
    if (means.known && own.known && own.id.split(' ').some((x) => parts.has(x))) return own.id === means.id ? -1 : -0.5;
    const name = keys.join(''), letters = isLatin(name) === isLatin(said) ? apart(name, said) : 1;
    // Words that are left over count too: "Egg" fits only the start of "eggy cabernet zoo".
    return Math.min(letters, ...heard.map((_, i) => { const m = misheard(raw, heard.slice(i, i + raw.length + 3), !i); return m ? m.off + 0.4 * (1 - weight(heard.slice(i, i + m.words)) / size) : 1; }));
  }));
}

/** One letter wrong in a short word is often another word ("skirt", "shirt"), so then it must also sound the same. */
const nearly = (a, b) => a.length >= 5 && b.length >= 5 && oneEditApart(a, b) && (Math.min(a.length, b.length) >= 8 || soundsApart([a], [b]) < Infinity);

function matchProduct(tokens, i, names, fuzzy) {
  for (const { product, keys } of names) {
    if (i + keys.length > tokens.length) continue;
    const ok = keys.every((k, n) => {
      const t = wordKey(tokens[i + n]);
      if (t === k || (/^\d+$/.test(k) && numberWord(t)?.value === Number(k))) return true; // "seven up" is 7up
      return fuzzy && nearly(t, k);
    });
    if (ok) return { product, length: keys.length };
  }
  return null;
}

/** The other names of what is sold, in the letters that were heard, so that they too may be a little misheard: "শিঙ্গা রা" is সিঙ্গারা. */
function kin(products, bangla) {
  const sold = new Map(); // two products that are the same kind of thing, such as Singara and Samucha, keep to their own names
  for (const p of products) for (const id of new Set([p.name, ...(p.aliases ?? [])].map((n) => readName(n).means.id))) sold.set(id, (sold.get(id) ?? 0) + 1);
  return products.flatMap((p) => [p.name, ...(p.aliases ?? [])].filter((n) => sold.get(readName(n).means.id) === 1).flatMap((n) => otherNames(n).filter((w) => isLatin(w) !== bangla).slice(0, 8).map((w) => ({ product: p, kin: true, ...readName(w) }))));
}
/** Another word for something on the menu: "ডিম" is the Egg. Only when a single product is meant. */
function matchMeaning(tokens, i, names) {
  if (KEYWORDS.has(tokens[i])) return null;
  for (let n = Math.min(4, tokens.length - i); n > 0; n--) {
    const said = tokens.slice(i, i + n);
    if (said.some((t) => isNumber(t) || (KEYWORDS.has(t) && KEYWORDS.get(t) !== 'container'))) continue;
    const { id, known } = meaning(said.map(wordKey));
    const fits = known ? new Set(names.filter((x) => x.means.id === id).map((x) => x.product)) : [];
    if (fits.size === 1) return { product: [...fits][0], length: n };
  }
  return null;
}
const isThing = (words) => !!thing(tokenize(words).map(wordKey).join(''));
/** Not on the menu, and not a thing people sell, but it sounds just like one: "age" is "egg". */
function likelyThing(words) {
  const raw = tokenize(words), keys = raw.map(wordKey);
  if (!raw.length || raw.length > 2 || meaning(keys).known || raw.some((w) => isCommon(w))) return null;
  const fits = GOODS.map((line) => line.find((w) => { const t = tokenize(w); return isLatin(t[0]) === isLatin(raw[0]) && t.length === raw.length && Math.min(soundsApart(raw, t), soundsApart(keys, t.map(wordKey))) === 0; })).filter(Boolean);
  return fits.length === 1 ? fits[0] : null;
}

/**
 * Same sounds, whatever the script: "শার্ট" is "Shirt", "ঝাল মুড়ি" is "Jhalmuri", "tshirt" is "টি-শার্ট".
 * Used only when one product fits better than every other. inStep: word for word, so "থ্রি পিস" is not read as the number three.
 */
function matchSound(tokens, i, names, { spoken = false, inStep = false } = {}) {
  const fits = [];
  for (const { product, keys, raw, kin: another } of names) {
    for (let n = inStep ? keys.length : 1; n <= (inStep ? keys.length : Math.min(3, keys.length + 1)); n++) {
      const said = tokens.slice(i, i + n);
      if (said.length < n || (n !== keys.length && said.some((w) => isCommon(w)))) continue;
      if (!spoken && (n !== keys.length || keys.some((k, x) => isLatin(k) === isLatin(said[x])))) continue;
      const number = raw.map((k, x) => /^\d+$/.test(k) && numberWord(said[x] ?? '')?.value === Number(k));
      const heard = said.filter((_, x) => !number[x]), saved = raw.filter((_, x) => !number[x]);
      if (!heard.length || !saved.length) continue;
      const agreed = 2 * (raw.length - saved.length);
      const apart = (h, s) => Math.min(...[h, h.map(wordKey)].flatMap((x) => [s, s.map(wordKey)].map((y) => soundsApart(x, y, agreed))));
      // Word for word when there are as many, so that "two shirts" is not "T-shirts"; otherwise as one long word.
      const off = n !== keys.length ? apart(heard, saved) : heard.reduce((sum, w, x) => {
        const a = numberWord(w), b = numberWord(saved[x]);
        return sum + (a && a.value !== b?.value ? Infinity : apart([w], [saved[x]]));
      }, 0);
      if (another && off > 0 && sound(raw.join('')).length < 3) continue; // "তাল" is no "টাওয়েল": short names must sound the same
      if (off < Infinity && !(off > 0 && clash(said.map(wordKey), keys))) fits.push({ product, length: n, off });
    }
  }
  const longest = Math.max(...fits.map((f) => f.length)), top = fits.filter((f) => f.length === longest).sort((a, b) => a.off - b.off);
  return top.length && top.every((f) => f.product === top[0].product || f.off > top[0].off) ? top[0] : null;
}

/** "রহিম" and "Rahim" are one customer: returns the saved spelling when exactly one name sounds the same. */
export function sameCustomer(name, known) {
  const words = tokenize(name);
  const alike = known.filter((k) => {
    const w = tokenize(k);
    return w.length === words.length && w.every((x, i) => isLatin(x) !== isLatin(words[i]) && sound(x).length >= 2 && sound(x) === sound(words[i]));
  });
  return alike.length === 1 ? alike[0] : name;
}

function editsBetween(a, b) {
  let row = Array.from({ length: b.length + 1 }, (_, i) => i);
  for (let i = 1; i <= a.length; i++) {
    const next = [i];
    for (let j = 1; j <= b.length; j++) next[j] = Math.min(row[j] + 1, next[j - 1] + 1, row[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
    row = next;
  }
  return row[b.length];
}
const isNumber = (t) => /^\d/.test(t) || !!numberWord(t);

/** Words that may turn up inside a misheard name: "hi", "ও", "and", "টা". Everything else that has a meaning ends it. */
const SOFT = new Set(['sep', 'skip', 'to', 'for', 'ko', 'ke', 'count', 'container', 'free', 'fix', undefined]);
/** Words that say what a thing is like, not what it is: "এগি গরম বন্দ্যোত" may still be Eggy Garbanzo. */
const LIKE_WHAT = new Set(['cold', 'hot', 'small', 'large', 'red', 'black', 'white', 'blue']);
/** How far a name may be from what was heard. Short names sound like too many other things. */
const furthest = (size) => (size < 3 ? 0 : size < 4.2 ? 0.13 : size < 5.2 ? 0.2 : 0.28);
/** "chicken grill" shares a word with "Chicken Roll", so its other word has to agree by itself. */
function eachAgrees(parts) {
  const all = parts.reduce((s, [size]) => s + size, 0), good = parts.reduce((s, [size, off]) => s + (off <= 0.36 ? size : 0), 0);
  return good >= all * 0.66 || Math.max(...parts.map(([, off]) => off)) <= (parts.some(([, off]) => off < 0.05) ? 0.36 : 0.55);
}

const heardAs = remember((key) => { const [name, said, stuck] = key.split('\n'); return misheard(name.split(' '), said.split(' '), !!stuck); }); // while someone speaks, the same words come again and again

/**
 * Speech only: "Ek hi ghar banjo", "iggy garb and so" and "এগ্রিকার বন্ধু" are this stall's "Eggy Garbanzo".
 * Compares the sounds of whole names, ignoring where the spaces fell. The best fit in the sentence comes first, and only when no other product is nearly as close.
 * Gives the names found by the word they start at: { product, length, off, count }.
 */
function misheardNames(tokens, names, menu) {
  const found = new Map(), all = [], number = tokens.map((t) => isNumber(t)), whole = new Set(); // whole: words that are the name of a product by themselves
  const ends = tokens.map((t) => /^[^\p{L}]/u.test(t) || !SOFT.has(KEYWORDS.get(t))), real = tokens.map((t) => { const line = thingOf(wordKey(t)); return line && !LIKE_WHAT.has(line[0]) ? line : null; });
  tokens.forEach((_, i) => { for (let n = matchProduct(tokens, i, menu, false)?.length ?? 0; n--;) whole.add(i + n); });
  const strange = (i) => i >= 0 && i < tokens.length && !ends[i] && !number[i] && !KEYWORDS.has(tokens[i]) && !whole.has(i);
  /** How much was said right beside it that belongs to nothing else. */
  const beside = (i, by) => { let size = 0; for (; strange(i); i += by) size += weight([tokens[i]]); return size; };
  if (!tokens.some((t, i) => strange(i) && !real[i]) && !tokens.some((t, i) => strange(i) && strange(i + 1))) return found;
  for (let from = 0; from < tokens.length; from++) {
    if (ends[from]) continue;
    let to = from; while (to < tokens.length && !ends[to]) to++;
    const least = leastOff(tokens.slice(from, to));
    for (const { product, raw, keys, limit = 1 } of names) {
      const size = weight(raw), most = Math.min(limit, furthest(size) && (size < 5.2 ? furthest(size) + 0.07 : furthest(size)));
      if (!most || raw.some((w) => /^\d/.test(w)) || least(raw, size) > most) continue;
      for (let i = from; i < to; i++) {
        const ek = /^(ek|এক)$/u.test(tokens[i]) && (number[i - 1] || (!!SOUNDS_LIKE[tokens[i - 1]] && (i === 1 || ends[i - 2])));
        if (number[i] && !number[i - 1] && !ek) continue; // "one": a count, but in "1 ek hi ghar banjo" and "for ek hi carbon" the "ek" is part of the name
        const until = Math.min(to, i + raw.length + 3), count = number.indexOf(true, i + 1);
        const fit = (x) => { const m = heardAs(`${raw.join(' ')}\n${tokens.slice(i, x).join(' ')}\n${strange(i) && !number[i - 1] ? 1 : ''}`); return m && m.off <= most && eachAgrees(m.parts) ? m : null; };
        // A number after it is its price or the next count, unless the name fits much better with it: "কাশ্মীরি ষোল" is a shawl, not sixteen.
        const short = fit(count > 0 && count < until ? count : until), long = count > 0 && count < until ? fit(until) : null;
        const m = long && (!short || long.off < short.off - 0.08) ? long : short;
        const alone = m && m.off > furthest(size) ? number[i - 1] && !tokens.slice(i, i + m.words).some((t) => thingOf(wordKey(t))) && !strange(i + m.words) && (i + m.words >= tokens.length || number[i + m.words] || ends[i + m.words]) : true;
        if (!alone) continue; // a little further off only counts where nothing but an item can stand: "একটা লুন্ডি ৪০০ টাকা"
        if (!m) continue;
        // "chicken garbanzo": one word of the name is missing, and another word stands in its place.
        const missing = m.parts.map(([, off]) => off > 0.7);
        if ((missing[0] && (whole.has(i - 1) || strange(i - 1))) || (missing.at(-1) && strange(i + m.words))) continue;
        const inside = Array.from({ length: m.words }, (_, k) => i + k);
        if (!inside.some((x) => strange(x))) continue;
        // A word with a meaning of its own was hardly misheard: "chicken garbanzo" is something else.
        const other = inside.some((x) => (number[x] && !(ek && x === i)) || (real[x] && !keys.some((k) => thingOf(k) === real[x]) && !raw.some((w) => (heardAs(`${w}\n${tokens[x]}\n`)?.off ?? 1) <= 0.2)) || (whole.has(x) && !keys.includes(wordKey(tokens[x]))));
        const own = weight(tokens.slice(i, i + m.words)), left = beside(i - 1, -1) + beside(i + m.words, 1), off = m.off + (0.15 * left) / (left + own);
        if (off <= (other ? 0.12 : most)) all.push({ product, at: i, length: m.words, off, count: m.count });
      }
    }
    from = to;
  }
  all.sort((a, b) => a.off - b.off);
  const across = (a, b) => a.at < b.at + b.length && b.at < a.at + a.length;
  for (const m of all) {
    if ([...found.values()].some((x) => across(x, m))) continue;
    if (all.some((x) => x.product !== m.product && across(x, m) && x.off - m.off < 0.04)) continue;
    found.set(m.at, m);
  }
  return found;
}

/** Speech only: "one eggy" is enough when a single product has that word and nothing else was said with it. */
function matchPart(tokens, i, names, last) {
  const t = wordKey(tokens[i]), next = tokens[i + 1];
  if (t.length < 4 || (next && !isNumber(next) && !KEYWORDS.has(next)) || (thingOf(t) && !names.some(({ keys }) => keys.includes(t)))) return null;
  const counted = last?.type === 'num';
  if (!counted && (['word', 'to', 'for', 'took', 'prod'].includes(last?.type) || ['ko', 'ke', 'credit', 'took', 'paid'].includes(KEYWORDS.get(next)))) return null;
  const fits = new Set(names.filter(({ keys }) => keys.length > 1 && keys.some((k) => k === t || nearly(k, t))).map((n) => n.product));
  return fits.size === 1 ? { product: [...fits][0], length: 1 } : null;
}

/** After a count and before a price or the end, "sorry" is the thing being sold, not a slip of the tongue. */
function isSaree(t, last, tokens, i, spoken) {
  if (!spoken || !/^(sorry|sorr?ie?s|সরি)$/u.test(t) || !(last?.type === 'num' || last?.type === 'count')) return false;
  const next = tokens[i + 1], n = next && readNumber(tokens, i + 1);
  return !next || ['sep', 'each', 'at', 'for', 'credit', 'total'].includes(KEYWORDS.get(next)) || (n && n.value >= 20 && !n.count);
}

/** Counts that are written as another word when they come right before an item: "to eggs", "for shirts". */
const SOUNDS_LIKE = { to: 2, too: 2, tu: 2, for: 4, fore: 4, tree: 3, free: 3, won: 1, ate: 8, tan: 10, sex: 6, sick: 6 };
/** "Taka" after a number, as phones write it: "300 talka", "300 tucker", "৩০০ ঢাকা". Gives how many words it took. */
function takaLength(tokens, i) {
  const [a, b = ''] = tokens.slice(i, i + 2);
  if (/^(tower|tou?ga|tacker|talker|tarka|taco)$/.test(a) && numberWord(tokens[i - 1] ?? '')?.value >= 10 && (!b || !/^\p{L}/u.test(b) || isNumber(b) || KEYWORDS.has(b))) return 1; // "four hundred tower"
  if (/^(t[ao][lrnkh]?k+(a|ah|ar|er|as|o|os)?|tacc?(a|o|os|as)|tuck(er|a)|th?ak+a|dhaka|show?talka|ঢাকা|থাকা|টাক|টালকা|তাকা|টোকা)$/u.test(a)) return 1;
  return /^(ta|tar|tal|tall|tah|টা|টার|টাল|তা|টো)$/u.test(a) && /^(ka|kar|car|cur|ker|ca|কা|কার)$/u.test(b) ? 2 : 0;
}

const SHO = /^(শো|শ|শত|সো|ছ|ছো)$/u;
/** What an amount of money can be, to compare a misheard one with. */
const AMOUNTS = 'দশ বিশ ত্রিশ চল্লিশ পঞ্চাশ ষাট সত্তর আশি নব্বই পঁচিশ একশ দেড়শ দুইশ আড়াইশ তিনশ চারশ পাঁচশ ছয়শ সাতশ আটশ নয়শ'.normalize('NFC').split(' ');
/** The first part of "তিনশো", "চারশো", "দেড়শো" at the end of another word. */
const STUCK_FEW = [['টিন|তিন|টিং|চিন', 'তিন'], ['চার|চাল', 'চার'], ['পাঁচ|পাচ', 'পাঁচ'], ['সাত|শাত', 'সাত'], ['ডের|দেড়|দের', 'দেড়'], ['দুই|ডুই', 'দুই']].map(([k, w]) => [new RegExp(`^(.{3,}?)(?:${k.normalize('NFC')})$`, 'u'), w.normalize('NFC')]);
const COUNTS = 'একটা দুইটা তিনটা চারটা পাঁচটা ছয়টা সাতটা আটটা নয়টা দশটা'.normalize('NFC').split(' '), FEW = 'এক দুই তিন চার পাঁচ ছয় সাত আট নয় দেড় আড়াই'.normalize('NFC').split(' ');
const ONES = 'ওয়ান টু থ্রি ফোর ফাইভ সিক্স সেভেন এইট নাইন'.normalize('NFC').split(' '), HUNDRED = 'হান্ড্রেড';
const TENS = 'টেন ইলেভেন টুয়েলভ থার্টিন ফোরটিন ফিফটিন সিক্সটিন সেভেনটিন এইটিন নাইনটিন টোয়েন্টি থার্টি ফোর্টি ফিফটি সিক্সটি সেভেন্টি এইটটি নাইন্টি'.normalize('NFC').split(' ');
const MISHEARD_ONES = { for: 'four', fore: 'four', to: 'two', too: 'two', free: 'three', tree: 'three' };
/** The one of these words that sounds nearest to it, if any is near enough. */
const nearest = (word, list, most) => list.map((w) => [w, heardAs(`${w}\n${word}\n`)?.off ?? 1]).filter(([, off]) => off <= most).sort((a, b) => a[1] - b[1])[0]?.[0];
/**
 * English numbers in Bangla letters, as they are misheard: "ফোল হান্ডরের টাকা" is four hundred taka.
 * "ফর ১০০ টাকা" is four hundred too, or perhaps "for 100": it becomes "400~100", and the usual price of the item decides between them.
 */
function englishNumbers(tokens, known, own) {
  const bangla = (t) => /^[\u0980-\u09ff]/.test(t ?? ''), out = [];
  const words = tokens.flatMap((t) => {
    if (!bangla(t) || known(t) || !/হ[ািঅ]?[ন্]*[নডদ]/u.test(t)) return [t];
    const stuck = /^(..+?)(হ[া]?ন.*[ডদ].*)$/u.exec(t);
    if (stuck && nearest(stuck[2], [HUNDRED], 0.25)) return [stuck[1], HUNDRED];
    return nearest(t, [HUNDRED], 0.25) ? [HUNDRED] : [t];
  });
  for (let i = 0; i < words.length; i++) {
    const t = words[i], next = words[i + 1] ?? '', last = out.at(-1) ?? '', then = words[i + 2];
    if (/^(লাখ|লাজ|লাচ|lakh)$/u.test(t) && (own.has('large') || own.has('লার্জ')) && next && !isNumber(next)) { out.push(own.has('large') ? 'large' : 'লার্জ'); continue; } // "১ লাখ পিজা" is one large pizza
    if (next === 'hundred' && MISHEARD_ONES[t]) { out.push(MISHEARD_ONES[t]); continue; }
    if (/^(অন|ওন|অয়ান)$/u.test(t) && (!last || /^[^\p{L}\d]/u.test(last) || KEYWORDS.get(last) === 'money') && next && !isNumber(next)) { out.push(ONES[0]); continue; }
    if (!bangla(t)) { out.push(t); continue; }
    if (last === HUNDRED && !isNumber(t) && next && (nearest(t, ['অ্যান্ড'], 0.3) || (t === 'আর' && TENS.includes(next)))) continue; // "ওয়ান হান্ড্রেড অ্যান্ড ফিফটি"
    // By ear only as the price of something that was just said: in "একটা ফল ১০০ টাকা" and "একটা ফোন ১০০ টাকা" it is the item itself.
    const item = (w) => /^\p{L}/u.test(w) && !isNumber(w) && !KEYWORDS.has(w), priced = item(last), said = priced || (next === HUNDRED && !isNumber(last) && out.some(item));
    const one = ONES.includes(t) ? t : !said || own.has(t) ? null : t === 'ফর' || (t === 'ফোন' && next === HUNDRED) ? ONES[3] : t === 'ফ্রি' ? ONES[2] : known(t) ? null : nearest(t, ONES, 0.3);
    if (one && next === HUNDRED) { out.push(one); continue; }
    // "ফর ১০০", "ফর ৫০": four hundred, four fifty. An amount comes at the end or before "taka". "চিকেন টু ১০০ টাকা" may be two of them.
    if (one && priced && one !== ONES[0] && (one === ONES[3] || out.some((w) => isNumber(w))) && /^(1\d0|[2-9]0)$/.test(next) && (!then || /^[^\p{L}\d]/u.test(then) || ['money', 'each', 'credit', 'total'].includes(KEYWORDS.get(then)))) {
      out.push(`${(ONES.indexOf(one) + 1) * 100 + (Number(next) % 100)}~${next}`); i++; continue;
    }
    const ten = !known(t) && (last === HUNDRED || (ONES.includes(last) && KEYWORDS.get(next) === 'money')) ? nearest(t, TENS, 0.16) : null;
    out.push(ten ?? t);
  }
  return out;
}

/** "ডু ইটা", "টিনটা", "এক শোর": numbers spelled by ear become the number. Real words are left alone. */
function spelledByEar(tokens, products) {
  const own = new Set(productNames(products).flatMap((n) => [...n.keys, ...n.raw])), known = (t) => !t || isCommon(t) || thingOf(wordKey(t)) || own.has(t) || own.has(wordKey(t));
  const out = [], item = (w) => !!w && /^\p{L}/u.test(w) && !isNumber(w) && !KEYWORDS.has(w);
  const words = [...new Set(productNames(products).flatMap((n) => n.raw))], mine = (t, most) => words.some((w) => (heardAs(`${w}\n${t}\n`)?.off ?? 1) <= most); // "কাশ্মীরি শোল": the shawl, not ষোল
  tokens = englishNumbers(tokens, known, own);
  for (let i = 0; i < tokens.length; i++) {
    let t = tokens[i];
    const next = tokens[i + 1], bangla = /^[\u0980-\u09ff]/.test(t), last = numberWord(out.at(-1) ?? '');
    if (bangla && !own.has(t) && (!out.length || /^[^\p{L}\d]/u.test(out.at(-1)) || KEYWORDS.get(out.at(-1)) === 'money')) { // "এক তাল", "ডু ইটাল", "এগটা": the count before an item
      const two = next && !known(next) && item(tokens[i + 2]) && (isNumber(t) || !known(t)) && t.length < 4 && next.length < 5 ? nearest(t + next, COUNTS, 0.14) : null;
      const one = !two && item(next) && (!known(t) || t === 'এগটা') ? nearest(t, COUNTS, 0.14) : null;
      if (two || one) { out.push(two ?? one); if (two) i++; continue; }
    }
    if (/^(ডু|দু|ডুই)$/u.test(t) && /^(এ|ই|এই)$/u.test(next ?? '') && /^(শো|শ|হাজার)$/u.test(tokens[i + 2] ?? '')) { out.push('দুই'); i++; continue; } // "ডু এ হাজার" is two thousand
    if (/^(আই|রাই)$/u.test(t) && SHO.test(next ?? '') && !own.has(t)) { out.push('আড়াইশ'.normalize('NFC')); i++; continue; } // "আই শো"
    // Right before "টাকা", after an item, only an amount makes sense: "ডিম শোপটর টাকা", "ডিম না বই টাকা", "চলিয়ে চাকা".
    const taka = (k) => KEYWORDS.get(tokens[k]) === 'money' || (/^(চাকা|ঢাকা)$/u.test(tokens[k] ?? '') && k === tokens.length - 1 && !own.has(tokens[k]));
    if (bangla && !isNumber(t) && !own.has(t) && out.some(item) && !isNumber(out.at(-1))) {
      const whole = next && !own.has(next) && !isNumber(next) && taka(i + 2) ? nearest(t + next, AMOUNTS, 0.1) : null, one = !whole && !known(t) && taka(i + 1) && !numberByEar(t) ? nearest(t, AMOUNTS, 0.3) : null;
      if (whole || one) { out.push(whole ?? one, 'টাকা'); i += whole ? 2 : 1; continue; }
    }
    // "ফালুডাটিন শো টাকা": the তিন of three hundred is stuck to the item.
    const stuckTo = bangla && SHO.test(next ?? '') && (next !== 'ছ' || KEYWORDS.get(tokens[i + 2]) === 'money') && !known(t) && !mine(t, 0.05) && STUCK_FEW.map(([re, w]) => [re.exec(t)?.[1], w]).find(([rest]) => rest);
    if (stuckTo) { out.push(stuckTo[0], `${stuckTo[1]}শ`); i++; continue; }
    const few = bangla && SHO.test(next ?? '') && next !== 'ছ' && !numberWord(t) && !KEYWORDS.has(t) && !own.has(t) && !thingOf(t) ? nearest(t, FEW, 0.23) : null; // "চিন শো", "টিং শো"
    if (few) { out.push(`${few}শ`); i++; continue; }
    const also = bangla && !own.has(t) ? t.match(/^(.+(?:টা|টি))[ওই]$/u) : null; // "একটাই", "তিনটাও"
    if (also && (numberWord(also[1]) || numberByEar(also[1]))) t = also[1];
    // "এক শোপন চাষ": the "শো" of the hundred is stuck to the next word.
    const stuck = bangla && last && !last.count && ['unit', 'hundreds'].includes(last.kind) && last.value < 20 && !known(t) ? t.match(/^শো([\u0995-\u09b9].+)$/u) : null;
    if (stuck && (numberWord(stuck[1]) ?? numberByEar(stuck[1]) ?? (next && numberByEar(stuck[1] + next)))) { out.push('শো'); tokens.splice(i, 1, stuck[1]); i--; continue; }
    if (bangla && last && !last.count && /^(টার|টাল)$/u.test(t) && next && !takaLength(tokens, i)) { out.push('টা'); continue; }
    // Before "টাকা" it is an amount, even if it also is something people sell: "শাট টাকা" is 60 taka.
    const amount = bangla && !own.has(t) && !numberWord(t) && KEYWORDS.get(t) === undefined && KEYWORDS.get(next) === 'money' ? numberByEar(t) : null;
    if (amount) { out.push(String(amount.value)); continue; }
    if (bangla && !own.has(t) && !numberWord(t) && KEYWORDS.get(t) === undefined && last && ['scale', 'hundreds'].includes(last.kind)) { // "একশো বীজ টাকা", "চারশো পন চাষ টাকা"
      const one = KEYWORDS.get(next) === 'money' ? numberNear(t) : null, two = !one && next && KEYWORDS.get(tokens[i + 2]) === 'money' && !numberWord(next) ? numberNear(t + next) : null;
      if (one || two) { out.push(String(one ?? two)); if (two) i++; continue; }
    }
    // The last word of a sale: "পাখি" (bird) is "বাকি", unless birds are sold here.
    if (!next && i > 1 && !own.has(t) && /^(ই?পাখি|পাকি|বাঁকি|বাকিই)$/u.test(t)) { out.push('বাকি'); continue; }
    if (bangla && last && ['unit', 'hundreds'].includes(last.kind) && !last.count && /^(শোর|শোল|শোট|সো|সোর|ষো)$/u.test(t)) { out.push('শো'); continue; }
    if (bangla && !known(t) && !(out.length && mine(t, 0.05))) {
      const two = next && !known(next) ? numberByEar(t + next) : null, one = two ? null : numberByEar(t);
      // By itself it must be followed by something that is counted or paid.
      if (two || (one && (one.count || !next || isCommon(next) || thingOf(wordKey(next)) || own.has(wordKey(next))))) { out.push(String((two ?? one).value)); if ((two ?? one).count) out.push('টা'); if (two) i++; continue; }
    }
    out.push(t);
  }
  return out;
}

/** "কবির নিছে", "জনি ভাই", "রহিমকে", "to Rahim", "কবির দুইটা সমুচা বাকি": a person, even if some item sounds a little like the name. */
function isSomeone(tokens, i, { length, off }, before) {
  if (before?.type === 'num' || off < 0.02) return false;
  const owes = (t) => ['ko', 'ke', 'credit', 'took', 'paid'].includes(KEYWORDS.get(t)), next = i + length, then = tokens[next];
  if (TITLES.has(then) || owes(then) || ['to', 'for'].includes(before?.type) || /^(.{2,}কে|.{3,}রে)$/u.test(tokens[next - 1])) return true;
  const count = then && readNumber(tokens, next), item = count && tokens[count.next];
  return !!item && !KEYWORDS.has(item) && !isNumber(item) && tokens.slice(count.next).some(owes);
}

function toElements(tokens, products, spoken) {
  const names = productNames(products), taught = learnedNames(products);
  const wide = spoken ? [...names, ...kin(products, tokens.some((t) => /^[\u0980-\u09ff]/.test(t)))] : names;
  const spans = spoken ? misheardNames(tokens, [...wide, ...taught.map((n) => ({ ...n, limit: 0.2 }))], names) : new Map();
  /** Learned words count only when they stand alone, as they did when they were corrected. */
  const matchTaught = (at) => {
    const m = matchProduct(tokens, at, taught, false), next = m && tokens[at + m.length];
    return m && out.at(-1)?.type !== 'word' && (!next || isNumber(next) || KEYWORDS.has(next) || matchProduct(tokens, at + m.length, names, false)) ? m : null;
  };
  const out = [];
  let i = 0;
  while (i < tokens.length) {
    const t = tokens[i];
    if (t.includes('~')) { const [value, or] = t.split('~').map(Number); out.push({ type: 'num', value, or: { value: or, mark: 'total' } }); i++; continue; }
    const exact = matchProduct(tokens, i, names, false);
    const same = (product) => spoken && out.at(-1)?.type === 'prod' && out.at(-1).product === product; // "fuchka fuchka": some phones repeat words
    const hear = (m) => {
      if (same(m.product)) { i += m.length; return; } 
      out.push({ type: 'prod', product: m.product, heard: tokens.slice(i, i + m.length).join(' '), off: m.off }); i += m.length;
    };
    if (spoken && !exact) {
      const last = out.at(-1), taka = last?.type === 'num' ? takaLength(tokens, i) : 0;
      if (taka) { out.push({ type: 'money' }); i += taka; continue; }
      const start = !last || last.type === 'sep', count = SOUNDS_LIKE[t];
      if (count && (start || (count === 2 && last.type === 'money')) && (matchProduct(tokens, i + 1, names, false) ?? matchMeaning(tokens, i + 1, names) ?? (start && spans.has(i + 1) && !isSomeone(tokens, i + 1, spans.get(i + 1)) ? spans.get(i + 1) : null))
        && (t !== 'free' || tokens.length - i <= 4)) { out.push({ type: 'num', value: count, count: true }); i++; continue; }
    }
    // "half pant" is something else than half a pant, and "sando genji" is no T-shirt.
    const kind = KEYWORDS.has(t) || (isNumber(t) && !/^(half|হাফ)$/u.test(t)) ? null : [3, 2].map((n) => ({ n, is: i + n <= tokens.length && thing(tokens.slice(i, i + n).map(wordKey).join('')) })).find((x) => x.is);
    if (kind?.n > (exact?.length ?? 0) && !spans.has(i) && !names.some((x) => x.means?.id === kind.is[0])) { out.push({ type: 'word', text: tokens.slice(i, i + kind.n).join(' ') }); i += kind.n; continue; }
    const known = KEYWORDS.has(t) || isNumber(t) ? null : matchTaught(i);
    if (known && known.length > (exact?.length ?? 0)) { hear(known); continue; }
    const whole = !exact || exact.length === 1 ? matchSound(tokens, i, wide.filter((n) => n.keys.length > 1), { spoken, inStep: true }) : null;
    if (whole) { hear(whole); continue; } // before "থ্রি" and "টি" are taken as a number and a counting word
    // "Egg" is sold too, but "egg garbanzo" is much closer to "Eggy Garbanzo".
    const span = spans.get(i);
    if (span && span.length > (exact?.length ?? 0) && !isSomeone(tokens, i, span, out.at(-1))) {
      if (span.count && out.at(-1)?.type !== 'num') out.push({ type: 'num', value: span.count, count: true });
      hear(span); continue;
    }
    if (exact) {
      // "four eggy garban tea" is four Eggy Garbanzo: the end of a name that was cut short, not a tea without a count.
      const cut = spoken && exact.length === 1 && t.length <= 4 && out.at(-1)?.type === 'prod' && out.at(-1).heard && out.at(-1).product !== exact.product ? out.at(-1) : null;
      const off = cut ? howFar(cut.heard)(cut.product) : 0;
      if (cut && off >= 0.1 && howFar(`${cut.heard} ${t}`)(cut.product) <= off + 0.1) { cut.heard += ` ${t}`; i++; continue; }
      if (!same(exact.product)) out.push({ type: 'prod', product: exact.product, text: tokens.slice(i, i + exact.length).join(' ') });
      i += exact.length;
      continue;
    }
    const other = isNumber(t) ? null : matchMeaning(tokens, i, names);
    if (other) { hear(other); continue; }
    // Keywords win over number words so that "ar" or "ta" keep their meaning.
    const last = out.at(-1), keyword = isSaree(t, last, tokens, i, spoken) ? null : KEYWORDS.get(t);
    if (keyword === null) { // "one saree 1500" is often written "one sorry 1500"
      const sold = new Set(names.filter((n) => n.keys.length === 1 && /^s[aho]+r+[iey]+$|^শা[ড়র]/u.test(n.raw[0].normalize('NFC'))).map((n) => n.product));
      if (sold.size === 1) hear({ product: [...sold][0], length: 1 }); else { out.push({ type: 'word', text: t }); i++; }
      continue;
    }
    if (PACK[keyword]) {
      const size = PACK[keyword], again = out.some((e) => e.pack);
      const alone = !tokens[i + 1] || isCommon(tokens[i + 1]); // "two dozen eggs 130 dozen", but not "two dozen bananas"
      if (last?.type === 'at') Object.assign(last, { type: 'each', size });
      else if (last?.type === 'money' || (again && alone && last?.type === 'num' && size > 1)) out.push({ type: 'each', size }); // "130 per dozen"
      // "two shirts 1500 a dozen caps": the 1500 is the price of the shirts.
      else if (last?.type === 'num' && !(size > 1 && last.value >= 50 && !last.count && out.at(-2)?.type === 'prod')) { last.value = Math.round(last.value * size * 1000) / 1000; last.count = true; last.pack = size; }
      else out.push({ type: 'num', value: size, count: true, pack: size }); // "a dozen"
      i++;
      continue;
    }
    if (keyword === 'every') { out.push({ type: 'at' }); i += numberWord(tokens[i + 1] ?? '')?.value === 1 ? 2 : 1; continue; } // "har ek"
    if (['কাছে', 'নামে', 'খাতায়'.normalize('NFC')].includes(t) && last?.type === 'word') { out.push({ type: 'ko' }); i++; continue; } // "রহিমের কাছে"
    if (keyword === 'money') { out.push({ type: 'money', of: /র$/u.test(t) }); i++; continue; }
    if (TITLES.has(t) && last?.type !== 'word' && !['took', 'paid', 'credit', 'ko', 'ke'].includes(KEYWORDS.get(tokens[i + 1])) && !(last?.type === 'sep' && !tokens[i + 1])) {
      const named = tokens.slice(i + 1).some((w) => ['took', 'credit'].includes(KEYWORDS.get(w))) && KEYWORDS.get(tokens[i + 1]) === undefined && isNumber(tokens[i + 1] ?? '') && !CALLS.has(t);
      if (named) out.push({ type: 'word', text: t }); // "খালা দুইটা সিঙ্গারা নিছে"
      i++; continue;
    }
    if (keyword === 'ke') { if (last?.type === 'word') out.push({ type: 'ko' }); i++; continue; }
    if (keyword === 'container') { out.push({ type: 'container', text: t, taught: matchTaught(i)?.product }); i++; continue; }
    if (keyword === 'count' && last?.type === 'money') { out.push({ type: 'each' }); i++; continue; } // "65 taka kg"
    if (keyword) {
      if (keyword !== 'skip') out.push({ type: keyword });
      i++;
      continue;
    }
    // A "three piece" is a dress, and "Das" at the start is a surname.
    if (/^(থ্রি|three)$/u.test(t) && /^(পিস|piece)$/u.test(tokens[i + 1] ?? '') && last?.type !== 'prod' && (last?.type === 'num' || isNumber(tokens[i + 2] ?? ''))) { out.push({ type: 'word', text: `${t} ${tokens[i + 1]}` }); i += 2; continue; }
    if (t === 'das' && !i && tokens[1] && !isCommon(tokens[1]) && !matchProduct(tokens, 1, names, true)) { out.push({ type: 'word', text: t }); i++; continue; }
    const n = readNumber(tokens, i);
    if (n) {
      // "egg rolls six fifty each": 6 at 50, unless 650 is nearer to what an egg roll costs.
      const ones = numberWord(t), rest = n.next > i + 1 ? readNumber(tokens, i + 1) : null, own = last?.type === 'prod' ? last.product?.price : null;
      if (own && ones?.value < 20 && rest?.next === n.next && rest.value >= 20 && rest.value < 100 && n.value === ones.value * 100 + rest.value && !['num', 'count'].includes(out.at(-2)?.type)
        && Math.abs(Math.log(rest.value / own)) < Math.abs(Math.log(n.value / own))) {
        out.push({ type: 'num', value: ones.value, count: true }, { type: 'num', value: rest.value });
        i = n.next;
        continue;
      }
      // "one pant seven hundred two scarves": the pant is 700 and the two belongs to the scarves.
      const after = tokens[n.next], lastWord = numberWord(tokens[n.next - 1]), usual = last?.type === 'prod' ? last.product?.price : null;
      const few = lastWord?.digits ? (n.next - i > 1 ? lastWord.value : n.value % (n.value > 100 ? 100 : 10)) : lastWord?.kind === 'unit' ? lastWord.value : 0; // "দেড়শ একটা" is 150 and 1
      const priced = n.value > 100 || few % 5 > 0 && last?.type === 'prod' && !!(matchProduct(tokens, n.next, names, false) ?? matchMeaning(tokens, n.next, names)) || (usual && Math.abs(n.value - few - usual * out.at(-2)?.value) <= usual * out.at(-2)?.value * 0.15); // "roll eighty two samucha"
      if (n.value - few >= 20 && priced && few >= 1 && few < 20 && ((['prod', 'word'].includes(last?.type) && ['num', 'sep', 'money', 'each', undefined].includes(out.slice(0, -1).reverse().find((e) => !['count', 'container'].includes(e.type))?.type)) || (last?.count && out.at(-2)?.type === 'prod'))
        && after && !isNumber(after) && (!KEYWORDS.has(after) || ['count', 'container', 'dozen', 'hali'].includes(KEYWORDS.get(after)))
        && (n.next - i > 1 || (spoken && lastWord.digits))) {
        out.push({ type: 'num', value: n.value - few }, { type: 'num', value: few, count: n.count });
        i = n.next;
        continue;
      }
      // "two two shirts": some phones repeat words
      if (!(spoken && last?.type === 'num' && last.value === n.value && out.at(-2)?.type !== 'prod' && !last.pack)) out.push({ type: 'num', value: n.value, count: n.count });
      i = n.next;
      continue;
    }
    const near = numberWord(t) ? null : matchProduct(tokens, i, names, true);
    if (near && !clash(tokens.slice(i, i + near.length).map(wordKey), names.find((n) => n.product === near.product && n.keys.length === near.length)?.keys ?? [])) {
      out.push({ type: 'prod', product: near.product, heard: tokens.slice(i, i + near.length).join(' ') });
      i += near.length;
      continue;
    }
    const alike = matchSound(tokens, i, wide, { spoken }), then = tokens[i + (alike?.length ?? 0)];
    // "জনি ভাই", "কবির নিছে": a person, even if some item sounds a little like the name.
    const someone = alike && last?.type !== 'num' && (TITLES.has(then) || (alike.off > 0 && ['ko', 'ke', 'credit', 'took', 'paid'].includes(KEYWORDS.get(then))));
    if (alike && !someone) { hear(alike); continue; }
    const close = spoken && matchPart(tokens, i, names, last);
    if (close) { hear(close); continue; }
    const person = t.match(/^(?:(.{2,})কে|(.{3,})রে)$/u); // "রহিমকে", "রহিমরে" = to Rahim
    const prev = out.at(-1);
    if (person) {
      const name = person[1] ?? person[2];
      if (prev?.type === 'word') prev.text += ` ${name}`; else out.push({ type: 'word', text: name });
      out.push({ type: 'ko' }); i++; continue;
    }
    if (prev?.type === 'word') prev.text += ` ${t}`;
    else out.push({ type: 'word', text: t });
    i++;
  }
  return spoken ? corrected(out) : out.filter((e) => e.type !== 'fix');
}

const isNum = (e) => e?.type === 'num';
const lastIndex = (list, test) => { let i = list.length - 1; while (i >= 0 && !test(list[i])) i--; return i; };

/** "500, no, 450" and "one lungi, sorry, one gamcha": keeps what was said last. */
function corrected(E) {
  const unit = (e) => ['count', 'money', 'each', 'container', 'sep'].includes(e?.type), thing = (e) => e?.type === 'prod' || e?.type === 'word';
  for (let i = E.findIndex((e) => e.type === 'fix'); i >= 0; i = E.findIndex((e) => e.type === 'fix')) {
    let end = i, l = i - 1, r;
    while (['fix', 'sep'].includes(E[end + 1]?.type)) end++;
    while (unit(E[l])) l--;
    for (r = end + 2; unit(E[r]); r++);
    const right = E[end + 1], number = isNum(right), newLine = number && E[r]?.type === 'prod' && !E.slice(end + 2, r).some((e) => e.type === 'money');
    const p = lastIndex(E.slice(0, l + 1), thing); // the item before the slip
    let q = p - 1; while (unit(E[q])) q--;
    const led = isNum(E[q]) && p > 0 && !E.slice(q + 1, p).some((e) => e.type === 'money'), start = led ? q : p; // where that item's line began
    const counts = isNum(E[l]) && (E[l].count || E[l + 1]?.type === 'count');
    let from = i;
    if (number && isNum(E[l]) && (!newLine || p < 0 || (counts && led))) from = l; // "500 no 450", "two no three rolls"
    else if (newLine && p >= 0) from = start; // "one lungi sorry one gamcha"
    else if (number && l === p && led) { E.splice(q, p - q, right, ...E.slice(end + 2, r).filter((e) => e.type !== 'sep')); E.splice(E.findIndex((e) => e.type === 'fix'), r - i); continue; } // "two fuchka no three"
    else if (right?.type === 'prod' && p >= 0) from = l === p ? p : led ? i : p; // "two rolls no singara"
    if (E.slice(from, end + 1).some(thing)) E.slip = true;
    E.splice(from, end - from + 1);
  }
  return E;
}
const unmarked = (e) => isNum(e) && !e.count && !e.mark && !e.used;
const capital = (s) => s.charAt(0).toUpperCase() + s.slice(1);

/** "রহিমের বাকি" is Rahim's: the ending is not part of the name. */
const NAMES_IN_ER = /(^|\s)(কাদের|তাহের|নাসের|জাহের|মেহের|শের|\S*বায়ের|\S*বায়ের)$/u;
const who = (name) => capital(NAMES_IN_ER.test(name) ? name : name.replace(/^(..+?)(?:য়ের|য়ের|ের)$/u, '$1'));

function markNumbers(els, result, spoken) {
  // Currency and counting words attach to the number beside them, then disappear.
  let E = els;
  E.forEach((e, i) => {
    if (e.type !== 'container') return;
    const next = E[i + 1], counted = next?.type === 'prod' || (next?.type === 'word' && E[i + 2]?.type !== 'credit');
    // "tea 5 cups" counts the tea, but in "1 shirt 6 cups" the shirt already has its number.
    const before = lastIndex(E.slice(0, i), (x) => x.type === 'prod');
    e.type = isNum(E[i - 1]) && (counted || (before >= 0 && !isNum(E[before - 1]))) ? 'count' : 'word';
    if (e.type === 'word' && e.taught) Object.assign(e, { type: 'prod', product: e.taught, heard: e.text });
    else if (e.type === 'word' && E[i - 1]?.type === 'word') { e.text = `${E[i - 1].text} ${e.text}`; E[i - 1].type = 'gone'; } // "পানির বোতল"
  });
  E = E.filter((e) => e.type !== 'gone');
  E.forEach((e, i) => {
    if (e.type === 'count' && isNum(E[i - 1])) E[i - 1].count = true;
    if (e.type === 'money') {
      const target = isNum(E[i - 1]) ? E[i - 1] : isNum(E[i + 1]) ? E[i + 1] : null;
      if (target) { target.money = true; target.count = false; if (e.of && target === E[i - 1]) target.of = true; }
    }
  });
  E = E.filter((e) => e.type !== 'count' && e.type !== 'money');

  // "ten taka eggs 300 taka": only one of them can be the price, so "দশটা" was heard as "দশ টাকা".
  if (spoken) E.forEach((e, i) => {
    const item = E[i + 1], price = E[i + 2];
    if (isNum(e) && e.money && !e.of && Number.isInteger(e.value) && e.value <= 50 && item?.type === 'prod' && isNum(price) && price.money && !isNum(E[i - 1]) && E[i - 1]?.type !== 'prod') { e.money = false; e.count = true; }
  });

  // "free shirts 450 each": something with a price is not free, "three" was heard as "free".
  if (spoken) E.forEach((e, i) => {
    const price = E[i + 2];
    if (e.type === 'free' && (!i || E[i - 1].type === 'sep') && E[i + 1]?.type === 'prod' && isNum(price) && !price.count && price.value >= 20) { e.type = 'num'; e.value = 3; }
  });

  // "100 taka ekta": the price of one.
  E.forEach((e, i) => { if (isNum(e) && e.value === 1 && isNum(E[i - 1]) && E[i - 1].money && !E[i - 1].of && (!E[i + 1] || E[i + 1].type === 'sep')) { E[i - 1].mark = 'each'; e.used = true; } });

  // "20 taka's jhalmuri": that price belongs to the item after it.
  E.forEach((e, i) => {
    const thing = (x) => x?.type === 'prod' || x?.type === 'word';
    if (!e.of) return;
    if (thing(E[i + 1])) { e.item = E[i + 1]; e.mark = 'total'; } else if (isNum(E[i + 1]) && thing(E[i + 2])) e.item = E[i + 2];
  });

  // "3 shirts": a number right before an item is its quantity, unless the speaker
  // is using the "shirt 3 pant 2" order.
  const firstKnown = E.findIndex((e) => e.type === 'prod'), firstItem = firstKnown < 0 ? E.findIndex((e) => e.type === 'word') : firstKnown; // on an empty menu every item is just a word
  const person = E.some((e) => ['ko', 'to', 'took', 'paid', 'credit'].includes(e.type)), named = E.some((e) => e.type === 'ko' || e.type === 'to');
  // "two samosas Rahim baki": what follows the count is an item, even one that is not on the menu, and the last word is who owes it.
  if (!named) for (let i = E.length - 3; i >= 0; i--) {
    const [n, word, end] = E.slice(i, i + 3);
    if (!isNum(n) || n.money || word.type !== 'word' || end.type !== 'credit') continue;
    const parts = word.text.split(' '), last = parts.at(-1);
    if (isThing(word.text) || (parts.length === 1 ? n.count : isThing(last))) { word.isItem = true; continue; }
    if (parts.length > 1) E.splice(i + 1, 1, { ...word, text: parts.slice(0, -1).join(' '), isItem: true }, { ...word, text: last });
  }
  const quantityFirst = firstItem > 0 && isNum(E[firstItem - 1]) && !E[firstItem - 1].money;
  E.forEach((e, i) => {
    const next = E[i + 1];
    if (!isNum(e) || e.money || !next) return;
    const beforeItem = next.type === 'prod' || (next.type === 'word' && (named || next.isItem || E[i + 2]?.type !== 'credit'));
    const prev = E[i - 1]?.type;
    if (!e.count) {
      // "lungi two 900 | panjabi one 1200" and "one lungi 450 | gamcha 120": the price of the item before it.
      if (prev === 'num' && E[i - 2]?.type === 'prod' && e.value >= 20) return;
      const usual = E[i - 1]?.product?.price, n = isNum(E[i - 2]) ? E[i - 2].value : 1;
      if (prev === 'prod' && e.value >= 50 && usual && e.value >= usual / 2 && e.value <= usual * n * 1.5) return;
    }
    if (beforeItem && (quantityFirst || (prev !== 'prod' && (prev !== 'word' || person || !isNum(E.at(-1)))))) { e.count = true; e.leads = true; }
  });

  // "Karim took 3 shirts": a name in front of the quantity is the customer.
  if (E[0]?.type === 'word' && (E[1]?.leads || E[1]?.type === 'took') && person) { result.customer = who(E[0].text); E[0].type = 'done'; }

  E.forEach((e, i) => {
    const prev = E[i - 1], next = E[i + 1];
    if (e.type === 'each') { const n = unmarked(prev) || prev?.soft ? prev : unmarked(next) ? next : null; if (n) { n.mark = 'each'; n.size = e.size; } }
    if (e.type === 'at') { const n = unmarked(next) ? next : unmarked(prev) ? prev : null; if (n) n.mark = 'each'; }
    if (e.type === 'total') { const n = unmarked(next) ? next : unmarked(prev) ? prev : null; if (n) n.mark = 'total'; }
    if (e.type === 'free') { const p = E.slice(0, i).filter((x) => x.type === 'prod').at(-1); const near = next?.type === 'prod' ? next : [1, 2].some((k) => E[i - k] === p) ? p : E.slice(i).find((x) => x.type === 'prod') ?? p; if (near) near.free = true; }
    if (e.type === 'for' && unmarked(next)) { next.mark = 'total'; next.soft = true; if (spoken && /^(1\d0|[2-9]0)$/.test(next.value)) next.or = { value: 400 + (next.value % 100), rare: true }; } // "for 450 each" may still follow; "for 100" may be 400
    if ((e.type === 'for' || e.type === 'to') && next?.type === 'word') { result.customer = who(next.text); next.type = 'done'; }
    if ((e.type === 'ko' || (e.type === 'took' && !result.customer && !E[i - 2]?.leads)) && prev?.type === 'word') { result.customer = who(prev.text); prev.type = 'done'; }
    if (e.type === 'paid') {
      const n = unmarked(next) ? next : unmarked(prev) ? prev : null;
      if (n) { result.paid = n.value; n.used = true; }
    }
    if (e.type === 'credit') {
      result.credit = true;
      if (!result.customer) {
        const near = [prev, next, isNum(prev) ? E[i - 2] : null];
        const name = near.find((x) => x?.type === 'word');
        if (name && !E[E.indexOf(name) - 1]?.leads) { result.customer = who(name.text.replace(/^(..+)কে$/u, '$1')); name.type = 'done'; }
      }
      const due = unmarked(next) ? next : result.paid != null && unmarked(prev) ? prev : null;
      if (due) { result.due = due.value; due.used = true; }
    }
  });
  return E;
}

/** "ফর ১০০" is 400 or "for 100". What the item usually costs decides; without that, the seller is asked. Gives { said, other }: the amount to use, and the one to offer instead. */
function whichAmount(product, qty, said) {
  if (!said?.or) return { said, other: null };
  const usual = product?.priceMode === 'open' ? null : product?.price, { or, ...one } = said, two = { value: or.value, mark: or.mark };
  const off = (v) => (usual ? Math.min(...[usual, usual * qty].map((u) => Math.abs(Math.log(v / u)))) : 0);
  const swap = off(two.value) < off(one.value) - 0.05, use = swap ? two : one, other = swap ? one : two;
  return { said: use, other: (or.rare ? !swap : usual && off(use.value) < 0.1) ? null : other };
}

/** Works out one line's price from the product's rule and what was said. */
export function priceLine(product, qty, said, pack = 0) {
  const choice = whichAmount(product, qty, said);
  if (choice.other || said?.or) return { ...priceLine(product, qty, choice.said, pack), said: choice.said, other: choice.other };
  const usual = product?.priceMode === 'open' ? null : product?.price ?? null;
  const line = (unitPrice, total, note = '') => ({ unitPrice: money(unitPrice), total: money(total), note });
  if (!said) return usual == null ? { unitPrice: null, total: null, note: 'Enter the price' } : line(usual, usual * qty);
  if (said.size) said = { ...said, value: said.value / said.size };
  let isTotal = said.mark === 'total';
  let note = '';
  if (!said.mark && pack) {
    // "one dozen eggs 140", "two dozen eggs 140": the price of what was taken or of one dozen, never of one egg.
    const all = (said.value * qty) / pack;
    isTotal = true;
    if (qty > pack && usual && Math.abs(all - usual * qty) < Math.abs(said.value - usual * qty)) return line(all / qty, all, 'Taken as the price for one pack');
  } else if (!said.mark && qty !== 1) {
    // "3 shirts 1200" could be each or altogether: pick whichever is nearer the usual price.
    // Hardly anyone sells above the usual price, and a new item's "2 for 400" is what was paid.
    isTotal = !usual || (qty > 1 && said.value > usual * 1.2) || Math.abs(said.value - usual * qty) < Math.abs(said.value - usual);
    note = isTotal ? 'Taken as the price for all' : 'Taken as the price for one';
  }
  const result = isTotal ? line(said.value / qty, said.value, note) : line(said.value, said.value * qty, note);
  if (product?.priceMode === 'fixed' && usual != null && result.total !== money(usual * qty)) {
    return line(usual, usual * qty, `You said ${said.value}. The fixed price is ${usual}`);
  }
  return result;
}

export const money = (n) => Math.round((n + Number.EPSILON) * 100) / 100;

/** Phones write some spoken prices like a time or a fraction: "3:50" is 350, "300/-" is 300, "1/2 kg" is half a kilo. */
const asSpoken = (text) => normaliseDigits(text).replace(/\b(doesn['’]? ?t|does (?:an|in|n)|dozin|dusan)(?=\s+\p{L})/giu, 'dozen').replace(/(\d)\/-/g, '$1 ').replace(/(\d{1,2}):(\d{2})(?!\d)/g, '$1$2')
  .replace(/(\d+)\s*½|(\d+) 1\/2(?!\d)/g, (m, a, b) => `${Number(a ?? b) + 0.5}`).replace(/½|(^|\s)1\/2(?!\d)/g, '$10.5').replace(/¼|(^|\s)1\/4(?!\d)/g, '$10.25').replace(/¾|(^|\s)3\/4(?!\d)/g, '$10.75');

/** spoken: the words came from the mic, so allow for a product name being slightly misheard. */
export function parseSale(text, products = [], { spoken = false } = {}) {
  const result = { items: [], customer: '', paid: null, due: null, credit: false, notes: [], leftover: [] };
  if (spoken) text = asSpoken(text);
  const read = spoken ? spelledByEar(tokenize(text), products) : tokenize(text), heardAs = toElements(read, products, spoken);
  if (spoken && read.some((t, i) => /^(শো|শ)$/u.test(t) && KEYWORDS.get(read[i + 1]) === 'money' && !isNumber(read[i - 1] ?? ''))) result.notes.push('Please check the price: only “শো টাকা” was heard, not how many hundred.');
  if (heardAs.slip) result.notes.push('You corrected yourself, so only what you said last is here.');
  const E = markNumbers(heardAs, result, spoken);

  // Unknown words next to a quantity become a new item. With no known item at all, any word may be one.
  const anyKnown = E.some((e) => e.type === 'prod' || e.leads);
  E.forEach((e, i) => {
    if (e.type !== 'word') return;
    if (E[i - 1]?.leads || E.some((n) => n.item === e) || (!anyKnown && E.some(isNum))) { e.type = 'prod'; e.product = null; e.name = capital(e.text); }
    else result.leftover.push(e.text);
  });

  const at = E.flatMap((e, i) => (e.type === 'prod' ? [i] : []));
  let grandTotal = null;
  const lastEl = E.filter((e) => isNum(e) && e.mark === 'total').at(-1);
  if (at.length > 1 && lastEl && E.indexOf(lastEl) > at.at(-1)) { grandTotal = lastEl.value; lastEl.used = true; }

  if (!at.length && lastEl) result.total = lastEl.value; // "total 500" for a sale already on the screen

  at.forEach((pos, n) => {
    const { product, name, heard, text: plainText, free: gift, off = 0 } = E[pos];
    let qty = null, pack = 0, counted = true;
    const before = E[pos - 1];
    if (isNum(before) && before.count && !before.used) { qty = before.value; pack = before.pack; before.used = true; }
    const window = E.slice(pos + 1, at[n + 1] ?? E.length).filter((e) => isNum(e) && !e.used && !e.leads && (!e.item || e.item === E[pos]));
    const take = (e) => { if (e) e.used = true; return e?.value ?? null; };
    if (qty == null) { const counted = window.find((e) => e.count); pack = counted?.pack; qty = take(counted); }
    if (qty == null) {
      const plain = window.filter((e) => !e.mark && !e.money);
      const priced = window.some((e) => e.mark || e.money);
      const usual = product?.priceMode === 'open' ? null : product?.price;
      const looksLikePrice = (v) => (usual ? v >= usual / 2 && v > 1 : v >= 20);
      if (plain.length && (priced || plain.length > 1 || !looksLikePrice(plain[0].value))) qty = take(plain[0]);
    }
    if (qty >= 1e6) { qty = null; result.notes.push(`Please check how many ${product?.name ?? name}.`); } // the same number over and over, in a noisy place
    if (!qty) { qty = 1; counted = false; }
    const free = window.filter((e) => !e.used && !e.count);
    let said = E.find((e) => e.item === E[pos] && !e.used) ?? free.find((e) => e.mark) ?? free.find((e) => e.money) ?? free[0];
    if (!said && n === 0) said = E.slice(0, pos).find((e) => isNum(e) && !e.used && !e.count && !e.item);
    if (said) said.used = true;
    if (said?.value >= 1e8) said = null;
    if (spoken && said && !said.money && !said.mark && said.value < 5 && product?.price >= 20) said = null; // a stray "ek" at the end is not a price of 1 taka
    const line = gift ? { unitPrice: 0, total: 0, note: 'Free' } : priceLine(product, qty, said, pack);
    // A slip in hearing can turn a price into a quantity. Say so loudly instead of saving 900 panjabis.
    const usual = product?.price, odd = !gift && usual && line.unitPrice != null && (line.unitPrice > usual * 3 || line.unitPrice < usual / 3);
    if (qty >= 100 || odd || (qty >= 24 && line.unitPrice >= 100)) result.notes.push(`Please check ${product?.name ?? name}: ${qty} × ${line.unitPrice ?? '?'}`);
    const thing = spoken && !product ? likelyThing(plainText) : null, real = spoken && !product && !thing && isThing(plainText); // heard well, only not on the menu yet: "চিকেন"
    if (heard || thing) line.note = [`Heard “${heard ?? plainText}”`, line.note].filter(Boolean).join('. ');
    result.items.push({ productId: product?.id ?? null, name: product?.name ?? (thing ? capital(thing) : name), real, counted, qty, ...line,
      words: heard ?? plainText, off, said: line.said ?? (said ? { value: said.value, mark: said.mark, size: said.size } : null) });
  });

  if (spoken) onlyOnce(result, products);
  if (grandTotal != null) spreadTotal(result, grandTotal, products);
  if (result.due != null && result.paid == null) {
    const sum = money(result.items.reduce((s, x) => s + (x.total ?? 0), 0));
    result.paid = Math.max(0, money(sum - result.due));
  }
  return result;
}

/** People say it again while they wait: "four chickens, four chickens, 600 taka" is four chickens. Two different counts or two different prices are two sales. */
function onlyOnce(result, products) {
  // "four chickens four cha tea four chickens, 600": the middle one is the same words once more, heard as something short.
  for (let i = 1; i < result.items.length - 1; i++) {
    const [a, b, c] = result.items.slice(i - 1, i + 2);
    if (a.productId && a.productId === c.productId && b.productId !== a.productId && a.qty === b.qty && b.qty === c.qty && a.counted && b.counted && c.counted && !a.said && !b.said && c.said
      && b.name.length <= 4 && howFar(b.words)({ name: a.name, aliases: [] }) <= 0.62) result.items.splice(i--, 1);
  }
  for (let i = 1; i < result.items.length; i++) {
    const a = result.items[i - 1], b = result.items[i];
    if (!a.productId || a.productId !== b.productId || (a.counted && b.counted && a.qty !== b.qty) || (a.said && b.said && a.said.value !== b.said.value)) continue;
    const one = a.counted ? a : b, said = b.said ?? a.said;
    result.items.splice(i - 1, 2, { ...a, ...priceLine(products.find((p) => p.id === a.productId), one.qty, said), qty: one.qty, counted: a.counted || b.counted, said });
    i--;
  }
}

/** "2 shirts and 3 pants, total 1500": share the agreed total across the lines. */
export function spreadTotal(result, total, products) {
  const items = result.items;
  const sum = money(items.reduce((s, x) => s + (x.total ?? 0), 0));
  if (sum === total) return;
  const fixed = items.some((x) => products.find((p) => p.id === x.productId)?.priceMode === 'fixed');
  if (fixed || !sum || items.some((x) => x.total == null)) {
    result.notes.push(`You said ${total} in total. Check the prices below.`);
    return;
  }
  let left = total;
  items.forEach((x, i) => {
    x.total = i === items.length - 1 ? money(left) : money((x.total / sum) * total);
    left -= x.total;
    x.unitPrice = money(x.total / x.qty);
    x.note = 'Share of the agreed total';
    x.said = { value: x.total, mark: 'total' };
  });
}

/**
 * Of several ways to write the same words, the one that makes the most sense at this stall. They come with the likeliest first, and that one wins a tie.
 * A menu word somewhere in it is not enough: the whole sentence has to fit, or an item that is not on the menu would turn into one that is.
 * more: they are different ways to cut up one recording, so the one with more of the menu in it has missed less.
 */
export function bestReading(texts, products, more = false) {
  if (texts.length < 2) return texts[0];
  const scores = texts.map((text, i) => {
    const r = parseSale(text, products, { spoken: true }), found = r.items.filter((x) => x.productId).length;
    const nothing = !r.items.length && !r.customer && !r.credit && r.paid == null && r.total == null;
    const fits = found > 0 && found === r.items.length && !r.leftover.length;
    // A warning means it is hardly what was said.
    const doubt = r.items.reduce((s, x) => s + (x.productId ? x.off : 0), 0); // names that were only nearly heard
    return (more ? 2 * found : (fits ? 1.2 : found ? 0.4 : 0) - 0.1 * i) - doubt - (nothing ? 5 : 0) - 0.5 * r.leftover.length - 0.3 * (r.items.length - found) - 0.7 * Math.max(0, strangeWords(text, products) - 0.6 * r.items.reduce((s, x) => s + (x.productId && x.words ? strangeWords(x.words, products) : 0), 0)) - (found ? 1 : 3) * r.notes.length;
  });
  return texts[scores.indexOf(Math.max(...scores))];
}
