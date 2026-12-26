// Number words in English, Bangla, Hindi and Urdu (native scripts + common romanised spellings).
const list = (s) => s.trim().split(/\s+/);
import { inBangla, soundsApart } from './sound.js';
const UNITS = new Map();
const add = (word, value) => {
  const w = word.normalize('NFC');
  for (const x of [w, w.replace(/ঁ/g, ''), inBangla(w)]) if (!UNITS.has(x)) UNITS.set(x, value); // "পয়ত্রিশ" is written as often as "পঁয়ত্রিশ"
};
// Each list runs 1..99. "/" separates alternative spellings.
const addRun = (text) => list(text).forEach((alts, i) => alts.split('/').forEach((w) => add(w, i + 1)));

addRun(`এক/একটা/একটি দুই/দু/দুটো তিন চার পাঁচ/পাচ ছয়/ছ সাত আট নয় দশ
এগারো/এগার বারো/বার তেরো/তের চৌদ্দ/চোদ্দ পনেরো/পনের ষোলো/ষোল সতেরো/সতের আঠারো/আঠার উনিশ বিশ/কুড়ি
একুশ বাইশ তেইশ চব্বিশ পঁচিশ/পচিশ ছাব্বিশ সাতাশ আটাশ/আঠাশ ঊনত্রিশ/উনত্রিশ ত্রিশ/তিরিশ
একত্রিশ বত্রিশ তেত্রিশ চৌত্রিশ পঁয়ত্রিশ ছত্রিশ সাঁইত্রিশ/সাইত্রিশ আটত্রিশ ঊনচল্লিশ/উনচল্লিশ চল্লিশ
একচল্লিশ বিয়াল্লিশ তেতাল্লিশ চুয়াল্লিশ পঁয়তাল্লিশ ছেচল্লিশ সাতচল্লিশ আটচল্লিশ ঊনপঞ্চাশ/উনপঞ্চাশ পঞ্চাশ
একান্ন বায়ান্ন/বাহান্ন তিপ্পান্ন চুয়ান্ন পঞ্চান্ন ছাপ্পান্ন সাতান্ন আটান্ন ঊনষাট/উনষাট ষাট
একষট্টি বাষট্টি তেষট্টি চৌষট্টি পঁয়ষট্টি ছেষট্টি সাতষট্টি আটষট্টি ঊনসত্তর/উনসত্তর সত্তর
একাত্তর বাহাত্তর তিয়াত্তর চুয়াত্তর পঁচাত্তর ছিয়াত্তর সাতাত্তর আটাত্তর ঊনআশি/উনআশি আশি
একাশি বিরাশি তিরাশি চুরাশি পঁচাশি ছিয়াশি সাতাশি অষ্টাশি/আটাশি ঊননব্বই/উননব্বই নব্বই
একানব্বই বিরানব্বই তিরানব্বই চুরানব্বই পঁচানব্বই ছিয়ানব্বই সাতানব্বই আটানব্বই নিরানব্বই`);

addRun(`एक दो तीन चार पांच/पाँच छह/छः/छे/छ सात आठ नौ दस
ग्यारह बारह तेरह चौदह पंद्रह/पन्द्रह सोलह सत्रह अठारह उन्नीस बीस
इक्कीस बाईस/बाइस तेईस/तेइस चौबीस पच्चीस छब्बीस सत्ताईस/सत्ताइस अट्ठाईस/अट्ठाइस उनतीस तीस
इकतीस/इकत्तीस बत्तीस तैंतीस/तेतीस चौंतीस/चौतीस पैंतीस/पैतीस छत्तीस सैंतीस/सैतीस अड़तीस उनतालीस/उनचालीस चालीस
इकतालीस बयालीस तैंतालीस/तेतालीस चौवालीस/चवालीस पैंतालीस/पैतालीस छियालीस सैंतालीस/सैतालीस अड़तालीस उनचास पचास
इक्यावन बावन तिरपन/तिरेपन चौवन पचपन छप्पन सत्तावन अट्ठावन उनसठ साठ
इकसठ बासठ तिरसठ/तिरेसठ चौंसठ/चौसठ पैंसठ/पैसठ छियासठ सड़सठ अड़सठ उनहत्तर सत्तर
इकहत्तर बहत्तर तिहत्तर चौहत्तर पचहत्तर छिहत्तर सतहत्तर अठहत्तर उन्यासी/उनासी अस्सी
इक्यासी बयासी तिरासी चौरासी पचासी छियासी सत्तासी/सतासी अट्ठासी/अठासी नवासी नब्बे
इक्यानवे/इक्यानबे बानवे/बानबे तिरानवे/तिरानबे चौरानवे/चौरानबे पचानवे/पंचानवे छियानवे/छियानबे सत्तानवे/सत्तानबे अट्ठानवे/अट्ठानबे निन्यानवे/निन्यानबे`);

