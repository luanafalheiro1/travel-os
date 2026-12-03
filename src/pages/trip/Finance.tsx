import { useEffect, useMemo, useState } from 'react';
import { ArrowDownRight, ArrowUpRight, Check, CircleDashed, Coins, FileSpreadsheet, Loader2, Pencil, Plus, RefreshCw, Target, Trash2, Unlink, Wallet, X } from 'lucide-react';
import { getDB, updateTrip, updateTrip as upTrip } from '../../lib/store';
import { CURS, SYM, money, rate, useFx, useRateOn, type Cur, type Fx } from '../../lib/fx';
import { cls, fmtDM, today, uid } from '../../lib/util';
import type { Expense, ExpenseCat, Finance as Fin, FxBuy, Trip } from '../../types';
import { OnTrip } from './OnTrip';
import { getMe } from '../../lib/me';
import { sheetId, syncSheet } from '../../lib/sheet';

export const CATS: { id: ExpenseCat; label: string; color: string; emoji: string }[] = [
  { id: 'passagem', label: 'Passagens', color: '#C2577A', emoji: '✈️' },
  { id: 'hospedagem', label: 'Hospedagem', color: '#5B7FC4', emoji: '🛏️' },
  { id: 'transporte', label: 'Trens e transportes', color: '#4F8A6B', emoji: '🚆' },
  { id: 'passeio', label: 'Passeios e ingressos', color: '#D9A441', emoji: '🎟️' },
  { id: 'comida', label: 'Comida', color: '#E07A5F', emoji: '🍝' },
  { id: 'compras', label: 'Compras', color: '#9A6FB0', emoji: '🛍️' },
  { id: 'outros', label: 'Outros (chip, ETA, seguro)', color: '#7A8794', emoji: '📎' },
];
const catOf = (id: ExpenseCat) => CATS.find(c => c.id === id) || CATS[CATS.length - 1];

export const reais = (v: number) => 'R$ ' + v.toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const reais0 = (v: number) => 'R$ ' + Math.round(v).toLocaleString('pt-BR');
const num = (s: string) => parseFloat(s.replace(/\s/g, '').replace(/\.(?=\d{3}(\D|$))/g, '').replace(',', '.'));

/** CET médio das compras de uma moeda (reais pagos ÷ moeda recebida). */
export function avgCET(fin: Fin, c: Cur) {
  const b = fin.fx.filter(x => x.currency === c);
  const a = b.reduce((s, x) => s + x.amount, 0);
  return a ? b.reduce((s, x) => s + x.brl, 0) / a : null;
}

/** Valor em reais de um gasto e de onde veio a cotação. */
export function inBRL(e: Expense, fin: Fin, fx: Fx | null): { v: number; how: string } {
  if (e.currency === 'BRL') return { v: e.value, how: '' };
  if (e.brl) return { v: e.brl, how: 'valor pago em reais' };
  const cet = avgCET(fin, e.currency);
  if (cet && e.status === 'pago') return { v: e.value * cet, how: `CET médio ${rate(cet)}` };
  if (fx) return { v: e.value * fx.brl[e.currency], how: `câmbio de hoje ${rate(fx.brl[e.currency])}` };
  if (cet) return { v: e.value * cet, how: `CET médio ${rate(cet)}` };
  return { v: 0, how: 'sem cotação' };
}

function Donut({ parts, total }: { parts: { color: string; v: number; label: string }[]; total: number }) {
  const R = 54, C = 2 * Math.PI * R;
  let off = 0;
  return (
    <svg viewBox="0 0 140 140" className="donut" role="img" aria-label={parts.map(p => `${p.label}: ${reais0(p.v)}`).join(', ')}>
      <circle cx="70" cy="70" r={R} fill="none" stroke="var(--surface-2)" strokeWidth="18" />
      {total > 0 && parts.map(p => {
        const len = (p.v / total) * C; const el = <circle key={p.label} cx="70" cy="70" r={R} fill="none" stroke={p.color} strokeWidth="18" strokeDasharray={`${len} ${C - len}`} strokeDashoffset={-off} transform="rotate(-90 70 70)"><title>{p.label}: {reais0(p.v)}</title></circle>;
        off += len; return el;
      })}
      <text x="70" y="66" textAnchor="middle" className="donut-t">total</text>
      <text x="70" y="84" textAnchor="middle" className="donut-v">{total >= 1e4 ? `${(total / 1000).toFixed(1).replace('.', ',')} mil` : Math.round(total).toLocaleString('pt-BR')}</text>
    </svg>
  );
}

