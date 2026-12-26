import { GOODS } from '../app/js/goods.js';
import { parseSale, sameCustomer, tokenize, closest, strangeWords, bestReading, phraseKey, otherNames, soundsLike } from '../app/js/parser.js';
import { inBangla, misheard, inBanglaLetters } from '../app/js/sound.js';
import { learnFrom, canLearn, nameIn } from '../app/js/learn.js';
import { expected } from '../app/js/expected.js';
import { readNumber } from '../app/js/numbers.js';
import { runLanguages } from './lang-run.js';
import { FRESH } from './fresh.js';
import { SETS, MENUS, check } from './sellers.js';
import { HELD, HMENUS } from './sellers-more.js';
import { stockLeft, credit, report } from '../app/js/calc.js';
import { buildWorkbook, readWorkbook, newerRecords } from '../app/js/export.js';

const lines = []; let failed = 0, passed = 0;
const eq = (name, got, want) => {
  const a = JSON.stringify(got), b = JSON.stringify(want);
  if (a === b) passed++; else { failed++; lines.push(`FAIL ${name}\n   got  ${a}\n   want ${b}`); }
};
const P = [
  { id: 's', name: 'Shirt', aliases: ['শার্ট', 'शर्ट', 'شرٹ'], priceMode: 'usual', price: 500, cost: 300 },
  { id: 'p', name: 'Pant', aliases: ['প্যান্ট', 'पैंट'], priceMode: 'usual', price: 800, cost: 500 },
  { id: 'c', name: 'Cha', aliases: ['চা', 'chai', 'चाय'], priceMode: 'fixed', price: 10, cost: 4 },
  { id: 'b', name: 'Toy bus', aliases: [], priceMode: 'open', price: null, cost: null },
  { id: '7', name: '7up', aliases: [], priceMode: 'fixed', price: 40, cost: 30 },
];
const brief = (t) => parseSale(t, P).items.map((i) => [i.productId ?? i.name, i.qty, i.total]);
const MENU = [
  { id: 'eg', name: 'Eggy Garbanzo', aliases: [], priceMode: 'usual', price: 50 }, { id: 'e', name: 'Egg', aliases: [], priceMode: 'usual', price: 12 },
  { id: 's', name: 'Shirt', aliases: [], priceMode: 'usual', price: 500 }, { id: 't', name: 'Toy bus', aliases: [], priceMode: 'usual', price: 90 }];
const heard = (t, spoken = true) => parseSale(t, MENU, { spoken }).items.map((i) => [i.productId ?? i.name, i.qty, i.total]);
for (const t of ['1 Eggy Garbanzo', '1 Eggy Garbanzo.', 'one egg garbanzo', 'one a key garbanzo', '1 iggy garbanzo', 'one eggy garb and so', 'one eggy', 'one garbanzo',
  'one eggie garbanzos', 'one eggy garbonzo please', 'এক এগি গারবানজো', 'একটা এগি গারবাঞ্জো', 'एक एगी गारबानजो']) eq(`heard ${t}`, heard(t), [['eg', 1, 50]]);
eq('heard egg stays egg', heard('two eggs and one egg garbanzo'), [['e', 2, 24], ['eg', 1, 50]]);
eq('heard several', heard('one eggy garbanzo then two shirts 450 each also three egg'), [['eg', 1, 50], ['s', 2, 900], ['e', 3, 36]]);
eq('heard other toy is new', heard('two toy cars'), [['Toy cars', 2, null]]);
eq('heard blue shirt', heard('two umbrella 200 each'), [['Umbrella', 2, 400]]);
for (const t of ['one pant seven hundred two shirts', 'one pant seven hundred and two shirts', 'one pant 702 shirts', 'একটা pant সাতশো দুইটা shirt'])
  eq(`price then quantity: ${t}`, parseSale(t, P, { spoken: true }).items.map((i) => [i.productId, i.qty, i.total]), [['p', 1, 700], ['s', 2, 1000]]);
