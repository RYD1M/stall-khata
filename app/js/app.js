import { state, start, save, saveSettings, erase, record, onOutsideChange } from './store.js';
import { parseSale, sameCustomer, priceLine, spreadTotal, money, tokenize, closest, howFar, soundsLike, phraseKey, bestReading, strangeWords } from './parser.js';
import { canLearn, learnFrom, nameIn } from './learn.js';
import { numberWord, normaliseDigits } from './numbers.js';
import { sound } from './sound.js';
import { live, stockLeft, credit, report, customerKey, startOfDay, addDays, dayKey } from './calc.js';
import { buildWorkbook, readWorkbook, newerRecords } from './export.js';
import { XLSX_TYPE } from './xlsx.js';
import * as voice from './voice.js';
import { expected } from './expected.js';

const $ = (s, root = document) => root.querySelector(s);
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
const fmt = (n) => (n < 0 ? '−' : '') + (state.settings.currency ?? '') + Math.abs(n).toLocaleString('en-IN', { maximumFractionDigits: 2 });
const qtyText = (n) => n.toLocaleString('en-IN', { maximumFractionDigits: 3 });
const clock = (ts) => new Date(ts).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' });
const day = (ts) => {
  const today = startOfDay(Date.now()), d = startOfDay(ts);
  if (d === today) return 'Today';
  if (d === addDays(today, -1)) return 'Yesterday';
  return new Date(ts).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' });
};
/** Reads a typed number; blank or invalid gives null. */
const read = (v) => { const s = normaliseDigits(String(v ?? '')).replace(/[,\s]/g, ''); const n = Number(s); return s && Number.isFinite(n) && n >= 0 ? n : null; };
const product = (id) => state.products.find((p) => p.id === id);
const sheet = $('#sheet');

const emptyCart = () => ({ lines: [], customer: '', pay: 'full', received: '', sentences: [] });
let cart = emptyCart();
let tab = 'sell';
let period = 'today';
let find = '';

/* ---------- drawing ---------- */

function draw() {
  if (tab !== 'sell') voice.cancel();
  // Redrawing replaces the buttons, so give keyboard focus back to the same one.
  const held = document.activeElement?.dataset?.do ? { ...document.activeElement.dataset } : null;
  $('#shop').textContent = state.settings.shop || 'Stall Khata';
  document.querySelectorAll('nav button').forEach((b) => b.toggleAttribute('aria-current', b.dataset.tab === tab));
  $('#main').innerHTML = { sell: sellView, products: productsView, credit: creditView, money: moneyView }[tab]();
  $('#composer').hidden = tab !== 'sell' || noItems();
  if (tab !== 'products' || noItems()) removing = false;
  document.body.dataset.view = tab;
  drawCartBar();
  filterTiles();
  if (held && !sheet.open) [...document.querySelectorAll(`[data-do="${held.do}"]`)].find((b) => b.dataset.id === held.id && b.dataset.by === held.by)?.focus({ preventScroll: true });
}

/** Nothing to sell yet: adding items is the only thing the first page offers. */
const noItems = () => !live(state.products).length;
let removing = false; // the list of products shows a Remove button on every row

function filterTiles() {
  const want = customerKey(find);
  document.querySelectorAll('.tile[data-names]').forEach((t) => { t.hidden = !!want && !t.dataset.names.includes(want); });
}

/** 0 of something is not sold, whatever total was typed for it. An open question does not count yet, unless all is given. */
const cartTotal = (all = false) => money(cart.lines.reduce((s, l) => s + (l.qty === 0 || (l.unsure && !all) ? 0 : l.total ?? 0), 0));

/** What a line still needs before it can be sold. */
const lacks = (l) => (l.unsure ? 'Which item?' : l.total == null ? 'Price needed' : '');

/** Stock of every counted product before this sale. A saved sale that is being changed is put back first. */
function inStock() {
  const stock = stockLeft(state);
  for (const i of cart.editing?.items ?? []) if (stock.has(i.productId)) stock.set(i.productId, stock.get(i.productId) + i.qty);
  return stock;
}
/** Red when it is gone, amber when it is nearly gone. */
const shade = (s) => (s.bad ? 'bad' : s.low ? 'low' : '');
/** What is left of a product once the sale on the screen is made: { left, text, bad }, or null when it is not counted. */
function leftOf(id, stock) {
  if (!stock.has(id)) return null;
  const had = stock.get(id), left = Math.round((had - cart.lines.reduce((s, l) => s + (l.productId === id ? l.qty ?? 0 : 0), 0)) * 1000) / 1000;
  return { left, bad: left <= 0, low: left > 0 && left <= 5, text: left > 0 ? `${qtyText(left)} left` : left === 0 || had <= 0 ? 'None left' : `Only ${qtyText(had)} in stock` };
}
/** Someone owes, or paid only a part: the quick "Paid" button must not wipe that out. */
const owing = () => cart.pay !== 'full' && !!(cart.customer.trim() || cart.received);

/* The sale being entered survives a reload or a closed app. */
const KEPT = 'stall-cart';
let keptHere = false;
function keepCart() {
  const c = cart.editing ? cart.waiting : cart;
  try {
    if (!c.lines.length) { if (keptHere) localStorage.removeItem(KEPT); keptHere = false; return; } // another window may have a sale of its own
    keptHere = true;
    const place = (l) => (c.lines.includes(l) ? c.lines.indexOf(l) : l);
    localStorage.setItem(KEPT, JSON.stringify({ at: Date.now(), lines: c.lines, customer: c.customer, pay: c.pay, received: c.received,
      sentences: c.sentences.map((s) => ({ ...s, instead: null, asItems: [...s.asItems], lines: s.lines.map(place) })) }));
  } catch { /* storage is blocked or full: only this safety net is lost */ }
}
function bringCartBack() {
  try {
    const c = JSON.parse(localStorage.getItem(KEPT) ?? 'null');
    if (!c || Date.now() - c.at > 12 * 3600e3) return;
    const sentences = c.sentences.map((s) => ({ ...s, asItems: new Set(s.asItems), lines: s.lines.map((l) => c.lines[l] ?? l) }));
    const lines = c.lines.filter((l) => !l.unsure && (!l.productId || live(state.products).some((p) => p.id === l.productId)));
    keptHere = true;
    if (lines.length) { cart = { ...emptyCart(), customer: c.customer, pay: c.pay, received: c.received, lines, sentences }; forgetEmpty(); }
  } catch { localStorage.removeItem(KEPT); }
}

/** The sale being entered: a bar above the menu on phones, a panel at the side on computers. */
function drawCartBar() {
  const bar = $('#cartbar'), n = cart.lines.reduce((s, l) => s + l.qty, 0), some = cart.lines.length > 0;
  const needs = cart.lines.map(lacks).find(Boolean) ?? '';
  const owes = owing() ? [cart.customer.trim(), cart.pay === 'none' ? 'baki' : 'part paid'].filter(Boolean).join(' · ') : '';
  const at = $('.lines', bar)?.scrollTop ?? 0, stock = inStock();
  const leftHere = (l) => { const s = leftOf(l.productId, stock); return s ? ` · <span class="${shade(s)}">${s.text}</span>` : ''; };
  bar.hidden = tab !== 'sell' || (!some && noItems());
  bar.classList.toggle('empty', !some);
  bar.innerHTML = `<h2>This sale</h2>${some ? '<button class="wipe" data-do="clearSale" aria-label="Clear this sale"><i>✕</i><span>Clear</span></button>' : ''}
    ${some ? '' : '<p class="hint">Tap an item, or tap the mic and say it.</p>'}
    <ul class="lines">${cart.lines.map((l, i) => `<li class="${l === cart.now ? 'now' : ''}"><span><b>${esc(l.name || 'New item')}</b><small><span class="${lacks(l) ? 'bad' : ''}">${lacks(l) || fmt(l.total)}</span>${leftHere(l)}</small></span>
      <button data-do="bump" data-id="${i}" data-by="-1" aria-label="One less ${esc(l.name)}">−</button><output>${qtyText(l.qty ?? 0)}</output>
      <button data-do="bump" data-id="${i}" data-by="1" aria-label="One more ${esc(l.name)}">+</button><button class="x" data-do="dropLine" data-id="${i}" aria-label="Remove ${esc(l.name)}">✕</button></li>`).join('')}</ul>
    <button class="sum" data-do="review" ${some ? '' : 'disabled'}><span>${qtyText(n)} ${n === 1 ? 'item' : 'items'} ${some ? `<u class="${needs ? 'bad' : ''}">${esc(needs || owes || 'Edit')}</u>` : ''}</span><strong>${fmt(cartTotal())}</strong></button>
    <button class="baki" data-do="sellOnCredit" ${some ? '' : 'disabled'}>Baki</button>
    <button class="paid ${needs || owes ? 'waiting' : ''}" data-do="sellPaid" ${some ? '' : 'disabled'}>Paid ✓</button>`;
  $('.lines', bar).scrollTop = at;
  keepCart();
}

function sellView() {
  const stock = inStock();
  const items = live(state.products).sort((a, b) => a.ts - b.ts); // fixed order, so each product keeps its place
  const r = report(state, startOfDay(Date.now()));
  const today = live(state.sales).filter((s) => s.ts >= startOfDay(Date.now())).sort((a, b) => b.ts - a.ts);
  const tiles = items.map((p) => {
    const n = cart.lines.filter((l) => l.productId === p.id).reduce((s, l) => s + l.qty, 0);
    const l = leftOf(p.id, stock);
    return `<div class="tile${n ? ' picked' : ''}" data-names="${esc(customerKey([p.name, ...p.aliases].join(' ')))}"><button class="pick" data-do="tile" data-id="${esc(p.id)}">
      <b>${esc(p.name)}</b><span>${p.priceMode === 'open' ? 'Ask price' : fmt(p.price)}</span>
      ${l ? `<small class="${shade(l)}">${l.text}</small>` : ''}
      </button><div class="count"><button data-do="untile" data-id="${esc(p.id)}" aria-label="One less ${esc(p.name)}" ${n ? '' : 'disabled'}>−</button>
      <output>${qtyText(n)}</output><button data-do="tile" data-id="${esc(p.id)}" aria-label="One more ${esc(p.name)}">+</button></div></div>`;
  }).join('');
  const sold = today.length ? `<div class="today"><h2>Today’s sales</h2><strong>${fmt(r.sales)}</strong></div>
    <ul class="rows">${today.map((s) => `<li><button class="row" data-do="sale" data-id="${esc(s.id)}"><span><b>${esc(saleText(s))}</b><small>${clock(s.ts)}${s.total > s.paid ? ` · ${esc(s.customer)} owes ${fmt(money(s.total - s.paid))}` : ''} · tap to change</small></span><span class="end">${fmt(s.total)}</span></button></li>`).join('')}</ul>` : '';
  if (!items.length) return `<div class="start first"><h1>Add your items first</h1><p>Type what you sell and the price. After that, just say or tap each sale.</p><button class="main" data-do="addItems">Add your items</button></div>${installTip()}${sold}`;
  return `${backupTip()}
    ${items.length > 8 ? `<input type="search" id="find" value="${esc(find)}" placeholder="Find a product" aria-label="Find a product">` : ''}
    <div class="tiles">${tiles}<button class="tile new" data-do="addItems"><b>+ Add item</b><span>Name and price</span></button></div>
    ${sold}`;
}
const saleText = (s) => s.items.map((i) => `${qtyText(i.qty)} ${i.name}`).join(', ');

function productsView() {
  const left = stockLeft(state);
  const items = live(state.products).sort((a, b) => a.name.localeCompare(b.name));
  return `<div class="bar"><h1>Products</h1>${items.length ? `<button data-do="removeMode" aria-pressed="${removing}">${removing ? 'Done' : 'Remove'}</button>` : ''}${removing ? '' : '<button class="main" data-do="editProduct">Add product</button>'}</div>
    ${items.length ? '' : '<div class="start"><p>No products yet. Add them with the price and how many you have.</p><button class="main" data-do="addItems">Add your items</button></div>'}
    <ul class="rows">${items.map((p) => {
      const l = left.get(p.id);
      const price = p.priceMode === 'open' ? 'Ask price each time' : `${fmt(p.price)}${p.priceMode === 'fixed' ? ' fixed' : ''}`;
      return `<li><button class="row" data-do="editProduct" data-id="${esc(p.id)}"><span><b>${esc(p.name)}</b><small>${price} · ${p.cost == null ? 'no cost' : `costs ${fmt(p.cost)}`}</small></span>
        ${removing ? '' : `<span class="end ${l == null ? 'soft' : shade({ bad: l <= 0, low: l <= 5 })}">${l == null ? 'Not counted' : l > 0 ? `${qtyText(l)} left` : 'None left'}</span>`}</button>
        ${removing ? `<button class="side" data-do="dropProduct" data-id="${esc(p.id)}" aria-label="Remove ${esc(p.name)}">✕ Remove</button>`
          : `<button class="side" data-do="addStock" data-id="${esc(p.id)}" aria-label="Add stock of ${esc(p.name)}">+ Stock</button>`}</li>`;
    }).join('')}</ul>`;
}

