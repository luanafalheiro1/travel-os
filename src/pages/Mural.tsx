import { useState } from 'react';
import { Check, Heart, Plus, StickyNote, Trash2 } from 'lucide-react';
import { update, useDB } from '../lib/store';
import { cls, uid } from '../lib/util';
import type { Note } from '../types';
import { Empty } from '../components/bits';
import Wishes from './Wishes';

const when = (ts: number) => new Date(ts).toLocaleString('pt-BR', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' });

export default function Mural() {
  const db = useDB();
  const people = db.settings.people || ['Luana', 'Pedro'];
  const [me, setMe] = useState<string>(() => { try { return localStorage.getItem('travelos:me') || people[0]; } catch { return people[0]; } });
  const setWho = (p: string) => { setMe(p); try { localStorage.setItem('travelos:me', p); } catch { /* sem armazenamento */ } };
  const [msg, setMsg] = useState('');
  const board = [...(db.board || [])].sort((a, b) => b.ts - a.ts);
  const notes = [...(db.notes || [])].sort((a, b) => b.ts - a.ts);
  const [open, setOpen] = useState<string | null>(null);

  const send = () => { const text = msg.trim(); if (!text) return; update(d => { d.board = [...(d.board || []), { id: uid(), author: me, text, ts: Date.now() }]; }); setMsg(''); };
  const newNote = () => { const n: Note = { id: uid(), title: 'Nova anotação', body: '', author: me, ts: Date.now() }; update(d => { d.notes = [...(d.notes || []), n]; }); setOpen(n.id); };
  const editNote = (id: string, patch: Partial<Note>) => update(d => { const n = (d.notes || []).find(x => x.id === id); if (n) Object.assign(n, patch, { ts: Date.now(), author: me }); });

  return (
    <div className="stack-lg">
      <div className="row wrap">
        <div><span className="eyebrow">{db.settings.spaceName || 'PeLu pelo Mundo'}</span><h1>Nós dois</h1><p className="muted">Recados, anotações e a lista de desejos de vocês.</p></div>
        <span className="sp" />
        <div className="seg" role="group" aria-label="Quem está escrevendo">
          {people.map(p => <button key={p} className={me === p ? 'on' : ''} aria-pressed={me === p} onClick={() => setWho(p)}>Sou {p}</button>)}
        </div>
      </div>
      <p className="note-sync small">Por enquanto, recados, anotações e desejos ficam salvos neste aparelho. Para o outro ver no celular dele, falta ligar a sincronização.</p>

      <div className="mural">
        <section className="card pad stack">
          <h2 className="row"><Heart size={20} />Recados</h2>
          <form className="row" onSubmit={e => { e.preventDefault(); send(); }}>
            <input id="msg" value={msg} maxLength={500} onChange={e => setMsg(e.target.value)} placeholder={`Recado de ${me}…`} aria-label="Escrever recado" />
            <button className="btn btn-primary">Enviar</button>
          </form>
          {!board.length && <Empty title="Nenhum recado ainda">Deixe o primeiro: um lembrete, um "comprei o trem!", um carinho.</Empty>}
          <ul className="msgs">
            {board.map(m => (
              <li key={m.id} className={cls('msg', m.author === people[1] && 'other', m.done && 'done')}>
                <div className="msg-b"><small className="mono">{m.author} · {when(m.ts)}</small><p>{m.text}</p></div>
                <div className="row">
                  <button className="icon-btn sm" aria-label={m.done ? 'Marcar como não visto' : 'Marcar como visto'} onClick={() => update(d => { const x = d.board!.find(y => y.id === m.id); if (x) x.done = !x.done; })}><Check size={14} /></button>
                  <button className="icon-btn sm" aria-label="Apagar recado" onClick={() => update(d => { d.board = d.board!.filter(y => y.id !== m.id); })}><Trash2 size={14} /></button>
                </div>
              </li>
            ))}
          </ul>
        </section>

        <section className="card pad stack">
          <div className="row"><h2 className="row"><StickyNote size={20} />Anotações</h2><span className="sp" /><button className="btn btn-sm" onClick={newNote}><Plus size={14} />Nova</button></div>
          {!notes.length && <Empty title="Nenhuma anotação">Listas, ideias de presentes, coisas para lembrar.</Empty>}
          <div className="notes">
            {notes.map(n => open === n.id ? (
              <div key={n.id} className="note editing">
                <input id={'nt-' + n.id} value={n.title} maxLength={80} onChange={e => editNote(n.id, { title: e.target.value })} aria-label="Título" />
                <textarea id={'nb-' + n.id} rows={7} value={n.body} maxLength={5000} onChange={e => editNote(n.id, { body: e.target.value })} aria-label="Texto" placeholder="Escreva aqui…" />
                <div className="row"><small className="muted">Última edição: {n.author}, {when(n.ts)}</small><span className="sp" />
                  <button className="icon-btn sm" aria-label="Apagar anotação" onClick={() => { update(d => { d.notes = d.notes!.filter(x => x.id !== n.id); }); setOpen(null); }}><Trash2 size={14} /></button>
                  <button className="btn btn-sm" onClick={() => setOpen(null)}>Pronto</button></div>
              </div>
            ) : (
              <button key={n.id} className="note" onClick={() => setOpen(n.id)}>
                <b>{n.title || 'Sem título'}</b>
                <p>{n.body.slice(0, 180) || 'Vazia'}</p>
                <small className="mono">{n.author} · {when(n.ts)}</small>
              </button>
            ))}
          </div>
        </section>
      </div>
      <Wishes me={me} />
    </div>
  );
}