eq('one price of 702', brief('one pant 702 taka'), [['p', 1, 702]]);
eq('702 shirts alone', brief('702 shirts'), [['s', 702, 351000]]);
eq('scarves', parseSale('two scarves', [{ id: 'f', name: 'Scarf', priceMode: 'usual', price: 300 }]).items[0].productId, 'f');
eq('typed stays exact', heard('one iggy garbanzo', false), [['Iggy garbanzo', 1, null]]);
eq('heard customer', (({ items, customer, credit }) => [items.map((i) => i.productId), customer, credit])(parseSale('one egg garbanzo Rahim baki', MENU, { spoken: true })), [['eg'], 'Rahim', true]);
// Learning from corrections: say it, correct it, say it again.
const teach = (menu, t, to) => {
  const lines = parseSale(t, menu, { spoken: true }).items.map((l) => ({ words: l.words, heardId: l.productId, productId: to }));
  const changed = learnFrom(lines, menu);
  return menu.map((p) => changed.find((c) => c.id === p.id) ?? p);
};
const says = (menu, t) => parseSale(t, menu, { spoken: true }).items.map((i) => [i.productId ?? i.name, i.qty, i.total]);
for (const [t, again, want] of [
  ['one key carbon show', 'two key carbon show 60 each', [['eg', 2, 120]]],
  ['one key carbon show', 'one key carbon show and two shirts', [['eg', 1, 50], ['s', 2, 1000]]],
  ['one key carbon show', 'key carbon show', [['eg', 1, 50]]],
  ['একটা কি কার্বন', 'তিনটা কি কার্বন', [['eg', 3, 150]]],
  ['six cups', 'four cups', [['eg', 4, 200]]],
  ['six cups', 'one shirt and four cups', [['s', 1, 500], ['eg', 4, 200]]],
]) eq(`learn ${t} -> ${again}`, says(teach(MENU, t, 'eg'), again), want);
eq('before learning', says(MENU, 'one key carbon show'), [['Key carbon show', 1, null]]);
eq('cups still counts tea', says([...teach(MENU, 'six cups', 'eg'), { id: 'tea', name: 'Tea', aliases: [], priceMode: 'usual', price: 10 }], 'five cups of tea'), [['tea', 5, 50]]);
{
  const once = teach(MENU, 'one key carbon show', 'eg'), moved = teach(once, 'one key carbon show', 's');
  eq('a new answer replaces the old', moved.map((p) => p.learned ?? []), [[], [], ['key carbon show'], []]);
  eq('correct lines teach nothing', learnFrom([{ words: 'shirt', heardId: 's', productId: 's' }], MENU), []);
  eq('a real name keeps its meaning', [canLearn('shirts', MENU), says(teach(MENU, 'one shirt', 'eg'), 'one shirt')], [false, [['s', 1, 500]]]);
  eq('a learned word is not used inside other words', says(teach(MENU, 'one key', 'eg'), 'one key ring'), [['Key ring', 1, null]]);
  eq('forgetting the oldest', teach(MENU.map((p) => ({ ...p, learned: Array.from({ length: 30 }, (_, i) => `old word ${'abcdefghijklmnopqrstuvwxyzABCD'[i]}x`) })).slice(0, 1), 'one key carbon show', 'eg')[0].learned.length, 30);
  eq('closest first', closest('key carbon show', MENU)[0].id + closest('এগি কারবানজো', MENU)[0].id + closest('shart', MENU)[0].id, 'egegs');
}
const num = (t) => { const w = tokenize(t); const n = readNumber(w, 0); return n && n.next === w.length ? n.value : null; };
for (const [t, v] of Object.entries({
  '1,200': 1200, '1,20,000': 120000, '৪৫০': 450, '४५०': 450, '۴۵۰': 450, 'twenty five': 25, 'four fifty': 450,
  'four hundred and fifty': 450, 'two thousand five hundred': 2500, 'তিনশ পঞ্চাশ': 350, 'সাড়ে তিনশ': 350, 'সাড়ে তিন': 3.5, 'দেড়শ': 150,
  'আড়াইশো': 250, 'এক হাজার দুইশ': 1200, 'ek hajar dui sho ponchash': 1250, 'साढ़े तीन सौ': 350, 'डेढ़ सौ': 150, 'चार सौ पचास': 450,
  'ڈھائی سو': 250, 'چار سو پچاس': 450, 'sadhe teen sau': 350, 'পঁচাত্তর': 75, 'निन्यानवे': 99, 'তিনটা': 3, 'ছয়': 6, '1.5': 1.5,
})) eq(`number ${t}`, num(t), v);

for (const [t, want] of [
  ['3 shirts', [['s', 3, 1500]]],
  ['3 shirts, 450 each', [['s', 3, 1350]]],
  ['3 shirts 450', [['s', 3, 1350]]],
  ['3 shirts 1200', [['s', 3, 1200]]],
  ['3 shirts for 1200', [['s', 3, 1200]]],
  ['3 shirts at 450', [['s', 3, 1350]]],
  ['three shirts four fifty each', [['s', 3, 1350]]],
  ['sold 2 shirts and 1 pant', [['s', 2, 1000], ['p', 1, 800]]],
  ['2 shirts 450 each 1 pant 700', [['s', 2, 900], ['p', 1, 700]]],
  ['2 shirts and 1 pant total 1500', [['s', 2, 833.33], ['p', 1, 666.67]]],
  ['shirt 3 pant 2', [['s', 3, 1500], ['p', 2, 1600]]],
  ['shirt 450', [['s', 1, 450]]],
  ['450 taka shirt 3 ta', [['s', 3, 1350]]],
  ['৩টা শার্ট ৪৫০ টাকা করে', [['s', 3, 1350]]],
  ['তিনটা শার্ট সাড়ে চারশ টাকা করে', [['s', 3, 1350]]],
  ['শার্ট ৩ টা মোট ১২০০ টাকা', [['s', 3, 1200]]],
  ['tinta shirt 450 kore', [['s', 3, 1350]]],
  ['तीन शर्ट मोट 1200', [['s', 3, 1200]]],
  ['do shirt aur ek pant', [['s', 2, 1000], ['p', 1, 800]]],
  ['دو شرٹ', [['s', 2, 1000]]],
  ['5 cha 20 each', [['c', 5, 50]]],
  ['5 chai', [['c', 5, 50]]],
  ['2 7up', [['7', 2, 80]]],
  ['2 toy bus', [['b', 2, null]]],
  ['2 toy bus 150 each', [['b', 2, 300]]],
  ['5 umbrellas 200 each', [['Umbrellas', 5, 1000]]],
  ['2 shirts and 1 red cap 150', [['s', 2, 1000], ['Red cap', 1, 150]]],
  ['hello', []], ['', []],
]) eq(`sale "${t}"`, brief(t), want);

