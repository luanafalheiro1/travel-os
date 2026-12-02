import { useEffect, useState } from 'react';
import { Cloud, CloudOff, Loader2, LogOut, RefreshCw, UserPlus } from 'lucide-react';
import { invite, members, sendCode, signOut, syncConfigured, syncNow, useSync, verifyCode } from '../lib/sync';

/** Ajustes > Sincronização: entrar com código por e-mail, convidar o Pedro e ver o estado. */
export default function SyncPanel() {
  const s = useSync();
  const [email, setEmail] = useState('');
  const [code, setCode] = useState('');
  const [step, setStep] = useState<'email' | 'code'>('email');
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');
  const [inv, setInv] = useState('');
  const [list, setList] = useState<{ email: string; pending?: boolean }[]>([]);
  const refresh = () => members().then(setList).catch(() => {});
  useEffect(() => { if (s.space) refresh(); }, [s.space]);
  const run = async (fn: () => Promise<void>) => { setBusy(true); setErr(''); try { await fn(); } catch (e) { setErr(traduz((e as Error).message)); } setBusy(false); };

  if (!syncConfigured()) return null;
  return (
    <section className="card pad stack" id="sync">
      <h2 className="row">{s.status === 'ok' ? <Cloud size={20} /> : <CloudOff size={20} />}Sincronização</h2>
      {s.status === 'signed-out' && <>
        <p className="muted">Entrem com o e-mail para que viagens, financeiro, recados, documentos e fotos fiquem iguais no celular de vocês dois. O app continua funcionando sem internet e sincroniza quando a conexão volta.</p>
        {step === 'email' ? (
          <form className="row wrap" onSubmit={e => { e.preventDefault(); run(async () => { await sendCode(email); setStep('code'); }); }}>
            <input type="email" required value={email} onChange={e => setEmail(e.target.value)} placeholder="seu e-mail" autoComplete="email" style={{ flex: '1 1 220px' }} />
            <button className="btn btn-primary" disabled={busy}>{busy ? <Loader2 className="spin" size={16} /> : null}Receber código</button>
          </form>
        ) : (
          <form className="stack-sm" onSubmit={e => { e.preventDefault(); run(() => verifyCode(email, code)); }}>
            <p className="small">Mandamos um código de 6 dígitos para <b>{email}</b>. Pode demorar um minuto; olhe também o spam.</p>
            <div className="row wrap">
              <input inputMode="numeric" autoComplete="one-time-code" value={code} onChange={e => setCode(e.target.value.replace(/\D/g, '').slice(0, 8))} placeholder="000000" className="otp" autoFocus />
              <button className="btn btn-primary" disabled={busy || code.length < 6}>{busy ? <Loader2 className="spin" size={16} /> : null}Entrar</button>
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
