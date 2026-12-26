// Builds the Excel workbook, and reads records back out of one.
import { writeXlsx, readSheet, excelDate, STYLE } from './xlsx.js';
import { stockLeft, credit, report, live, money, unitCost, startOfDay, addDays } from './calc.js';

export const DATA_SHEET = 'AppData';
export const TABLES = ['products', 'sales', 'stock', 'payments', 'expenses'];
const CHUNK = 30000; // Excel allows 32,767 characters in a cell

export function buildWorkbook(state) {
  const S = STYLE;
  const byTime = (rows) => live(rows).sort((a, b) => a.ts - b.ts);
  const left = stockLeft(state);
  const active = [...new Set([...live(state.sales), ...live(state.expenses), ...live(state.payments)].map((r) => startOfDay(r.ts)))].sort((a, b) => a - b);

  // Days with no sales get a row of zeros, unless a wrong date would create thousands of them.
  const today = startOfDay(Date.now()), days = [];
  if (active.length && today - active[0] < 5 * 366 * 86400000) {
    for (let d = active[0]; d <= Math.max(today, active.at(-1)); d = addDays(d, 1)) days.push(d);
  } else days.push(...active);

  const sold = new Map();
  for (const s of live(state.sales)) for (const i of s.items) {
    const t = sold.get(i.productId) ?? { qty: 0, total: 0 };
    sold.set(i.productId, { qty: t.qty + i.qty, total: money(t.total + i.total) });
  }

  return writeXlsx([
    {
      name: 'Daily summary',
      head: ['Date', 'Sales made', 'Sales total', 'Cost of goods', 'Expenses', 'Profit', 'Cash received', 'Sold on credit', 'Credit paid back', 'Items missing a cost'],
      widths: [14, 12, 14, 15, 12, 14, 15, 15, 17, 30],
      styles: [S.date, S.number, S.money, S.money, S.money, S.moneyBold, S.money, S.money, S.money],
      rows: days.map((d) => {
        const r = report(state, d, addDays(d, 1));
        return [excelDate(d), r.count, r.sales, r.cost, r.expenses, r.profit, r.cashIn, r.newCredit, r.paidBack, r.unknownCost.join(', ')];
      }),
    },
    {
      name: 'Sales',
      head: ['Date and time', 'Item', 'Quantity', 'Price each', 'Total', 'Cost each', 'Profit', 'Customer', 'Paid for whole sale', 'Credit for whole sale', 'Sale no.'],
      widths: [19, 24, 10, 12, 12, 12, 12, 20, 19, 20, 9],
      styles: [S.datetime, 0, S.number, S.money, S.money, S.money, S.money, 0, S.money, S.money, S.number],
      rows: byTime(state.sales).flatMap((s, n) => s.items.map((i, k) => {
        const c = unitCost(i, state);
        // Paid and credit belong to the sale, so they go on its first row only and add up correctly.
        return [excelDate(s.ts), i.name, i.qty, i.unitPrice, i.total, c, c == null ? null : money(i.total - c * i.qty), s.customer,
          k ? null : s.paid, k ? null : money(s.total - s.paid), n + 1];
      })),
    },
    {
      name: 'Stock',
      head: ['Item', 'Stock left', 'Sold so far', 'Sales total', 'Usual price', 'Cost each', 'Pricing', 'Other names'],
      widths: [24, 12, 12, 14, 12, 12, 18, 30],
      styles: [0, S.number, S.number, S.money, S.money, S.money],
      rows: live(state.products).map((p) => [p.name, left.has(p.id) ? left.get(p.id) : 'Not counted', sold.get(p.id)?.qty ?? 0, sold.get(p.id)?.total ?? 0,
        p.priceMode === 'open' ? null : p.price, p.cost, { fixed: 'Fixed', usual: 'Can bargain', open: 'Asked each time' }[p.priceMode], (p.aliases ?? []).join(', ')]),
    },
    {
      name: 'Credit',
      head: ['Customer', 'Still owes', 'Last activity'], widths: [26, 14, 19], styles: [0, S.moneyBold, S.datetime],
      rows: credit(state).map((c) => [c.name, c.owed, excelDate(c.last)]),
    },
    {
      name: 'Credit payments',
      head: ['Date and time', 'Customer', 'Amount'], widths: [19, 26, 14], styles: [S.datetime, 0, S.money],
      rows: byTime(state.payments).map((p) => [excelDate(p.ts), p.customer, p.amount]),
    },
    {
      name: 'Expenses',
      head: ['Date and time', 'What for', 'Amount'], widths: [19, 30, 14], styles: [S.datetime, 0, S.money],
      rows: byTime(state.expenses).map((e) => [excelDate(e.ts), e.name, e.amount]),
    },
    {
      name: 'Stock added',
      head: ['Date and time', 'Item', 'Quantity', 'Reason'], widths: [19, 24, 12, 18], styles: [S.datetime, 0, S.number],
      rows: byTime(state.stock).map((m) => [excelDate(m.ts), state.products.find((p) => p.id === m.productId)?.name ?? '', m.qty, m.reason === 'count' ? 'Corrected count' : 'Made or bought']),
    },
    {
      name: DATA_SHEET, hidden: true, head: ['Table', 'Used by the app to restore your records. Do not edit.'], widths: [12, 60],
      rows: TABLES.flatMap((t) => state[t].map((r) => {
        const json = JSON.stringify(r), row = [t];
        for (let i = 0; i < json.length; i += CHUNK) row.push(json.slice(i, i + CHUNK));
        return row;
      })),
    },
  ]);
}