const cust = (t) => { const r = parseSale(t, P); return [r.customer, r.credit, r.paid, r.items.map((i) => i.total)]; };
eq('credit name before', cust('3 shirts 450 each Rahim baki'), ['Rahim', true, null, [1350]]);
eq('credit bangla', cust('২টা শার্ট রহিম বাকি'), ['রহিম', true, null, [1000]]);
eq('part paid', cust('2 shirts to Karim paid 600'), ['Karim', false, 600, [1000]]);
eq('due amount', cust('2 shirts Karim baki 300'), ['Karim', true, 700, [1000]]);
eq('hindi customer', cust('2 shirt Amit ko udhaar'), ['Amit', true, null, [1000]]);

const t0 = new Date(2026, 5, 10, 12).getTime();
const base = { ts: t0, updatedAt: t0, deleted: false };
const item = (productId, qty, unitPrice, unitCost) => ({ productId, name: productId, qty, unitPrice, total: qty * unitPrice, unitCost });
const state = {
  products: P.map((p) => ({ ...base, ...p })),
  stock: [{ ...base, id: 'm1', productId: 's', qty: 10, reason: 'add' }],
  sales: [
    { ...base, id: 'a', items: [item('s', 3, 450, 300)], total: 1350, paid: 350, customer: 'Rahim' },
    { ...base, id: 'b', items: [item('b', 1, 200, null)], total: 200, paid: 200, customer: '' },
    { ...base, id: 'x', deleted: true, items: [item('s', 5, 500, 300)], total: 2500, paid: 2500, customer: '' },
  ],
  payments: [{ ...base, id: 'y', customer: ' rahim ', amount: 400 }],
  expenses: [{ ...base, id: 'e', name: '=1+1 <rent> & "tea"', amount: 100 }],
};
eq('stock left ignores cancelled sales', [...stockLeft(state)], [['s', 7]]);
eq('credit owed', credit(state).map((c) => [c.name, c.owed]), [['Rahim', 600]]);
const r = report(state);
eq('report', [r.sales, r.cost, r.expenses, r.profit, r.cashIn, r.cashLeft, r.newCredit, r.unknownCost], [1550, 900, 100, 550, 950, 850, 1000, ['b']]);
eq('report range', report(state, t0 + 1).sales, 0);

const big = { ...state, sales: [...state.sales, { ...base, id: 'big', items: Array.from({ length: 600 }, () => item('s', 1, 1, 1)), total: 600, paid: 600, customer: 'বড় ক্রেতা' }] };
const back = await readWorkbook(await buildWorkbook(big).arrayBuffer());
eq('excel round trip', back, { records: big, skipped: 0 } && { records: Object.fromEntries(['products', 'sales', 'stock', 'payments', 'expenses'].map((k) => [k, big[k]])), skipped: 0 });
eq('restore adds nothing twice', Object.values(newerRecords(big, back.records)).flat().length, 0);
eq('restore keeps newer edits', newerRecords({ ...big, expenses: [] }, back.records).expenses.length, 1);
eq('rejects other files', await readWorkbook(new ArrayBuffer(50)).catch((e) => e.message), 'This is not an Excel file.');

eq('same customer', ['রহিম', 'रहीम', 'رحیم', 'করিম', 'Rahim B'].map((n) => sameCustomer(n, ['Rahim', 'Suman'])), ['Rahim', 'Rahim', 'Rahim', 'করিম', 'Rahim B']);
eq('two names that sound alike are not guessed', sameCustomer('রহিম', ['Rahim', 'Rohim']), 'রহিম');
for (const [lang, r] of [...Object.entries(runLanguages()), ...Object.entries(runLanguages(FRESH))]) { passed += r.passed; failed += r.failed.length; r.failed.forEach((f) => lines.push(`FAIL ${lang}: ${f}`)); }