function creditView() {
  const people = credit(state);
  const owed = money(people.reduce((s, p) => s + Math.max(0, p.owed), 0));
  return `<div class="bar"><h1>Baki <small>credit / udhaar</small></h1></div>
    <div class="today"><span>Customers owe you</span><strong>${fmt(owed)}</strong></div>
    ${people.length ? '' : '<p class="hint">Nobody owes you anything. When you save a sale, choose “Baki” to record credit.</p>'}
    <ul class="rows">${people.map((p) => `<li><button class="row" data-do="person" data-id="${esc(p.key)}"><span><b>${esc(p.name)}</b><small>${day(p.last)}</small></span>
      <span class="end ${p.owed > 0 ? 'bad' : ''}">${p.owed > 0 ? fmt(p.owed) : p.owed < 0 ? `You owe ${fmt(-p.owed)}` : 'Settled'}</span></button></li>`).join('')}</ul>`;
}

const PERIODS = { today: 'Today', week: '7 days', month: 'Month', all: 'All' };
function periodStart() {
  const today = startOfDay(Date.now());
  if (period === 'week') return addDays(today, -6);
  if (period === 'month') { const d = new Date(today); d.setDate(1); return d.getTime(); }
  return period === 'all' ? -Infinity : today;
}

function moneyView() {
  const from = periodStart();
  const r = report(state, from);
  const line = (label, value, cls = '') => `<div class="${cls}"><dt>${label}</dt><dd>${value}</dd></div>`;
  const events = [
    ...live(state.sales).map((s) => ({ ts: s.ts, id: s.id, act: 'sale', title: saleText(s), sub: s.total > s.paid ? `${s.customer} owes ${fmt(s.total - s.paid)}` : s.customer, amount: fmt(s.total) })),
    ...live(state.expenses).map((e) => ({ ts: e.ts, id: e.id, act: 'expense', title: e.name, sub: 'Expense', amount: fmt(-e.amount) })),
    ...live(state.payments).map((p) => ({ ts: p.ts, id: p.id, act: 'payment', title: p.customer, sub: 'Paid back credit', amount: fmt(p.amount) })),
  ].filter((e) => e.ts >= from).sort((a, b) => b.ts - a.ts);
  let last = '';
  const shown = events.slice(0, 200).map((e) => {
    const d = dayKey(e.ts), head = d === last ? '' : `<li class="day">${day(e.ts)}</li>`;
    last = d;
    return `${head}<li><button class="row" data-do="${e.act}" data-id="${esc(e.id)}"><span><b>${esc(e.title)}</b><small>${clock(e.ts)}${e.sub ? ` · ${esc(e.sub)}` : ''}</small></span><span class="end">${e.amount}</span></button></li>`;
  }).join('');
  return `<div class="bar"><h1>Money</h1><button data-do="addExpense">Add expense</button></div>
    <div class="seg" role="group" aria-label="Period">${Object.entries(PERIODS).map(([k, v]) => `<button data-do="period" data-id="${k}" aria-pressed="${k === period}">${v}</button>`).join('')}</div>
    <dl class="ledger">
      ${line('Sales', fmt(r.sales))}${line('Cost of goods sold', fmt(-r.cost))}${line('Stall expenses', fmt(-r.expenses))}
      ${line(r.profit < 0 ? 'Loss' : 'Profit', fmt(r.profit), `sum ${r.profit < 0 ? 'bad' : ''}`)}
    </dl>
    ${r.unknownCost.length ? `<div class="warn costs"><p>Real profit is lower. Tap to set what these cost you:</p><div class="chips">${r.unknownCost.slice(0, 5).map((name) => { const p = byName(name); return p ? `<button data-do="setCost" data-id="${esc(p.id)}">${esc(name)}</button>` : `<span>${esc(name)}</span>`; }).join('')}</div>${r.unknownCost.length > 5 ? `<p>and ${r.unknownCost.length - 5} more, under Products.</p>` : ''}</div>` : ''}
    <dl class="ledger">
      ${line('Cash received', fmt(r.cashIn))}${r.expenses ? line('After expenses', fmt(r.cashLeft)) : ''}${line('Sold on credit', fmt(r.newCredit))}
    </dl>
    <button class="main wide" data-do="export">Save Excel file</button>
    <p class="hint">${state.settings.lastExport ? `Last saved: ${day(state.settings.lastExport)}, ${clock(state.settings.lastExport)}.` : 'Not saved yet.'} The file has all your records and is also your backup.</p>
    <h2>History</h2>
    ${events.length ? `<ul class="rows">${shown}</ul>` : '<p class="hint">Nothing recorded in this period.</p>'}
    ${events.length > 200 ? '<p class="hint">Showing the latest 200. The Excel file has everything.</p>' : ''}`;
}

/* ---------- sheets ---------- */

let onSubmit = null, onCheck = null, goBack = null; // goBack: where closing this sheet leads, when it was opened from another one
function openSheet(title, body, submit, check = null, back = null) {
  onSubmit = submit; onCheck = check; goBack = back;
  document.body.append($('#toast'));
  sheet.innerHTML = `<form method="dialog" novalidate><header><h2 id="sheetTitle">${title}</h2><button type="button" class="close" data-do="close" aria-label="Close">✕</button></header>
    <div class="body">${body}</div></form>`;
  if (!sheet.open) { sheet.showModal(); settle(); } else if (!$('#toast').hidden) sheet.append($('#toast'));
  showNextStep();
}
let tidied = 0; // windows that were closed by the app, and are tidied up already
const closeSheet = () => { if (sheet.open) { sheet.close(); settle(); tidied++; afterClosing(); } };
/** Finished with this sheet: to the one it was opened from, or to the screen. */
const leaveSheet = () => { const back = goBack; goBack = null; if (back) back(); else closeSheet(); };
sheet.addEventListener('cancel', (ev) => { if (ev.target === sheet && ev.cancelable) { ev.preventDefault(); leaveSheet(); } }); // the Escape key or the Back button: tidied up at once, like ✕

/** When the screen changes under the finger, the second half of a double tap must not press something else. */
let quietUntil = 0;
function settle() { quietUntil = performance.now() + 400; }
document.addEventListener('click', (ev) => {
  if (performance.now() < quietUntil && !ev.target.closest('#toast')) { ev.preventDefault(); ev.stopPropagation(); }
}, true);

/** What still stops this form from being saved: { need, why, at }, or null when it is ready. */
const problem = () => (sheet.open && onCheck ? onCheck() : null);
const missing = (need, why, at) => ({ need, why, at });

/** The save button names the next thing to fill in, and turns green once everything is ready. */
function showNextStep() {
  const b = $('.save', sheet);
  if (!b) return;
  b.dataset.ready ??= b.textContent;
  const p = problem();
  b.classList.toggle('waiting', !!p);
  b.textContent = p ? p.need : onCheck === saleProblem && nothingLeft() ? (cart.editing ? 'Cancel this sale' : 'Clear this sale') : b.dataset.ready;
}
function clearFail() {
  $('.error', sheet)?.remove();
  sheet.querySelectorAll('[aria-invalid]').forEach((el) => { el.removeAttribute('aria-invalid'); el.removeAttribute('aria-describedby'); });
}
/** Marks the one field that needs attention and explains why right beneath it. */
function fail(message, at) {
  clearFail();
  const el = at && $(at, sheet), p = document.createElement('p');
  if (el?.closest('details')) el.closest('details').open = true;
  p.className = 'error'; p.id = 'why'; p.setAttribute('role', 'alert'); p.textContent = message;
  if (!el) { $('.body', sheet).append(p); p.scrollIntoView({ block: 'nearest' }); return; }
  (el.closest('.two, .nums, .linehead, .which, .said, .item, .words') ?? el.closest('label') ?? el).after(p);
  el.setAttribute('aria-invalid', 'true'); el.setAttribute('aria-describedby', 'why');
  el.focus({ preventScroll: true }); el.scrollIntoView({ block: 'center' });
}
async function submitSheet() {
  if (applyWords()) return; // show what the changed words mean before saving them
  const p = problem();
  if (p) return fail(p.why, p.at);
  await onSubmit?.();
}
const field = (label, name, value = '', attrs = '') => `<label>${label}<input name="${name}" value="${esc(value)}" autocomplete="off" ${attrs}></label>`;
const NUM = 'inputmode="decimal" enterkeyhint="done"';
const val = (name) => sheet.querySelector(`[name="${name}"]`)?.value.trim() ?? '';

let toastTimer;
function toast(text, undo) {
  const t = $('#toast');
  (sheet.open ? sheet : document.body).append(t); // an open window covers everything outside it
  t.innerHTML = `<span>${esc(text)}</span>${undo ? '<button>Undo</button>' : ''}`;
  t.hidden = false;
  if (undo) $('button', t).onclick = () => { t.hidden = true; undo().catch(saveFailed); };
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => { t.hidden = true; }, undo ? 8000 : 4000);
}
const saveFailed = (e) => {
  console.error(e);
  const text = 'Not saved. The phone may be out of space. Try again.';
  if (sheet.open) fail(text); else toast(text);
};
const remove = async (table, r, message) => {
  await save({ [table]: [{ ...r, deleted: true, updatedAt: Date.now() }] });
  closeSheet(); draw();
  toast(message, async () => { await save({ [table]: [{ ...r, deleted: false, updatedAt: Date.now() }] }); draw(); });
};

/* ---------- selling ---------- */

function setLine(l, unitPrice, note = '') { l.unitPrice = unitPrice; l.total = unitPrice == null ? null : money(unitPrice * l.qty); l.note = note; }

/** Makes this line a different item. A price that was said stays; otherwise the item's usual price is used. */
function setItem(l, p) {
  const words = l.words ?? '', said = l.other ? { ...l.said, or: l.other } : l.said; // "400, or was it 100?" depends on the item
  delete l.other;
  Object.assign(l, { productId: p?.id ?? null, name: p?.name ?? words.charAt(0).toUpperCase() + words.slice(1), asking: false, unsure: false },
    priceLine(p, l.qty ?? 0, said));
  delete l.unitCost; // the cost of the item it was before
}
const byName = (name, menu = live(state.products)) => menu.find((p) => [p.name, ...p.aliases].some((x) => customerKey(x) === customerKey(name)));
/** What the seller corrected on this line, if anything: { words, heardId }. */
function teaches(l) {
  const heard = l.teach ?? (l.words ? { words: l.words, heardId: l.heardId } : null);
  return heard && l.productId && heard.heardId !== l.productId ? heard : null;
}
/** Draws the sale again without losing the place in a long list. */
function openCartHere() {
  const at = $('.body', sheet)?.scrollTop ?? 0, top = sheet.scrollTop;
  openCart();
  $('.body', sheet).scrollTop = at; sheet.scrollTop = top;
}

/** The mic only uses items from the menu. Anything else is asked about: the nearest ones are one tap away, and so is adding it. */
function whichItem(l, menu) {
  const words = l.words || l.name, far = words ? howFar(words) : () => 0;
  const others = (words ? closest(words, menu) : menu).filter((p) => p.id !== l.productId).sort((a, b) => (b.id === l.hint) - (a.id === l.hint));
  const near = l.real ? others.filter((p) => p.id === l.hint || far(p) <= 0.6) : others, first = near.slice(0, 3), more = others.filter((p) => !first.includes(p));
  return `<div class="which" role="group" aria-label="Which item"><p>${!l.unsure ? 'Change to:' : !l.words ? 'From your menu:' : first.length ? 'Which item did you mean?' : 'This is not on your menu yet.'}</p>
    <div class="chips">${first.map((p) => `<button type="button" data-do="itsThis" data-id="${esc(p.id)}">${esc(p.name)}</button>`).join('')}
      <button type="button" class="add-new" data-do="itsNew">${l.unsure && l.words ? `+ Add “${esc(l.words)}” to menu` : '+ New item'}</button></div>
    ${more.length ? `<select name="which" aria-label="More from your menu"><option value="">All your items…</option>${more.map((p) => `<option value="${esc(p.id)}">${esc(p.name)}</option>`).join('')}</select>` : ''}</div>`;
}

/** Under the quantity: how many are left after this sale, or a way to start counting. */
function stockRow(l, stock) {
  if (!l.productId || l.unsure || !product(l.productId)) return '';
  const s = leftOf(l.productId, stock);
  return s ? `<span class="${shade(s)}">${s.text}${s.left >= 0 ? ' after this sale' : ''}</span>`
    : `<span class="hint">Stock not counted</span><button type="button" class="quiet" data-do="addStock" data-id="${esc(l.productId)}" data-back="sale">Add stock</button>`;
}