addRun(`ایک دو تین چار پانچ چھ/چھے سات آٹھ نو دس
گیارہ بارہ تیرہ چودہ پندرہ سولہ سترہ اٹھارہ انیس بیس
اکیس بائیس تئیس چوبیس پچیس چھبیس ستائیس اٹھائیس انتیس تیس
اکتیس بتیس تینتیس چونتیس پینتیس چھتیس سینتیس اڑتیس انتالیس چالیس
اکتالیس بیالیس تینتالیس چوالیس پینتالیس چھیالیس سینتالیس اڑتالیس انچاس پچاس
اکیاون باون ترپن چون پچپن چھپن ستاون اٹھاون انسٹھ ساٹھ
اکسٹھ باسٹھ ترسٹھ چونسٹھ پینسٹھ چھیاسٹھ سڑسٹھ اڑسٹھ انہتر ستر
اکہتر بہتر تہتر چوہتر پچہتر چھہتر ستتر اٹھہتر اناسی اسی
اکیاسی بیاسی تراسی چوراسی پچاسی چھیاسی ستاسی اٹھاسی نواسی نوے
اکیانوے بانوے ترانوے چورانوے پچانوے چھیانوے ستانوے اٹھانوے ننانوے`);

list(`one two three four five six seven eight nine ten eleven twelve thirteen fourteen fifteen
sixteen seventeen eighteen nineteen`).forEach((w, i) => add(w, i + 1));
const ENGLISH_TENS = new Map(list('twenty thirty forty fifty sixty seventy eighty ninety').map((w, i) => [w, (i + 2) * 10]));
ENGLISH_TENS.set('fourty', 40);
const ENGLISH_ONES = new Set(list('one two three four five six seven eight nine'));
ENGLISH_TENS.forEach((v, w) => add(w, v));
// English numbers as Bangla speech services write them: "ফোর ফিফটি".
const TEENS = new Set(list('eleven twelve thirteen fourteen fifteen sixteen seventeen eighteen nineteen'));
list('ওয়ান টু থ্রি ফোর ফাইভ সিক্স সেভেন এইট নাইন').forEach((w, i) => { add(w, i + 1); ENGLISH_ONES.add(w.normalize('NFC')); });
list('টেন ইলেভেন টুয়েলভ থার্টিন ফোরটিন ফিফটিন সিক্সটিন সেভেনটিন এইটিন নাইনটিন').forEach((w, i) => { add(w, i + 10); if (i) TEENS.add(w.normalize('NFC')); });
list('টোয়েন্টি/টুয়েন্টি থার্টি ফোর্টি/ফরটি ফিফটি/ফিফটি সিক্সটি সেভেন্টি/সেভেনটি এইটটি/এইটি নাইন্টি/নাইনটি').forEach((alts, i) => alts.split('/').forEach((w) => {
  add(w, (i + 2) * 10); ENGLISH_TENS.set(w.normalize('NFC'), (i + 2) * 10); }));

const ROMAN = {
  1: 'ek ekta ekti', 2: 'dui duita duti duto do', 3: 'tin tinta teen', 4: 'char charta chaar', 5: 'pach panch pachta paanch',
  6: 'choy chhoy choyta cheh chhe chhah', 7: 'shat saat shatta', 8: 'aat aatta aath', 9: 'noy noyta nau', 10: 'dosh doshta das dus',
  11: 'egaro gyarah', 12: 'baro barah', 13: 'tero terah', 14: 'choddo chaudah', 15: 'ponero pandrah', 16: 'sholo solah',
  17: 'shotero satrah', 18: 'atharo atharah', 19: 'unish unnis', 20: 'bish kuri bees bis', 25: 'pochish pachchis pachis',
  30: 'trish tirish tees', 35: 'poytrish paintis', 40: 'chollish chalish chalis chaalis', 45: 'poytallish paintalis',
  50: 'ponchash panchash pachas pachaas', 55: 'ponchanno pachpan', 60: 'shaat saath', 65: 'poyshotti painsath', 70: 'shottor sattar',
  75: 'pochattor pachattar', 80: 'ashi assi', 85: 'pochashi pachasi', 90: 'nobboi nabbe', 95: 'pochanobboi pachanve',
};
for (const [v, words] of Object.entries(ROMAN)) list(words).forEach((w) => add(w, Number(v)));

