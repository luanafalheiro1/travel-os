import { useMemo, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { FileUp, Loader2, PlusCircle, X } from 'lucide-react';
import { updateTrip } from '../../lib/store';
import { money, type Cur, type Fx } from '../../lib/fx';
import { cls, diffDays, fmtDM, norm, today, uid } from '../../lib/util';
import type { Expense, ExpenseCat, Finance as Fin, Trip } from '../../types';
import { CATS, inBRL, reais } from './Finance';
import { guessCat } from '../Spend';
import { getMe } from '../../lib/me';
import { updateTrip as upd } from '../../lib/store';

const DAILY: ExpenseCat[] = ['comida', 'transporte', 'compras', 'passeio', 'outros'];

/** Painel "Na viagem": quanto já gastaram durante a viagem, por categoria e por conta, e quanto ainda dá para gastar por dia. */
export function OnTrip({ t, fin, fx }: { t: Trip; fin: Fin; fx: Fx | null }) {
  const [imp, setImp] = useState(false);
  const list = fin.expenses.filter(e => e.onTrip);
  const rows = list.map(e => ({ e, v: inBRL(e, fin, fx).v }));
  const total = rows.reduce((s, r) => s + r.v, 0);
  const eur = list.filter(e => e.currency === 'EUR').reduce((s, e) => s + e.value, 0);
  const gbp = list.filter(e => e.currency === 'GBP').reduce((s, e) => s + e.value, 0);
  const td = today();
  const during = t.start <= td && td <= t.end;
  const elapsed = during ? diffDays(t.start, td) + 1 : t.end < td ? diffDays(t.start, t.end) + 1 : 0;
  const left = during ? diffDays(td, t.end) + 1 : 0;
  const bought = fin.fx.filter(x => x.currency === 'EUR').reduce((s, x) => s + x.amount, 0);
  const spentEur = fin.expenses.filter(e => e.currency === 'EUR' && !e.brl && e.status === 'pago').reduce((s, e) => s + e.value, 0);
  const avail = bought - spentEur;
  const byCat = DAILY.map(c => ({ c: CATS.find(x => x.id === c)!, v: rows.filter(r => r.e.cat === c).reduce((s, r) => s + r.v, 0) })).filter(x => x.v > 0);
  const max = Math.max(1, ...byCat.map(x => x.v));
  const vias = [...new Set(list.map(e => e.via || 'Sem conta'))].map(v => ({ v, n: rows.filter(r => (r.e.via || 'Sem conta') === v).reduce((s, r) => s + r.v, 0) }));
  const todayTotal = rows.filter(r => r.e.date === td).reduce((s, r) => s + r.v, 0);
  const todayEur = list.filter(e => e.date === td && e.currency === 'EUR').reduce((s, e) => s + e.value, 0);
  const goal = fin.daily;
  const [editGoal, setEditGoal] = useState(false);

  return (
    <section className="card pad stack ontrip">
      <div className="row wrap">
        <div><span className="eyebrow">{during ? `Dia ${elapsed} de ${elapsed + left - 1}` : t.end < td ? 'Viagem concluída' : 'Durante a viagem'}</span><h2>Na viagem</h2></div>
        <span className="sp" />
        <Link className="btn btn-primary btn-sm" to={`/gastei?trip=${t.id}`}><PlusCircle size={15} />Gastei</Link>
        <button className="btn btn-sm" onClick={() => setImp(true)}><FileUp size={15} />Enviar extrato</button>
      </div>
      {!list.length && <p className="muted small">Aqui aparecem os gastos do dia a dia (comida, transporte, compras), lançados pelo botão Gastei, pelo Atalho do iPhone ou pelo extrato do Wise e do Revolut.</p>}
      <div className="ot-nums">
        <div><small>Gasto na viagem</small><b>{reais(total)}</b><span className="muted small">{[eur && money(eur, 'EUR'), gbp && money(gbp, 'GBP')].filter(Boolean).join(' + ') || 'nada ainda'}</span></div>
        {during && <div><small>Hoje</small><b>{reais(todayTotal)}</b><span className="muted small">média {reais(elapsed ? total / elapsed : 0)} por dia</span></div>}
        <div><small>Euros disponíveis</small><b className={avail < 0 ? 'bad' : ''}>{money(Math.max(avail, 0), 'EUR')}</b><span className="muted small">{avail < 0 ? `faltam ${money(-avail, 'EUR')}` : 'comprados menos gastos pagos'}</span></div>
        {during && left > 0 && avail > 0 && <div><small>Dá para gastar por dia</small><b>{money(Math.floor(avail / left), 'EUR')}</b><span className="muted small">nos {left} dias que faltam</span></div>}
      </div>
      <div className="ot-goal">
        {editGoal ? (
          <form className="row" onSubmit={e => { e.preventDefault(); const v = parseFloat((e.currentTarget.elements.namedItem('g') as HTMLInputElement).value.replace(',', '.')); upd(t.id, tr => { tr.finance = tr.finance || { expenses: [], fx: [] }; tr.finance.daily = v > 0 ? v : undefined; }); setEditGoal(false); }}>
            <span className="small">Meta por dia €</span><input name="g" inputMode="decimal" defaultValue={goal || 100} style={{ width: 90 }} autoFocus /><button className="btn btn-sm btn-primary">Salvar</button>
          </form>
        ) : goal ? (
          <button className="ot-goal-b" onClick={() => setEditGoal(true)} title="Editar meta">
            <span className="small">Hoje: <b>{money(todayEur, 'EUR')}</b> de {money(goal, 'EUR')} por dia</span>
            <span className={cls('ot-bar', todayEur > goal && 'over')}><i style={{ width: `${Math.min(100, (todayEur / goal) * 100)}%` }} /></span>
            {todayEur > goal && <small className="bad">Passou {money(todayEur - goal, 'EUR')} da meta de hoje</small>}
          </button>
        ) : <button className="btn btn-sm btn-ghost" onClick={() => setEditGoal(true)}>Definir meta de gasto por dia (ex.: € 100)</button>}
      </div>
      {byCat.length > 0 && (
        <div className="ot-cats">{byCat.sort((a, b) => b.v - a.v).map(x => (
          <div key={x.c.id} className="ot-cat"><span>{x.c.emoji} {x.c.label.split(/ \(| e /)[0]}</span><span className="ot-bar"><i style={{ width: `${(x.v / max) * 100}%`, background: x.c.color }} /></span><b>{reais(x.v)}</b></div>
        ))}</div>
      )}
      {vias.length > 0 && <div className="chips-row">{vias.map(v => <span key={v.v} className="chip-btn sm">{v.v}: <b>{reais(v.n)}</b></span>)}</div>}
      {imp && <StatementImport t={t} fin={fin} onClose={() => setImp(false)} />}
    </section>
  );
}

/* ---------- extrato do Wise e do Revolut (CSV ou Excel) ---------- */
interface Line { ref: string; date: string; desc: string; value: number; currency: Cur; kind: string; cat: ExpenseCat; pick: boolean; why?: string }

const key = (s: string) => norm(s).replace(/[^a-z0-9]+/g, ' ').trim();
function col(h: string[], names: string[]) { for (const n of names) { const i = h.indexOf(n); if (i >= 0) return i; } return -1; }

function parseCSV(text: string): string[][] {
  const first = text.split(/\r?\n/)[0] || '';
  const sep = (first.match(/;/g) || []).length > (first.match(/,/g) || []).length ? ';' : ',';
  const out: string[][] = []; let row: string[] = [], cell = '', q = false;
  for (let i = 0; i < text.length; i++) {
    const ch = text[i];
    if (q) { if (ch === '"') { if (text[i + 1] === '"') { cell += '"'; i++; } else q = false; } else cell += ch; }
    else if (ch === '"') q = true;
    else if (ch === sep) { row.push(cell); cell = ''; }
    else if (ch === '\n' || ch === '\r') { if (ch === '\r' && text[i + 1] === '\n') i++; row.push(cell); out.push(row); row = []; cell = ''; }
    else cell += ch;
  }
  if (cell || row.length) { row.push(cell); out.push(row); }
  return out.filter(r => r.some(c => c.trim()));
}

function toISO(v: unknown): string {
  if (v instanceof Date) return new Date(v.getTime() - v.getTimezoneOffset() * 6e4).toISOString().slice(0, 10);
  const s = String(v || '').trim();
  let m = s.match(/^(\d{4})-(\d{2})-(\d{2})/); if (m) return `${m[1]}-${m[2]}-${m[3]}`;
  m = s.match(/^(\d{1,2})[./-](\d{1,2})[./-](\d{4})/); if (m) return `${m[3]}-${m[2].padStart(2, '0')}-${m[1].padStart(2, '0')}`;
  return '';
}
function toNum(v: unknown): number {
  if (typeof v === 'number') return v;
  let s = String(v || '').replace(/[^\d.,-]/g, '');
  if (/,\d{1,2}$/.test(s)) s = s.replace(/\./g, '').replace(',', '.'); else s = s.replace(/,/g, '');
  return parseFloat(s) || 0;
}
const CURS_OK = ['EUR', 'GBP', 'CHF', 'USD', 'BRL'];

/** Entende o extrato do Revolut (Type, Started Date, Description, Amount, Fee, Currency, State) e do Wise (formato antigo e o novo, com Direction). */
export function readStatement(table: unknown[][]): { lines: Omit<Line, 'pick' | 'why' | 'cat'>[]; source: string } {
  const hi = table.findIndex(r => r.filter(Boolean).length >= 3);
  const h = (table[hi] || []).map(x => key(String(x || '')));
  const body = table.slice(hi + 1);
  const isWiseNew = h.includes('direction');
  const source = isWiseNew || h.includes('transferwise id') ? 'Wise' : h.includes('started date') || h.includes('completed date') || h.includes('product') ? 'Revolut' : '';
  const cDate = col(h, ['started date', 'completed date', 'finished on', 'created on', 'date', 'data de conclusao', 'data de inicio', 'data']);
  const cAmt = isWiseNew ? col(h, ['target amount after fees', 'source amount after fees']) : col(h, ['amount', 'valor', 'montante', 'quantia']);
  const cCur = isWiseNew ? col(h, ['target currency', 'source currency']) : col(h, ['currency', 'moeda']);
  const cDesc = col(h, isWiseNew ? ['target name', 'reference', 'description'] : ['merchant', 'description', 'descricao', 'payee name', 'payment reference']);
  const cType = col(h, ['type', 'tipo', 'category']);
  const cState = col(h, ['state', 'status', 'estado']);
  const cFee = col(h, ['fee', 'taxa']);
  const cDir = col(h, ['direction']);
  const cId = col(h, ['id', 'transferwise id']);
  const lines = body.map((r, i) => {
    const raw = toNum(r[cAmt]);
    const out = isWiseNew ? String(r[cDir] || '').toUpperCase() === 'OUT' : raw < 0;
    const fee = cFee >= 0 ? Math.abs(toNum(r[cFee])) : 0;
    const cur = String(r[cCur] || 'EUR').toUpperCase().trim();
    let desc = String(r[cDesc] || '').trim();
    desc = desc.replace(/^card transaction of .*? issued by /i, '').replace(/\s{2,}/g, ' ');
    const state = String(r[cState] || 'COMPLETED').toUpperCase();
    const type = String(r[cType] || '').toUpperCase();
    return {
      ref: (source || 'ext') + ':' + (cId >= 0 && r[cId] ? String(r[cId]) : `${toISO(r[cDate])}|${raw}|${desc}|${i}`),
      date: toISO(r[cDate]), desc: desc || type || 'Gasto', value: Math.round((Math.abs(raw) + (out ? fee : 0)) * 100) / 100,
      currency: (CURS_OK.includes(cur) ? cur : 'EUR') as Cur,
      kind: !out ? 'entrada' : /REVERT|DECLIN|FAIL|CANCEL/.test(state) ? 'cancelado' : /EXCHANGE|CONVERS/.test(type) || (isWiseNew && String(r[cDir]).toUpperCase() === 'NEUTRAL') ? 'conversão' : /TOPUP|TOP-UP|DEPOSIT/.test(type) ? 'entrada' : /ATM|CASH/.test(type) ? 'saque' : /TRANSFER/.test(type) ? 'transferência' : 'gasto',
    };
  }).filter(l => l.date && l.value > 0);
  return { lines, source };
}

function StatementImport({ t, fin, onClose }: { t: Trip; fin: Fin; onClose: () => void }) {
  const [lines, setLines] = useState<Line[] | null>(null);
  const [via, setVia] = useState('');
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');
  const [onlyTrip, setOnlyTrip] = useState(true);
  const fileRef = useRef<HTMLInputElement>(null);

  const load = async (f: File) => {
    setBusy(true); setErr('');
    try {
      let table: unknown[][];
      if (/\.xlsx?$/i.test(f.name)) {
        const X = await import('xlsx');
        const wb = X.read(await f.arrayBuffer(), { cellDates: true });
        table = X.utils.sheet_to_json(wb.Sheets[wb.SheetNames[0]], { header: 1, raw: true }) as unknown[][];
      } else table = parseCSV(await f.text());
      const { lines: ls, source } = readStatement(table);
      if (!ls.length) throw new Error();
      setVia(source || (/revolut/i.test(f.name) ? 'Revolut' : /wise|transferwise/i.test(f.name) ? 'Wise' : ''));
      setLines(ls.map(l => {
        const dup = fin.expenses.find(e => e.ref === l.ref) ? 'já importado'
          : fin.expenses.find(e => e.onTrip && e.date === l.date && e.currency === l.currency && Math.abs(e.value - l.value) < 0.01) ? 'parece já lançado (Gastei ou Atalho)' : '';
        const why = dup || (l.kind !== 'gasto' ? l.kind : '');
        return { ...l, cat: guessCat(l.desc), pick: !why, why };
      }));
    } catch { setErr('Não consegui ler esse arquivo. Baixem o extrato em CSV (ou Excel) no app do Wise ou do Revolut e tentem de novo.'); }
    setBusy(false);
  };

  const shown = useMemo(() => (lines || []).filter(l => !onlyTrip || (l.date >= t.start && l.date <= t.end)), [lines, onlyTrip, t]);
  const picked = shown.filter(l => l.pick);

  const doImport = () => {
    updateTrip(t.id, tr => {
      tr.finance = tr.finance || { expenses: [], fx: [] };
      picked.forEach(l => tr.finance!.expenses.push({
        id: uid(), cat: l.cat, name: l.desc, value: l.value, currency: l.currency, date: l.date, status: 'pago', onTrip: true, ref: l.ref, via: via || undefined, paidBy: getMe(), split: 'half',
        city: t.days.find(d => d.date === l.date)?.city,
      } as Expense));
    });
    onClose();
  };

  return (
    <div className="modal-wrap" onClick={onClose}>
      <div className="modal card wide" onClick={e => e.stopPropagation()} role="dialog" aria-label="Enviar extrato">
        <div className="row"><h2>Enviar extrato</h2><span className="sp" /><button className="icon-btn" onClick={onClose} aria-label="Fechar"><X size={18} /></button></div>
        {!lines && <>
          <p className="muted small">No app do <b>Wise</b>: conta em euro, Extratos, formato CSV. No <b>Revolut</b>: conta em euro, Extrato, formato Excel. Escolham o período da viagem e enviem o arquivo aqui. Nada sai do aparelho.</p>
          <input ref={fileRef} type="file" accept=".csv,.xlsx,.xls,text/csv" hidden onChange={e => { const f = e.target.files?.[0]; e.target.value = ''; if (f) load(f); }} />
          <button className="btn btn-primary" onClick={() => fileRef.current?.click()} disabled={busy}>{busy ? <Loader2 className="spin" size={16} /> : <FileUp size={16} />}Escolher arquivo</button>
          {err && <p className="tag bad">{err}</p>}
        </>}
        {lines && <>
          <div className="row wrap">
            <label className="f" style={{ minWidth: 140 }}>Conta<input list="ot-via" value={via} onChange={e => setVia(e.target.value)} placeholder="Wise ou Revolut" /></label>
            <datalist id="ot-via"><option value="Wise" /><option value="Revolut" /></datalist>
            <label className="check"><input type="checkbox" checked={onlyTrip} onChange={e => setOnlyTrip(e.target.checked)} />Só as datas da viagem</label>
          </div>
          <p className="muted small">{picked.length} de {shown.length} marcados. Entradas, conversões de moeda, saques e o que já foi lançado vêm desmarcados. Confiram a categoria antes de importar.</p>
          <div className="imp-list">
            {shown.map(l => (
              <label key={l.ref} className={cls('imp-row', !l.pick && 'off')}>
                <input type="checkbox" checked={l.pick} onChange={e => setLines(ls => ls!.map(x => x.ref === l.ref ? { ...x, pick: e.target.checked } : x))} />
                <span className="imp-main"><b>{l.desc}</b><small className="muted">{fmtDM(l.date)}{l.why ? ' · ' + l.why : ''}</small></span>
                <select value={l.cat} onChange={e => setLines(ls => ls!.map(x => x.ref === l.ref ? { ...x, cat: e.target.value as ExpenseCat } : x))} aria-label={`Categoria de ${l.desc}`} onClick={e => e.stopPropagation()}>
                  {CATS.map(c => <option key={c.id} value={c.id}>{c.emoji} {c.label.split(' (')[0]}</option>)}
                </select>
                <b className="mono imp-v">{money(l.value, l.currency)}</b>
              </label>
            ))}
            {!shown.length && <p className="muted small">Nenhuma movimentação nas datas da viagem. Desmarquem "Só as datas da viagem" para ver tudo.</p>}
          </div>
          <div className="row"><button className="btn" onClick={() => setLines(null)}>Outro arquivo</button><span className="sp" /><button className="btn btn-primary" disabled={!picked.length} onClick={doImport}>Importar {picked.length} {picked.length === 1 ? 'gasto' : 'gastos'}</button></div>
        </>}
      </div>
    </div>
  );
}
