import type { Expense, Finance, Trip } from '../types';

/** Junta a planilha com o que já está no app, sem duplicar: um item da planilha com o mesmo
    valor e moeda de um gasto do app vira o mesmo gasto (o do app fica, com nome, data e cidade,
    e passa a seguir a planilha no valor e no pago). Só o que não existe no app entra como novo. */
export function mergeSheet(fin: Finance, sheet: Expense[]): Expense[] {
  const app = fin.expenses.filter(e => e.src !== 'planilha').map(e => ({ ...e }));
  const old = new Map(fin.expenses.filter(e => e.src === 'planilha').map(e => [e.ref, e]));
  const used = new Set<string>();
  const out: Expense[] = [];
  const near = (a: Expense, s: Expense) => a.currency === s.currency && Math.abs(a.value - s.value) < 0.02;
  for (const sx of sheet) {
    let a = app.find(e => e.sheetRef && e.sheetRef === sx.ref);
    if (!a) a = app.find(e => !e.sheetRef && !used.has(e.id) && e.cat === sx.cat && near(e, sx)) || app.find(e => !e.sheetRef && !used.has(e.id) && near(e, sx));
    if (a) {
      used.add(a.id); a.sheetRef = sx.ref; a.value = sx.value; a.currency = sx.currency;
      if (!a.manualPaid) a.status = sx.status;
      continue;
    }
    const o = old.get(sx.ref);
    out.push(o ? { ...sx, id: o.id, city: o.city, paidBy: o.paidBy, split: o.split, note: o.note, stay: o.stay, manualPaid: o.manualPaid, status: o.manualPaid ? 'pago' as const : sx.status } : sx);
  }
  return [...app, ...out];
}

/** Arruma o que já duplicou (roda ao abrir, sem internet): usa os itens da planilha guardados. */
export function dedupeSheet(t: Trip): Trip {
  const ex = t.finance?.expenses || [];
  const sheet = ex.filter(e => e.src === 'planilha');
  if (!sheet.length) return t;
  const next = mergeSheet(t.finance!, sheet);
  return next.length === ex.length ? t : { ...t, finance: { ...t.finance!, expenses: next } };
}