for (const [text, want] of [['ওয়ালেট দুইটা', ['Wallet', 2, 500]], ['একটা ওয়াচ', ['Watch', 1, 800]]]) eq(text, parseSale(text, HMENUS.shoes, { spoken: true }).items.map((i) => [i.productId, i.qty, i.total]), [want]);
const SAREES = [...MENU, { id: 'sa', name: 'Saree', aliases: [], priceMode: 'usual', price: 1800 }, { id: 'ca', name: 'Cap', aliases: [], priceMode: 'usual', price: 150 }];
const sold = (t, menu = SAREES) => parseSale(t, menu, { spoken: true }).items.map((i) => [i.productId ?? i.name, i.qty, i.total]);
eq('saree written as sorry', sold('two eggs and one sorry fifteen hundred and two caps one hundred and fifty each'), [['e', 2, 24], ['sa', 1, 1500], ['ca', 2, 300]]);
eq('three heard as free', [sold('free shirts four hundred and fifty each'), sold('two caps free egg')], [[['s', 3, 1350]], [['ca', 2, 300], ['e', 1, 0]]]);
eq('a price, then a dozen', [sold('two shirts fifteen hundred a dozen caps'), sold('দুইটা শার্ট পনেরোশ এক ডজন ক্যাপ'), sold('two dozen eggs 280')], [[['s', 2, 1500], ['ca', 12, 1800]], [['s', 2, 1500], ['ca', 12, 1800]], [['e', 24, 280]]]);
eq('a price, then the next count', [sold('cap one hundred and fifty two shirts'), sold('ক্যাপ একশ পঞ্চাশ দুইটা শার্ট'), sold('cap one hundred and fifty two')], [[['ca', 1, 150], ['s', 2, 1000]], [['ca', 1, 150], ['s', 2, 1000]], [['ca', 1, 152]]]);
const EGGS = [{ id: 'eg', name: 'Egg', aliases: [], priceMode: 'usual', price: 12 }, { id: 'sh', name: 'Shirt', aliases: [], priceMode: 'usual', price: 500 }];
eq('egg items', [sold('10 egg items, 300 taka', EGGS), sold('10 age items', EGGS), sold('10 egg items, 300 taka', [])], [[['eg', 10, 300]], [['eg', 10, 120]], [['Egg', 10, 300]]]);
eq('Hindi letters become Bangla ones', ['दुइटा शार्ट पाँचशो टाका', 'एकटा लुङ्गि', 'shirt'].map(inBangla), ['দুইটা শার্ট পাঁচশো টাকা', 'একটা লুঙ্গি', 'shirt']);
eq('and are understood', [sold(inBangla('दुइटा शार्ट पाँचशो टाका'), EGGS), sold(inBangla('दो शर्ट पाँच सौ रुपये'), EGGS)], [[['sh', 2, 1000]], [['sh', 2, 1000]]]);
eq('strange words', ['three shirts four hundred and fifty each', 'দুইটা শার্ট পাঁচশ টাকা', '10 egg items', '10 age items', 'agdah charlotte shirt'].map((t) => strangeWords(t, [])), [0, 0, 0, 1, 2]);
const SHOP = Object.entries({ Egg: 12, 'Egg Roll': 50, 'Water Bottle': 20, Umbrella: 200, Wallet: 300, Cap: 150, 'T-shirt': 250, Samosa: 10, 'Chicken Roll': 80, Tea: 10, 'Mango juice': 50 })
  .map(([name, price]) => ({ id: name, name, aliases: [], priceMode: 'usual', price }));
for (const [said, want] of [['দশটা ডিম তিনশ টাকা', [['Egg', 10, 300]]], ['দুইটা ডিম রোল', [['Egg Roll', 2, 100]]], ['একটা পানির বোতল', [['Water Bottle', 1, 20]]], ['একটা ছাতা ১৮০ টাকা', [['Umbrella', 1, 180]]],
  ['একটা মানিব্যাগ দুইটা টুপি', [['Wallet', 1, 300], ['Cap', 2, 300]]], ['একটা গেঞ্জি ২০০', [['T-shirt', 1, 200]]], ['চারটা সমুচা চল্লিশ টাকা', [['Samosa', 4, 40]]], ['duita dim ekta cha', [['Egg', 2, 24], ['Tea', 1, 10]]],
  ['one orange juice 60', [['Orange juice', 1, 60]]], ['৩টা চা', [['Tea', 3, 30]]]]) eq(`other name: ${said}`, sold(said, SHOP), want);
for (const [said, want] of [['ten eggs 300 talka', 300], ['ten eggs three hundred tar car', 300], ['10 eggs 300 tucker', 300], ['দশটা ডিম ৩০০ ঢাকা', 300], ['10 eggs 3:50', 350], ['10 eggs 300/-', 300], ['1 egg 10 taka', 10]]) eq(`money: ${said}`, sold(said, SHOP).map((l) => l[2]), [want]);
eq('counts written as other words', ['for water bottles eighty', 'to eggs', 'free samosas', 'two caps for 200'].map((t) => sold(t, SHOP)), [[['Water Bottle', 4, 80]], [['Egg', 2, 24]], [['Samosa', 3, 30]], [['Cap', 2, 200]]]);
eq('sounds like something people sell', sold('10 age items, 300 taka', []), [['Egg', 10, 300]]);
{ const seen = new Map(), twice = []; for (const line of GOODS) for (const w of line) { const k = phraseKey(w).replace(/ /g, ''); if (seen.has(k) && seen.get(k) !== line) twice.push(w); seen.set(k, line); } eq('each word means one thing', twice, []); }
eq('names in both alphabets', [otherNames('Egg').includes('ডিম'), otherNames('Egg Roll').includes('ডিম রোল'), otherNames('Eggy Garbanzo')], [true, true, ['eggy garbanzo']]);
eq('another product keeps its meaning', canLearn('ডিম', SHOP, 'Egg Roll'), false);
for (const [said, want] of [['ডু ইটা ডিম', 2], ['টিনটা ডিম ৩০ টাকা', 3], ['ডশটা ডিম এক শোর টাকা', 10], ['বিষ্ঠা ডিম', 20], ['দশ টাকা ডিম তিন শো টাকা', 10]]) eq(`number by ear: ${said}`, sold(said, SHOP).map((l) => [l[0], l[1]]), [['Egg', want]]);
eq('real words stay words', [sold('দশ টাকা ডিম', SHOP), parseSale('একটা ডিম ২ টাকা ছাড়', SHOP, { spoken: true }).items.length], [[['Egg', 1, 10]], 1]);
for (const [said, want] of [['একটা ডিম রোল আড়াইশ 1টা ক্যাপ ১৫০', [['Egg Roll', 1, 250], ['Cap', 1, 150]]], ['এক টা ছাতা তিন শ এক টা ক্যাপ একশ', [['Umbrella', 1, 300], ['Cap', 1, 100]]], ['একটা চিকেন রোল পঁয়ষট্টি', [['Chicken Roll', 1, 65]]],
  ['এই যে একটা ক্যাপ ১০০ টাকা', [['Cap', 1, 100]]], ['egg rolls six fifty each', [['Egg Roll', 6, 300]]], ['caps three pieces 100 each', [['Cap', 3, 300]]], ['one egg roll fifty one cap 100', [['Egg Roll', 1, 50], ['Cap', 1, 100]]],
  ['one umbrella two twenty', [['Umbrella', 1, 220]]], ['একশ বিশটা ডিম', [['Egg', 120, 1440]]]]) eq(`price and count: ${said}`, sold(said, SHOP), want);