function saleBody() {
  const menu = live(state.products), names = credit(state).map((p) => `<option value="${esc(p.name)}">`).join(''), stock = inStock();
  const lines = cart.lines.map((l, i) => {
    const locked = product(l.productId)?.priceMode === 'fixed', lesson = teaches(l);
    const note = (l.note || (locked ? 'Fixed price' : '')).replace(/^Heard “[^”]*”(\. )?/, '').replace(/^Taken as the price for (all|one)$/, ''); // the words are at the top already
    const head = l.unsure ? `<b>${l.words ? `“${esc(l.words)}”` : 'Choose an item'}</b>`
      : l.productId ? `<button type="button" class="name" data-do="wrongItem" aria-expanded="${!!l.asking}" aria-label="${esc(l.name)}. Change item">${esc(l.name)}</button>`
      : `<label>New item<input name="name" value="${esc(l.name)}" list="items" placeholder="Item name" enterkeyhint="done" autocomplete="off"></label>`;
    return `<fieldset class="line${l.unsure ? ' unsure' : ''}" data-i="${i}" aria-label="${esc(l.name || 'New item')}">
      <div class="linehead">${head}${l.unsure && l.words ? `<button type="button" data-do="dropLine" class="skip" aria-label="Skip ${esc(l.words)}">Skip</button>` : `<button type="button" data-do="dropLine" class="x" aria-label="Remove ${esc(l.name)}">✕</button>`}</div>
      ${l.asking ? whichItem(l, menu) : ''}
      <div class="nums"${l.unsure ? ' hidden' : ''}><div class="step"><button type="button" data-do="less" aria-label="One less">−</button>
        <input name="qty" ${NUM} value="${l.qty}" aria-label="Quantity"><button type="button" data-do="more" aria-label="One more">+</button></div>
        <label>Each<input name="unit" ${NUM} value="${l.unitPrice ?? ''}" ${locked ? 'readonly' : ''}></label>
        <label>Total<input name="total" ${NUM} value="${l.total ?? ''}" ${locked ? 'readonly' : ''}></label></div>
      <div class="left">${stockRow(l, stock)}</div>
      <div class="fix"><p class="note" ${note && !l.unsure ? '' : 'hidden'}>${esc(note)}</p>${l.other ? `<button type="button" class="quiet" data-do="otherAmount">Or was it ${fmt(l.other.value)}?</button>` : ''}</div>
      ${lesson && canLearn(lesson.words, menu, l.productId) ? `<p class="note">The mic will remember “${esc(lesson.words)}”.</p>` : ''}</fieldset>`;
  }).join('');
  const pay = (id, text) => `<button type="button" data-do="pay" data-id="${id}" aria-pressed="${cart.pay === id}">${text}</button>`;
  const unused = cart.sentences.flatMap((s, n) => s.leftover.map((t, i) => `<button type="button" data-do="addUnclear" data-id="${n}" data-left="${i}" aria-label="${esc(t)} is an item">${esc(t)}</button>${cart.pay !== 'full' && !cart.customer.trim() ? `<button type="button" data-do="itsCustomer" data-id="${n}" data-left="${i}">${esc(t)} is the customer</button>` : ''}`));
  const received = (label) => field(label, 'received', cart.received, NUM);
  return `
    ${cart.sentences.flatMap((s) => s.notes).map((t) => `<p class="warn">${esc(t)}</p>`).join('')}
    ${lines || `<p class="warn">${cart.sentences.length ? 'No item found. Tap “Fix” to change the words, or add an item.' : 'Nothing left in this sale.'}</p>`}
    ${unused.length ? `<div class="unused"><span>Not used. Tap if it is an item:</span>${unused.join('')}</div>` : ''}
    <datalist id="items">${menu.map((p) => `<option value="${esc(p.name)}">`).join('')}</datalist>
    <div class="more"><button type="button" class="quiet" data-do="newLine" data-id="menu">+ Add another item</button>${cart.lines.length && !cart.editing ? '<button type="button" class="quiet" data-do="clearSale">Clear all</button>' : ''}</div>
    <div class="seg" role="group" aria-label="Payment">${pay('full', 'Paid')}${pay('part', 'Part paid')}${pay('none', 'Baki')}</div>
    ${cart.pay === 'full' ? '' : field('Customer name', 'customer', cart.customer, 'list="names" enterkeyhint="done"') + `<datalist id="names">${names}</datalist><p class="note who" hidden></p>`}
    ${cart.pay === 'part' ? received('Paid now') : cart.pay === 'full' ? `<details class="cash" ${cart.received ? 'open' : ''}><summary>Need to give change?</summary>${received('Cash given')}<div class="chips notes"></div></details>` : ''}
    <p class="stockwarn warn" hidden>This is more than you have in stock. You can still save.</p>
    <div class="total"><span>Total</span><strong></strong></div><p class="change"></p>
    <button class="save">${cart.editing ? 'Save changes' : 'Save sale'}</button>`;
}

/** Only on the computer where the app is being improved, see report.js. */
let reporter = null;
if (['localhost', '127.0.0.1'].includes(location.hostname)) import('./report.js').then((m) => { reporter = m; }).catch(() => {});
const reportButton = (n) => (reporter ? `<button type="button" class="quiet" data-do="report" data-id="${n}" title="Keeps these words and the sound in the app’s folder on this computer" ${cart.sentences[n]?.reported ? 'disabled' : ''}>${cart.sentences[n]?.reported ? 'Reported ✓' : 'Report wrong words'}</button>` : '');
const aboutSentence = (s) => ({ id: s.reported, language: s.lang, online: s.online, first: s.first, words: s.text, lines: s.lines.map(({ name, qty, unitPrice, total, words, productId }) => ({ name, qty, unitPrice, total, words, known: !!productId })),
  menu: live(state.products).map((p) => [p.name, p.price, ...p.aliases]) });

/** The online voice did not get the name of an item. The offline one listens for the names on the menu. */
const canOffer = (lang) => 'caches' in globalThis && !voice.offline.downloaded() && live(state.products).length > 0 && ['bn-BD', 'en-IN'].includes(lang);
const offerOffline = () => cart.lines.some((l) => l.unsure) && !!cart.sentences.at(-1)?.online && canOffer(cart.sentences.at(-1).lang);
const offlineButton = () => `<button type="button" class="quiet" data-do="getVoice" data-id="use">Use offline voice${voice.offline.downloaded() ? '' : ` (${voice.offline.SIZE_MB} MB)`}</button>`;

/** What was said, in one quiet line. It opens to fix the words, to say it in the other language, or to report it. */
function saidBlock() {
  const last = cart.sentences.at(-1), all = cart.sentences.length, other = $('#lang').value === 'bn-BD' ? 'en-IN' : 'bn-BD';
  if (!last) return '';
  return `<div class="saidbar"><details class="said" ${cart.fixing ? 'open' : ''}><summary><span>${last.spoken ? 'You said' : 'You wrote'} <q>${esc(last.text)}</q>${all > 1 ? ` <small>and ${all - 1} more</small>` : ''}</span><u></u></summary>
      ${cart.sentences.map((s, n) => `<div class="words"><textarea name="words" data-s="${n}" rows="1" aria-label="Words to fix" enterkeyhint="done" autocomplete="off" spellcheck="false">${esc(s.text)}</textarea>${all > 1 ? `<button type="button" class="x" data-do="dropWords" data-id="${n}" aria-label="Remove these words and their items">✕</button>` : ''}</div>`).join('')}
      ${last.spoken ? `<div class="again"><button type="button" class="quiet" data-do="sayAgain" data-id="${other}">Say it in ${voice.LANGUAGES[other]}</button>${reportButton(all - 1)}</div>` : ''}</details>
    ${last.spoken ? '<button type="button" data-do="sayAgain">Say again</button>' : ''}</div>
    ${last.instead ? `<p class="instead">Replaced your last try. <button type="button" class="quiet" data-do="keepBoth" data-id="${all - 1}">Keep both</button></p>` : ''}`;
}
function openCart() {
  openSheet(cart.editing ? 'Change this sale' : 'Check this sale', `${saidBlock()}
    ${offerOffline() ? `<div class="offer"><span>Offline voice knows your product names.</span>${offlineButton()}</div>` : ''}
    <div class="rest">${saleBody()}</div>`, saveSale, saleProblem);
  sheet.querySelectorAll('[name=words]').forEach(fitWords);
  refreshCart();
}
sheet.addEventListener('toggle', ({ target }) => {
  if (!target.matches?.('.said')) return;
  cart.fixing = target.open;
  target.querySelectorAll('[name=words]').forEach(fitWords);
}, true);
/** The words box grows with what is in it. */
function fitWords(box) { box.style.height = 'auto'; box.style.height = `${box.scrollHeight + 2}px`; }

let wordsTimer = null, wordsBox = null;
/** The words are being changed: the items below follow, without disturbing the typing. */
function editWords(box) {
  fitWords(box);
  wordsBox = box;
  clearTimeout(wordsTimer);
  wordsTimer = setTimeout(applyWords, 300);
}
function applyWords() {
  clearTimeout(wordsTimer);
  const box = wordsBox, s = box && cart.sentences[box.dataset.s];
  wordsBox = null;
  if (!s || box.value.trim() === s.text.trim()) return false;
  s.others = []; // the words are typed now, and meant
  follow(s, box.value.trim());
  if (!sheet.open) { drawCartBar(); return true; }
  if (!box.isConnected) { if (onCheck === saleProblem) openCartHere(); return true; } // the sale was drawn again in the meantime
  $('.rest', sheet).innerHTML = saleBody();
  clearFail(); refreshCart(); showNextStep();
  return true;
}

/** Updates totals without redrawing the inputs, so typing is never interrupted. */
function refreshCart() {
  const total = cartTotal(), got = read(cart.received);
  $('.total strong', sheet).textContent = fmt(total);
  const notes = [...new Set([50, 100, 500, 1000].map((n) => Math.ceil(total / n) * n))].filter((n) => n > total);
  if ($('.notes', sheet)) $('.notes', sheet).innerHTML = notes.map((n) => `<button type="button" data-do="cash" data-id="${n}">${fmt(n)}</button>`).join('');
  $('.change', sheet).textContent = cart.pay === 'part' ? (got != null && got < total ? `${fmt(money(total - got))} stays as baki` : '')
    : cart.pay === 'none' ? `${fmt(total)} goes to baki` : got != null && got > total ? `Give back ${fmt(money(got - total))}` : '';
  if ($('.who', sheet)) {
    const key = customerKey(cart.customer), known = credit(state).map((p) => p.name);
    const like = (name) => tokenize(name).map(sound).join(' ');
    const isNew = key && !known.some((k) => customerKey(k) === key), near = isNew ? known.filter((k) => like(k) && like(k) === like(cart.customer)).slice(0, 2) : [];
    $('.who', sheet).hidden = !isNew;
    $('.who', sheet).innerHTML = `New customer${near.length ? `, or ${near.map((k) => `<button type="button" class="quiet" data-do="sameAs" data-id="${esc(k)}">${esc(k)}</button>`).join('')}?` : ''}`;
  }
  const stock = inStock();
  sheet.querySelectorAll('.line').forEach((box) => { $('.left', box).innerHTML = stockRow(cart.lines[box.dataset.i], stock); });
  $('.stockwarn', sheet).hidden = !overStock();
  drawCartBar();
}
const overStock = (stock = inStock()) => cart.lines.some((l) => leftOf(l.productId, stock)?.left < 0);

function editLine(input) {
  const box = input.closest('.line'), l = cart.lines[box.dataset.i], n = read(input.value);
  const put = (name, v) => { const el = box.querySelector(`[name="${name}"]`); if (el !== input) el.value = v ?? ''; };
  if (input.name === 'name') { l.name = input.value; return; }
  let note = '';
  if (input.name === 'qty') {
    l.qty = n;
    // A price given for all of them stays; it is the count that was wrong.
    if (l.said?.mark === 'total' && !l.said.size && product(l.productId)?.priceMode !== 'fixed' && n) { l.total = money(l.said.value); l.unitPrice = money(l.total / n); note = `${fmt(l.total)} for all`; }
    else l.total = l.unitPrice == null ? null : money(l.unitPrice * l.qty);
  }
  if (input.name === 'unit') { l.unitPrice = n; l.total = n == null ? null : money(n * l.qty); l.said = n == null ? null : { value: n, mark: 'each' }; }
  if (input.name === 'total') { l.total = n; l.unitPrice = n == null || !l.qty ? null : money(n / l.qty); l.said = n == null ? null : { value: n, mark: 'total' }; }
  put('qty', l.qty); put('unit', l.unitPrice); put('total', l.total);
  if (input.name !== 'qty') { delete l.other; $('[data-do=otherAmount]', box)?.remove(); } // typed by hand, so it is settled
  l.note = note; $('.note', box).textContent = note; $('.note', box).hidden = !note;
  refreshCart();
}