export default function Finance({ t }: { t: Trip }) {
  const fx = useFx();
  const fin: Fin = t.finance || { expenses: [], fx: [] };
  const [status, setStatus] = useState<'todos' | 'pago' | 'previsto'>('todos');
  const [cat, setCat] = useState<ExpenseCat | 'todas'>('todas');
  const [edit, setEdit] = useState<Expense | 'new' | null>(null);
  const [buy, setBuy] = useState(false);
  const save = (fn: (f: Fin) => void) => updateTrip(t.id, tr => { tr.finance = tr.finance || { expenses: [], fx: [] }; fn(tr.finance); });

  const rows = useMemo(() => fin.expenses.map(e => ({ e, ...inBRL(e, fin, fx) })), [fin, fx]);
  const paid = rows.filter(r => r.e.status === 'pago').reduce((s, r) => s + r.v, 0);
  const planned = rows.filter(r => r.e.status === 'previsto').reduce((s, r) => s + r.v, 0);
  const total = paid + planned;
  const byCat = CATS.map(c => ({ ...c, v: rows.filter(r => r.e.cat === c.id).reduce((s, r) => s + r.v, 0), paid: rows.filter(r => r.e.cat === c.id && r.e.status === 'pago').reduce((s, r) => s + r.v, 0) })).filter(c => c.v > 0);
  const shown = rows.filter(r => (status === 'todos' || r.e.status === status) && (cat === 'todas' || r.e.cat === cat));

  const foreign = (['EUR', 'GBP', 'CHF', 'USD'] as Cur[]).map(c => {
    const bought = fin.fx.filter(x => x.currency === c).reduce((s, x) => s + x.amount, 0);
    const need = fin.expenses.filter(e => e.currency === c && !e.brl).reduce((s, e) => s + e.value, 0);
    const open = fin.expenses.some(e => e.currency === c && !e.brl && e.status === 'previsto');
    return { c, bought, need, cet: avgCET(fin, c), open };
  }).filter(x => x.bought || x.need);
  const budgetPct = fin.budget ? Math.min(100, (total / fin.budget) * 100) : 0;
  const Row = ({ r: { e, v, how } }: { r: { e: Expense; v: number; how: string } }) => (
    <div className={cls('fin-row', e.status)}>
      <button className={cls('st', e.status)} onClick={() => save(f => { const x = f.expenses.find(y => y.id === e.id); if (x) x.status = x.status === 'pago' ? 'previsto' : 'pago'; })}
        aria-label={`${e.name}: ${e.status}. Tocar para trocar`}>{e.status === 'pago' ? <><Check size={13} />Pago</> : <><CircleDashed size={13} />Previsto</>}</button>
      <div className="fin-name"><b>{e.name}</b><small className="muted">{[e.date && fmtDM(e.date), e.cat !== 'passeio' && e.city, e.paidBy && `pago por ${e.paidBy}${e.split === 'own' ? ' (só dele/dela)' : ''}`, e.via, e.note].filter(Boolean).join(' · ')}</small></div>
      <div className="fin-val">
        {e.currency !== 'BRL' && <span className="mono">{money(e.value, e.currency)}</span>}
        <b>{reais(v)}</b>
        {how && <small className="muted">{how}</small>}
      </div>
      <button className="icon-btn sm" aria-label={`Editar ${e.name}`} onClick={() => setEdit(e)}><Pencil size={14} /></button>
    </div>
  );
  /** Passeios agrupados por cidade, na ordem em que as cidades aparecem na viagem. */
  const order = [...new Set(t.days.map(d => d.city).filter(Boolean))];
  const byCity = (rs: { e: Expense; v: number; how: string }[]) => {
    const m = new Map<string, typeof rs>();
    rs.forEach(r => { const k = r.e.city || 'Sem cidade'; m.set(k, [...(m.get(k) || []), r]); });
    return [...m.entries()].sort((a, b) => { const ia = order.indexOf(a[0]), ib = order.indexOf(b[0]); return (ia < 0 ? 99 : ia) - (ib < 0 ? 99 : ib); });
  };

  return (
    <div className="stack">
      {t.start <= today() && today() <= t.end && <OnTrip t={t} fin={fin} fx={fx} />}
      <section className="fin-top">
        <div className="card pad fin-hero">
          <span className="eyebrow">Financeiro da {t.name}</span>
          <div className="fin-total"><small>Custo total {planned ? 'estimado' : ''}</small><b>{reais(total)}</b></div>
          <div className="fin-bar" aria-label={`Pago ${Math.round(total ? paid / total * 100 : 0)}%`}>
            <i className="p" style={{ width: `${total ? paid / total * 100 : 0}%` }} />
          </div>
          <div className="fin-split">
            <span><i className="dot p" />Já pago <b>{reais(paid)}</b></span>
            <span><i className="dot f" />Falta pagar <b>{reais(planned)}</b></span>
          </div>
          <Budget fin={fin} total={total} pct={budgetPct} save={save} />
        </div>
        <div className="card pad fin-chart">
          <Donut parts={byCat.map(c => ({ color: c.color, v: c.v, label: c.label }))} total={total} />
          <ul className="fin-legend">
            {byCat.sort((a, b) => b.v - a.v).map(c => (
              <li key={c.id}><button className={cls(cat === c.id && 'on')} onClick={() => setCat(cat === c.id ? 'todas' : c.id)}>
                <i style={{ background: c.color }} /><span>{c.label}</span><b>{reais0(c.v)}</b><small>{Math.round(c.v / total * 100)}%</small>
              </button></li>
            ))}
            {!byCat.length && <li className="muted small">Sem gastos ainda.</li>}
          </ul>
        </div>
      </section>

      <SheetCard t={t} />
      <Balance fin={fin} rows={rows} save={save} />

      {foreign.length > 0 && (
        <section className="fin-wallet">
          {foreign.map(w => {
            const falta = Math.max(0, w.need - w.bought);
            return (
              <div key={w.c} className="card pad wallet">
                <div className="row"><Coins size={18} /><b>Carteira de {w.c === 'EUR' ? 'euros' : w.c === 'GBP' ? 'libras' : w.c}</b><span className="sp" />{w.cet && <small className="muted mono">CET médio {rate(w.cet)}</small>}</div>
                <div className="wallet-nums">
                  <div><small>Comprados</small><b>{money(w.bought, w.c)}</b></div>
                  <div><small>Gastos em {w.c}</small><b>{money(w.need, w.c)}</b></div>
                  <div><small>{falta ? (w.open ? 'Falta comprar' : 'Sem compra registrada') : 'Sobra'}</small><b className={falta ? 'warn' : 'ok'}>{money(falta || w.bought - w.need, w.c)}</b></div>
                </div>
                {falta > 0 && w.open && fx && <small className="muted">≈ {reais0(falta * fx.brl[w.c])} pelo câmbio de hoje ({rate(fx.brl[w.c])})</small>}
                {falta > 0 && !w.open && <small className="muted">Os gastos em {w.c} passam do que foi registrado em compras de moeda. Se compraram mais ou pagaram no cartão, registrem em "Comprei moeda" ou no valor em reais do gasto.</small>}
              </div>
            );
          })}
        </section>
      )}

      {!(t.start <= today() && today() <= t.end) && <OnTrip t={t} fin={fin} fx={fx} />}

      <section className="card pad stack">
        <div className="row wrap">
          <h2 className="row"><Wallet size={20} />Gastos</h2>
          <span className="sp" />
          <div className="seg">{(['todos', 'pago', 'previsto'] as const).map(s => <button key={s} className={status === s ? 'on' : ''} onClick={() => setStatus(s)}>{s === 'todos' ? 'Todos' : s === 'pago' ? 'Pagos' : 'Previstos'}</button>)}</div>
          <button className="btn btn-primary btn-sm" onClick={() => setEdit('new')}><Plus size={14} />Gasto</button>
        </div>
        {cat !== 'todas' && <button className="chip-btn sm on" style={{ alignSelf: 'start' }} onClick={() => setCat('todas')}>{catOf(cat).label} <X size={12} /></button>}
        <p className="muted small">Toque em "Pago" ou "Previsto" para trocar. Valores em euro pagos usam o CET médio das compras de euro; os previstos usam o câmbio de hoje.</p>
        {CATS.filter(c => shown.some(r => r.e.cat === c.id)).map(c => {
          const rs = shown.filter(r => r.e.cat === c.id).sort((a, b) => (a.e.date || '9').localeCompare(b.e.date || '9'));
          return (
            <div key={c.id} className="fin-group">
              <div className="fin-gh"><span>{c.emoji} {c.label}</span><span className="sp" /><b>{reais(rs.reduce((s, r) => s + r.v, 0))}</b></div>
              {c.id === 'passeio'
                ? byCity(rs).map(([city, list]) => (
                  <div key={city} className="fin-city">
                    <div className="fin-ch"><span>📍 {city}</span><span className="sp" /><b>{reais(list.reduce((s, r) => s + r.v, 0))}</b></div>
                    {list.map(r => <Row key={r.e.id} r={r} />)}
                  </div>))
                : rs.map(r => <Row key={r.e.id} r={r} />)}
            </div>
          );
        })}
        {!shown.length && <p className="muted center" style={{ padding: 12 }}>Nenhum gasto {status !== 'todos' ? (status === 'pago' ? 'pago' : 'previsto') : ''} aqui.</p>}
      </section>

      <section className="card pad stack">
        <div className="row wrap"><h2 className="row"><Coins size={20} />Compras de moeda</h2><span className="sp" /><button className="btn btn-sm" onClick={() => setBuy(!buy)}><Plus size={14} />Comprei moeda</button></div>
        <p className="muted small">Registre cada compra (casa de câmbio, Wise, cartão). O app calcula o CET que vocês pagaram e compara com a cotação oficial do Banco Central Europeu naquele dia.</p>
        {buy && <BuyForm onSave={b => { save(f => { f.fx.push(b); }); setBuy(false); }} />}
        {fin.fx.length > 1 && <FxSummary fin={fin} />}
        {fin.fx.length > 0 && (
          <div className="fx-table">
            <div className="fx-h"><span>Data</span><span>Pagaram</span><span>Receberam</span><span>CET</span><span>Oficial no dia</span><span /></div>
            {[...fin.fx].sort((a, b) => (a.date || '9').localeCompare(b.date || '9')).map(b => <FxRow key={b.id} b={b} fx={fx} onDel={() => save(f => { f.fx = f.fx.filter(x => x.id !== b.id); })} />)}
          </div>
        )}
        {!fin.fx.length && <p className="muted small">Nenhuma compra de moeda registrada.</p>}
      </section>
      {edit && <ExpenseForm e={edit === 'new' ? null : edit} t={t} onClose={() => setEdit(null)} save={save} />}
    </div>
  );
}

