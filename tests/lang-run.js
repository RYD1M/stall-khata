import { parseSale } from '../app/js/parser.js';
import { PRODUCTS, SENTENCES } from './languages.js';

export function runLanguages(sets = SENTENCES) {
  const out = {};
  for (const [lang, rows] of Object.entries(sets)) {
    out[lang] = { passed: 0, failed: [] };
    for (const [text, items, more = {}] of rows) {
      const r = parseSale(text, PRODUCTS);
      const got = { items: r.items.map((i) => [i.productId ?? `new:${i.name}`, i.qty, i.total]), customer: r.customer };
      const want = { items, customer: more.customer ?? '' };
      for (const k of ['paid', 'credit']) if (k in more) { got[k] = r[k]; want[k] = more[k]; }
      if (r.leftover.length) got.leftover = r.leftover;
      if (JSON.stringify(got) === JSON.stringify(want)) out[lang].passed++;
      else out[lang].failed.push(`${text}\n   got  ${JSON.stringify(got)}\n   want ${JSON.stringify(want)}`);
    }
  }
  return out;
}