/** Hindi words are also known when they arrive in Bangla letters. */
const both = (map, w, value) => { for (const x of [w.normalize('NFC'), inBangla(w)]) if (!map.has(x)) map.set(x, value); };
const FRACTIONS = new Map();
list('half adha aadha হাফ আধা অর্ধেক आधा آدھا').forEach((w) => both(FRACTIONS, w, 0.5));
list('der dedh দেড় डेढ़ ڈیڑھ').forEach((w) => both(FRACTIONS, w, 1.5));
list('arai aarai dhai আড়াই ढाई ڈھائی').forEach((w) => both(FRACTIONS, w, 2.5));

// "sare tin" = 3.5, "sare tin sho" = 350
const OFFSETS = new Map();
list('share sare saare sadhe saadhe সাড়ে साढ़े ساڑھے').forEach((w) => both(OFFSETS, w, 0.5));
list('sowa sawa সোয়া सवा سوا').forEach((w) => both(OFFSETS, w, 0.25));
list('poune paune পৌনে पौने پونے').forEach((w) => both(OFFSETS, w, -0.25));

const SCALES = new Map();
list('hundred sho shoo sau শ শো শত হান্ড্রেড सौ سو').forEach((w) => both(SCALES, w, 100));
list('thousand hajar hazar hazaar থাউজেন্ড হাজার हजार हज़ार ہزار').forEach((w) => both(SCALES, w, 1000));
list('lakh lac লাখ লক্ষ लाख لاکھ').forEach((w) => both(SCALES, w, 100000));

const COUNT_SUFFIX = /(টা|টি|টে|টো|খানা|জন)$/u;
const HUNDRED_SUFFIX = /(শত|শো|শ|sho)$/u;

/** Classifies one word, or returns null if it is not a number word. */
export function numberWord(word) {
  if (/^\d+(\.\d+)?$/.test(word)) return { kind: 'unit', value: Number(word), digits: true };
  if (UNITS.has(word)) return { kind: 'unit', value: UNITS.get(word), count: /(টা|টি|টো|ta|ti)$/u.test(word) && !/ষট্টি$/u.test(word) && !ENGLISH_TENS.has(word), word }; // "পঁয়ষট্টি" is 65, not a count
  if (FRACTIONS.has(word)) return { kind: 'unit', value: FRACTIONS.get(word), word };
  if (OFFSETS.has(word)) return { kind: 'offset', value: OFFSETS.get(word) };
  if (SCALES.has(word)) return { kind: 'scale', value: SCALES.get(word) };
  const hundred = word.replace(HUNDRED_SUFFIX, '');
  if (hundred !== word) {
    const n = UNITS.get(hundred) ?? FRACTIONS.get(hundred);
    if (n !== undefined && n < 100) return { kind: 'hundreds', value: n };
  }
  const bare = word.replace(COUNT_SUFFIX, '');
  if (bare !== word && bare) {
    const inner = numberWord(bare);
    if (inner) return { ...inner, count: true };
  }
  return null;
}

/** Reads the longest number starting at words[i]. Returns { value, next, count } or null. */
export function readNumber(words, i) {
  let total = 0, current = null, last = null, offset = 0, count = false, j = i;
  while (j < words.length) {
    const w = words[j];
    if (w === 'and' && last && last.kind !== 'unit' && words[j + 1] && ['unit', 'hundreds'].includes(numberWord(words[j + 1])?.kind)) { j++; continue; }
    const half = last?.kind === 'unit' && w === 'and' && (words[j + 1] === 'half' ? 2 : words[j + 1] === 'a' && words[j + 2] === 'half' ? 3 : 0);
    if (half) { current += 0.5; j += half; break; } // "two and a half"
    const n = numberWord(w);
    if (!n || (count && n.kind !== 'scale')) break;
    if (n.kind === 'offset') {
      if (last) break;
      offset = n.value;
    } else if (n.kind === 'unit') {
      if (last?.kind === 'unit') {
        const tensOnes = ENGLISH_TENS.has(last.word) && ENGLISH_ONES.has(n.word);
        const spokenHundreds = (ENGLISH_ONES.has(last.word) || TEENS.has(last.word)) && ENGLISH_TENS.has(n.word) && j === i + 1; // "four fifty"
        if (tensOnes) current += n.value;
        else if (spokenHundreds) current = current * 100 + n.value;
        else break;
      } else if (last?.digits) break;
      else current = (current ?? 0) + n.value + takeOffset();
    } else if (n.kind === 'hundreds') {
      if (last?.kind === 'unit') break;
      current = (current ?? 0) + (n.value + takeOffset()) * 100;
    } else {
      if (n.value === 100) current = (current ?? 1) * 100;
      else { total += (current ?? 1) * n.value; current = null; }
    }
    if (n.kind !== 'offset') last = n;
    if (n.count) count = true;
    j++;
  }
  // "সোয়া কেজি" = 1.25 kg, "পৌনে কেজি" = 0.75 kg
  if (!last) return Math.abs(offset) === 0.25 ? { value: 1 + offset, next: j, count: false } : null;
  return { value: Math.round((total + (current ?? 0)) * 1000) / 1000, next: j, count };

  function takeOffset() { const o = offset; offset = 0; return o; }
}