const nothingLeft = () => cart.lines.every((l) => l.qty === 0) && (cart.lines.length > 0 || !cart.sentences.length);
function saleProblem() {
  if (nothingLeft()) return null;
  if (!cart.lines.length) return missing('Add an item', 'Change the words above, or tap “Add another item”.', '[name=words]');
  for (const l of cart.lines.filter((x) => x.qty !== 0)) {
    const at = (name) => `[data-i="${cart.lines.indexOf(l)}"] [name=${name}]`;
    if (l.unsure) return missing('Choose or skip', 'Tap the item you meant and the app will remember it, or tap Skip.', `[data-i="${cart.lines.indexOf(l)}"] .which button`);
    if (!l.name.trim()) return missing('Enter item name', 'Give the new item a name.', at('name'));
    if (!l.productId && !isName(l.name)) return missing('Enter item name', ONLY_NUMBER, at('name'));
    if (!(l.qty > 0)) return missing('Enter how many', `How many ${l.name}?`, at('qty'));
    if (l.total == null) return missing('Enter the price', `What is the price of ${l.name}?`, at('unit'));
  }
  const total = cartTotal(), got = read(cart.received);
  if (cart.pay !== 'full' && !cart.customer.trim()) return missing('Enter customer name', 'So you know who owes you.', '[name=customer]');
  if (cart.pay === 'part' && got == null) return missing('Enter amount paid now', 'How much did they pay now?', '[name=received]');
  if (cart.pay === 'part' && got >= total) return missing('Check amount paid now', 'This must be less than the total. If they paid it all, choose “Paid”.', '[name=received]');
  if (cart.pay === 'full' && got != null && got < total) return missing('Check cash given', `${fmt(money(total - got))} short. Choose “Part paid” to record the rest as baki.`, '[name=received]');
  return null;
}

/** The rows of "Add your items". place: where the row stands, counting the headings. */
const itemRows = () => [...sheet.querySelectorAll('.items .item')].slice(1).map((el, i) => { const get = (n) => $(`[name=${n}]`, el).value.trim(); return { place: i + 2, name: get('name'), price: read(get('price')), qty: read(get('qty')) }; });

/** A product called "1" would be found in every "একটা". */
const isName = (s) => /\p{L}/u.test(s), ONLY_NUMBER = 'A name needs letters, or it is mixed up with a count or a price.';

let saving = false;
async function saveSale() {
  if (saving) return;
  const lines = cart.lines.filter((l) => l.qty !== 0); // 0 means none were sold
  if (!lines.length) return emptied();
  const total = cartTotal(), got = read(cart.received), customer = cart.customer.trim();
  const added = [], menu = live(state.products), taught = [];
  const items = lines.map((l) => {
    let p = product(l.productId);
    if (!p) {
      const same = (x) => customerKey(x.name) === customerKey(l.name);
      p = byName(l.name, menu) ?? added.find(same);
      if (!p) added.push(p = record({ name: l.name.trim(), aliases: [], priceMode: 'usual', price: l.unitPrice, cost: null }));
    }
    taught.push({ ...(l.teach ?? { words: l.words, heardId: l.heardId }), productId: p.id });
    return { productId: p.id, name: p.name, qty: l.qty, unitPrice: l.unitPrice, total: l.total, unitCost: l.unitCost ?? p.cost };
  });
  // Corrections made on the way are remembered together with the sale.
  const learned = learnFrom(taught, [...menu, ...added]).map((p) => ({ ...p, updatedAt: Date.now() }));
  const products = [...added.filter((p) => !learned.some((x) => x.id === p.id)), ...learned];
  const now = [...taught].reverse().find((t) => learned.some((p) => p.id === t.productId && p.learned?.includes(t.words)));
  const old = cart.editing;
  const fields = { items, total, paid: cart.pay === 'full' ? total : cart.pay === 'part' ? got : 0, customer };
  const sale = old ? { ...old, ...fields, updatedAt: Date.now() } : record(fields);
  saving = true;
  try { await save({ products, sales: [sale] }); } catch (e) { return saveFailed(e); } finally { saving = false; }
  for (const s of cart.sentences) if (s.reported) reporter?.send({ ...aboutSentence(s), saved: items.map((i) => [i.name, i.qty, i.total]) }, false).catch(() => {});
  cart = old ? cart.waiting : emptyCart();
  find = '';
  closeSheet(); draw();
  toast(old ? 'Sale changed' : `Saved ${fmt(total)}${now ? `. Learned “${now.words}” = ${product(now.productId).name}` : ''}`, async () => {
    const before = menu.filter((p) => learned.some((x) => x.id === p.id)).map((p) => ({ ...product(p.id), learned: p.learned ?? [], updatedAt: Date.now() }));
    // Items this sale added go too, unless another sale already uses them.
    const unused = added.filter((p) => !live(state.sales).some((s) => s.id !== sale.id && s.items.some((i) => i.productId === p.id)));
    await save({ sales: [{ ...(old ?? { ...sale, deleted: true }), updatedAt: Date.now() }],
      products: [...before, ...unused.map((p) => ({ ...product(p.id), deleted: true, updatedAt: Date.now() }))] });
    draw();
  });
}

/** Everything was taken back to 0: a new sale is dropped, a saved one is cancelled (with Undo). */
function emptied() {
  const old = cart.editing;
  cart = old ? cart.waiting : emptyCart();
  if (old) return remove('sales', old, 'Sale cancelled');
  closeSheet(); draw();
}

function sayProblem(text) {
  $('#sayWhy').textContent = text; $('#sayWhy').hidden = !text;
  if (text) $('#say').setAttribute('aria-invalid', 'true'); else $('#say').removeAttribute('aria-invalid');
}

/** While speaking: list the menu items heard so far and mark them in the menu. Nothing is added until stop is pressed. */
function showHeard(text) {
  // "one eggy garbanzo two…" is about to name the next item; that two is not a price.
  const words = text.split(' '), end = numberWord(tokenize(words.at(-1)).at(-1) ?? '');
  if (words.length > 1 && end?.kind === 'unit' && end.value < 20) text = words.slice(0, -1).join(' ');
  const { items } = parseSale(text, live(state.products), { spoken: true });
  const shown = items.filter((l) => l.productId); // anything else is asked about after stop
  const list = $('#heard'), ids = new Set(shown.map((l) => l.productId));
  const html = shown.map((l) => `<li><span>✓ ${qtyText(l.qty)} × ${esc(l.name)}</span><b>${l.total == null ? '' : fmt(l.total)}</b></li>`).join('');
  const known = shown.filter((l) => l.total != null), sum = known.length > 1 ? `<li class="sumline"><span>Total</span><b>${fmt(money(known.reduce((s, l) => s + l.total, 0)))}</b></li>` : '';
  if (list.innerHTML !== html + sum) { list.innerHTML = html + sum; list.scrollTop = list.scrollHeight; }
  list.hidden = !shown.length;
  document.querySelectorAll('.tile[data-names]').forEach((t) => t.classList.toggle('heard', ids.has($('.pick', t).dataset.id)));
}

/** replaces: the sentence being said again. It stays until new words have been understood. */
let heardIn = {}; // the language that was listened for, and whether the online service did it
let fixWords = false; // the words were tapped while listening: go straight to changing them
function startListening(replaces = null) {
  const box = $('#say'), form = $('#composer'), lang = $('#lang').value;
  if (!state.settings.voiceOk && voice.goesOnline(lang)) return askForVoice(replaces);
  heardIn = { lang, online: voice.goesOnline(lang) };
  sayProblem('');
  box.value = '';
  // Where voice cannot work, open the keyboard at once: its own mic is the next best thing.
  if (!voice.supported(lang)) box.focus();
  form.classList.remove('retry'); form.classList.add('listening', 'starting'); document.body.classList.add('hearing');
  box.readOnly = true; box.placeholder = 'Starting the mic…';
  $('#mic').setAttribute('aria-label', 'Stop listening');
  let awake = null, ended = false; // keep the screen on, or it switches off in the middle of a long sale
  const end = () => {
    ended = true; awake?.release().catch(() => {});
    showHeard(''); fixWords = false;
    form.classList.remove('listening', 'starting', 'thinking'); document.body.classList.remove('hearing');
    box.readOnly = false; box.placeholder = 'Speak or type a sale';
    $('#mic').setAttribute('aria-label', 'Speak a sale');
  };
  const wake = async () => { try { const l = await navigator.wakeLock?.request('screen'); if (ended) await l?.release(); else awake = l; } catch { /* only a convenience */ } };
  const calls = {
    expect: expected(live(state.products), credit(state).map((p) => p.name)),
    found: (text) => parseSale(text, live(state.products), { spoken: true }).items.filter((l) => l.productId).length,
    fits: (text) => { const r = parseSale(text, live(state.products), { spoken: true }); return !!r.items.length && r.items.every((l) => l.productId) && !r.leftover.length; },
    clear: (text) => { const menu = live(state.products), r = parseSale(text, menu, { spoken: true }); return !!r.items.length && !r.leftover.length && !r.notes.length && !strangeWords(text, menu); },
    choose: (texts, more) => bestReading(texts, live(state.products), more),
    onListening: () => {
      if (form.classList.contains('starting')) { navigator.vibrate?.(40); wake(); }
      form.classList.remove('starting'); box.placeholder = lang === 'bn-BD' ? 'বলুন, শেষে স্টপ চাপুন' : 'Speak, then press stop';
    },
    onThinking: () => { form.classList.add('thinking'); box.placeholder = 'Working it out…'; },
    onText: (text) => { box.value = text; box.scrollLeft = box.scrollWidth; showHeard(text); },
    onDone: (text, cutShort, others) => {
      box.value = text;
      form.classList.add('retry'); // these words were heard, not typed, until they are used
      // The online voice found nothing at all, but the offline one, which knows the menu, understood the whole sentence.
      const better = others?.length && !understand(text, { spoken: true, asItems: new Set() }).items.length ? others.map((t) => calls.choose(t)).find(calls.fits) : null;
      if (better) heardIn.online = false;
      const used = readSentence(better ?? text, true, replaces, cutShort, others);
      if (!used && canOffer(lang) && heardIn.online) $('#sayWhy').insertAdjacentHTML('beforeend', ` ${offlineButton()}`);
      if (!used && reporter) $('#sayWhy').insertAdjacentHTML('beforeend', ` ${reportButton(-1)}`);
      if (used) { box.value = ''; form.classList.remove('retry'); if (fixWords && $('.said', sheet)) $('.said', sheet).open = true; if (fixWords) [...sheet.querySelectorAll('[name=words]')].at(-1)?.focus(); }
    },
    onFail: (why) => { sayProblem(why); if (why && canOffer(lang)) $('#sayWhy').insertAdjacentHTML('beforeend', ` ${offlineButton()}`); },
    onEnd: end,
  };
  try { voice.listen(lang, calls); } catch (e) { console.error(e); sayProblem('Voice could not start. Try again, or type the sale.'); end(); }
}

/** Before the first use: which voice. The offline one is better at the names on the menu, and private. */
function askForVoice(replaces = null) {
  const offline = 'caches' in globalThis && ['bn-BD', 'en-IN'].includes($('#lang').value);
  openSheet('Choose your voice', `${offline ? `<div class="choose best"><b>Offline voice</b><span>Best for your item names. Works without internet, and your voice stays on this device. One download, best on Wi-Fi.</span>${offlineButton()}</div>` : ''}
    <div class="choose"><b>Online voice</b><span>Nothing to download. Needs internet, and your voice is sent to your browser’s speech service (usually Google or Apple).</span>
    <button type="submit" class="${offline ? 'quiet' : 'save'}">Use online voice</button></div>`, async () => { await saveSettings({ voiceOk: true }); closeSheet(); startListening(replaces); });
}

const MIC = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 3a3 3 0 0 0-3 3v5a3 3 0 0 0 6 0V6a3 3 0 0 0-3-3zM5.5 11a6.5 6.5 0 0 0 13 0M12 17.5V21"/></svg>';
const learnedChip = (w) => `<button type="button" data-do="forget" data-id="${esc(w)}" aria-label="Forget ${esc(w)}">“${esc(w)}” ✕</button>`;

let teaching = false;
/** The seller says the name of the product on the screen, and the app remembers how the mic writes it. It stops by itself after the name. */
function teachName(allowed, button) {
  const box = button.closest('.teach'), label = $('span', button), note = $('.note', box), lang = $('#lang').value, name = val('name');
  if (!name) return fail('Write the name first.', '[name=name]');
  if (!state.settings.voiceOk && voice.goesOnline(lang)) {
    if (allowed !== 'yes') { note.textContent = 'Your browser’s speech service (usually Google or Apple) turns your voice into text, so what you say may be sent to them.'; label.textContent = 'Allow and say the name'; button.dataset.id = 'yes'; return; }
    saveSettings({ voiceOk: true }).catch(console.error);
  }
  const id = sheet.dataset.product || null, learned = () => [...sheet.querySelectorAll('[data-do=forget]')].map((b) => b.dataset.id);
  const others = live(state.products).filter((p) => p.id !== id), mine = () => ({ id: id ?? 'this', name, aliases: val('aliases').split(/[,،]/).map((s) => s.trim()).filter(Boolean), learned: learned(), priceMode: 'usual', price: read(val('price')) });
  const knows = (text) => parseSale(text, [...others, mine()], { spoken: true }).items.some((l) => l.productId === mine().id);
  let enough = setTimeout(() => voice.stop(), 8000);
  const wait = (ms) => { clearTimeout(enough); enough = setTimeout(() => voice.stop(), ms); };
  teaching = true; button.classList.add('on'); label.textContent = 'Starting the mic…'; note.textContent = `${voice.LANGUAGES[lang]}, ${voice.goesOnline(lang) ? 'online' : 'offline'}`;
  voice.listen(lang, {
    fits: knows, clear: () => true, found: (t) => (knows(t) ? 1 : 0), choose: (texts) => texts.find(knows) ?? texts[0], expect: expected([...others, mine()]),
    onListening: () => { label.textContent = `Say “${name}” now`; },
    onThinking: () => { label.textContent = 'Working it out…'; },
    onText: (text) => { note.textContent = `“${text}”`; wait(1200); },
    onDone: (text) => {
      const words = nameIn(text);
      if (knows(text)) note.textContent = `Heard “${words}” ✓ The mic knows this name.`;
      else if (canLearn(words, others, null)) {
        $('.learned', sheet).hidden = false; $('.learned .chips', sheet).insertAdjacentHTML('beforeend', learnedChip(words));
        note.textContent = `Heard “${words}”. From now on that means ${name}. Save to keep it.`;
      } else note.textContent = `Heard “${words}”, which means something else already. Try again.`;
    },
    onFail: (why) => { note.textContent = why; },
    onEnd: () => { teaching = false; clearTimeout(enough); button.classList.remove('on'); label.textContent = 'Say it again'; },
  });
}