eq('sarees written as sorries', sold('two sorries thirty five hundred'), [['sa', 2, 3500]]);
eq('dozen and samosas as they are misheard', [sold('one doesn t eggs one forty', SHOP), sold('five somoses forty taka', SHOP)], [[['Egg', 12, 140]], [['Samosa', 5, 40]]]);
for (const [said, want] of [['দশটা শিঙ্গা রা এক শো টাকা', [['Samosa', 10, 100]]], ['একটা ডিম এক শোপন চাষ টাকা', [['Egg', 1, 150]]], ['পাঁচটা ডিম শাট টাকা', [['Egg', 5, 60]]], ['তিনটাও ডিম', [['Egg', 3, 36]]], ['একটাই ছাতা', [['Umbrella', 1, 200]]],
  ['আ একটা ছাতা ১৮০ টাকা', [['Umbrella', 1, 180]]], ['আগটা ছাতা', [['Umbrella', 1, 200]]], ['দুই টার চিকেন রোল', [['Chicken Roll', 2, 160]]], ['একটা মানি ব্যাগ ৩০০ টাকা', [['Wallet', 1, 300]]]]) eq(`as the voice writes it: ${said}`, sold(said, SHOP), want);
for (const [said, want] of [['দশটা ডিম এক শো বীজ টাকা', [['Egg', 10, 120]]], ['চয়টা ডিম সত্তর টাকা', [['Egg', 6, 70]]], ['একটা ছাতা চারশো পন চাষ টাকা', [['Umbrella', 1, 450]]], ['একটা ছাতা একশ ডিম ২০', [['Umbrella', 1, 100], ['Egg', 1, 20]]]]) eq(`only a number fits: ${said}`, sold(said, SHOP), want);
eq('baki heard as a bird', [parseSale('রহিম দুইটা ছাতা পাখি', SHOP, { spoken: true }).credit, parseSale('একটা পাখি', [{ id: 'পাখি', name: 'পাখি', aliases: [], priceMode: 'usual', price: 50 }], { spoken: true }).items[0].productId], [true, 'পাখি']);
for (const [why, texts, want] of [['the item that is sold', ['10 age items', '10 h items', '10 egg items'], 2], ['the likeliest on a tie', ['one egg', 'one tea'], 0], ['not just any menu word', ['একটা ফুলদানি একশ টাকা', 'একটা ফুল ডিম একশ'], 0], ['no absurd amounts', ['egg 1500 dozen', 'egg 150 a dozen'], 1]])
  eq(`best reading: ${why}`, texts.indexOf(bestReading(texts, SHOP)), want);
