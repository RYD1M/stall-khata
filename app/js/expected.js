// What is likely to be said at a stall: its own products first, then numbers, "taka" and common goods.
// The offline voice leans towards these words while it listens. Each comes with how strongly.
import { GOODS } from './goods.js';
import { otherNames } from './parser.js';
import { inBanglaLetters } from './sound.js';

const words = (s) => s.trim().normalize('NFC').split(/\s+/);
/** Words by what they are. */
const KINDS = {
  one: words('one two three four five six seven eight nine ওয়ান টু থ্রি ফোর ফাইভ সিক্স সেভেন এইট নাইন'), // English numbers are used in Bangla too
  teen: words('ten eleven twelve thirteen fourteen fifteen sixteen seventeen eighteen nineteen'),
  ten: words('twenty thirty forty fifty sixty seventy eighty ninety টোয়েন্টি থার্টি ফোর্টি ফিফটি সিক্সটি সেভেন্টি এইটটি নাইন্টি'),
  big: words('hundred thousand হান্ড্রেড থাউজেন্ড'),
  // Bangla has one word for each number up to 99, and writes "three hundred" as one word too.
  count: words('একটা দুইটা দুটো তিনটা চারটা পাঁচটা ছয়টা সাতটা আটটা নয়টা দশটা এগারোটা বারোটা পনেরোটা বিশটা একটি দুইটি'),
  few: words('এক দুই তিন চার পাঁচ ছয় সাত আট নয় দশ এগারো বারো তেরো চৌদ্দ পনেরো ষোলো সতেরো আঠারো উনিশ আধা দেড় আড়াই সাড়ে'),
  number: words(`বিশ বাইশ পঁচিশ ত্রিশ পঁয়ত্রিশ চল্লিশ পঁয়তাল্লিশ
    পঞ্চাশ পঞ্চান্ন ষাট পঁয়ষট্টি সত্তর পঁচাত্তর আশি পঁচাশি নব্বই পঁচানব্বই`),
  hundred: words('এক দুই তিন চার পাঁচ ছয় সাত আট নয় দেড় আড়াই এগারো বারো তেরো চৌদ্দ পনেরো ষোলো সতেরো আঠারো').flatMap((w) => [`${w}শ`, `${w}শো`]),
  scale: words('শ শো হাজার'),
  money: words('taka টাকা'),
  each: words('each করে'),
  pack: words('dozen ডজন হালি কেজি পিস প্লেট জোড়া'),
  other: words('and total paid gave took credit baki half free for piece pieces আর এবং মোট বাকি বাকিতে ফ্রি নিছে নিয়েছে নিল দিছে দিয়েছে দিল ভাই টাকার'),
};
/** What may follow a word of each kind, and how likely it is. Kinds that are left out are not expected there. */
const FOLLOW = {
  '': { one: 1, teen: 1, ten: 1, big: 0.6, count: 1.4, few: 0.8, number: 1, hundred: 1, scale: 0.4, money: 0.6, each: 0.8, pack: 0.8, other: 0.8 },
  one: { teen: 0.5, ten: 1, big: 1.3, money: 1.6, pack: 1.4, each: 0.8, other: 0.6 },
  teen: { big: 1.3, money: 2.6, each: 1.4, pack: 0.8, other: 0.6 },
  ten: { one: 1, big: 0.6, money: 2.6, each: 1.4, other: 0.6 },
  big: { one: 1, teen: 1, ten: 1, big: 0.4, money: 2.6, each: 1.4, other: 1 },
  count: { number: 0.5, hundred: 0.8, other: 0.4 },
  few: { scale: 1.5, money: 0.8, each: 0.4, pack: 1.2, other: 0.4 }, // "দশটা" is likelier than "দশ টাকা"
  number: { scale: 0.6, money: 2.6, each: 0.8, pack: 1.2, other: 0.6 },
  hundred: { few: 0.6, number: 1, count: 1, money: 2.6, each: 1.4, other: 0.6 },
  scale: { few: 0.6, number: 1, hundred: 1, count: 0.8, money: 2.6, each: 1.4, other: 0.6 },
  money: { one: 1, count: 1.2, few: 0.6, number: 0.6, each: 1.6, pack: 0.8, other: 1.2 },
  pack: { one: 0.8, count: 0.8, few: 0.4, number: 0.8, hundred: 0.8, money: 0.8, other: 0.6 },
};
/** Right after a big number comes "taka" or the next count, seldom an item. */
const SHARE = { ten: 0.5, big: 0.4, number: 0.6, hundred: 0.4, scale: 0.4 };
const kinds = Object.fromEntries(Object.entries(KINDS).flatMap(([kind, list]) => (['each', 'other'].includes(kind) ? [] : list.map((w) => [w, kind]))));
const plural = (w) => (/^[a-z0-9 -]*[a-rt-wyz]$/i.test(w) ? [w, `${w}s`] : [w]);

const bangla = (w) => /[\u0980-\u09ff]/.test(w);

/**
 * Returns { items, share, next, kinds } for each language the offline voice can listen for.
 * Each is written in its own letters only, so an Egg on the menu is expected as ডিম and এগ in Bangla, and Eggy Garbanzo as এগি গারবানজো.
 */
export function expected(products, customers = [], { name = 5.5, person = 3, number = 3, thing = 1.5 } = {}) {
  const list = (here) => {
    const best = new Map(), add = (w, weight) => { if (weight > (best.get(w) ?? 0)) best.set(w, weight); };
    for (const p of products) for (const n of [p.name, ...(p.aliases ?? [])]) {
      const others = otherNames(n);
      [n.toLowerCase(), ...others, ...(others.some(bangla) ? [] : inBanglaLetters(n))].filter(here).forEach((w) => plural(w).forEach((x) => add(x, name)));
    }
    customers.filter(here).forEach((c) => add(c.toLowerCase(), person));
    GOODS.forEach((line) => line.filter(here).forEach((w) => plural(w).forEach((x) => add(x, thing))));
    const next = Object.fromEntries(Object.entries(FOLLOW).map(([kind, follow]) => [kind, Object.entries(follow).flatMap(([k, part]) => KINDS[k].filter(here).map((w) => [w, part * number]))]));
    return { items: [...best], share: SHARE, next, kinds };
  };
  return { bn: list(bangla), en: list((w) => !bangla(w)) };
}