/** Words about the customer or the money, even without an item. */
const settles = (r) => !!r.customer || r.credit || r.paid != null || r.total != null;
const unknownLine = (words) => ({ productId: null, name: words.charAt(0).toUpperCase() + words.slice(1), words, qty: 1, said: null, ...priceLine(null, 1, null) });

/** Reads a sentence into sale lines. asItems and asName: leftover words the seller said are an item, or the customer. */
function understand(text, { spoken, asItems, asName, others = [] }) {
  const menu = live(state.products), r = parseSale(text, menu, { spoken });
  const add = (words) => { r.items.push(unknownLine(words)); r.leftover = r.leftover.filter((t) => t !== words); };
  r.leftover = r.leftover.filter((t) => phraseKey(t) !== asName);
  r.leftover.filter((t) => asItems.has(phraseKey(t))).forEach(add);
  // Only a name was said, and it was misheard: ask which item it was instead of making them say it again.
  const only = spoken && !r.items.length && !settles(r) ? [...r.leftover].sort((a, b) => b.length - a.length)[0] : '';
  if (only && tokenize(only).length <= 6) add(only);
  // The offline voice heard the same sound and knows the menu. What it found settles an unknown item, if it sounds at all like the words.
  const also = new Set(others.flatMap((texts) => parseSale(bestReading(texts, menu), menu, { spoken: true }).items.map((l) => l.productId)));
  r.items.forEach((l) => also.delete(l.productId));
  for (const l of r.items.filter((x) => !x.productId && x.words)) {
    const far = howFar(l.words), [best] = menu.filter((p) => also.has(p.id)).map((p) => ({ p, off: far(p) })).sort((a, b) => a.off - b.off);
    if (!best) continue;
    if (best.off > 0.55) { l.hint = best.p.id; continue; } // too different to be sure: it is only suggested first
    setItem(l, best.p); l.note = [`Heard “${l.words}”`, l.note].filter(Boolean).join('. '); also.delete(best.p.id);
    l.settled = l.picked = true; // the words themselves were not understood, so they are worth learning when the sale is saved
  }
  // Beside real items, a scrap without a price is hardly something that was sold. It stays one tap away.
  if (spoken && r.items.some((l) => l.productId)) for (const l of r.items.filter((x) => !x.productId && !x.hint && !x.real && x.total == null && x.words && !asItems.has(phraseKey(x.words)))) {
    if (Math.min(...menu.map(howFar(l.words))) <= 0.45) continue;
    r.items.splice(r.items.indexOf(l), 1); r.leftover.push(l.words);
  }
  // "one large pizza, pizza": a word of an item that is already there, or a single letter, is nothing new.
  if (spoken) { const parts = r.items.flatMap((l) => (l.productId ? tokenize(l.name) : [])); if (parts.length) r.leftover = r.leftover.filter((t) => t.trim().length > 1 && !parts.some((w) => soundsLike(w, t) && soundsLike(t, w))); }
  for (const l of r.items) {
    l.heardId = l.settled ? null : l.productId;
    l.asking = !l.productId && menu.length > 0;
    l.key = phraseKey(l.words); l.base = JSON.stringify([l.qty, l.said, l.heardId]);
  }
  return r;
}

/** Makes the sale match these words. Anything already corrected by hand on an unchanged item is kept. */
function follow(s, text, r = understand(text, s)) {
  const first = s.first ??= { items: r.items.map(({ key, words, heardId }) => ({ key, words, heardId })), leftover: r.leftover };
  const old = [...s.lines], place = cart.lines.findIndex((l) => old.includes(l)), take = (test) => { const i = old.findIndex(test); return i < 0 ? null : old.splice(i, 1)[0]; };
  const gone = new Set(old.filter((l) => !cart.lines.includes(l))); // removed by hand
  const lines = r.items.map((n) => {
    const same = take((o) => o.key === n.key && o.base === n.base);
    if (same) return same;
    n.unsure = n.asking; // not on the menu, heard or typed: a question, not an item, until the seller says which it is
    const alike = take((o) => o.key === n.key);
    if (alike?.picked) { setItem(n, product(alike.productId)); n.picked = true; }
    return n;
  });
  // One misheard item replaced by one real item in the words is a correction worth remembering.
  const lost = [...first.items.filter((o) => !lines.some((n) => n.key === o.key)),
    ...first.leftover.filter((t) => !r.leftover.includes(t) && !lines.some((n) => n.key === phraseKey(t))).map((words) => ({ words, heardId: null }))];
  const fresh = lines.filter((n) => !first.items.some((o) => o.key === n.key));
  lines.forEach((n) => { if (!n.picked) delete n.teach; });
  if (s.spoken && lost.length === 1 && fresh.length === 1 && fresh[0].productId) fresh[0].teach = { words: lost[0].words, heardId: lost[0].heardId };

  const rest = cart.lines.filter((l) => !s.lines.includes(l));
  rest.splice(place < 0 ? rest.length : place, 0, ...lines.filter((l) => !gone.has(l)));
  cart.lines = rest;
  if (r.customer !== (s.customer ?? '')) {
    const known = credit(state).map((p) => p.name);
    cart.customer = !r.customer || known.some((k) => customerKey(k) === customerKey(r.customer)) ? r.customer : sameCustomer(r.customer, known);
  }
  if (r.total != null) spreadTotal({ items: cart.lines, notes: r.notes }, r.total, state.products);
  const total = cartTotal(true), pay = JSON.stringify([r.paid, r.credit]);
  if (r.paid != null && r.paid < total) { cart.pay = r.paid ? 'part' : 'none'; cart.received = r.paid ? String(r.paid) : ''; }
  else if (r.paid != null) { cart.pay = 'full'; cart.received = r.paid > total ? String(r.paid) : ''; }
  else if (pay !== (s.pay ?? '[null,false]')) { cart.pay = r.credit ? 'none' : 'full'; cart.received = ''; }
  Object.assign(s, { text, lines, notes: r.notes, leftover: r.leftover, customer: r.customer, pay });
}

/** Takes a sentence out of the sale, with everything that came from it. r: what is said in its place. */
function takeBack(s, r = {}) {
  cart.lines = cart.lines.filter((l) => !s.lines.includes(l));
  cart.sentences = cart.sentences.filter((x) => x !== s);
  if (s.customer && !r.customer) cart.customer = '';
  if (s.pay !== '[null,false]') { cart.pay = 'full'; cart.received = ''; }
}
/** Nothing in the last sentence was usable, and now the same count, or another language, is heard: the seller is trying once more. */
function saidAgain(last, r) {
  if (!last?.spoken || !last.lines.length || !r.items.length) return false;
  const said = (l) => r.items.some((n) => n.qty === l.qty && soundsLike(l.words, n.words)); // a new item that is said once more was misheard, even if it had a price
  const unusable = (l) => !l.picked && (l.unsure || (!l.productId && (l.total == null || said(l)) && l.name.toLowerCase() === l.words.toLowerCase()));
  return last.lines.every(unusable) && (last.lang !== heardIn.lang || last.lines.some((l) => r.items.some((n) => n.qty === l.qty)));
}

/** A question that was left open is no part of the sale. Gives the words that were dropped. */
function dropQuestions() {
  const open = cart.lines.filter((l) => l.unsure);
  // Nothing else came out of those words, so the customer or baki in them goes too.
  for (const s of cart.sentences.filter((x) => x.lines.some((l) => open.includes(l)) && x.lines.every((l) => l.unsure || !cart.lines.includes(l)))) takeBack(s);
  cart.lines = cart.lines.filter((l) => !l.unsure);
  return open.map((l) => l.words).filter(Boolean);
}

/** Takes lines out of the sale, with a way back. */
function takeOut(lines, text) {
  const was = { ...cart, lines: [...cart.lines], sentences: [...cart.sentences] };
  cart.lines = cart.lines.filter((l) => !lines.includes(l));
  if (cart.lines.length || cart.editing) { forgetEmpty(); draw(); if (sheet.open) openCartHere(); }
  else { cart = emptyCart(); closeSheet(); draw(); }
  if (lines.every((l) => l.unsure || (!l.name.trim() && l.total == null))) return; // only a question was skipped
  toast(text, async () => {
    if (was.editing && cart.editing !== was.editing) return; // that change was given up: the saved sale still has them
    const now = cart.editing && !was.editing ? cart.waiting : cart, back = (l) => now.lines.includes(l) || lines.includes(l);
    if (!now.lines.length) Object.assign(now, { customer: was.customer, pay: was.pay, received: was.received });
    now.sentences = [...was.sentences.filter((s) => now.sentences.includes(s) || s.lines.some((l) => lines.includes(l))), ...now.sentences.filter((s) => !was.sentences.includes(s))];
    now.lines = [...was.lines.filter(back), ...now.lines.filter((l) => !was.lines.includes(l))];
    draw(); if (sheet.open && onCheck === saleProblem) openCartHere();
  });
}

/** Words whose items were all removed have nothing left to change. */
const forgetEmpty = () => { cart.sentences = cart.sentences.filter((s) => s.lines.some((l) => cart.lines.includes(l))); };

function readSentence(text, spoken = false, replaces = null, cutShort = false, others = []) {
  const s = { spoken, others, reported: null, lang: heardIn.lang, online: heardIn.online, asItems: new Set(), asName: null, lines: [] }, r = understand(text, s);
  // "Rahim baki" or "paid 500" said afterwards belongs to the sale already on the screen.
  const underWay = cart.lines.some((l) => !replaces?.lines.includes(l));
  if (!r.items.length && !(underWay && settles(r))) {
    const some = live(state.products)[0]?.name ?? 'shirts';
    sayProblem(`${spoken ? `Heard “${text}”, but no item.` : 'No item found.'} Try “2 ${some}”.`);
    return false;
  }
  if (!replaces && spoken && saidAgain(cart.sentences.at(-1), r)) { replaces = cart.sentences.at(-1); s.instead = replaces; }
  if (replaces && cart.sentences.includes(replaces)) takeBack(replaces, r);
  cart.sentences.push(s);
  follow(s, text, r);
  if (cutShort) s.notes = ['The mic stopped by itself. Check that nothing is missing.', ...s.notes];
  draw(); openCart();
  return true;
}

/* ---------- actions ---------- */