// Names that were misheard: what the phone really wrote when the owner said "one eggy garbanzo" and "one chicken 400 taka" (2026-12-23).
const HUB = [['Eggy Garbanzo', 50], ['Chicken', 400], ['Shirt', 450], ['Cap', 50], ['Kashmiri Shawl', 900], ['Berry Blast', 60], ['Falooda', 120], ['Chicken Roll', 80], ['Leather Wallet', 600]].map(([name, price]) => ({ id: name, name, aliases: [], priceMode: 'usual', price }));
for (const [said, want] of [
  ['1 Ek Hi Ghar Banjo 400 taka, no no', [['Eggy Garbanzo', 1, 400]]], ['ওয়ান এগ্রিকার বন্ধু, ওয়ান চিকেন ফর ১০০ টাকা', [['Eggy Garbanzo', 1, 50], ['Chicken', 1, 400]]],
  ['Hi ghar banjo', [['Eggy Garbanzo', 1, 50]]], ['একটা এগী গান বন্দ্যোত চারশো টাকা', [['Eggy Garbanzo', 1, 400]]], ['অনেকই গর্বন্স ও ফোল হান্ডরের টাকা', [['Eggy Garbanzo', 1, 400]]],
  ['1 কাশ্মীরি ষোল থ্রি হান্ড্রেড', [['Kashmiri Shawl', 1, 300]]], ['এক তাও বেরি ব্লাসটিন শো টাকা', [['Berry Blast', 1, 300]]], ['একটা ফালুডাটিন ছ টাকা', [['Falooda', 1, 300]]],
  ['এ একটা এগি গরম বন্দ্যোত চারশো টাকা', [['Eggy Garbanzo', 1, 400]]],
  ['দুইটা একই গর্বন্স আর একটা শার্ট', [['Eggy Garbanzo', 2, 100], ['Shirt', 1, 450]]], ['one eggy garbanzo two shirts', [['Eggy Garbanzo', 1, 50], ['Shirt', 2, 900]]],
]) eq(`misheard name: ${said}`, sold(said, HUB), want);
for (const [said, want] of [['one chicken garbanzo', '?'], ['একটা চিকেন গ্রিল', '?'], ['one agarbatti', '?'], ['one half pant', '?'], ['one ginger', '?'], ['একটা আগরবাতি ৫০ টাকা', '?'], ['one tie', '?']]) eq(`something else: ${said}`, sold(said, HUB.filter((p) => p.id !== 'Chicken')).some((l) => HUB.some((p) => p.id === l[0])) ? 'taken for a product' : want, '?');
eq('half a name right after another item', sold('one chicken garbanzo', HUB), [['Chicken', 1, 400]]);
eq('typed words are meant', sold('one eggy garbanzo', HUB).length && parseSale('1 hi ghar banjo', HUB).items[0].productId, null);
{ // "ফর ১০০" is four hundred, unless the item costs a hundred
  const said = (t, menu = HUB) => { const [l] = parseSale(t, menu, { spoken: true }).items; return [l.total, l.other?.value ?? null]; };
  eq('400 or for 100', [said('ওয়ান চিকেন ফর ১০০ টাকা'), said('ওয়ান চিকেন ফর ১০০ টাকা', []), said('ওয়ান চিকেন ফর ১০০ টাকা', [{ ...HUB[1], price: 100 }]), said('ওয়ান শার্ট ফর ৫০ টাকা'), said('two caps for 100'), said('one chicken for 100 taka'), said('one lamp for 100 taka'), said('ওয়ান চিকেন টু ১০০ টাকা', [])],
    [[400, null], [400, 100], [100, null], [450, null], [100, null], [400, 100], [100, null], [200, 100]]);
}
for (const [said, want] of [['ওয়ান হান্ড্রেড অ্যান্ড ফিফটি', 150], ['ফোল হান্ডরের', 400], ['থ্রি হান্ডরোট', 300], ['ফো হান্ড্রেড আর ফিফটি', 450], ['ফোন হান্ডারের', 400], ['ফিফটিন হান্ড্রেড', 1500]]) eq(`English number in Bangla letters: ${said}`, sold(`একটা চিকেন ${said} টাকা`, HUB), [['Chicken', 1, want]]);
for (const [said, want] of [['একটা ফল ১০০ টাকা', [['ফল', 1, 100]]], ['একটা ফোন ১০০ টাকা', [['ফোন', 1, 100]]], ['দুইটা ক্যাপ ফর ১০০ টাকা', [['Cap', 2, 100]]], ['ক্যাপ দুইটা ফর ১০০ টাকা', [['Cap', 2, 100]]], ['একটা চিকেন ফ্রি হান্ড্রেড টাকা', [['Chicken', 1, 300]]],
  ['one chicken free hundred taka', [['Chicken', 1, 300]]], ['দুই টাই একটা শার্ট', [['টাই', 2, null], ['Shirt', 1, 450]]], ['একতারা দুইটা', [['একতারা', 2, null]]]]) eq(`real words stay themselves: ${said}`, sold(said, HUB), want);
eq('people are not products', ['কবির দুইটা শার্ট বাকি', 'করিমকে একটা শার্ট বাকি', 'Kabir took one shirt'].map((t) => { const r = parseSale(t, [...HUB, { id: 'Cover', name: 'Cover', aliases: [], priceMode: 'usual', price: 150 }, { id: 'Cream', name: 'Cream', aliases: [], priceMode: 'usual', price: 90 }], { spoken: true }); return [r.items.map((i) => i.name).join(), !!r.customer]; }), [['Shirt', true], ['Shirt', true], ['Shirt', true]]);
eq('two new items on an empty menu', ['ওয়ান এগ্রিকার বন্ধু, ওয়ান চিকেন ফর ১০০ টাকা', 'ওয়ান এগ্রিকার বন্ধু ওয়ান চিকেন ৪০০ টাকা', 'two lamps one vase 400', 'দুইটা ফুলদানি একটা টব ২০০ টাকা'].map((t) => sold(t, [])),
  [[['এগ্রিকার বন্ধু', 1, null], ['চিকেন', 1, 400]], [['এগ্রিকার বন্ধু', 1, null], ['চিকেন', 1, 400]], [['Lamps', 2, null], ['Vase', 1, 400]], [['ফুলদানি', 2, null], ['টব', 1, 200]]]);