let rough = null;
/** Where only a number can stand, as in "একশো ... টাকা", a number that sounds roughly like this will do: "বীজ" is বিশ. */
export function numberNear(word) {
  const key = (w) => [...w.normalize('NFD').replace(/[\u09a1\u09a2]\u09bc/g, 'র').replace(/[ঁ়্ঃ]/g, '')].map((ch) => (/[চছজঝযশষস]/.test(ch) ? 's' : /[টঠডঢতথদধৎ]/.test(ch) ? 't' : /[কখগঘ]/.test(ch) ? 'k' : /[পফবভ]/.test(ch) ? 'p'
    : /[নণমঙঞং]/.test(ch) ? 'n' : /[রল]/.test(ch) ? 'r' : /[িীইঈেএৈঐ]/.test(ch) ? 'i' : /[ুূউঊোওৌঔ]/.test(ch) ? 'u' : /[াআ]/.test(ch) ? 'a' : '')).join('');
  if (!rough) {
    rough = new Map();
    for (const [w, value] of UNITS) if (/^[\u0980-\u09ff]{2,}$/.test(w) && value <= 99 && !/(টা|টি|টো)$/.test(w)) { const k = key(w); if (!rough.has(k)) rough.set(k, new Set()); rough.get(k).add(value); }
  }
  const found = rough.get(key(word));
  return found?.size === 1 ? [...found][0] : null;
}

const NOT_NUMBERS = new Set(['ছাড়', 'ছার', 'সাদা', 'বাড়ি', 'আসি'].map((w) => w.normalize('NFC')));
let byEar = null;
/** Speech is sometimes spelled by ear: "ডুইটা", "টিনটা", "দসটা". Only when it sounds exactly like one Bangla number. */
export function numberByEar(word) {
  if (!/^[\u0980-\u09ff]{2,}$/.test(word) || NOT_NUMBERS.has(word)) return null;
  byEar ??= [...UNITS].filter(([w]) => /^[\u0980-\u09ff]{2,}$/.test(w) && !/টা$|টি$/.test(w));
  if (/^(আ|আঁ|অ্যা|এ্যা|এ|ই)[কগ](টা|ডা|তা)$/u.test(word)) return { value: 1, count: true }; // "একটা"
  if (new RegExp(`^(${'চয়|সয়|চৈ|ছৈ'.normalize('NFC')})(টা|টি|ঠা)$`, 'u').test(word)) return { value: 6, count: true };
  const bare = word.replace(/(টা|টি|তা|ঠা)$/u, ''), values = new Set(), counts = bare !== word && bare.length > 1;
  for (const [w, value] of byEar) if ((counts && soundsApart([bare], [w]) === 0) || (!counts && soundsApart([word], [w]) === 0)) values.add(value);
  if (values.size > 1) { // "শাট" is 60 (ষাট) and not 7 (সাত): the same letters, but for the three kinds of s
    const plain = (w) => w.replace(/[শষ]/g, 'স').replace(/ী/g, 'ি').replace(/ূ/g, 'ু').replace(/ণ/g, 'ন').replace(/ঁ/g, '');
    const same = byEar.filter(([w]) => plain(w) === plain(counts ? bare : word));
    if (same.length === 1) return { value: same[0][1], count: counts };
  }
  return values.size === 1 ? { value: [...values][0], count: counts } : null;
}

export function normaliseDigits(text) {
  return text
    .replace(/[০-৯]/g, (d) => d.charCodeAt(0) - 0x09e6)
    .replace(/[०-९]/g, (d) => d.charCodeAt(0) - 0x0966)
    .replace(/[٠-٩]/g, (d) => d.charCodeAt(0) - 0x0660)
    .replace(/[۰-۹]/g, (d) => d.charCodeAt(0) - 0x06f0);
}
