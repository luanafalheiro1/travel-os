import { useState } from 'react';
import { Check, ExternalLink, MapPin, Plus, Sparkles, Trash2, X } from 'lucide-react';
import { update, useDB } from '../lib/store';
import { cls, gmSearch, uid } from '../lib/util';
import type { Wish } from '../types';
import { Empty } from '../components/bits';

const KINDS: Wish['kind'][] = ['destino', 'experiência', 'comida', 'outro'];
const KIND_EMOJI: Record<Wish['kind'], string> = { destino: '🌍', 'experiência': '✨', comida: '🍝', outro: '📌' };
const PRIO = { 1: 'Sonho grande', 2: 'Quero muito', 3: 'Um dia' } as const;

/** Lista de desejos do casal: destinos e experiências para viagens futuras. */
export default function Wishes({ me }: { me: string }) {
  const db = useDB();
  const [adding, setAdding] = useState(false);
  const [show, setShow] = useState<'abertos' | 'realizados'>('abertos');
  const all = db.wishes || [];
  const list = all.filter(w => show === 'abertos' ? !w.done : w.done).sort((a, b) => a.priority - b.priority || b.ts - a.ts);
  const set = (id: string, fn: (w: Wish) => void) => update(d => { const w = d.wishes?.find(x => x.id === id); if (w) fn(w); });
  return (
    <section className="card pad stack">
      <div className="row wrap">
        <h2 className="row"><Sparkles size={20} />Lista de desejos</h2>
        <span className="sp" />
        <div className="seg">
          <button className={show === 'abertos' ? 'on' : ''} onClick={() => setShow('abertos')}>Queremos ({all.filter(w => !w.done).length})</button>
          <button className={show === 'realizados' ? 'on' : ''} onClick={() => setShow('realizados')}>Realizados ({all.filter(w => w.done).length})</button>
        </div>
        <button className="btn btn-sm btn-primary" onClick={() => setAdding(true)}><Plus size={14} />Novo desejo</button>
      </div>
      {!list.length && <Empty title={show === 'abertos' ? 'Nenhum desejo ainda' : 'Nenhum desejo realizado ainda'}>{show === 'abertos' ? 'Lugares para conhecer, experiências para viver, comidas para provar. Quando virar viagem, é só marcar como realizado.' : 'Quando um desejo virar realidade, ele aparece aqui.'}</Empty>}
      <div className="wish-grid">
        {list.map(w => (
          <article key={w.id} className={cls('wish', `p${w.priority}`, w.done && 'done')}>
            <div className="row" style={{ alignItems: 'start' }}>
              <span className="wish-emoji" aria-hidden="true">{KIND_EMOJI[w.kind]}</span>
              <div style={{ flex: 1, minWidth: 0 }}>
                <b>{w.title}</b>
                <small className="muted">{[w.where, w.when, w.budget].filter(Boolean).join(' · ')}</small>
              </div>
              <span className="wish-prio">{PRIO[w.priority]}</span>
            </div>
            {w.note && <p className="small">{w.note}</p>}
            <div className="row wrap" style={{ gap: 6 }}>
              <small className="mono muted">por {w.by || '—'}</small>
              <span className="sp" />
              {w.where && <a className="icon-btn sm" href={gmSearch(w.where)} target="_blank" rel="noopener" aria-label="Ver no Google Maps"><MapPin size={14} /></a>}
              {w.url && <a className="icon-btn sm" href={w.url} target="_blank" rel="noopener" aria-label="Abrir link"><ExternalLink size={14} /></a>}
              <button className="icon-btn sm" aria-label={w.done ? 'Voltar para a lista' : 'Marcar como realizado'} title={w.done ? 'Voltar para a lista' : 'Realizado!'} onClick={() => set(w.id, x => { x.done = !x.done; })}><Check size={14} /></button>
              <button className="icon-btn sm" aria-label="Apagar desejo" onClick={() => update(d => { d.wishes = (d.wishes || []).filter(x => x.id !== w.id); })}><Trash2 size={14} /></button>
            </div>
          </article>
        ))}
      </div>
      {adding && <AddWish me={me} onClose={() => setAdding(false)} />}
    </section>
  );
}

function AddWish({ me, onClose }: { me: string; onClose: () => void }) {
  const [f, setF] = useState({ title: '', kind: 'destino' as Wish['kind'], where: '', priority: 2 as Wish['priority'], when: '', budget: '', note: '', url: '' });
  return (
    <div className="modal-wrap" onClick={onClose}>
      <form className="modal card" onClick={e => e.stopPropagation()} onSubmit={e => {
        e.preventDefault(); if (!f.title.trim()) return;
        update(d => { d.wishes = [...(d.wishes || []), { id: uid(), ...f, title: f.title.trim(), where: f.where || undefined, when: f.when || undefined, budget: f.budget || undefined, note: f.note || undefined, url: f.url || undefined, by: me, ts: Date.now() }]; });
        onClose();
      }}>
        <div className="row"><h2>Novo desejo</h2><span className="sp" /><button type="button" className="icon-btn" onClick={onClose} aria-label="Fechar"><X size={18} /></button></div>
        <label className="f">O quê<input value={f.title} onChange={e => setF({ ...f, title: e.target.value })} placeholder="Ex.: Ver a aurora boreal" autoFocus maxLength={120} /></label>
        <div className="seg">{KINDS.map(k => <button type="button" key={k} className={f.kind === k ? 'on' : ''} onClick={() => setF({ ...f, kind: k })}>{KIND_EMOJI[k]} {k}</button>)}</div>
        <div className="grid2">
          <label className="f">Onde<input value={f.where} onChange={e => setF({ ...f, where: e.target.value })} placeholder="Ex.: Tromsø, Noruega" maxLength={80} /></label>
          <label className="f">Prioridade<select value={f.priority} onChange={e => setF({ ...f, priority: +e.target.value as Wish['priority'] })}>{([1, 2, 3] as const).map(p => <option key={p} value={p}>{PRIO[p]}</option>)}</select></label>
          <label className="f">Melhor época<input value={f.when} onChange={e => setF({ ...f, when: e.target.value })} placeholder="Ex.: dez a mar" maxLength={40} /></label>
          <label className="f">Orçamento<input value={f.budget} onChange={e => setF({ ...f, budget: e.target.value })} placeholder="Ex.: R$ 15 mil" maxLength={40} /></label>
        </div>
        <label className="f">Link (opcional)<input type="url" value={f.url} onChange={e => setF({ ...f, url: e.target.value })} /></label>
        <label className="f">Por que queremos<textarea rows={3} value={f.note} onChange={e => setF({ ...f, note: e.target.value })} maxLength={600} /></label>
        <button className="btn btn-primary" disabled={!f.title.trim()}>Guardar desejo</button>
      </form>
    </div>
  );
}