let micAt = -1000;
const lineOf = (el) => cart.lines[el.closest('.line').dataset.i];
/** The Android app, which shows these same files. */
const PHONE = globalThis.StallPhone ?? null;
const COMEBACK = ['localhost', '127.0.0.1'].includes(location.hostname) ? 'open “Open Stall Khata.bat” in the app’s folder' : 'open this web address with internet';
const actions = {
  close: leaveSheet,
  tile(id) {
    const p = product(id);
    const l = cart.lines.find((x) => x.productId === id);
    if (l) bump(l, 1);
    else cart.lines.push({ productId: id, name: p.name, qty: 1, ...priceLine(p, 1, null) });
    if (!l) cart.now = cart.lines.at(-1);
    draw();
    if (p.priceMode === 'open' && !l && !voice.listening()) openCart();
  },
  untile(id) {
    const l = [...cart.lines].reverse().find((x) => x.productId === id);
    if (l) bump(l, -1);
    draw();
  },
  bump(i, el) { bump(cart.lines[i], Number(el.dataset.by)); draw(); },
  review: openCart,
  mic() {
    const again = performance.now() - micAt < 500; // the second half of a double tap
    if (again) return;
    micAt = performance.now();
    if (voice.listening()) return voice.stop();
    if (noItems()) return actions.addItems(); // the mic listens for these names, so they come first
    startListening();
  },
  /** Misheard: listen once more. The new words take the place of the old ones. */
  sayAgain(lang) {
    const s = cart.sentences.at(-1);
    if (lang) useLanguage(lang);
    dropQuestions(); closeSheet(); draw(); startListening(s);
  },
  async report(n, button) {
    const s = cart.sentences[n] ?? null, id = `${Date.now()}`;
    button.disabled = true;
    try {
      await reporter.send(s ? { ...aboutSentence(s), id } : { id, language: heardIn.lang, online: heardIn.online, words: $('#say').value, nothingFound: true, menu: live(state.products).map((p) => [p.name, p.price, ...p.aliases]) });
      if (s) s.reported = id;
      button.textContent = 'Reported ✓';
      toast(`Report saved${heardIn.lang ? ` (${voice.LANGUAGES[s?.lang ?? heardIn.lang]})` : ''}. Thank you!`);
    } catch (e) {
      console.error(e);
      button.disabled = false; button.textContent = 'Not saved. Open the app with “Open Stall Khata.bat” and try again';
    }
  },
  dropWords(n) { takeBack(cart.sentences[n]); draw(); openCartHere(); },
  keepBoth(n) {
    const s = cart.sentences[n], was = s.instead;
    s.instead = null;
    cart.sentences.splice(n, 0, was);
    cart.lines.splice(Math.max(0, cart.lines.indexOf(s.lines[0])), 0, ...was.lines);
    draw(); openCartHere();
  },
  sellOnCredit() { if (voice.listening()) return voice.stop(); if (cart.pay === 'full') { cart.pay = 'none'; cart.received = ''; } openCart(); $('[name=customer]', sheet).focus(); },
  /** One tap for the usual case. Anything still missing opens the full screen instead. */
  sellPaid() {
    if (voice.listening()) return voice.stop(); // include what was just said
    if (owing()) return openCart();
    cart.pay = 'full'; cart.received = '';
    const complete = !saleProblem();
    if (complete && !overStock()) return saveSale();
    openCart();
    if (!complete) return submitSheet(); // shows what is missing
  },
  wrongItem(_, el) { const l = lineOf(el); l.asking = !l.asking; openCartHere(); },
  /** "ফর ১০০" was taken as 400, and it was "for 100" after all. Another tap changes it back. */
  otherAmount(_, el) {
    const l = lineOf(el), was = { value: l.said.value, mark: l.said.mark };
    Object.assign(l, priceLine(product(l.productId), l.qty ?? 0, l.other), { said: l.other, other: was });
    draw(); openCartHere();
  },
  itsThis(id, el) { setItem(lineOf(el), product(id)); lineOf(el).picked = true; draw(); openCartHere(); },
  itsNew(_, el) { const i = el.closest('.line').dataset.i; setItem(cart.lines[i], null); cart.lines[i].picked = true; draw(); openCartHere(); $(`[data-i="${i}"] [name=name]`, sheet).select(); },
  addUnclear(n, el) {
    const s = cart.sentences[n];
    s.asItems.add(phraseKey(s.leftover[el.dataset.left]));
    follow(s, s.text); draw(); openCart();
    $(`[data-i="${cart.lines.indexOf(s.lines.at(-1))}"]`, sheet)?.scrollIntoView({ block: 'nearest' });
  },
  /** The words not understood were the customer's name. */
  itsCustomer(n, el) {
    const s = cart.sentences[n], name = s.leftover[el.dataset.left];
    s.asName = phraseKey(name); s.leftover = s.leftover.filter((t) => t !== name);
    cart.customer = sameCustomer(name.charAt(0).toUpperCase() + name.slice(1), credit(state).map((p) => p.name));
    openCartHere();
  },
  sameAs(name) { cart.customer = name; $('[name=customer]', sheet).value = name; refreshCart(); },
  cash(n) { cart.received = n; $('[name=received]', sheet).value = n; refreshCart(); },
  newLine(from) {
    const choose = from === 'menu' && live(state.products).length > 0;
    cart.lines.push({ productId: null, name: '', qty: 1, unitPrice: null, total: null, note: '', asking: choose, unsure: choose });
    openCart();
    const line = [...sheet.querySelectorAll('.line')].at(-1);
    if (choose) line.scrollIntoView({ block: 'center' }); else $('[name=name]', line).focus();
  },
  dropLine(i, el) { const l = i ? cart.lines[i] : lineOf(el); takeOut([l], `Removed ${l.name || 'item'}`); },
  clearSale() { takeOut([...cart.lines], 'Sale cleared'); },
  more(_, el) { return step(el, 1); },
  less(_, el) { return step(el, -1); },
  pay(id) { cart.pay = id; cart.received = ''; openCart(); },
  period(id) { period = id; draw(); },

  editProduct(id) {
    const p = product(id);
    const mode = (v, t, d) => `<label class="radio"><input type="radio" name="mode" value="${v}" ${(p?.priceMode ?? 'usual') === v ? 'checked' : ''}><span><b>${t}</b><small>${d}</small></span></label>`;
    openSheet(p ? 'Edit product' : 'Add product', `
      ${field('Name', 'name', p?.name)}
      <div class="teach"><button type="button" data-do="teach">${MIC}<span>Say the name</span></button><p class="note" role="status">Teach the mic how you say it.</p></div>
      <div class="learned" ${p?.learned?.length ? '' : 'hidden'}><p class="hint">The mic also knows it as this. Tap one to forget it.</p><div class="chips">${(p?.learned ?? []).map(learnedChip).join('')}</div></div>
      <div class="two">${field('Selling price', 'price', p?.price ?? '', NUM)}${field('Your cost each', 'cost', p?.cost ?? '', NUM)}</div>
      ${p ? '' : field('How many do you have? (optional)', 'qty', '', NUM)}
      <details ${p && (p.priceMode !== 'usual' || p.aliases.length) ? 'open' : ''}><summary>More options</summary><div class="body">
      <div class="radios" role="radiogroup" aria-label="Pricing">${mode('usual', 'Can bargain', 'Has a usual price')}${mode('fixed', 'Fixed', 'Same price always')}${mode('open', 'Ask each time', 'No usual price')}</div>
      ${field('Other names, separated by commas', 'aliases', p?.aliases.join(', '), 'placeholder="শার্ট, शर्ट, shart"')}</div></details>
      <button class="save">Save product</button>
      ${p ? '<button type="button" class="quiet danger" data-do="removeProduct" data-id="' + esc(id) + '">Remove product</button>' : '<button type="button" class="quiet" data-do="addItems">Add several at once</button>'}`, async () => {
      const name = val('name'), priceMode = $('[name=mode]:checked', sheet).value, price = read(val('price')), cost = read(val('cost')), qty = read(val('qty'));
      const fields = { name, priceMode, price, cost, aliases: val('aliases').split(/[,،]/).map((s) => s.trim()).filter(Boolean),
        learned: [...sheet.querySelectorAll('[data-do=forget]')].map((b) => b.dataset.id) };
      const saved = p ? { ...p, ...fields, updatedAt: Date.now() } : record(fields);
      await save({ products: [saved], stock: qty ? [record({ productId: saved.id, qty, reason: 'add' })] : [] });
      closeSheet(); draw(); toast(`Saved ${name}`);
    }, () => {
      const name = val('name');
      if (!name) return missing('Enter product name', 'What do you sell?', '[name=name]');
      if (!isName(name)) return missing('Change the name', ONLY_NUMBER, '[name=name]');
      if (live(state.products).some((x) => x.id !== id && customerKey(x.name) === customerKey(name))) return missing('Change the name', 'You already have a product with this name.', '[name=name]');
      if ($('[name=mode]:checked', sheet).value !== 'open' && read(val('price')) == null) return missing('Enter selling price', 'If it changes every time, choose “Ask each time” under More options.', '[name=price]');
      return null;
    });
    sheet.dataset.product = id ?? '';
    if (!p) $('[name=name]', sheet).focus();
  },
  forget(_, el) { const box = el.closest('.learned'); el.remove(); box.hidden = !$('button', box); },
  teach: teachName,

  /** The whole menu in one go: name, price and how many there are. */
  addItems() {
    const row = '<div class="item"><input name="name" aria-label="Name" autocomplete="off" enterkeyhint="next"><input name="price" aria-label="Price" inputmode="decimal" enterkeyhint="next"><input name="qty" aria-label="How many you have" inputmode="decimal" enterkeyhint="next"></div>';
    openSheet('Add your items', `<p class="hint">${noItems() ? '<b>Type what you sell.</b> Then just say it, like “2 tea”, and the price is filled in.' : 'Write each name the way you say it. The mic listens for these names.'}</p>
      <div class="items"><div class="item"><span>Name</span><span>Price</span><span>You have</span></div>${noItems() ? row.replace('aria-label="Name"', '$& placeholder="Tea"').replace('aria-label="Price"', '$& placeholder="10"').replace('aria-label="How many you have"', '$& placeholder="50"') : row}${row.repeat(2)}</div>
      <button class="save">Save items</button>`, async () => {
      const rows = itemRows().filter((r) => r.name), added = rows.map((r) => record({ name: r.name, aliases: [], priceMode: 'usual', price: r.price, cost: null, learned: [] }));
      await save({ products: added, stock: added.flatMap((p, i) => (rows[i].qty ? [record({ productId: p.id, qty: rows[i].qty, reason: 'add' })] : [])) });
      closeSheet(); draw(); toast(`${added.length} ${added.length === 1 ? 'item' : 'items'} added. Now tap the mic and say “2 ${added[0].name}”.`);
    }, () => {
      const rows = itemRows(), at = (r, name) => `.items .item:nth-child(${r.place}) [name=${name}]`;
      const bad = rows.find((r) => !r.name && (r.price != null || r.qty != null)) ?? (rows.some((r) => r.name) ? null : rows[0]);
      if (bad) return missing('Enter the name', 'What do you sell?', at(bad, 'name'));
      const digits = rows.find((r) => r.name && !isName(r.name));
      if (digits) return missing('Change the name', ONLY_NUMBER, at(digits, 'name'));
      const twice = rows.find((r, i) => r.name && (byName(r.name) || rows.slice(0, i).some((x) => customerKey(x.name) === customerKey(r.name))));
      if (twice) return missing('Change the name', `You already have ${twice.name}.`, at(twice, 'name'));
      const free = rows.find((r) => r.name && r.price == null);
      return free ? missing('Enter the price', `What does ${free.name} cost?`, at(free, 'price')) : null;
    });
    // There is always an empty row at the end.
    $('.items', sheet).addEventListener('input', () => { if ([...$('.items', sheet).lastElementChild.children].some((el) => el.value)) $('.items', sheet).insertAdjacentHTML('beforeend', row); });
    $('.items input', sheet).focus();
  },
  async install() { const ask = installer; installer = null; ask?.prompt(); await ask?.userChoice; draw(); },
  removeMode() { removing = !removing; draw(); },
  /** One tap in the list. Undo brings back everything that was removed just now. */
  async dropProduct(id) {
    const p = product(id), at = performance.now();
    gone = at < goneUntil ? [...gone, p] : [p]; goneUntil = at + 8000;
    const back = gone;
    withoutProduct(id);
    await save({ products: [{ ...p, deleted: true, updatedAt: Date.now() }] });
    draw();
    toast(`${back.length === 1 ? p.name : `${back.length} products`} removed. Past sales are kept.`, async () => {
      gone = []; goneUntil = 0;
      await save({ products: back.map((x) => ({ ...x, deleted: false, updatedAt: Date.now() })) }); draw();
    });
  },
  removeProduct(id) { withoutProduct(id); return remove('products', product(id), 'Product removed. Past sales are kept.'); },

  setCost(id) { actions.editProduct(id); $('[name=cost]', sheet).focus(); },
  addStock(id, el) {
    const p = product(id), left = stockLeft(state).get(id), fromSale = el?.dataset.back === 'sale';
    openSheet(esc(p.name), `<p>${left == null ? 'Stock is not being counted yet.' : `${qtyText(left)} left now.`}</p>
      ${field('Made or bought', 'add', '', NUM)}
      <p class="or">or, if you counted them</p>
      ${field('Actual number you have', 'count', '', NUM)}
      ${field('Your cost each', 'cost', p.cost ?? '', NUM)}
      <button class="save">Save stock</button>`, async () => {
      const add = read(val('add')), count = read(val('count')), cost = read(val('cost'));
      // Without earlier counts, past sales are not in the stock figure, so add them back in.
      const past = live(state.sales).flatMap((s) => s.items).filter((i) => i.productId === id).reduce((s, i) => s + i.qty, 0);
      const now = left ?? -past;
      const target = count ?? (add ? Math.max(0, left ?? 0) + add : null);
      const qty = left != null && add ? add : target == null ? 0 : target - now;
      await save({
        stock: qty || (left == null && target != null) ? [record({ productId: id, qty: Math.round(qty * 1000) / 1000, reason: count != null ? 'count' : 'add' })] : [],
        products: cost !== p.cost ? [{ ...p, cost, updatedAt: Date.now() }] : [],
      });
      if (fromSale) draw(); leaveSheet(); if (!fromSale) draw(); toast('Stock saved');
    }, () => {
      const add = read(val('add')), count = read(val('count'));
      if (add != null && count != null) return missing('Use only one number', 'Clear this one if you counted them all.', '[name=add]');
      if (!add && count == null && read(val('cost')) === p.cost) return missing('Enter how many', 'How many did you make or buy?', '[name=add]');
      return null;
    }, fromSale ? openCart : null);
    $('[name=add]', sheet).focus();
  },

  person(key) {
    const p = credit(state).find((x) => x.key === key);
    openSheet(esc(p.name), `<div class="total"><span>${p.owed < 0 ? 'You owe' : 'Still owes'}</span><strong>${fmt(Math.abs(p.owed))}</strong></div>
      ${p.owed > 0 ? `${field('Paid back now', 'amount', '', NUM)}<button type="button" class="quiet" data-do="fillAll" data-id="${p.owed}">Paid everything</button><button class="save">Save payment</button>` : ''}
      <ul class="rows">${p.events.map((e) => `<li class="plain"><span><b>${esc(e.text)}</b><small>${day(e.ts)}, ${clock(e.ts)}</small></span><span class="end">${e.kind === 'sale' ? '+' : '−'}${fmt(e.amount)}</span></li>`).join('')}</ul>`, async () => {
      const amount = read(val('amount'));
      const pay = record({ customer: p.name, amount: money(amount) });
      await save({ payments: [pay] });
      closeSheet(); draw();
      toast(`${fmt(amount)} received from ${p.name}`, async () => { await save({ payments: [{ ...pay, deleted: true, updatedAt: Date.now() }] }); draw(); });
    }, () => {
      const amount = read(val('amount'));
      if (!amount) return missing('Enter amount paid back', 'How much did they pay back?', '[name=amount]');
      if (amount > p.owed) return missing('Check the amount', `${p.name} only owes ${fmt(p.owed)}.`, '[name=amount]');
      return null;
    });
  },
  fillAll(amount) { $('[name=amount]', sheet).value = amount; },

  addExpense() {
    const recent = [...new Set(live(state.expenses).sort((a, b) => b.ts - a.ts).map((e) => e.name))].slice(0, 8);
    const names = recent.length ? recent : ['Rent', 'Transport', 'Food', 'Bags'];
    openSheet('Add expense', `${field('What for', 'name', '')}
      <div class="chips">${names.map((n) => `<button type="button" data-do="fillName" data-id="${esc(n)}">${esc(n)}</button>`).join('')}</div>
      ${field('Amount', 'amount', '', NUM)}<p class="hint">Don’t add goods you buy to sell here. Put their cost on the product, or it is counted twice.</p>
      <button class="save">Save expense</button>`, async () => {
      const name = val('name'), amount = read(val('amount'));
      await save({ expenses: [record({ name, amount: money(amount) })] });
      closeSheet(); draw(); toast(`Saved ${name}`);
    }, () => {
      if (!val('name')) return missing('Enter what it was for', 'What did you spend on?', '[name=name]');
      if (!read(val('amount'))) return missing('Enter the amount', 'How much did you spend?', '[name=amount]');
      return null;
    });
  },
  fillName(name) { $('[name=name]', sheet).value = name; $('[name=amount]', sheet).focus(); },

  sale(id) {
    const s = state.sales.find((x) => x.id === id);
    openSheet('Sale', `<p>${day(s.ts)}, ${clock(s.ts)}${s.customer ? ` · ${esc(s.customer)}` : ''}</p>
      <ul class="rows">${s.items.map((i) => `<li class="plain"><span><b>${esc(i.name)}</b><small>${qtyText(i.qty)} × ${fmt(i.unitPrice)}</small></span><span class="end">${fmt(i.total)}</span></li>`).join('')}</ul>
      <div class="total"><span>Total</span><strong>${fmt(s.total)}</strong></div>${s.total > s.paid ? `<p>Paid ${fmt(s.paid)}, ${fmt(money(s.total - s.paid))} on credit.</p>` : ''}
      <button type="button" class="main" data-do="editSale" data-id="${esc(id)}">Change this sale</button>
      <button type="button" class="quiet danger" data-do="cancelSale" data-id="${esc(id)}">Cancel this sale</button>
      <p class="hint">Cancelling puts the items back in stock.</p>`);
  },
  editSale(id) {
    const s = state.sales.find((x) => x.id === id);
    // A half-entered sale waits, and comes back when this change is finished.
    cart = { ...emptyCart(), editing: s, waiting: cart, customer: s.customer,
      // A bargained price belongs to the sale, even if the item turns out to be another one.
      lines: s.items.map((i) => ({ ...i, note: '', said: money(i.unitPrice * i.qty) !== i.total ? { value: i.total, mark: 'total' }
        : i.unitPrice === product(i.productId)?.price ? null : { value: i.unitPrice, mark: 'each' } })),
      pay: s.paid >= s.total ? 'full' : s.paid ? 'part' : 'none', received: s.paid && s.paid < s.total ? String(s.paid) : '' };
    openCart();
  },
  cancelSale(id) { return remove('sales', state.sales.find((s) => s.id === id), 'Sale cancelled'); },
  expense(id) { confirmRemove('expenses', id, (e) => [e.name, e.amount], 'Expense removed'); },
  payment(id) { confirmRemove('payments', id, (p) => [`${p.customer} paid back`, p.amount], 'Payment removed'); },
  removeRecord(id, el) { return remove(el.dataset.table, state[el.dataset.table].find((r) => r.id === id), el.dataset.message); },

  settings() {
    openSheet('Settings', `${settingsFields()}<button class="save">Save settings</button>${installTip() ? `<hr><h3>Install</h3>${installTip()}` : ''}
      <hr><h3>Restore from an Excel file</h3><p class="hint">Choose a file this app saved. Missing records are added. If something was changed or removed later in that file, that is used.</p>
      <label class="file">Choose Excel file<input type="file" data-restore accept=".xlsx,${XLSX_TYPE}"></label>
      <hr><h3>Offline voice <small>Bangla and English</small></h3>${voice.offline.downloaded()
        ? voice.offline.BUILT_IN ? '<p class="hint">Built in. Nothing you say leaves this phone.</p>' : `<label class="check"><input type="checkbox" name="offlineVoice" ${state.settings.offlineVoice ? 'checked' : ''}><span>Always use it<small>It knows your product names. When this is off, it only helps out: without internet, or when a word is not on your menu.</small></span></label>
      <button type="button" class="quiet danger" data-do="removeVoice">Remove offline voice</button>`
        : `<p class="hint">Understands speech on this device: no internet needed, nothing you say leaves it, and it listens for the names of your own products. Download once, on Wi-Fi.</p>
      <button type="button" data-do="getVoice">Get offline voice (${voice.offline.SIZE_MB} MB)</button><p class="hint" id="voiceState" role="status"></p>`}
      <hr><details><summary>About and privacy</summary><div class="body hint"><p>Your sales, products and customers are kept only on this device. There is no account, and nobody else can see them. Save the Excel file often: it is your only backup.</p>
      <p><b>Offline voice:</b> your voice never leaves this device. <b>Online voice:</b> when you tap the mic, your voice goes to your browser’s speech service (usually Google or Apple), under their privacy rules.</p>
      <p>Offline voice uses Shruti (${'Apache-2.0'}) and ONNX Runtime (MIT): <a href="voice-ai/shruti-LICENSE.txt" target="_blank" rel="noopener">Shruti licence</a>, <a href="voice-ai/shruti-NOTICE.txt" target="_blank" rel="noopener">notice</a>, <a href="voice-ai/onnxruntime-LICENSE.txt" target="_blank" rel="noopener">ONNX licence</a>.</p></div></details>
      <hr><h3>Start again or remove the app</h3><p class="hint">Erase your records to start with an empty stall, or remove the app from this device.</p>
      <button type="button" class="quiet danger" data-do="askErase">Erase…</button><p class="hint" id="version"></p>`, async () => {
      const box = $('[name=offlineVoice]', sheet);
      if (box) { await saveSettings({ offlineVoice: box.checked }); voice.preferOffline(box.checked); }
      await storeSettings(); closeSheet(); draw();
    });
    version().then((v) => { if (v && $('#version')) $('#version').textContent = `Version ${v}`; });
  },
  /** use: taken from where the online voice missed an item, so from now on the offline one listens. */
  async getVoice(use, button) {
    button.disabled = true;
    try {
      await voice.offline.download((part) => { button.textContent = `Downloading ${Math.floor(part * 100)}%`; });
      await saveSettings({ offlineVoice: true }); voice.preferOffline(true); // it says that nothing leaves the device, so from now on that is so
      if (use) {
        if (button.closest('.choose')) { closeSheet(); return toast('Offline voice is on. Tap the mic and speak.'); }
        button.closest('.offer')?.remove(); if (button.closest('#sayWhy')) { sayProblem(''); $('#say').value = ''; $('#composer').classList.remove('retry'); }
        return toast('Offline voice is on. Say it again.');
      }
      toast('Offline voice is ready');
      if (button.isConnected && sheet.open) actions.settings();
    } catch (e) {
      console.error(e);
      button.disabled = false; button.textContent = 'Try again';
      const why = /space|cut short|available|secure/.test(e.message) ? e.message : 'The download stopped. Check the internet and try again.';
      if ($('#voiceState')) $('#voiceState').textContent = why; else toast(why);
    }
  },
  async removeVoice() {
    await voice.offline.remove();
    await saveSettings({ offlineVoice: false }); voice.preferOffline(false);
    actions.settings(); toast('Offline voice removed');
  },
  askErase() {
    const n = live(state.sales).length;
    openSheet('Erase your records?', `<p>This deletes ${n ? `<b>${n} ${n === 1 ? 'sale' : 'sales'}</b> and ` : ''}all products, baki, expenses and settings. It cannot be undone. Excel files you saved are not touched.</p>
      <button type="button" data-do="export">Save Excel file first</button>
      <button type="button" class="erase" data-do="startAgain">Erase and start again</button><button type="button" class="quiet" data-do="close">Keep my records</button>
      ${PHONE ? '<p class="hint">To remove the app too, uninstall it like any other app. Nothing is left behind.</p>' : `<hr><h3>Remove the app too</h3><p class="hint">Also deletes offline voice and this browser’s copy of the app. Do this before you delete the app or its folder.</p>
      <button type="button" class="quiet danger" data-do="eraseAll">Erase and remove the app</button>`}`);
  },
  /** An empty stall. The app and the offline voice stay, so it opens again at once, also without internet. */
  async startAgain() {
    voice.cancel();
    await erase();
    localStorage.removeItem(KEPT);
    location.reload();
  },
  async eraseAll() {
    voice.cancel();
    await voice.offline.remove();
    await erase();
    localStorage.removeItem(KEPT); localStorage.removeItem('stall-version');
    for (const k of await caches.keys()) if (k.startsWith('stall-')) await caches.delete(k);
    for (const r of await navigator.serviceWorker?.getRegistrations() ?? []) if (r.scope === new URL('./', location.href).href) await r.unregister();
    state.settings = {}; // nothing is drawn again when the seller comes back to this page
    document.body.innerHTML = `<main><h1>The app is removed</h1><p>Nothing from it is left in this browser.</p><p>To use it again, ${COMEBACK}. It starts as a new, empty stall.</p><button class="main" data-do="openAgain">Open it again</button><p class="error" role="alert" hidden></p></main>`;
    document.body.dataset.view = 'erased';
  },
  /** The copy in the browser is gone, so this only works while the app can be reached. */
  async openAgain(_, button) {
    try { if ((await fetch('index.html', { cache: 'no-store' })).ok) return location.reload(); } catch { /* it cannot be reached */ }
    const why = button.nextElementSibling;
    why.textContent = `The app cannot be reached now. To use it again, ${COMEBACK}.`; why.hidden = false;
  },
  async export() {
    const now = Date.now(), name = `StallKhata-${dayKey(now)}.xlsx`;
    const file = new File([buildWorkbook(state)], name, { type: XLSX_TYPE });
    if (PHONE) { // the phone asks where to keep it, and says when that is done
      const bytes = new Uint8Array(await file.arrayBuffer()); let text = '';
      for (let i = 0; i < bytes.length; i += 30000) text += String.fromCharCode(...bytes.subarray(i, i + 30000));
      if (!await new Promise((done) => { globalThis.stallSaved = done; PHONE.save(name, XLSX_TYPE, btoa(text)); })) return toast('Not saved. No place was chosen.');
      await saveSettings({ lastExport: now });
      draw(); return toast(`${name} saved`);
    }
    const apple = /iPhone|iPad|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
    if (apple && navigator.canShare?.({ files: [file] })) {
      try { await navigator.share({ files: [file] }); } catch (e) {
        if (e.name === 'AbortError') return;
        throw e;
      }
    } else {
      const a = document.createElement('a');
      a.href = URL.createObjectURL(file); a.download = name;
      document.body.append(a); a.click(); a.remove();
      setTimeout(() => URL.revokeObjectURL(a.href), 60000);
    }
    await saveSettings({ lastExport: now });
    draw(); toast(`${name} created`);
  },
};

