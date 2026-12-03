import { useState } from 'react';
import { Check, KeyRound, Loader2, Smartphone } from 'lucide-react';
import { isIOS, isStandalone, justLoggedIn, loginError, setPassword, signInGoogle, signInPassword, useSync } from '../lib/sync';
import { GoogleG } from './SyncPanel';

const SKIP = 'travelos:skip-login';

/** Criar a senha (no Safari ou no computador, já com o Google) para entrar no app do iPhone. */
export function PasswordSetup({ onDone }: { onDone?: () => void }) {
  const [pw, setPw] = useState(''); const [pw2, setPw2] = useState('');
  const [busy, setBusy] = useState(false); const [err, setErr] = useState(''); const [ok, setOk] = useState(false);
  if (ok) return (
    <div className="gate-box"><p className="small"><Check size={15} /> <b>Senha criada.</b> Agora abra o Pelu Mundo pelo ícone da tela de início e entre com o seu e-mail e essa senha. Só precisa fazer isso uma vez.</p>
      {onDone && <button className="btn btn-ghost small" onClick={onDone}>Continuar aqui</button>}</div>
  );
  return (
    <form className="gate-box" onSubmit={async e => { e.preventDefault(); if (pw !== pw2) { setErr('As duas senhas não são iguais.'); return; } setBusy(true); setErr(''); try { await setPassword(pw); setOk(true); } catch (x) { setErr((x as Error).message); } setBusy(false); }}>
      <p className="small"><KeyRound size={15} /> <b>Crie uma senha para o app do iPhone.</b> O app da tela de início não recebe o login do Google feito aqui, então nele você entra com e-mail e senha.</p>
      <input type="password" autoComplete="new-password" value={pw} onChange={e => setPw(e.target.value)} placeholder="Senha (mínimo 6 caracteres)" />
      <input type="password" autoComplete="new-password" value={pw2} onChange={e => setPw2(e.target.value)} placeholder="Repita a senha" />
      <button className="btn btn-primary" disabled={busy || pw.length < 6}>{busy && <Loader2 className="spin" size={16} />}Salvar senha</button>
      {err === 'SEM_SESSAO' ? <div className="stack-sm">
        <p className="err small" style={{ margin: 0 }}>O login do Google não ficou salvo neste navegador, então não dá para criar a senha ainda. Toque abaixo para entrar de novo e, na volta, crie a senha.</p>
        <button type="button" className="btn google-btn" onClick={() => { try { sessionStorage.setItem('travelos:just-login', '1'); } catch { /* */ } signInGoogle().catch(e => setErr((e as Error).message)); }}><GoogleG />Entrar com Google de novo</button>
      </div> : err && <p className="err small" style={{ margin: 0 }}>{err}</p>}
    </form>
  );
}

/** Página de entrada: sem conta conectada, o app pede para entrar antes de mostrar qualquer coisa
    (assim os dois sempre veem a mesma coisa). */
export default function AuthGate({ children }: { children: React.ReactNode }) {
  const s = useSync();
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState(() => loginError() || '');
  const [email, setEmail] = useState(''); const [pw, setPw] = useState('');
  const [setup, setSetup] = useState(() => isIOS() && !isStandalone() && justLoggedIn());
  const [skip, setSkip] = useState(() => { try { return sessionStorage.getItem(SKIP) === '1'; } catch { return false; } });
  const pwa = isStandalone(); const ios = isIOS();
  const run = async (fn: () => Promise<void>) => { setBusy(true); setErr(''); try { await fn(); } catch (e) { setErr((e as Error).message); } setBusy(false); };

  // 1) acabou de entrar com o Google pelo Safari do iPhone: oferece criar a senha para o app
  if (setup && s.status !== 'signed-out' && s.status !== 'connecting') {
    return (
      <div className="gate">
        <div className="gate-card">
          <span className="brand-mark big">✈</span>
          <h1>Pronto, você entrou{s.email ? <><br /><small className="gate-mail">{s.email}</small></> : ''}</h1>
          <PasswordSetup onDone={() => { sessionStorage.removeItem('travelos:just-login'); setSetup(false); }} />
          <button className="btn btn-ghost small" onClick={() => { sessionStorage.removeItem('travelos:just-login'); setSetup(false); }}>Já tenho senha / vou usar aqui no Safari</button>
        </div>
      </div>
    );
  }

  if (s.status === 'connecting') return <div className="gate"><Loader2 className="spin" size={28} /></div>;
  const needLogin = s.status === 'signed-out' || (s.status === 'error' && !s.space);
  if (!needLogin || skip) return <>{children}</>;

  // 2) ninguém conectado neste aparelho: página de entrada
  const pwForm = (
    <form className="gate-box" onSubmit={e => { e.preventDefault(); run(() => signInPassword(email, pw)); }}>
      <input type="email" autoComplete="email" inputMode="email" value={email} onChange={e => setEmail(e.target.value)} placeholder="Seu e-mail (o mesmo do Google)" />
      <input type="password" autoComplete="current-password" value={pw} onChange={e => setPw(e.target.value)} placeholder="Senha" />
      <button className="btn btn-primary big" disabled={busy || !email.includes('@') || pw.length < 6}>{busy ? <Loader2 className="spin" size={18} /> : <KeyRound size={18} />}Entrar</button>
    </form>
  );
  return (
    <div className="gate">
      <div className="gate-card">
        <span className="brand-mark big">✈</span>
        <h1 className="gate-title">Pelu Mundo</h1>
        {ios && pwa ? <>
          <p>Entre com o seu e-mail e a senha do Pelu Mundo.</p>
          {pwForm}
          <details className="gate-help small"><summary>Ainda não tenho senha</summary>
            <ol className="gate-steps">
              <li>Abra o <b>Safari</b> e entre em <b>luanafalheiro1.github.io/travel-os</b>.</li>
              <li>Toque em <b>Entrar com Google</b> e escolha sua conta.</li>
              <li>Crie a senha na tela que aparece.</li>
              <li>Volte aqui e entre com e-mail e senha.</li>
            </ol>
          </details>
        </> : <>
          <p>Entrem com a conta Google de vocês. Assim tudo que um faz aparece na hora no aparelho do outro.</p>
          <button className="btn google-btn big" disabled={busy} onClick={() => run(signInGoogle)}>{busy ? <Loader2 className="spin" size={18} /> : <GoogleG />}Entrar com Google</button>
          <details className="gate-help small"><summary>Entrar com e-mail e senha</summary>{pwForm}</details>
          {ios && <p className="small muted"><Smartphone size={14} /> Depois de entrar, crie uma senha: é com ela que se entra no app do ícone da tela de início.</p>}
        </>}
        {err && <p className="err small">{err}</p>}
        <button className="btn btn-ghost small" onClick={() => { try { sessionStorage.setItem(SKIP, '1'); } catch { /* */ } setSkip(true); }}>Continuar sem entrar (fica só neste aparelho)</button>
      </div>
    </div>
  );
}
