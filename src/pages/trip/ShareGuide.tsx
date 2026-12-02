import { useState } from 'react';
import { Copy, ExternalLink, Globe, Loader2, Share2, X } from 'lucide-react';
import { DEFAULT_OPTS, guideURL, publishGuide, unpublishGuide, type GuideOpts } from '../../lib/guide';
import type { Trip } from '../../types';

const LABELS: [keyof GuideOpts, string][] = [
  ['times', 'Horários de cada passeio'],
  ['notes', 'Observações dos passeios e dos dias'],
  ['stays', 'Nome dos hotéis (sem número de reserva)'],
  ['eats', 'Onde comer (sem os que vocês não gostaram)'],
  ['tips', 'Dicas'],
  ['authors', 'Nossos nomes ("por Luana & Pedro")'],
];

/** Publicar o roteiro como guia com link (e PDF a partir dele). */
export default function ShareGuide({ t, onClose }: { t: Trip; onClose: () => void }) {
  const [o, setO] = useState<GuideOpts>(t.guide?.opts || DEFAULT_OPTS);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');
  const [ok, setOk] = useState('');
  const url = t.guide ? guideURL(t.guide.id) : '';
  const pub = async () => {
    setBusy(true); setErr(''); setOk('');
    try { await publishGuide(t, o); setOk(t.guide ? 'Guia atualizado com o roteiro de agora.' : 'Guia publicado.'); } catch (e) { setErr((e as Error).message); }
    setBusy(false);
  };
  const share = async () => {
    try { if (navigator.share) { await navigator.share({ title: t.name, text: `Nosso roteiro: ${t.name}`, url }); return; } } catch { return; }
    try { await navigator.clipboard.writeText(url); setOk('Link copiado.'); } catch { setOk(url); }
  };
  return (
    <div className="modal-wrap" onClick={onClose}>
      <div className="modal card" onClick={e => e.stopPropagation()}>
        <div className="row"><h2><Globe size={20} /> Guia para compartilhar</h2><span className="sp" /><button className="icon-btn" onClick={onClose} aria-label="Fechar"><X size={18} /></button></div>
        <p className="muted small" style={{ margin: 0 }}>Vira uma página bonita com link, que qualquer pessoa abre sem precisar de conta, e que dá para salvar em PDF. Números de reserva, preços, documentos, gastos e diário <b>nunca</b> entram.</p>
        <fieldset className="fx-field">
          <legend className="small"><b>O que mostrar</b></legend>
          {LABELS.map(([k, l]) => <label key={k} className="row small"><input type="checkbox" checked={o[k]} onChange={e => setO({ ...o, [k]: e.target.checked })} />{l}</label>)}
        </fieldset>
        {t.guide && (
          <div className="import-res stack-sm">
            <small className="muted">Publicado em {new Date(t.guide.at).toLocaleString('pt-BR', { dateStyle: 'short', timeStyle: 'short' })}. Mudanças no roteiro só aparecem no guia quando vocês clicam em Atualizar.</small>
            <div className="row wrap" style={{ gap: 6 }}>
              <a className="btn btn-sm" href={url} target="_blank" rel="noopener"><ExternalLink size={14} />Abrir guia</a>
              <button className="btn btn-sm" onClick={share}>{'share' in navigator ? <Share2 size={14} /> : <Copy size={14} />}Compartilhar link</button>
              <span className="sp" />
              <button className="btn btn-sm danger" onClick={async () => { if (confirm('Desativar o link? Quem tiver o link não vai mais conseguir abrir o guia.')) { await unpublishGuide(t); setOk('Link desativado.'); } }}>Desativar link</button>
            </div>
          </div>
        )}
        {err && <p className="err small" style={{ margin: 0 }}>{err}</p>}
        {ok && <p className="small" style={{ margin: 0, color: 'var(--primary)', wordBreak: 'break-all' }}>{ok}</p>}
        <button className="btn btn-primary" disabled={busy} onClick={pub}>{busy && <Loader2 className="spin" size={16} />}{t.guide ? 'Atualizar guia' : 'Publicar guia'}</button>
        <p className="muted small" style={{ margin: 0 }}>Para o PDF: abra o guia e toque em “Salvar em PDF”. No iPhone, escolha Imprimir e depois Salvar em Arquivos.</p>
      </div>
    </div>
  );
}