function Budget({ fin, total, pct, save }: { fin: Fin; total: number; pct: number; save: (fn: (f: Fin) => void) => void }) {
  const [ed, setEd] = useState(false);
  const [v, setV] = useState(fin.budget ? String(fin.budget) : '');
  if (ed) return (
    <form className="row" onSubmit={e => { e.preventDefault(); const n = num(v); save(f => { f.budget = n > 0 ? n : undefined; }); setEd(false); }}>
      <input inputMode="decimal" value={v} onChange={e => setV(e.target.value)} placeholder="Orçamento total em R$" autoFocus aria-label="Orçamento" />
      <button className="btn btn-sm btn-primary">Salvar</button>
    </form>
  );
  if (!fin.budget) return <button className="btn btn-sm btn-ghost" style={{ alignSelf: 'start' }} onClick={() => setEd(true)}><Target size={14} />Definir orçamento</button>;
  const over = total > fin.budget;
  return (
    <button className="fin-budget" onClick={() => setEd(true)} title="Editar orçamento">
      <span className="row"><Target size={14} />Orçamento {reais0(fin.budget)}</span>
      <span className={cls('fin-bar thin', over && 'over')}><i style={{ width: `${pct}%` }} /></span>
      <small className={over ? 'bad' : 'muted'}>{over ? `${reais0(total - fin.budget)} acima` : `${reais0(fin.budget - total)} de folga`}</small>
    </button>
  );
}