const isText = (v, max = 200) => typeof v === 'string' && v.length <= max;
const isNumber = (v) => typeof v === 'number' && Number.isFinite(v);
const orNull = (v) => v == null || (isNumber(v) && v >= 0);
const VALID = {
  products: (r) => isText(r.name) && r.name && ['fixed', 'usual', 'open'].includes(r.priceMode) && orNull(r.price) && orNull(r.cost)
    && Array.isArray(r.aliases) && r.aliases.every((a) => isText(a))
    && (r.learned === undefined || (Array.isArray(r.learned) && r.learned.every((a) => isText(a)))),
  sales: (r) => isNumber(r.total) && isNumber(r.paid) && isText(r.customer) && Array.isArray(r.items) && r.items.length > 0
    && r.items.every((i) => i && isText(i.productId) && isText(i.name) && isNumber(i.qty) && isNumber(i.unitPrice) && isNumber(i.total) && orNull(i.unitCost)),
  stock: (r) => isText(r.productId) && isNumber(r.qty),
  payments: (r) => isText(r.customer) && isNumber(r.amount),
  expenses: (r) => isText(r.name) && isNumber(r.amount),
};

/** Returns { records: { table: [...] }, skipped } from an exported workbook. */
export async function readWorkbook(buffer) {
  const rows = await readSheet(buffer, DATA_SHEET);
  if (!rows) throw new Error('This Excel file was not made by this app, so it has no records to restore.');
  const records = Object.fromEntries(TABLES.map((t) => [t, []]));
  let skipped = 0;
  for (const [table, ...chunks] of rows.slice(1)) {
    let r = null;
    try { r = JSON.parse(chunks.join('')); } catch { /* counted below */ }
    const ok = TABLES.includes(table) && r && isText(r.id, 80) && isNumber(r.ts) && isNumber(r.updatedAt) && VALID[table](r);
    if (ok) records[table].push(r); else skipped++;
  }
  return { records, skipped };
}

/** Records from the file that are new here, or newer than ours. */
export function newerRecords(state, records) {
  return Object.fromEntries(TABLES.map((t) => {
    const mine = new Map(state[t].map((r) => [r.id, r.updatedAt]));
    return [t, records[t].filter((r) => !mine.has(r.id) || r.updatedAt > mine.get(r.id))];
  }));
}