function bump(l, by) {
  cart.now = l;
  const was = l.qty ?? 0;
  l.qty = Math.round((was + by) * 1000) / 1000;
  if (l.qty <= 0) cart.lines.splice(cart.lines.indexOf(l), 1);
  // Worked out from the total, so "3 for 1000" comes back to exactly 1000.
  else if (l.unitPrice != null) l.total = money(was ? (l.total / was) * l.qty : l.unitPrice * l.qty);
  if (!cart.lines.length) cart = emptyCart();
  else forgetEmpty();
}
function step(el, by) {
  const l = lineOf(el), input = $('[name=qty]', el.closest('.line'));
  const next = Math.round(((l.qty ?? 0) + by) * 1000) / 1000;
  if (next < 0) return; // 0 stays visible, so a slip is easy to put back
  input.value = next;
  editLine(input);
}
let gone = [], goneUntil = 0; // products removed just now
function withoutProduct(id) {
  cart.lines = cart.lines.filter((l) => l.productId !== id);
  if (cart.lines.length) forgetEmpty(); else cart = emptyCart();
}
function confirmRemove(table, id, describe, message) {
  const r = state[table].find((x) => x.id === id), [name, amount] = describe(r);
  openSheet(esc(name), `<p>${day(r.ts)}, ${clock(r.ts)}</p><div class="total"><span>Amount</span><strong>${fmt(amount)}</strong></div>
    <button type="button" class="quiet danger" data-do="removeRecord" data-table="${table}" data-message="${message}" data-id="${esc(id)}">Remove</button>`);
}

