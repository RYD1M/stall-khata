// All money and stock maths. Pure functions over the saved records.
import { money } from './parser.js';
export { money };

export const live = (rows) => rows.filter((r) => !r.deleted);
export const customerKey = (name) => String(name ?? '').normalize('NFC').trim().replace(/\s+/g, ' ').toLowerCase();

/** Product id -> units left. Products never counted in are absent. */
export function stockLeft(state) {
  const left = new Map();
  for (const m of live(state.stock)) left.set(m.productId, (left.get(m.productId) ?? 0) + m.qty);
  for (const s of live(state.sales)) {
    for (const it of s.items) if (left.has(it.productId)) left.set(it.productId, left.get(it.productId) - it.qty);
  }
  left.forEach((v, k) => left.set(k, Math.round(v * 1000) / 1000));
  return left;
}

/** Everyone with credit activity, biggest debt first. */
export function credit(state) {
  const people = new Map();
  const get = (name) => {
    const key = customerKey(name);
    if (!people.has(key)) people.set(key, { key, name: name.trim(), owed: 0, last: 0, events: [] });
    return people.get(key);
  };
  for (const s of live(state.sales)) {
    const due = money(s.total - s.paid);
    if (!customerKey(s.customer) || due <= 0) continue;
    const p = get(s.customer);
    p.owed = money(p.owed + due);
    p.last = Math.max(p.last, s.ts);
    p.events.push({ kind: 'sale', ts: s.ts, amount: due, text: s.items.map((i) => `${i.qty} ${i.name}`).join(', ') });
  }
  for (const pay of live(state.payments)) {
    const p = get(pay.customer);
    p.owed = money(p.owed - pay.amount);
    p.last = Math.max(p.last, pay.ts);
    p.events.push({ kind: 'payment', id: pay.id, ts: pay.ts, amount: pay.amount, text: 'Paid back' });
  }
  for (const p of people.values()) p.events.sort((a, b) => b.ts - a.ts);
  return [...people.values()].sort((a, b) => b.owed - a.owed || b.last - a.last);
}

/** Cost of one unit: what it was when sold, else what the product costs now, else unknown. */
export function unitCost(item, state) {
  return item.unitCost ?? state.products.find((p) => p.id === item.productId)?.cost ?? null;
}

export function report(state, from = -Infinity, to = Infinity) {
  const inside = (r) => r.ts >= from && r.ts < to;
  const r = { sales: 0, count: 0, units: 0, cost: 0, expenses: 0, paidAtSale: 0, paidBack: 0, newCredit: 0, unknownCost: new Set() };
  for (const s of live(state.sales).filter(inside)) {
    r.count++;
    r.sales += s.total;
    r.paidAtSale += s.paid;
    r.newCredit += s.total - s.paid;
    for (const it of s.items) {
      r.units += it.qty;
      const c = unitCost(it, state);
      if (c == null) r.unknownCost.add(it.name);
      else r.cost += c * it.qty;
    }
  }
  for (const e of live(state.expenses).filter(inside)) r.expenses += e.amount;
  for (const p of live(state.payments).filter(inside)) r.paidBack += p.amount;
  for (const k of ['sales', 'cost', 'expenses', 'paidAtSale', 'paidBack', 'newCredit']) r[k] = money(r[k]);
  r.units = Math.round(r.units * 1000) / 1000;
  r.profit = money(r.sales - r.cost - r.expenses);
  r.cashIn = money(r.paidAtSale + r.paidBack);
  r.cashLeft = money(r.cashIn - r.expenses);
  r.unknownCost = [...r.unknownCost];
  return r;
}

export function startOfDay(ts) { const d = new Date(ts); d.setHours(0, 0, 0, 0); return d.getTime(); }
export function addDays(ts, n) { const d = new Date(ts); d.setDate(d.getDate() + n); return d.getTime(); }
export function dayKey(ts) {
  const d = new Date(ts);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}
