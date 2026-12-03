import { useState } from 'react';
import { ExternalLink, RefreshCw } from 'lucide-react';
import { fxWhen, getFx, type Fx } from '../lib/fx';

/** "ao vivo · 14:19" com um botão para buscar a cotação de novo na hora. */
export default function FxStamp({ fx, cur = 'EUR' }: { fx: Fx; cur?: 'EUR' | 'GBP' | 'CHF' | 'USD' }) {
  const [busy, setBusy] = useState(false);
  const go = async () => { if (busy) return; setBusy(true); const t = Date.now(); await getFx(true); setTimeout(() => setBusy(false), Math.max(0, 500 - (Date.now() - t))); };
  return (
    <span className="fx-stamp">
      <small className={fx.live ? 'fx-live' : 'muted'}>{fxWhen(fx)}</small>
      <button type="button" className="fx-refresh" onClick={go} disabled={busy} aria-label="Atualizar cotação" title="Atualizar cotação"><RefreshCw size={13} className={busy ? 'spin' : ''} /></button>
      <a className="fx-google" href={`https://www.google.com/search?q=${encodeURIComponent({ EUR: '1 euro em real', GBP: '1 libra em real', CHF: '1 franco suíço em real', USD: '1 dólar em real' }[cur])}`} target="_blank" rel="noopener" title="Ver a cotação agora no Google">Google<ExternalLink size={11} /></a>
    </span>
  );
}
