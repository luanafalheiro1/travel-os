import type { Expense, ExpenseCat, Finance, FxBuy, Trip } from '../types';
import { getDB, updateTrip } from './store';
import { uid } from './util';

/* Lê a planilha financeira do Google (Sheets API, com a mesma chave do Maps) e entende o modelo da Luana:
   blocos lado a lado (Acomodações | R$, Passagens | R$, Translado | EURO | Data, Passeios | EURO | Data),
   a linha "Total" encerra os blocos, e "Compra de EURO" traz as compras de moeda.
   Célula verde = pago. A moeda vem do próprio valor (R$ ou €), não do título da coluna. */

export const sheetId = (s: string) => s.match(/\/d\/([a-zA-Z0-9_-]{20,})/)?.[1] || (/^[a-zA-Z0-9_-]{20,}$/.test(s.trim()) ? s.trim() : '');

interface Cell { v: string; green: boolean }
const CAT: [RegExp, ExpenseCat][] = [[/acomoda|hosped|hotel/i, 'hospedagem'], [/passage|voo/i, 'passagem'], [/translad|transport|trem/i, 'transporte'], [/passeio|ingresso|atividade/i, 'passeio'], [/comida|aliment/i, 'comida'], [/compra/i, 'compras']];

function money(s: string): { value: number; currency: 'BRL' | 'EUR' | 'GBP' } | null {
  if (!s || /#DIV|#REF|#N\/A/i.test(s)) return null;
  const currency = /R\$/.test(s) ? 'BRL' : /£/.test(s) ? 'GBP' : /€/.test(s) ? 'EUR' : null;
  if (!currency) return null;
  const n = parseFloat(s.replace(/[^\d,.-]/g, '').replace(/\./g, '').replace(',', '.'));
  return n > 0 ? { value: n, currency } : null;
}
const date = (s: string) => { const m = s?.match(/(\d{2})\/(\d{2})\/(\d{4})/); return m ? `${m[3]}-${m[2]}-${m[1]}` : undefined; };

export async function readSheet(id: string, key: string): Promise<{ expenses: Expense[]; fx: FxBuy[] }> {
  const url = `https://sheets.googleapis.com/v4/spreadsheets/${id}?includeGridData=true&ranges=A1:Z120&fields=sheets.data.rowData.values(formattedValue,effectiveFormat.backgroundColor)&key=${encodeURIComponent(key)}`;
  const r = await fetch(url);
  if (!r.ok) {
    const j = await r.json().catch(() => ({}));
    const msg = j?.error?.message || r.statusText;
    if (r.status === 403 && /permission|caller does not/i.test(msg)) throw new Error('A planilha não está aberta para leitura. No Google Sheets, em Compartilhar, deixe "Qualquer pessoa com o link: Leitor".');
    if (r.status === 404) throw new Error('Planilha não encontrada. Confira o link.');
    throw new Error('O Google recusou a leitura: ' + msg);
  }
  const j = await r.json();
  const rows: Cell[][] = (j.sheets?.[0]?.data?.[0]?.rowData || []).map((row: { values?: { formattedValue?: string; effectiveFormat?: { backgroundColor?: { red?: number; green?: number; blue?: number } } }[] }) =>
    (row.values || []).map(c => { const b = c.effectiveFormat?.backgroundColor || {}; return { v: (c.formattedValue || '').trim(), green: (b.green ?? 0) > 0.6 && (b.red ?? 0) < 0.5 && (b.blue ?? 0) < 0.5 }; }));
  const expenses: Expense[] = []; const fx: FxBuy[] = [];

  // blocos de gastos: título na primeira linha que tem "R$" ou "EURO" ao lado
  const hi = rows.findIndex(r => r.filter(c => /^(R\$|EURO|€)$/i.test(c.v)).length >= 2);
  if (hi >= 0) {
    const head = rows[hi];
    const end = rows.findIndex((r, k) => k > hi && /^total$/i.test(r[0]?.v || ''));
    const last = end > 0 ? end : rows.length;
    head.forEach((h, c) => {
      if (!h.v || /^(R\$|EURO|€|Data)$/i.test(h.v)) return;
      const cat = CAT.find(([re]) => re.test(h.v))?.[1]; if (!cat) return;
      const dc = /^data$/i.test(head[c + 2]?.v || '') ? c + 2 : -1;
      for (let k = hi + 1; k < last; k++) {
        const name = rows[k]?.[c]?.v; const val = rows[k]?.[c + 1];
        const m = money(val?.v || ''); if (!name || !m) continue;
        const paid = !!(val?.green || rows[k][c]?.green);
        expenses.push({ id: uid(), cat: /chip|eta|seguro/i.test(name) ? 'outros' : cat, name, value: m.value, currency: m.currency, date: dc >= 0 ? date(rows[k][dc]?.v || '') : undefined, status: paid ? 'pago' : 'previsto', src: 'planilha', ref: `planilha:${h.v}:${name}` });
      }
    });
  }
  // compras de moeda
  const fi = rows.findIndex(r => r.some(c => /compra de euro|compra de moeda/i.test(c.v)));
  if (fi >= 0) {
    const hr = rows.findIndex((r, k) => k > fi && r.some(c => /valor r\$/i.test(c.v)));
    if (hr > 0) {
      const H = rows[hr].map(c => c.v.toLowerCase());
      const cB = H.findIndex(x => /valor r\$/.test(x)), cE = H.findIndex(x => /valor euro|valor €/.test(x)), cD = H.findIndex(x => /^data$/.test(x));
      for (let k = hr + 1; k < rows.length; k++) {
        const b = money(rows[k][cB]?.v || ''), e = money(rows[k][cE]?.v || '');
        if (!b || !e || b.currency !== 'BRL' || e.currency === 'BRL') continue;
        fx.push({ id: uid(), date: date(rows[k][cD]?.v || '') || '', brl: b.value, amount: e.value, currency: e.currency, where: 'planilha' });
      }
    }
  }
  if (!expenses.length && !fx.length) throw new Error('Não encontrei os blocos da planilha (Acomodações, Passagens, Translado, Passeios, Compra de EURO). Mantenha esses títulos.');
  return { expenses, fx };
}

/** Troca no Financeiro tudo o que veio da planilha pela versão atual dela. Gastos lançados no app ficam como estão. */
export async function syncSheet(t: Trip): Promise<{ n: number; fx: number }> {
  if (!t.sheet?.id) throw new Error('Sem planilha ligada.');
  const key = getDB().settings.mapsKey;
  if (!key) throw new Error('Falta a chave do Google em Ajustes.');
  try {
    const { expenses, fx } = await readSheet(t.sheet.id, key);
    updateTrip(t.id, tr => {
      const fin: Finance = tr.finance || { expenses: [], fx: [] };
      const keep = fin.expenses.filter(e => e.src !== 'planilha');
      const old = new Map(fin.expenses.filter(e => e.src === 'planilha').map(e => [e.ref, e]));
      // mantém o id, a cidade e quem pagou de itens que já existiam
      const next = expenses.map(e => { const o = old.get(e.ref); return o ? { ...e, id: o.id, city: o.city, paidBy: o.paidBy, split: o.split, note: o.note, stay: o.stay, manualPaid: o.manualPaid, status: o.manualPaid ? 'pago' as const : e.status } : e; });
      tr.finance = { ...fin, expenses: [...keep, ...next], fx: [...fin.fx.filter(x => x.where !== 'planilha'), ...fx] };
      tr.sheet = { id: t.sheet!.id, at: Date.now() };
    });
    return { n: expenses.length, fx: fx.length };
  } catch (e) {
    updateTrip(t.id, tr => { if (tr.sheet) tr.sheet.error = (e as Error).message; });
    throw e;
  }
}