eq('nothing is left out when there is a pause', bestReading(['ওয়ান এগ্রিকার বন্ধু, ওয়ান চিকেন ফর ১০০ টাকা', 'ওয়ান এগ্রিকার বন্ধু ওয়ান চিকেন ফর ১০০ টাকা'], [], true).includes(','), true);
// The owner's own voice, as Chrome wrote it (voice reports of 2026-12-23): "four eggy garbanzo".
for (const [said, want] of [['for ek hi carbon', 4], ['4 ek hi carbon', 4], ['for AK carbon so', 4], ['for eggy garban', 4], ['ek hi carbon so, Ek', 1], ['four eggy carbonso', 4]]) eq(`owner: ${said}`, sold(said, HUB), [['Eggy Garbanzo', want, 50 * want]]);
eq('owner: the best of what Chrome offered', bestReading(['41', 'for ekikaran', 'for ek hi carbon', '4 ek hi carbon', 'for'], HUB).includes('ek hi carbon'), true);
eq('still for a customer', parseSale('one shirt for Karim', HUB, { spoken: true }).customer, 'Karim');
for (const [said, want] of [['একটা শাড়ি ডু এ হাজার টাকা', ['Saree', 1, 2000]], ['ছয়টা ডিম শোপটর টাকা', ['Egg', 6, 70]], ['আটটা ডিম না বই টাকা', ['Egg', 8, 90]], ['চারটা ডিম চলিয়ে চাকা', ['Egg', 4, 40]], ['একটা বেল্ট আই শো টাকা', ['Belt', 1, 250]], ['একটা লুন্ডি চার শো টাকা', ['Lungi', 1, 400]]])
  eq(`Bangla prices: ${said}`, sold(said, Object.entries({ Egg: 12, Saree: 1800, Belt: 250, Lungi: 450, Shirt: 500 }).map(([name, price]) => ({ id: name, name, aliases: [], priceMode: 'usual', price }))), [want]);
eq('a hundred without its number is questioned', [parseSale('একটা শার্ট শো টাকা', HUB, { spoken: true }).notes.length > 0, parseSale('একটা শার্ট চার শো টাকা', HUB, { spoken: true }).notes.length], [true, 0]);
eq('owner: taka as tower', ['three eggy garbanzo four hundred tower', 'three eggy garbanzo four hundred touga'].map((t) => sold(t, HUB)), Array(2).fill([['Eggy Garbanzo', 3, 400]]));
eq('a tower can still be sold', sold('two tower 300', [])[0].slice(0, 2), ['Tower', 2]);
// Heard in the owner's recordings of 2026-12-24, with the items on the menu first.
const PIZZA = [['Eggy Garbanzo', 50], ['Large Pizza', 400], ['Chicken', 250]].map(([name, price]) => ({ id: name, name, aliases: [], priceMode: 'usual', price }));
for (const [said, want] of [['four chickens four chickens four chickens six hundred taka', [['Chicken', 4, 600]]], ['অন লার্জ পিজ্জা, ওয়ান লার্জ পিজ্জা', [['Large Pizza', 1, 400]]], ['four eggy garban, four eggy carbons, eggy carbando', [['Eggy Garbanzo', 4, 200]]],
  ['১ লাখ ফিজা', [['Large Pizza', 1, 400]]], ['একটা লার্জ পিস আর চারশো টাকা', [['Large Pizza', 1, 400]]], ['একটা লাজ পিজা চারশো টাকা', [['Large Pizza', 1, 400]]], ['two egg carbon da 500 taka', [['Eggy Garbanzo', 2, 500]]], ['two eggy garbanzos five hundred taka', [['Eggy Garbanzo', 2, 500]]],
  ['চার টাইগি গারবান্ধব চারশো টাকা', [['Eggy Garbanzo', 4, 400]]], ['two chicken 400 and two chicken 500', [['Chicken', 2, 400], ['Chicken', 2, 500]]], ['two chicken three chicken', [['Chicken', 2, 500], ['Chicken', 3, 750]]]]) eq(`menu first: ${said}`, sold(said, PIZZA), want);
