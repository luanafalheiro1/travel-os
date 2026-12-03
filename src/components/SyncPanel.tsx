import { useEffect, useState } from 'react';
import { Cloud, CloudOff, Copy, KeyRound, Loader2, LogOut, RefreshCw, Smartphone, UserPlus } from 'lucide-react';
import { useMe } from '../lib/me';
import { useDB } from '../lib/store';
import { handoffCode, invite, isIOS, isStandalone, justLoggedIn, useHandoff, loginError, signInGoogle, members, sendCode, signOut, syncConfigured, syncNow, useSync, verifyCode } from '../lib/sync';

/** Ajustes > Sincronização: entrar com código por e-mail, convidar o Pedro e ver o estado. */
export default function SyncPanel() {
  const s = useSync();
  const [email, setEmail] = useState('');
  const [code, setCode] = useState('');
  const [step, setStep] = useState<'email' | 'code'>('email');
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState(() => { const e = loginError(); return e ? 'O link de acesso não funcionou (' + e + '). Peça um novo.' : ''; });
  const [inv, setInv] = useState('');
  const [list, setList] = useState<{ email: string; pending?: boolean }[]>([]);
  const [me, setMe] = useMe();
  const [ho, setHo] = useState('');
  const [hoIn, setHoIn] = useState('');
  const pwa = isStandalone(); const ios = isIOS();
  const db = useDB();
  const refresh = () => members().then(setList).catch(() => {});
  useEffect(() => { if (s.space) refresh(); }, [s.space]);
  const run = async (fn: () => Promise<void>) => { setBusy(true); setErr(''); try { await fn(); } catch (e) { setErr(traduz((e as Error).message)); } setBusy(false); };

  if (!syncConfigured()) return null;
  return (
    <section className="card pad stack" id="sync">
      <h2 className="row">{s.status === 'ok' ? <Cloud size={20} /> : <CloudOff size={20} />}Sincronização</h2>
      {s.status === 'signed-out' && <>
        <p className="muted">Entrem com o e-mail para que viagens, financeiro, recados, documentos e fotos fiquem iguais no celular de vocês dois. O app continua funcionando sem internet e sincroniza quando a conexão volta.</p>
        {ho && <div className="note-box stack-sm"><b>Código copiado.</b><span className="small">Agora feche o Safari, abra o Pelu Mundo pela tela de início e, em Ajustes, cole em "Já entrei pelo Safari". O código só funciona uma vez.</span><code className="small" style={{ wordBreak: 'break-all' }}>{ho}</code></div>}
        <button className="btn google-btn" onClick={() => run(signInGoogle)} disabled={busy}><GoogleG />Entrar com Google</button>
        {pwa && ios && (
          <div className="handoff stack-sm">
            <p className="small" style={{ margin: 0 }}><Smartphone size={14} /> <b>No app da tela de início do iPhone</b>, o login do Google abre no Safari e não volta sozinho. Depois de entrar lá, toque em <i>Levar o login para o app</i> e cole o código aqui:</p>
            <form className="row wrap" onSubmit={e => { e.preventDefault(); run(() => useHandoff(hoIn)); }}>
              <input value={hoIn} onChange={e => setHoIn(e.target.value)} placeholder="Já entrei pelo Safari: cole o código" style={{ flex: '1 1 220px' }} />
              <button className="btn btn-primary" disabled={busy || hoIn.trim().length < 8}><KeyRound size={15} />Entrar</button>
            </form>
          </div>
        )}
        <p className="muted small center">ou receba um link por e-mail</p>
        {step === 'email' ? (
          <form className="row wrap" onSubmit={e => { e.preventDefault(); run(async () => { await sendCode(email); setStep('code'); }); }}>
            <input type="email" required value={email} onChange={e => setEmail(e.target.value)} placeholder="seu e-mail" autoComplete="email" style={{ flex: '1 1 220px' }} />
            <button className="btn btn-primary" disabled={busy}>{busy ? <Loader2 className="spin" size={16} /> : null}Receber e-mail de acesso</button>
          </form>
        ) : (
          <form className="stack-sm" onSubmit={e => { e.preventDefault(); run(() => verifyCode(email, code)); }}>
            <p className="small">Mandamos um e-mail para <b>{email}</b> (olhe também o spam; pode demorar um minuto).</p>
            <ol className="plain-ol small">
              <li><b>No notebook ou no Safari:</b> é só tocar no botão do e-mail. O app abre já conectado.</li>
              <li><b>No app instalado na tela de início do iPhone:</b> no e-mail, segure o dedo no botão, toque em <i>Copiar link</i> e cole aqui.</li>
            </ol>
            <div className="row wrap">
              <input value={code} onChange={e => setCode(e.target.value)} placeholder="Cole aqui o link do e-mail" style={{ flex: '1 1 240px' }} autoFocus />
              <button className="btn btn-primary" disabled={busy || code.trim().length < 6}>{busy ? <Loader2 className="spin" size={16} /> : null}Entrar</button>
              <button type="button" className="btn btn-ghost" onClick={() => { setStep('email'); setCode(''); }}>Trocar e-mail</button>
            </div>
          </form>
        )}
      </>}
      {s.status === 'connecting' && <p className="row"><Loader2 className="spin" size={16} />Conectando e trazendo os dados…</p>}
      {s.space && s.status !== 'signed-out' && <>
        <div className="row wrap">
          <span className={s.status === 'ok' ? 'tag ok' : s.status === 'offline' ? 'tag warn' : s.status === 'error' ? 'tag bad' : 'tag'}>
            {s.status === 'ok' ? 'Sincronizado' : s.status === 'offline' ? 'Sem internet: sincroniza quando voltar' : s.status === 'error' ? 'Erro ao sincronizar' : 'Conectando'}
          </span>
          {s.pending > 0 && <span className="muted small">{s.pending} alterações para enviar</span>}
          {s.last && <span className="muted small">última vez às {new Date(s.last).toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' })}</span>}
          <span className="sp" />
          <button className="btn btn-sm" onClick={syncNow}><RefreshCw size={14} />Sincronizar agora</button>
        </div>
        <p className="small">Conectada como <b>{s.email}</b>.</p>
        {ios && !pwa && (
          <div className={justLoggedIn() ? 'note-box stack-sm' : 'handoff stack-sm'}>
            <p className="small" style={{ margin: 0 }}><Smartphone size={14} /> <b>Usa o Pelu Mundo pelo ícone da tela de início?</b> Ele não enxerga o login feito aqui no Safari. Toque no botão abaixo, volte ao app e cole o código em Ajustes.</p>
            <button className="btn btn-primary btn-sm" style={{ alignSelf: 'start' }} onClick={() => run(async () => { const c = await handoffCode(); try { await navigator.clipboard.writeText(c); } catch { /* mostra na tela */ } setHo(c); setTimeout(() => location.reload(), 600); })}><Copy size={14} />Levar o login para o app</button>
          </div>
        )}
        <div className="row wrap"><span className="small">Neste aparelho, quem usa é:</span>
          <div className="seg">{(db.settings.people || ['Luana', 'Pedro']).map(p => <button key={p} className={me === p ? 'on' : ''} onClick={() => setMe(p)}>{p}</button>)}</div></div>
        <div className="stack-sm">
          <b>Quem participa</b>
          <ul className="plain-list">{list.map(m => <li key={m.email}>{m.email}{m.pending && <span className="muted small"> · convite pendente: é só entrar com esse e-mail</span>}</li>)}</ul>
          <form className="row wrap" onSubmit={e => { e.preventDefault(); run(async () => { await invite(inv); setInv(''); await refresh(); }); }}>
            <input type="email" required value={inv} onChange={e => setInv(e.target.value)} placeholder="e-mail do Pedro" style={{ flex: '1 1 220px' }} />
            <button className="btn" disabled={busy}><UserPlus size={15} />Convidar</button>
          </form>
        </div>
        <button className="btn btn-ghost btn-sm" style={{ alignSelf: 'start' }} onClick={() => signOut()}><LogOut size={14} />Sair deste aparelho</button>
      </>}
      {(err || (s.status === 'error' && s.error)) && <p className="err">{err || traduz(s.error!)}</p>}
    </section>
  );
}

function traduz(m: string) {
  if (/expired|invalid/i.test(m) && /token|otp/i.test(m)) return 'Código inválido ou vencido. Peça um novo.';
  if (/rate limit|security purposes/i.test(m)) return 'Muitos pedidos seguidos. Espere um minuto e tente de novo.';
  if (/fetch|network/i.test(m)) return 'Sem conexão com o servidor. Confira a internet.';
  return m;
}

export function GoogleG() {
  return <svg width="18" height="18" viewBox="0 0 48 48" aria-hidden="true"><path fill="#FFC107" d="M43.6 20.5H42V20H24v8h11.3C33.7 32.7 29.2 36 24 36c-6.6 0-12-5.4-12-12s5.4-12 12-12c3.1 0 5.8 1.2 7.9 3.1l5.7-5.7C34 6.1 29.3 4 24 4 12.9 4 4 12.9 4 24s8.9 20 20 20 20-8.9 20-20c0-1.3-.1-2.4-.4-3.5z"/><path fill="#FF3D00" d="m6.3 14.7 6.6 4.8C14.7 15.1 19 12 24 12c3.1 0 5.8 1.2 7.9 3.1l5.7-5.7C34 6.1 29.3 4 24 4 16.3 4 9.7 8.3 6.3 14.7z"/><path fill="#4CAF50" d="M24 44c5.2 0 9.9-2 13.4-5.2l-6.2-5.2C29.2 35.1 26.7 36 24 36c-5.2 0-9.6-3.3-11.3-7.9l-6.5 5C9.5 39.6 16.2 44 24 44z"/><path fill="#1976D2" d="M43.6 20.5H42V20H24v8h11.3c-.8 2.2-2.2 4.2-4.1 5.6l6.2 5.2C37 39.2 44 34 44 24c0-1.3-.1-2.4-.4-3.5z"/></svg>;
}