/** The version of the app that is stored on this device. */
const version = async () => { try { if (PHONE) return Number(/VERSION = 'v(\d+)'/.exec(await (await fetch('sw.js')).text())?.[1] ?? 0); return Math.max(0, ...(await caches.keys()).map((k) => Number(/^stall-khata-v(\d+)$/.exec(k)?.[1] ?? 0))); } catch { return 0; } };
/** Says so once after an update, so it is clear which version is being used. */
async function tellVersion() {
  const v = await version(), before = localStorage.getItem('stall-version');
  if (!v || before === String(v)) return;
  localStorage.setItem('stall-version', v);
  if (before || state.settings.ready) toast(`App updated to version ${v}`);
}

const settingsFields = () => `${field('Stall name', 'shop', state.settings.shop)}
  <label>Money sign<select name="currency">${[['৳', '৳ Taka'], ['₹', '₹ Indian rupee'], ['Rs ', 'Rs Pakistani rupee'], ['$', '$ Dollar'], ['', 'None']]
    .map(([v, t]) => `<option value="${v}" ${v === (state.settings.currency ?? '৳') ? 'selected' : ''}>${t}</option>`).join('')}</select></label>`;
const storeSettings = () => saveSettings({ shop: val('shop'), currency: $('[name=currency]', sheet).value, ready: true });

const APPLE = /iPhone|iPad|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1), INSTALLED = matchMedia('(display-mode: standalone)').matches || navigator.standalone === true;
/** Where records would get lost: inside another app, or in an iPhone tab, which has a store of its own that Safari may empty. */
function placeTip() {
  if (PHONE) return '';
  if (/FBAN|FBAV|Instagram|Messenger|; wv\)/.test(navigator.userAgent)) return '<p class="warn"><b>Open this page in Chrome or Safari first.</b> Records saved inside another app are easily lost.</p>';
  return APPLE && !INSTALLED ? '<p class="warn"><b>First tap Share, then “Add to Home Screen”</b>, and open the app from that icon. In a normal tab, Safari can delete your records.</p>' : '';
}
/** The Excel file is the only backup there is. */
function backupTip() {
  const many = live(state.sales).length, last = state.settings.lastExport ?? 0, days = Math.floor((Date.now() - last) / 864e5);
  return many >= 10 && days >= 7 ? `<div class="warn tip"><span>${last ? `Last backup: ${days} days ago.` : 'You have no backup yet.'}</span><button data-do="export">Save Excel file</button></div>` : '';
}

/** The browser offers to install the app: shown as a button until that is done. */
let installer = null;
addEventListener('beforeinstallprompt', (ev) => { ev.preventDefault(); installer = ev; if (!sheet.open && state.settings.ready) draw(); });
addEventListener('appinstalled', () => { installer = null; if (!sheet.open) draw(); toast('Installed. Open it from your home screen.'); });
/** On GitHub the Android app is next to this page: user.github.io/project. Shown only once there is a release to download. */
const ANDROID_RELEASED = false;
const APK = (() => { const [, user] = /^([\w-]+)\.github\.io$/.exec(location.hostname) ?? [], project = location.pathname.split('/')[1]; return ANDROID_RELEASED && user && project ? `https://github.com/${user}/${project}/releases/latest/download/StallKhata.apk` : ''; })();
function installTip() {
  if (PHONE || INSTALLED) return '';
  const android = /Android/i.test(navigator.userAgent) && APK;
  return installer || android ? `<div class="get">${installer ? '<button data-do="install">Install this app</button>' : ''}${android ? `<a href="${APK}">Get the Android app</a>` : ''}</div>` : '';
}

/** The Android Back button. True when there was something to close here. */
globalThis.stallBack = () => {
  if (voice.listening()) voice.stop();
  else if (sheet.open) { if (!state.settings.ready) return false; leaveSheet(); }
  else if (tab !== 'sell') { tab = 'sell'; draw(); }
  else return false;
  return true;
};

function welcome() {
  openSheet('Set up your stall', `${placeTip()}<p>Your records stay on this phone. No internet or account is needed.</p>${settingsFields()}<button class="save">Start</button>
    <label class="file quiet">I have an Excel backup<input type="file" data-restore accept=".xlsx,${XLSX_TYPE}"></label>`, async () => { await storeSettings(); closeSheet(); draw(); if (noItems()) actions.addItems(); });
}

async function restore(file) {
  try {
    const { records, skipped } = await readWorkbook(await file.arrayBuffer());
    const fresh = newerRecords(state, records);
    const n = Object.values(fresh).flat().length;
    await save(fresh);
    if (sheet.open && $('[name=currency]', sheet)) await storeSettings();
    closeSheet(); draw();
    toast(`${n ? `${n} records restored` : 'Nothing new in that file'}${skipped ? `. ${skipped} damaged rows skipped` : ''}`);
  } catch (e) {
    console.error(e);
    fail(/Excel file/.test(e.message) ? e.message : 'That file could not be read.');
  }
}

/* ---------- events ---------- */

const WHILE_LISTENING = ['mic', 'tile', 'untile', 'bump', 'sellPaid', 'sellOnCredit'];
document.addEventListener('click', async (ev) => {
  const nav = ev.target.closest('[data-tab]'), pressed = ev.target.closest('[data-do]')?.dataset.do;
  // Going anywhere else finishes listening first, so nothing said is lost or put in another sale.
  if (voice.listening() && (nav || (pressed && !WHILE_LISTENING.includes(pressed)))) return voice.stop();
  if (nav) { tab = nav.dataset.tab; draw(); scrollTo(0, 0); return; }
  const el = ev.target.closest('[data-do]');
  if (!el) return;
  try { await actions[el.dataset.do](el.dataset.id, el); } catch (e) { return saveFailed(e); }
  if (el.closest('#sheet') && sheet.open) { if (!problem()) clearFail(); showNextStep(); }
});
$('#main').addEventListener('input', ({ target }) => { if (target.id === 'find') { find = target.value; filterTiles(); } });
sheet.addEventListener('submit', async (ev) => {
  ev.preventDefault();
  try { await submitSheet(); } catch (e) { saveFailed(e); }
});
// Enter finishes the field. It must not save a sale that is still being checked.
sheet.addEventListener('keydown', (ev) => {
  // In "Add your items" it goes to the next box, and saves from an empty row.
  if (ev.key === 'Enter' && !ev.isComposing && ev.target.closest('.items') && (ev.target.name !== 'name' || ev.target.value.trim())) {
    const boxes = [...sheet.querySelectorAll('.items input')];
    ev.preventDefault(); boxes[boxes.indexOf(ev.target) + 1]?.focus();
    return;
  }
  if (ev.key !== 'Enter' || ev.isComposing || !ev.target.matches('.line input, [name=customer], [name=received], [name=words]')) return;
  ev.preventDefault(); ev.target.blur();
});
sheet.addEventListener('input', ({ target, inputType }) => {
  if (target.name === 'which') return;
  if (target.name === 'name' && target.closest('.line') && (!inputType || inputType === 'insertReplacementText') && useMenuItem(target)) return; // picked from the list
  if (target.closest('.line')) editLine(target);
  else if (target.name === 'words') editWords(target);
  else if (target.name === 'customer') { cart.customer = target.value; refreshCart(); }
  else if (target.name === 'received') { cart.received = target.value; refreshCart(); }
  clearFail(); showNextStep();
});
/** A name typed for a new item may already be on the menu. */
function useMenuItem(input) {
  const p = byName(input.value);
  if (!p) return false;
  const l = lineOf(input), price = l.unitPrice;
  setItem(l, p); l.picked = true;
  if (price != null && l.unitPrice == null) { l.unitPrice = price; l.total = money(price * (l.qty ?? 0)); }
  draw(); openCartHere(); showNextStep();
  return true;
}
sheet.addEventListener('change', ({ target }) => {
  if (target.name === 'words') return void applyWords();
  if (target.name === 'name' && target.closest('.line')) return void useMenuItem(target);
  if (target.name === 'which' && target.value) return actions.itsThis(target.value, target);
  if ('restore' in target.dataset && target.files[0]) restore(target.files[0]);
});
/** What is left to do when a window closes. Done at once, so that a quick next tap finds everything in place. */
function afterClosing() {
  if (!sheet.open) document.body.append($('#toast'));
  if (teaching && !sheet.open) voice.cancel(); // open again by now: this is about the one before
  applyWords();
  if (cart.editing) cart = cart.waiting; // closed without saving
  const dropped = dropQuestions();
  cart.lines = cart.lines.filter((l) => l.productId || l.name.trim() || l.total != null);
  if (cart.lines.length) forgetEmpty(); else cart = emptyCart();
  if (!state.settings.ready) return welcome();
  draw();
  if (dropped.length && cart.lines.length) toast(`Left out: ${dropped.map((w) => `“${w}”`).join(', ')}`);
}
sheet.addEventListener('close', () => { if (tidied) tidied--; else afterClosing(); }); // closed by the browser itself
$('#say').addEventListener('input', ({ target }) => { sayProblem(''); if (!target.value) $('#composer').classList.remove('retry'); });
for (const el of [$('#say'), $('#heard')]) el.addEventListener('click', () => { if (voice.listening()) { fixWords = el.id === 'say'; voice.stop(); } });
$('#lang').innerHTML = Object.entries(voice.LANGUAGES).map(([id, name]) => `<option value="${id}">${name}</option>`).join('');
function useLanguage(lang) {
  $('#lang').value = lang;
  voice.checkOnDevice(lang);
  saveSettings({ lang }).catch(saveFailed);
}
$('#lang').addEventListener('change', ({ target }) => {
  const text = $('#say').value, busy = voice.listening();
  useLanguage(target.value);
  if (!busy) return;
  // Changed while speaking: it was hearing the wrong language, so start again in this one. Words that did make sense are kept.
  const { items } = parseSale(text, live(state.products), { spoken: true });
  if (items.length && items.every((l) => l.productId)) voice.stop(); else { voice.cancel(); startListening(); }
});
$('#composer').addEventListener('submit', (ev) => {
  ev.preventDefault();
  if (voice.listening()) return voice.stop();
  const box = $('#say');
  if (box.value.trim() && readSentence(box.value, ev.currentTarget.classList.contains('retry'))) { box.value = ''; ev.currentTarget.classList.remove('retry'); box.blur(); }
});
// Come back the next morning and "Today" should mean today.
document.addEventListener('visibilitychange', () => {
  if (document.hidden) voice.stop(); // the words said so far are waiting when the seller comes back
  if (!document.hidden && !sheet.open && state.settings.ready) draw(); });
onOutsideChange(() => { if (!sheet.open) draw(); });

const waiting = setTimeout(() => { $('#main').innerHTML = '<p class="warn">Stall Khata is also open in another tab or window. Close it there, and it opens here by itself.</p>'; }, 4000);
start().finally(() => clearTimeout(waiting)).then(() => {
  if (state.settings.lang in voice.LANGUAGES) $('#lang').value = state.settings.lang;
  voice.checkOnDevice($('#lang').value);
  voice.preferOffline(!!state.settings.offlineVoice);
  voice.offline.check().catch(console.error);
  bringCartBack(); draw(); if (!state.settings.ready) welcome();
  tellVersion().catch(() => {}); // storage is blocked: nothing to tell
}).catch((e) => {
  console.error(e);
  $('#main').innerHTML = '<p class="warn">Your records could not be opened. Private browsing can cause this. Open the app in a normal window and try again.</p>';
});

// Move to a new version of the app as soon as it is ready, but never while the seller is busy. A sale waiting in the bar comes back after the reload.
if ('serviceWorker' in navigator && !PHONE) {
  const sw = navigator.serviceWorker, updating = !!sw.controller;
  const idle = () => !sheet.open && !$('#say').value && !voice.listening() && document.activeElement?.id !== 'say';
  let fresh = false;
  const apply = () => { if (fresh && idle()) location.reload(); };
  sw.addEventListener('message', ({ data, ports }) => { if (data === 'new-version') ports[0]?.postMessage('later'); }); // this page moves over by itself
  sw.startMessages?.();
  sw.addEventListener('controllerchange', () => { fresh = updating; apply(); });
  setInterval(apply, 5000); // busy when it arrived: try again
  sw.register('sw.js').then((reg) => {
    reg.active?.postMessage('keep-copy');
    // An app that stays open for days still finds out about new versions.
    document.addEventListener('visibilitychange', () => { if (!document.hidden) reg.update().catch(() => {}); });
  }).catch(console.error);
}