function FxRow({ b, fx, onDel }: { b: FxBuy; fx: Fx | null; onDel: () => void }) {
  const cet = b.brl / b.amount;
  const off = useRateOn(b.date, b.currency); // sem data: não busca
  const diff = off ? (cet / off - 1) * 100 : null;
  const now = fx?.brl[b.currency];
  return (
    <div className="fx-r">
      <span className="mono">{b.date ? `${fmtDM(b.date)}/${b.date.slice(2, 4)}` : 'sem data'}</span>
      <span>{reais(b.brl)}</span>
      <span><b>{money(b.amount, b.currency)}</b></span>
      <span className="mono">{rate(cet)}</span>
      <span>{off ? <><span className="mono">{rate(off)}</span> <small className={cls(diff! > 6 ? 'bad' : 'muted')}>CET {diff! >= 0 ? '+' : ''}{diff!.toFixed(1).replace('.', ',')}%</small></> : <small className="muted">…</small>}
        {now && <small className="muted fx-now">{now < cet ? <ArrowDownRight size={12} /> : <ArrowUpRight size={12} />}hoje {rate(now)}</small>}</span>
      <button className="icon-btn sm" aria-label="Apagar compra" onClick={onDel}><Trash2 size={13} /></button>
    </div>
  );
}

function BuyForm({ onSave }: { onSave: (b: FxBuy) => void }) {
  const [f, setF] = useState({ date: today(), brl: '', amount: '', currency: 'EUR' as Cur, where: '' });
  const b = num(f.brl), a = num(f.amount);
  const off = useRateOn(f.date, f.currency);
  return (
    <form className="fin-form" onSubmit={e => { e.preventDefault(); if (b > 0 && a > 0) onSave({ id: uid(), date: f.date, brl: b, amount: a, currency: f.currency, where: f.where || undefined }); }}>
      <label className="f">Data<input type="date" value={f.date} max={today()} onChange={e => setF({ ...f, date: e.target.value })} /></label>
      <label className="f">Pagaram (R$)<input inputMode="decimal" value={f.brl} onChange={e => setF({ ...f, brl: e.target.value })} placeholder="999,96" /></label>
      <label className="f">Receberam<input inputMode="decimal" value={f.amount} onChange={e => setF({ ...f, amount: e.target.value })} placeholder="178,33" /></label>
      <label className="f">Moeda<select value={f.currency} onChange={e => setF({ ...f, currency: e.target.value as Cur })}>{CURS.filter(c => c !== 'BRL').map(c => <option key={c}>{c}</option>)}</select></label>
      <div className="fin-form-info">
        {b > 0 && a > 0 ? <span>CET: <b className="mono">{rate(b / a)}</b></span> : <span className="muted">CET aparece aqui</span>}
        {off && <span className="muted"> · oficial em {fmtDM(f.date)}: <span className="mono">{rate(off)}</span>{b > 0 && a > 0 ? ` (${((b / a / off - 1) * 100).toFixed(1).replace('.', ',')}% acima)` : ''}</span>}
      </div>
      <button className="btn btn-primary btn-sm" disabled={!(b > 0 && a > 0)}>Salvar compra</button>
    </form>
  );
}

