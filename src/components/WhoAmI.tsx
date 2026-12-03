import { useDB } from '../lib/store';
import { useMe, useNeedsWho } from '../lib/me';
import { useSync } from '../lib/sync';

/** Na primeira vez que uma conta entra, pergunta quem é (fica salvo para todos os aparelhos dela). */
export default function WhoAmI() {
  const need = useNeedsWho();
  const db = useDB(); const s = useSync();
  const [, setMe] = useMe();
  if (!need) return null;
  const people = db.settings.people || ['Luana', 'Pedro'];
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
