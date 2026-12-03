import { Link } from 'react-router-dom';
import { Cloud, CloudOff, Loader2, TriangleAlert } from 'lucide-react';
import { useSync } from '../lib/sync';

/** Mostra no topo se este aparelho está ligado à conta (e vendo o mesmo que o outro). */
export function SyncBadge() {
  const s = useSync();
  if (s.status === 'off') return null;
  if (s.status === 'ok') return <Link to="/config" className="sync-dot ok" title={`Sincronizado${s.email ? ' como ' + s.email : ''}`} aria-label="Sincronizado"><Cloud size={16} /></Link>;
  if (s.status === 'connecting') return <span className="sync-dot" aria-label="Conectando"><Loader2 className="spin" size={16} /></span>;
  if (s.status === 'offline') return <span className="sync-dot warn" title="Sem internet: o que fizerem aqui sobe quando a conexão voltar" aria-label="Sem internet"><CloudOff size={16} /></span>;
  if (s.status === 'error') return <Link to="/config" className="sync-dot bad" title={s.error || 'Erro na sincronização'} aria-label="Erro na sincronização"><TriangleAlert size={16} /></Link>;
  return <Link to="/config" className="sync-pill" aria-label="Este aparelho não está conectado"><CloudOff size={15} />Entrar</Link>;
}

/** Aviso grande para telas compartilhadas (recados, início) quando o aparelho não está conectado. */
export function SyncWarning() {
  const s = useSync();
  if (s.status !== 'signed-out') return null;
  return (
    <Link to="/config" className="sync-warn no-print">
      <CloudOff size={20} />
      <span><b>Este aparelho não está conectado à conta.</b> O que vocês fazem aqui fica só nele e o outro não vê. Toque para entrar.</span>
    </Link>
  );
}
