import { useMemo, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { ArrowLeft, Download } from 'lucide-react';
import { useDB } from '../../lib/store';
import { buildGuide, DEFAULT_OPTS, guideURL, type GuideOpts } from '../../lib/guide';
import { GuideView } from '../Guide';

const LABELS: [keyof GuideOpts, string][] = [['times', 'Horários'], ['notes', 'Observações'], ['stays', 'Hotéis'], ['eats', 'Onde comer'], ['tips', 'Dicas'], ['authors', 'Nossos nomes']];

/** Roteiro bonito para salvar em PDF e mandar para alguém (com foto de cada lugar). Nada de reserva, preço ou documento. */
export default function TripPdf() {
  const { id = '' } = useParams();
  const db = useDB();
  const t = db.trips.find(x => x.id === id);
  const [o, setO] = useState<GuideOpts>({ ...DEFAULT_OPTS, ...(t?.guide?.opts || {}) });
  const [ph, setPh] = useState(true);
  const g = useMemo(() => (t ? buildGuide(t, o) : null), [t, o]);
  if (!t || !g) return <p className="muted">Viagem não encontrada.</p>;
  return (
    <GuideView g={g} photos={ph} shareUrl={t.guide ? guideURL(t.guide.id) : null} top={
      <div className="pdf-bar no-print">
        <Link className="btn btn-sm btn-ghost" to={`/viagem/${t.id}/roteiro`}><ArrowLeft size={15} />Voltar</Link>
        <div className="pdf-opts">
          {LABELS.map(([k, l]) => <label key={k} className="chip-btn"><input type="checkbox" checked={o[k]} onChange={e => setO({ ...o, [k]: e.target.checked })} />{l}</label>)}
          <label className="chip-btn"><input type="checkbox" checked={ph} onChange={e => setPh(e.target.checked)} />Fotos dos lugares</label>
        </div>
        <button className="btn btn-primary" onClick={() => window.print()}><Download size={16} />Salvar PDF</button>
        <p className="muted small" style={{ margin: 0, flexBasis: '100%' }}>No iPhone: Salvar PDF, depois Compartilhar e Salvar em Arquivos (ou mandar direto pelo WhatsApp). Números de reserva, preços e documentos nunca entram.</p>
      </div>
    } />
  );
}