function ExpenseForm({ e, t, onClose, save }: { e: Expense | null; t: Trip; onClose: () => void; save: (fn: (f: Fin) => void) => void }) {
  const [f, setF] = useState({
    name: e?.name || '', cat: e?.cat || 'passeio' as ExpenseCat, value: e ? String(e.value).replace('.', ',') : '', currency: (e?.currency || 'EUR') as Cur,
    date: e?.date || '', status: e?.status || 'previsto' as Expense['status'], brl: e?.brl ? String(e.brl).replace('.', ',') : '', note: e?.note || '', city: e?.city || '', via: e?.via || '', paidBy: e ? (e.paidBy || '') : getMe(), split: e?.split || 'half' as 'half' | 'own',
  });
  const v = num(f.value);
  return (
    <div className="modal-wrap" onClick={onClose}>
      <form className="modal card" onClick={x => x.stopPropagation()} onSubmit={x => {
        x.preventDefault(); if (!f.name.trim() || !(v > 0)) return;
        const data: Expense = { id: e?.id || uid(), name: f.name.trim(), cat: f.cat, value: v, currency: f.currency, date: f.date || undefined, status: f.status, brl: f.currency !== 'BRL' && num(f.brl) > 0 ? num(f.brl) : undefined, note: f.note || undefined, purchaseId: e?.purchaseId, city: f.city.trim() || undefined, via: f.via || undefined, paidBy: f.paidBy || undefined, split: f.paidBy ? f.split : undefined, src: e?.src, onTrip: e?.onTrip, ref: e?.ref };
        save(fin => { const k = fin.expenses.findIndex(y => y.id === data.id); if (k >= 0) fin.expenses[k] = data; else fin.expenses.push(data); });
        onClose();
      }}>
        <div className="row"><h2>{e ? 'Editar gasto' : 'Novo gasto'}</h2><span className="sp" /><button type="button" className="icon-btn" onClick={onClose} aria-label="Fechar"><X size={18} /></button></div>
        <label className="f">O quê<input value={f.name} onChange={x => setF({ ...f, name: x.target.value })} autoFocus maxLength={120} placeholder="Ex.: Museu Van Gogh" /></label>
        <div className="cat-pick">{CATS.map(c => <button type="button" key={c.id} className={cls('chip-btn sm', f.cat === c.id && 'on')} onClick={() => setF({ ...f, cat: c.id })}>{c.emoji} {c.label}</button>)}</div>
        <div className="grid2">
          <label className="f">Valor total<input inputMode="decimal" value={f.value} onChange={x => setF({ ...f, value: x.target.value })} placeholder="54,00" /></label>
          <label className="f">Moeda<select value={f.currency} onChange={x => setF({ ...f, currency: x.target.value as Cur })}>{CURS.map(c => <option key={c} value={c}>{SYM[c]} {c}</option>)}</select></label>
          <label className="f">Data<input type="date" value={f.date} onChange={x => setF({ ...f, date: x.target.value })} /></label>
          <label className="f">Situação<div className="seg"><button type="button" className={f.status === 'pago' ? 'on' : ''} onClick={() => setF({ ...f, status: 'pago' })}>Pago</button><button type="button" className={f.status === 'previsto' ? 'on' : ''} onClick={() => setF({ ...f, status: 'previsto' })}>Previsto</button></div></label>
        </div>
        {f.currency !== 'BRL' && <label className="f">Quanto saiu em reais (opcional, se pagaram no cartão)<input inputMode="decimal" value={f.brl} onChange={x => setF({ ...f, brl: x.target.value })} placeholder="Deixe vazio para usar o CET ou o câmbio do dia" /></label>}
        <div className="grid2">
          <label className="f">Cidade<input list="fin-cities" value={f.city} onChange={x => setF({ ...f, city: x.target.value })} maxLength={60} placeholder="Ex.: Amsterdã" /></label>
          <label className="f">Quem pagou<div className="seg">{[...(t.travelers && t.travelers < 2 ? [] : ['Luana', 'Pedro']), ''].map(p => <button type="button" key={p || 'x'} className={f.paidBy === p ? 'on' : ''} onClick={() => setF({ ...f, paidBy: p })}>{p || 'Não sei'}</button>)}</div></label>
          {f.paidBy && <label className="f">Dividir<div className="seg"><button type="button" className={f.split === 'half' ? 'on' : ''} onClick={() => setF({ ...f, split: 'half' })}>Meio a meio</button><button type="button" className={f.split === 'own' ? 'on' : ''} onClick={() => setF({ ...f, split: 'own' })}>Só de {f.paidBy}</button></div></label>}
          <label className="f">Pago com<input list="fin-via" value={f.via} onChange={x => setF({ ...f, via: x.target.value })} maxLength={40} placeholder="Wise, Revolut, dinheiro…" /></label>
        </div>
        <datalist id="fin-cities">{[...new Set(t.days.map(d => d.city).filter(Boolean))].map(c => <option key={c} value={c} />)}</datalist>
        <datalist id="fin-via">{['Wise', 'Revolut', 'Dinheiro', 'Cartão de crédito'].map(c => <option key={c} value={c} />)}</datalist>
        <label className="f">Observação<input value={f.note} onChange={x => setF({ ...f, note: x.target.value })} maxLength={200} placeholder={`Ex.: para 2 pessoas, pago no ${t.stays[0]?.name || 'hotel'}`} /></label>
        <div className="row">
          {e && <button type="button" className="btn danger btn-sm" onClick={() => { save(fin => { fin.expenses = fin.expenses.filter(y => y.id !== e.id); }); onClose(); }}><Trash2 size={14} />Excluir</button>}
          <span className="sp" />
          <button className="btn btn-primary" disabled={!f.name.trim() || !(v > 0)}>Salvar</button>
        </div>
      </form>
    </div>
  );
}