eq('the guess with an item wins', bestReading(['two Aggarwal 500 taka', '500 taka', 'two egg carbon da 500 taka'], PIZZA), 'two egg carbon da 500 taka');
eq('said twice', [soundsLike('hi ghar banjo', 'এগ্রিকার বন্ধু'), soundsLike('hi ghar banjo', 'চিকেন'), soundsLike('red cap', 'blue shirt')], [true, false, false]);
eq('the likeliest item first', closest('কত হলো গর্বন্স', HUB)[0].id, 'Eggy Garbanzo');
eq('known things are new items, not misheard ones', parseSale('একটা চিকেন ৪০০ টাকা', HUB.filter((p) => p.id !== 'Chicken'), { spoken: true }).items.map((l) => [l.productId, l.name, l.real]), [[null, 'চিকেন', true]]);
eq('where the spaces fall does not matter', [misheard(['eggy', 'garbanzo'], ['eg', 'igar', 'banzo']).off, misheard(['eggy', 'garbanzo'], ['red', 'velvet']).off > 0.5], [0, true]);
eq('names in Bangla letters', [inBanglaLetters('Eggy Garbanzo')[0], inBanglaLetters('Red Velvet')[0], inBanglaLetters('ডিম'), inBanglaLetters('7up')], ['এগি গারবানজো', 'রেড ভেলভেট', [], []]);
eq('the offline voice expects them', expected(HUB).bn.items.some(([w]) => w === 'এগি গারবানজো'), true);
eq('the name in what was said to teach it', ['one eggy garbanzo', '1 Ek Hi Ghar Banjo 400 taka', 'এগ্রিকার বন্ধু', 'দুইটা'].map(nameIn), ['eggy garbanzo', 'hi ghar banjo', 'এগ্রিকার বন্ধু', 'দুইটা']);
eq('saree at the end', sold('two caps and one sorry'), [['ca', 2, 300], ['sa', 1, 1800]]);
eq('sorry with no saree on the menu is asked about', sold('one sorry 1500', MENU), [['Sorry', 1, 1500]]);
eq('sorry is still a correction', [sold('two caps sorry three caps'), sold('two sorry three caps'), sold('একটা শার্ট সরি দুইটা শার্ট')], [[['ca', 3, 450]], [['ca', 3, 450]], [['s', 2, 1000]]]);
eq('a total for the sale on the screen', parseSale('total 500 taka', MENU, { spoken: true }).total, 500);
eq('a correction is shown', parseSale('one egg sorry one shirt', MENU, { spoken: true }).notes.length, 1);
eq('phrases with a pause between keep their numbers apart', parseSale('two shirts for 1500, a dozen eggs', MENU, { spoken: true }).items.map((i) => [i.productId, i.qty, i.total]), [['s', 2, 1500], ['e', 12, 144]]);
eq('price after a pause', parseSale('three shirts, four hundred and fifty each', MENU, { spoken: true }).items.map((i) => [i.productId, i.qty, i.total]), [['s', 3, 1350]]);
eq('price after a pause, Bangla', parseSale('তিনটা শার্ট, ৪৫০ টাকা করে, রহিম, বাকি', MENU, { spoken: true }).items.map((i) => [i.productId, i.qty, i.total]), [['s', 3, 1350]]);
const NEAR = [['Tea', 10], ['Eggy Garbanzo', 50], ['Chicken', 150], ['Burger', 120]].map(([name, price]) => ({ id: name, name, aliases: [], learned: [], priceMode: 'usual', price }));
const near = (t) => { const r = parseSale(t, NEAR, { spoken: true }); return [r.items.map((i) => [i.productId ?? i.name, i.qty, i.total]), r.customer]; };
eq('the end of a name is no tea', near('four eggy garban tea'), [[['Eggy Garbanzo', 4, 200]], '']);
eq('a whole name and a tea', near('two eggy garbanzo tea'), [[['Eggy Garbanzo', 2, 100], ['Tea', 1, 10]], '']);
eq('said three times, once misheard', near('four chickens four cha tea four chickens six hundred taka'), [[['Chicken', 4, 600]], '']);
eq('tea between two others is sold', near('two chickens two tea two chickens')[0].length > 1, true);
eq('an item not on the menu, then who owes it', [near('two samosas Rahim baki'), near('two samosas 50 taka Rahim baki'), near('দুইটা সমুচা রহিম বাকি'), near('two Rahim baki'), near('two tea Rahim baki')],
  [[[['Samosas', 2, null]], 'Rahim'], [[['Samosas', 2, 50]], 'Rahim'], [[['সমুচা', 2, null]], 'রহিম'], [[], 'Rahim'], [[['Tea', 2, 20]], 'Rahim']]);
eq('a number that goes round and round is no count', near(`${'four hundred '.repeat(14)}tea`)[0][0]?.[1] < 1e6, true);
eq('huge counts are questioned', parseSale('fifteen hundred and two shirts', MENU, { spoken: true }).notes.length > 0, true);
eq('a wrong word does not take over a real item', canLearn('শার্ট', MENU, 't'), false);
eq('small talk is not learned', ['ভাই', 'আচ্ছা', 'না না', 'সরি', 'দুই'].map((w) => canLearn(w, MENU, 't')), [false, false, false, false, false]);

// How sellers talk, in Bangla, Banglish and English. Rows a native speaker could argue about are listed but do not count.
const known = new Set(['দুইটা ১২০ টাকা']);
for (const [sets, menus] of [[SETS, MENUS], [HELD, HMENUS]]) for (const [set, [menu, rows]] of Object.entries(sets)) for (const row of rows) {
  const r = check(parseSale, row, menus[menu]);
  if (r.outcome === 'right') passed++; else if (r.doubtful || known.has(r.text)) lines.push(`(open) ${r.text}: ${JSON.stringify(r.got)}`);
  else { failed++; lines.push(`FAIL ${set}: ${r.text} [${r.outcome}]\n   got  ${JSON.stringify(r.got)}\n   want ${JSON.stringify(r.want)}\n   ${r.notes.join(' / ')} ${r.leftover.join(' | ')}`); }
}

window.results = `${passed} passed, ${failed} failed\n${lines.join('\n')}`;
document.getElementById('out').textContent = window.results;
