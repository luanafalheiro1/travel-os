import { useState } from 'react';
import { Link } from 'react-router-dom';
import { Check, PiggyBank, Plus, Trash2, Undo2, X } from 'lucide-react';
import { update, useDB } from '../lib/store';
import { useMe } from '../lib/me';
import { CURS, SYM, type Cur } from '../lib/fx';
import { cls, today, uid } from '../lib/util';
import type { Goal } from '../types';
import { Empty } from '../components/bits';

/* Metas: dinheiro guardado para a próxima viagem, em casal, com amigos ou com a família. */

const EMOJIS = ['✈️', '🌍', '🏝️', '🏔️', '🗼', '🍝', '🎒', '💍'];
const fmt = (v: number, c: Cur) => `${SYM[c]} ${v.toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
const num = (s: string) => parseFloat(s.replace(/\./g, '').replace(',', '.'));

/** Meses inteiros que faltam até o prazo (mínimo 1 quando o prazo ainda não passou). */
function monthsLeft(deadline?: string) {
  if (!deadline) return 0;
  const a = new Date(today() + 'T12:00'), b = new Date(deadline + 'T12:00');
  if (b <= a) return 0;
  const m = (b.getFullYear() - a.getFullYear()) * 12 + (b.getMonth() - a.getMonth()) - (b.getDate() < a.getDate() ? 1 : 0);
  return Math.max(1, m);
}

export function goalStats(g: Goal) {
  const saved = g.deposits.reduce((s, d) => s + d.value, 0);
  const left = Math.max(0, g.target - saved);
  const months = monthsLeft(g.deadline);
  const share = g.who.length ? g.target / g.who.length : g.target;
  const byWho = g.who.map(w => { const v = g.deposits.filter(d => d.who === w).reduce((s, d) => s + d.value, 0); return { who: w, saved: v, left: Math.max(0, share - v) }; });
  return { saved, left, months, pct: g.target ? Math.min(100, (saved / g.target) * 100) : 0, perMonth: months ? left / months : 0, share, byWho };
}

export default function Goals() {
  const db = useDB();
  const [adding, setAdding] = useState(false);
  const [show, setShow] = useState<'ativas' | 'concluidas'>('ativas');
  const all = db.goals || [];
  const list = all.filter(g => show === 'ativas' ? !g.done : g.done);
  return (
    <div className="stack-lg">
      <div className="row wrap">
        <div><span className="eyebrow">Juntando dinheiro</span><h1>Metas de viagem</h1></div>
        <span className="sp" />
        <button className="btn btn-primary" onClick={() => setAdding(true)}><Plus size={16} />Nova meta</button>
      </div>
      {all.some(g => g.done) && <div className="seg" style={{ alignSelf: 'start' }}>
        <button className={show === 'ativas' ? 'on' : ''} onClick={() => setShow('ativas')}>Em andamento ({all.filter(g => !g.done).length})</button>
        <button className={show === 'concluidas' ? 'on' : ''} onClick={() => setShow('concluidas')}>Concluídas ({all.filter(g => g.done).length})</button>
      </div>}
      {!list.length && <Empty icon={<PiggyBank size={28} />} title={show === 'ativas' ? 'Nenhuma meta ainda' : 'Nenhuma meta concluída ainda'}>
        Criem uma meta para a próxima viagem, digam quanto querem juntar e até quando. O app mostra quanto falta, quanto cada um precisa guardar por mês e quem já guardou o quê.
      </Empty>}
      <div className="goal-grid">{list.map(g => <GoalCard key={g.id} g={g} />)}</div>
      {adding && <GoalForm onClose={() => setAdding(false)} />}
    </div>
  );
}

function GoalCard({ g }: { g: Goal }) {
  const db = useDB();
  const [me] = useMe();
  const [dep, setDep] = useState(false);
  const [hist, setHist] = useState(false);
  const s = goalStats(g);
  const trip = g.trip ? db.trips.find(t => t.id === g.trip) : null;
  const c = g.currency as Cur;
  const set = (fn: (x: Goal) => void) => update(d => { const x = d.goals?.find(y => y.id === g.id); if (x) fn(x); });
  const late = g.deadline && g.deadline < today() && s.left > 0;
  return (
    <article className={cls('card pad stack goal', g.done && 'done')}>
      <div className="row" style={{ alignItems: 'start' }}>
        <span className="goal-emoji" aria-hidden="true">{g.emoji || '✈️'}</span>
        <div style={{ flex: 1, minWidth: 0 }}>
          <h2 className="goal-t">{g.title}</h2>
          <small className="muted">{[g.who.join(', '), g.deadline && `até ${g.deadline.split('-').reverse().join('/')}`].filter(Boolean).join(' · ')}</small>
          {trip && <div><Link className="small" to={`/viagem/${trip.id}`}>Viagem: {trip.name}</Link></div>}
        </div>
      </div>
      <div className="goal-nums">
        <b>{fmt(s.saved, c)}</b><span className="muted"> de {fmt(g.target, c)}</span>
        <span className="sp" /><b className="goal-pct">{Math.floor(s.pct)}%</b>
      </div>
      <div className="bar goal-bar"><i style={{ width: s.pct + '%' }} /></div>
      {s.left > 0 ? (
        <p className="small" style={{ margin: 0 }}>
          Faltam <b>{fmt(s.left, c)}</b>.
          {s.months > 0 && <> Guardando <b>{fmt(s.perMonth, c)}</b> por mês{g.who.length > 1 && <> ({fmt(s.perMonth / g.who.length, c)} cada)</>}, chegam lá em {s.months} {s.months === 1 ? 'mês' : 'meses'}.</>}
          {late && <> O prazo já passou.</>}
        </p>
      ) : <p className="small goal-ok" style={{ margin: 0 }}>Meta batida! 🎉</p>}
      {g.who.length > 1 && (
        <div className="goal-who">
          {s.byWho.map(w => (
            <div key={w.who} className="goal-person">
              <div className="row"><b className="small">{w.who}</b><span className="sp" /><small className="muted">{fmt(w.saved, c)} de {fmt(s.share, c)}</small></div>
              <div className="bar sm"><i style={{ width: Math.min(100, s.share ? (w.saved / s.share) * 100 : 0) + '%' }} /></div>
            </div>
          ))}
        </div>
      )}
      <div className="row wrap" style={{ gap: 6 }}>
        {!g.done && <button className="btn btn-sm btn-primary" onClick={() => setDep(true)}><PiggyBank size={14} />Guardei dinheiro</button>}
        {g.deposits.length > 0 && <button className="btn btn-sm" onClick={() => setHist(!hist)}>{hist ? 'Esconder' : 'Ver'} histórico ({g.deposits.length})</button>}
        <span className="sp" />
        <button className="icon-btn sm" title={g.done ? 'Reabrir meta' : 'Marcar como concluída'} aria-label={g.done ? 'Reabrir meta' : 'Marcar como concluída'} onClick={() => set(x => { x.done = !x.done; })}>{g.done ? <Undo2 size={14} /> : <Check size={14} />}</button>
        <button className="icon-btn sm" aria-label="Apagar meta" title="Apagar meta" onClick={() => { if (confirm(`Apagar a meta "${g.title}" e todo o histórico dela?`)) update(d => { d.goals = (d.goals || []).filter(x => x.id !== g.id); }); }}><Trash2 size={14} /></button>
      </div>
      {hist && (
        <ul className="goal-hist">
          {[...g.deposits].reverse().map(d => (
            <li key={d.id} className="row">
              <small className="mono muted">{d.date.split('-').reverse().join('/')}</small>
              <span className="small" style={{ flex: 1, minWidth: 0 }}><b>{d.who}</b>{d.note ? ` · ${d.note}` : ''}</span>
              <b className={cls('small', d.value < 0 && 'neg')}>{d.value < 0 ? '−' : '+'}{fmt(Math.abs(d.value), c)}</b>
              <button className="icon-btn sm" aria-label="Apagar lançamento" onClick={() => set(x => { x.deposits = x.deposits.filter(y => y.id !== d.id); })}><X size={13} /></button>
            </li>
          ))}
        </ul>
      )}
      {dep && <DepositForm g={g} me={me} onClose={() => setDep(false)} />}
    </article>
  );
}

function DepositForm({ g, me, onClose }: { g: Goal; me: string; onClose: () => void }) {
  const [f, setF] = useState({ who: g.who.includes(me) ? me : g.who[0] || me, value: '', date: today(), note: '', out: false });
  const v = num(f.value);
  return (
    <div className="modal-wrap" onClick={onClose}>
      <form className="modal card" onClick={e => e.stopPropagation()} onSubmit={e => {
        e.preventDefault(); if (!(v > 0)) return;
        update(d => { const x = d.goals?.find(y => y.id === g.id); if (x) x.deposits.push({ id: uid(), who: f.who, value: f.out ? -v : v, date: f.date, note: f.note.trim() || undefined, ts: Date.now() }); });
        onClose();
      }}>
        <div className="row"><h2>{g.emoji || '✈️'} {g.title}</h2><span className="sp" /><button type="button" className="icon-btn" onClick={onClose} aria-label="Fechar"><X size={18} /></button></div>
        <div className="seg">
          <button type="button" className={!f.out ? 'on' : ''} onClick={() => setF({ ...f, out: false })}>Guardei</button>
          <button type="button" className={f.out ? 'on' : ''} onClick={() => setF({ ...f, out: true })}>Tirei</button>
        </div>
        {g.who.length > 1 && <div className="seg">{g.who.map(w => <button type="button" key={w} className={f.who === w ? 'on' : ''} onClick={() => setF({ ...f, who: w })}>{w}</button>)}</div>}
        <div className="spend-amt"><span className="goal-cur">{SYM[g.currency as Cur]}</span><input inputMode="decimal" value={f.value} onChange={e => setF({ ...f, value: e.target.value })} placeholder="0,00" aria-label="Valor" autoFocus /></div>
        <div className="grid2">
          <label className="f">Dia<input type="date" value={f.date} onChange={e => setF({ ...f, date: e.target.value })} /></label>
          <label className="f">Observação<input value={f.note} onChange={e => setF({ ...f, note: e.target.value })} placeholder="Ex.: 13º, freela" maxLength={80} /></label>
        </div>
        <button className="btn btn-primary" disabled={!(v > 0)}>{f.out ? 'Registrar retirada' : 'Registrar'}</button>
      </form>
    </div>
  );
}

function GoalForm({ onClose }: { onClose: () => void }) {
  const db = useDB();
  const people = db.settings.people || ['Luana', 'Pedro'];
  const [f, setF] = useState({ title: '', emoji: '✈️', target: '', currency: 'BRL' as Cur, deadline: '', trip: '', who: people.join(', '), start: '' });
  const t = num(f.target);
  const who = f.who.split(',').map(x => x.trim()).filter(Boolean);
  const upcoming = db.trips.filter(x => x.end >= today());
  return (
    <div className="modal-wrap" onClick={onClose}>
      <form className="modal card" onClick={e => e.stopPropagation()} onSubmit={e => {
        e.preventDefault(); if (!f.title.trim() || !(t > 0)) return;
        const st = num(f.start);
        const ppl = who.length ? who : [people[0]];
        update(d => { d.goals = [...(d.goals || []), {
          id: uid(), title: f.title.trim(), emoji: f.emoji, target: t, currency: f.currency, deadline: f.deadline || undefined, trip: f.trip || undefined,
          who: ppl, ts: Date.now(),
          // o que já estava guardado entra dividido igualmente entre todos
          deposits: st > 0 ? ppl.map(w => ({ id: uid(), who: w, value: Math.round((st / ppl.length) * 100) / 100, date: today(), note: 'Já estava guardado', ts: Date.now() })) : [],
        }]; });
        onClose();
      }}>
        <div className="row"><h2>Nova meta</h2><span className="sp" /><button type="button" className="icon-btn" onClick={onClose} aria-label="Fechar"><X size={18} /></button></div>
        <label className="f">Para quê<input value={f.title} onChange={e => setF({ ...f, title: e.target.value })} placeholder="Ex.: Japão 2028" autoFocus maxLength={80} /></label>
        <div className="emoji-pick">{EMOJIS.map(e => <button type="button" key={e} className={cls('chip-btn', f.emoji === e && 'on')} onClick={() => setF({ ...f, emoji: e })}>{e}</button>)}</div>
        <div className="grid2">
          <label className="f">Quanto juntar
            <div className="spend-amt"><select value={f.currency} onChange={e => setF({ ...f, currency: e.target.value as Cur })} aria-label="Moeda">{CURS.map(c => <option key={c} value={c}>{SYM[c]}</option>)}</select>
              <input inputMode="decimal" value={f.target} onChange={e => setF({ ...f, target: e.target.value })} placeholder="0,00" aria-label="Valor da meta" /></div>
          </label>
          <label className="f">Até quando<input type="date" value={f.deadline} onChange={e => setF({ ...f, deadline: e.target.value })} /></label>
        </div>
        <label className="f">Quem participa (separe por vírgula)<input value={f.who} onChange={e => setF({ ...f, who: e.target.value })} placeholder="Ex.: Luana, Pedro, Bia" /></label>
        <label className="f">Já têm algum valor guardado? (opcional)<input inputMode="decimal" value={f.start} onChange={e => setF({ ...f, start: e.target.value })} placeholder="0,00" /></label>
        {upcoming.length > 0 && <label className="f">Ligar a uma viagem (opcional)<select value={f.trip} onChange={e => setF({ ...f, trip: e.target.value })}><option value="">Nenhuma</option>{upcoming.map(x => <option key={x.id} value={x.id}>{x.name}</option>)}</select></label>}
        <p className="small muted" style={{ margin: 0 }}>A meta é dividida igualmente entre quem participa. Cada um vê quanto já guardou e quanto falta.</p>
        <button className="btn btn-primary" disabled={!f.title.trim() || !(t > 0)}>Criar meta</button>
      </form>
    </div>
  );
}