/** Resumo das compras de moeda: total comprado, CET médio e a melhor e a pior compra. */
function FxSummary({ fin }: { fin: Fin }) {
  const cs = [...new Set(fin.fx.map(x => x.currency))];
  return (
    <div className="fx-sum">
      {cs.map(c => {
        const b = fin.fx.filter(x => x.currency === c);
        const brlT = b.reduce((s, x) => s + x.brl, 0), amt = b.reduce((s, x) => s + x.amount, 0);
        const sorted = [...b].sort((x, y) => x.brl / x.amount - y.brl / y.amount);
        const best = sorted[0], worst = sorted[sorted.length - 1];
        return (
          <div key={c} className="fx-sum-row">
            <div><small>Comprados</small><b>{money(amt, c)}</b></div>
            <div><small>Pagaram</small><b>{reais(brlT)}</b></div>
            <div><small>CET médio</small><b className="mono">{rate(brlT / amt)}</b></div>
            <div><small>Melhor compra</small><b className="mono ok">{rate(best.brl / best.amount)}</b><small className="muted">{best.date ? fmtDM(best.date) + '/' + best.date.slice(2, 4) : 'sem data'}</small></div>
            <div><small>Pior compra</small><b className="mono warn">{rate(worst.brl / worst.amount)}</b><small className="muted">{worst.date ? fmtDM(worst.date) + '/' + worst.date.slice(2, 4) : 'sem data'}</small></div>
          </div>
        );
      })}
    </div>
  );
}

