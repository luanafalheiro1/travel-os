import { useState } from 'react';
import { update, useDB } from '../lib/store';
import { useMe, useNeedsWho } from '../lib/me';
import { useSync } from '../lib/sync';
import { peopleOf } from '../data/seed';

/** Espaço novo: pergunta o nome dos dois. Depois, na primeira vez que cada conta entra, pergunta quem é
    (fica salvo para todos os aparelhos daquela pessoa). */
export default function WhoAmI() {
  const need = useNeedsWho();
  const db = useDB(); const s = useSync();
  const [, setMe] = useMe();
  const [a, setA] = useState(''); const [b, setB] = useState(''); const [n, setN] = useState('');
  const sync = s.status;
  // ainda conectando: espera a nuvem trazer os nomes antes de perguntar
  if (sync === 'connecting') return null;

  if (!db.settings.people?.length) return (
    <div className="more-wrap" style={{ alignItems: 'center', justifyContent: 'center' }}>
      <form className="gate-card" style={{ maxWidth: 380, margin: 16 }} onSubmit={e => {
        e.preventDefault(); const p1 = a.trim(), p2 = b.trim(); if (!p1 || !p2) return;
        update(d => { d.settings.people = [p1, p2]; if (n.trim()) d.settings.spaceName = n.trim(); });
        setMe(p1);
      }}>
        <h2 style={{ margin: 0 }}>Bem-vindos!</h2>
        <p className="small" style={{ margin: 0 }}>Este espaço é só de vocês dois. Como vocês se chamam?</p>
        <input value={a} onChange={e => setA(e.target.value)} placeholder="Seu nome" maxLength={20} autoFocus />
        <input value={b} onChange={e => setB(e.target.value)} placeholder="Nome de quem viaja com você" maxLength={20} />
        <input value={n} onChange={e => setN(e.target.value)} placeholder="Nome do espaço (opcional), ex.: Ana e João pelo mundo" maxLength={40} />
        <button className="btn btn-primary big" disabled={!a.trim() || !b.trim()}>Começar</button>
      </form>
    </div>
  );

  if (!need) return null;
  const people = peopleOf(db.settings);
  return (
    <div className="more-wrap" style={{ alignItems: 'center', justifyContent: 'center' }}>
      <div className="gate-card" style={{ maxWidth: 360, margin: 16 }}>
        <h2 style={{ margin: 0 }}>Quem é você?</h2>
        <p className="small">Conta {s.email}. Escolha uma vez: seus recados, gastos e votos ficam com o seu nome em todos os aparelhos.</p>
        {people.map(p => <button key={p} className="btn btn-primary big" onClick={() => setMe(p)}>Sou {p}</button>)}
      </div>
    </div>
  );
}
