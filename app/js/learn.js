// Learning from corrections: when the seller says which item some misheard words really were,
// that item answers to those words from then on. Nothing here writes data.
import { phraseKey, tokenize, isCommon, closeInSound, sameThing } from './parser.js';
import { numberWord } from './numbers.js';

/** "one eggy garbanzo 50 taka" was said to teach a name: the name in it. */
export function nameIn(text) {
  const words = tokenize(text).filter((w) => /^[\p{L}\d]/u.test(w)), common = (w) => /^\d/.test(w) || isCommon(w);
  while (words.length > 1 && common(words.at(-1))) words.pop();
  while (words.length > 1 && (/^\d/.test(words[0]) || numberWord(words[0])) && words.slice(1).some((w) => !common(w))) words.shift();
  return words.join(' ');
}

const MOST = 30; // per product; the oldest are forgotten first
const knows = (p, key) => (p.learned ?? []).some((w) => phraseKey(w) === key);

/** Words that are the real name of something sold here must keep meaning that. */
export function canLearn(words, products, productId) {
  const key = phraseKey(words ?? ''), said = tokenize(words ?? '');
  const cups = said.length === 1 && isCommon(said[0], true); // "six cups" may be taught
  return key.length >= 2 && key.length <= 60
    && (cups || !said.every((w) => isCommon(w))) // "ভাই", "আচ্ছা", "না না", "দুই"
    && (said.length > 1 || (key.match(/\p{L}/gu) ?? []).length >= (/^[a-z]/.test(key) ? 3 : 2) || cups)
    // "শার্ট" sounds like Shirt. Teaching it as T-shirt would turn every later shirt into a T-shirt.
    && !products.some((p) => p.id !== productId && (closeInSound(words, p) || sameThing(words, p)))
    && !products.some((p) => [p.name, ...(p.aliases ?? [])].some((n) => phraseKey(n) === key));
}

/**
 * lines: [{ words, heardId, productId }], where heardId is what the app thought and productId is what it really was.
 * Returns only the products that change. Each phrase belongs to one product, so a new answer replaces the old one.
 */
export function learnFrom(lines, products) {
  const now = new Map(products.map((p) => [p.id, p]));
  for (const { words, heardId, productId } of lines) {
    if (!words || (heardId ?? null) === productId || !now.has(productId)) continue;
    const key = phraseKey(words), learn = canLearn(words, products, productId);
    for (const p of now.values()) {
      const mine = learn && p.id === productId;
      if (!mine && !knows(p, key)) continue;
      const others = (p.learned ?? []).filter((w) => phraseKey(w) !== key);
      now.set(p.id, { ...p, learned: mine ? [...others, words].slice(-MOST) : others });
    }
  }
  return products.map((p) => now.get(p.id)).filter((p, i) => p !== products[i]);
}