/** Saldo entre os dois: quem pagou o quê e quanto um deve ao outro. */
function Balance({ fin, rows, save }: { fin: Fin; rows: { e: Expense; v: number }[]; save: (fn: (f: Fin) => void) => void }) {
  const [A, B] = ['Luana', 'Pedro'];
  const shared = rows.filter(r => r.e.paidBy && r.e.status === 'pago');
  if (!shared.length && !(fin.settles || []).length) return (
    <section className="card pad bal empty"><b>Saldo entre vocês</b><p className="muted small">Ao lançar um gasto, escolham "Quem pagou". O app soma e mostra quem deve quanto, como no Wanderlog. Os gastos antigos sem essa informação ficam de fora.</p></section>
  );
  let aOwesB = 0; const paid: Record<string, number> = { [A]: 0, [B]: 0 };
  shared.forEach(({ e, v }) => {
    paid[e.paidBy!] = (paid[e.paidBy!] || 0) + v;
    if (e.split !== 'own') aOwesB += e.paidBy === B ? v / 2 : e.paidBy === A ? -v / 2 : 0;
  });
  (fin.settles || []).forEach(s => { aOwesB += s.from === A ? -s.value : s.value; });
  const debtor = aOwesB > 0.5 ? A : aOwesB < -0.5 ? B : '';
  const creditor = debtor === A ? B : A;
  const amt = Math.abs(aOwesB);
  return (
    <section className="card pad bal stack-sm">
      <div className="row wrap"><b>Saldo entre vocês</b><span className="sp" /><small className="muted">{A} pagou {reais0(paid[A])} · {B} pagou {reais0(paid[B])}</small></div>
      {debtor ? <p className="bal-big"><b>{debtor}</b> deve <b>{reais(amt)}</b> para <b>{creditor}</b></p> : <p className="bal-big ok">Tudo certo, ninguém deve nada 🎉</p>}
      {debtor && <button className="btn btn-sm" style={{ alignSelf: 'start' }} onClick={() => save(f => { f.settles = [...(f.settles || []), { id: uid(), date: today(), from: debtor, to: creditor, value: Math.round(amt * 100) / 100 }]; })}><Check size={14} />Marcar como acertado</button>}
      {(fin.settles || []).length > 0 && <details className="small"><summary className="muted">Acertos ({fin.settles!.length})</summary>
        <ul className="price-log">{[...fin.settles!].reverse().map(s => <li key={s.id}><span className="mono">{fmtDM(s.date)}</span><b>{reais(s.value)}</b><span className="muted">{s.from} → {s.to}</span>
          <button className="icon-btn" aria-label="Apagar acerto" onClick={() => save(f => { f.settles = (f.settles || []).filter(x => x.id !== s.id); })}><X size={13} /></button></li>)}</ul></details>}
    </section>
  );
}

