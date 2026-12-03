import { useState } from 'react';
import { Copy, KeyRound, Loader2, Smartphone } from 'lucide-react';
import { handoffCode, isIOS, isStandalone, justLoggedIn, loginError, signInGoogle, useHandoff, useSync } from '../lib/sync';
import { GoogleG } from './SyncPanel';

const SKIP = 'travelos:skip-login';

/** Página de entrada: sem conta conectada, o app pede para entrar com o Google antes de mostrar qualquer coisa
    (assim os dois sempre veem a mesma coisa). No iPhone, cuida da passagem do login do Safari para o app. */
export default function AuthGate({ children }: { children: React.ReactNode }) {
  const s = useSync();
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState(() => loginError() || '');
  const [code, setCode] = useState('');
  const [copied, setCopied] = useState<string | null>(() => { try { return sessionStorage.getItem('travelos:handoff'); } catch { return null; } });
  const [handoff, setHandoff] = useState(() => isIOS() && !isStandalone() && justLoggedIn());
  const [skip, setSkip] = useState(() => { try { return sessionStorage.getItem(SKIP) === '1'; } catch { return false; } });
  const pwa = isStandalone(); const ios = isIOS();
  const [showCode, setShowCode] = useState(false);
  const run = async (fn: () => Promise<void>) => { setBusy(true); setErr(''); try { await fn(); } catch (e) { setErr((e as Error).message); } setBusy(false); };

  // 1) acabou de entrar pelo Safari no iPhone: oferece levar o login para o app da tela de início
  if (copied || (handoff && s.status !== 'signed-out')) {
    return (
      <div className="gate">
        <div className="gate-card">
          <span className="brand-mark big">✈</span>
          {!copied ? <>
            <h1>Pronto, você entrou{s.email ? <><br /><small>{s.email}</small></> : ''}</h1>
            <p>Vocês usam o Pelu Mundo pelo ícone na tela de início do iPhone? Ele não enxerga o login feito aqui no Safari. Toque abaixo para levar o login para lá.</p>
            <button className="btn btn-primary big" disabled={busy} onClick={() => run(async () => { const c = await handoffCode(); try { await navigator.clipboard.writeText(c); } catch { /* mostra na tela */ } setCopied(c); setTimeout(() => location.reload(), 600); })}><Copy size={18} />Copiar código para o app</button>
            <button className="btn btn-ghost" onClick={() => { sessionStorage.removeItem('travelos:just-login'); setHandoff(false); }}>Vou usar aqui no Safari mesmo</button>
          </> : <>
            <h1>Código copiado</h1>
            <ol className="gate-steps">
              <li>Feche o Safari.</li>
              <li>Abra o <b>Pelu Mundo</b> pelo ícone da tela de início.</li>
              <li>Toque no campo <b>"Colar código do Safari"</b> e cole.</li>
            </ol>
            <button className="btn btn-primary big" onClick={() => { navigator.clipboard?.writeText(copied).catch(() => {}); }}><Copy size={18} />Copiar de novo</button>
            <code className="gate-code">{copied.slice(0, 40)}…</code>
            <p className="muted small">O código vale por cerca de 1 hora. Se der errado, entre de novo pelo Google aqui e gere outro.</p>
            <button className="btn btn-ghost small" onClick={() => { try { sessionStorage.removeItem('travelos:handoff'); } catch { /* */ } setCopied(null); }}>Entrar de novo aqui</button>
          </>}
          {err && <p className="err small">{err}</p>}
        </div>
      </div>
    );
  }

  if (s.status === 'connecting') return <div className="gate"><Loader2 className="spin" size={28} /></div>;
  if (s.status !== 'signed-out' || skip) return <>{children}</>;

  // 2) ninguém conectado neste aparelho: página de entrada
  return (
    <div className="gate">
      <div className="gate-card">
        <span className="brand-mark big">✈</span>
        <h1 className="gate-title">Pelu Mundo</h1>
        <p>Entrem com a conta Google de vocês. Assim tudo que um faz aparece na hora no celular do outro.</p>
        <button className="btn google-btn big" disabled={busy} onClick={() => run(signInGoogle)}>{busy ? <Loader2 className="spin" size={18} /> : <GoogleG />}Entrar com Google</button>
        {!(ios && pwa) && !showCode && <button className="btn btn-ghost small" onClick={() => setShowCode(true)}>Tenho um código do Safari</button>}
        {((ios && pwa) || showCode) && (
          <div className="gate-box">
            <p className="small"><Smartphone size={15} /> No iPhone, o Google abre no Safari. Depois de entrar lá, toque em <b>Copiar código para o app</b>, volte aqui e cole:</p>
            <form className="row" onSubmit={e => { e.preventDefault(); run(() => useHandoff(code)); }}>
              <input value={code} onChange={e => setCode(e.target.value)} placeholder="Colar código do Safari" style={{ flex: 1, minWidth: 0 }} />
              <button className="btn btn-primary" disabled={busy || code.trim().length < 8}><KeyRound size={16} />Entrar</button>
            </form>
          </div>
        )}
        {err && <p className="err small">{err}</p>}
        <button className="btn btn-ghost small" onClick={() => { try { sessionStorage.setItem(SKIP, '1'); } catch { /* */ } setSkip(true); }}>Continuar sem entrar (fica só neste aparelho)</button>
      </div>
    </div>
  );
}