/** Planilha do Google ligada ao Financeiro: verde = pago. */
function SheetCard({ t }: { t: Trip }) {
  const [url, setUrl] = useState('');
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState('');
  const [ask, setAsk] = useState(false);
  const run = async (tr: Trip) => { setBusy(true); setMsg(''); try { const r = await syncSheet(tr); setMsg(`${r.n} gastos e ${r.fx} compras de moeda atualizados da planilha.`); } catch (e) { setMsg((e as Error).message); } setBusy(false); };
  // atualiza sozinho ao abrir, se a última leitura tiver mais de 10 minutos
  // abre o Financeiro: busca a planilha se a última leitura tiver mais de 2 min; e de novo a cada 5 min enquanto estiver aberto
  useEffect(() => {
    const go = () => { const cur = getDB().trips.find(x => x.id === t.id); if (cur?.sheet?.id && navigator.onLine && (!cur.sheet.at || Date.now() - cur.sheet.at > 12e4)) run(cur); };
    go(); const iv = setInterval(go, 3e5); return () => clearInterval(iv);
  }, [t.id, t.sheet?.id]);
  const link = (replace: boolean) => {
    const id = sheetId(url); if (!id) { setMsg('Cole o link da planilha do Google.'); return; }
    upTrip(t.id, tr => {
      tr.sheet = { id };
      if (replace && tr.finance) {
        tr.finance.expenses.forEach(e => { if (!e.onTrip && !e.purchaseId && !e.src) e.src = 'planilha'; });
        tr.finance.fx.forEach(x => { if (!x.where) x.where = 'planilha'; });
      }
    });
    setAsk(false); setUrl('');
    setTimeout(() => { const tr = getDB().trips.find(x => x.id === t.id); if (tr) run(tr); }, 50);
  };
  if (!t.sheet?.id) return (
    <section className="card pad stack-sm sheet-card">
      <div className="row"><FileSpreadsheet size={20} /><b>Ligar uma planilha do Google</b></div>
      <p className="muted small">O que vocês lançarem na planilha entra aqui sozinho. Células verdes viram "Pago". A planilha precisa estar em Compartilhar: "Qualquer pessoa com o link: Leitor".</p>
      <div className="row wrap"><input value={url} onChange={e => setUrl(e.target.value)} placeholder="Cole o link da planilha" style={{ flex: '1 1 260px' }} />
        <button className="btn btn-primary btn-sm" onClick={() => { if (!sheetId(url)) { setMsg('Cole o link da planilha do Google.'); return; } setAsk(true); }}>Ligar</button></div>
      {ask && <div className="note-box small stack-sm"><span>Os gastos que já estão aqui e não foram lançados durante a viagem (nem pela aba Compras) vão ser trocados pelos da planilha, para não ficarem em dobro. Os lançados na viagem ficam.</span>
        <div className="row"><button className="btn btn-sm btn-primary" onClick={() => link(true)}>Pode trocar</button><button className="btn btn-sm" onClick={() => link(false)}>Não, só somar</button><button className="btn btn-sm btn-ghost" onClick={() => setAsk(false)}>Cancelar</button></div></div>}
      {msg && <p className="small err">{msg}</p>}
    </section>
  );
  return (
    <section className="card pad sheet-card row wrap">
      <FileSpreadsheet size={20} />
      <div style={{ flex: 1, minWidth: 180 }}><b>Planilha ligada</b><br /><small className="muted">{busy ? 'Lendo a planilha…' : t.sheet.at ? `Atualizada às ${new Date(t.sheet.at).toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' })} de ${new Date(t.sheet.at).toLocaleDateString('pt-BR')}` : 'Ainda não lida'}</small>
        {(msg || t.sheet.error) && <><br /><small className={t.sheet.error && !msg ? 'err' : 'muted'}>{msg || t.sheet.error}</small></>}</div>
      <a className="btn btn-sm" href={`https://docs.google.com/spreadsheets/d/${t.sheet.id}/edit`} target="_blank" rel="noopener">Abrir</a>
      <button className="btn btn-sm btn-primary" onClick={() => run(t)} disabled={busy}>{busy ? <Loader2 className="spin" size={14} /> : <RefreshCw size={14} />}Atualizar</button>
      <button className="icon-btn sm" title="Desligar a planilha" aria-label="Desligar a planilha" onClick={() => upTrip(t.id, tr => { tr.sheet = undefined; })}><Unlink size={14} /></button>
    </section>
  );
}
