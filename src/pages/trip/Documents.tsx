import { useRef, useState } from 'react';
import { ExternalLink, FileText, Image as ImageIcon, Lock, Trash2, Upload } from 'lucide-react';
import { deleteDocBlob, docURL, saveDocBlob, update, useDB } from '../../lib/store';
import { uid } from '../../lib/util';
import type { Doc, Trip } from '../../types';
import { Empty } from '../../components/bits';
import { useToast } from '../../App';
import { peopleOf } from '../../data/seed';

const KINDS = ['Passaporte e identidade', 'Passagens', 'Hospedagem', 'Trens e transportes', 'Ingressos', 'Seguro viagem', 'ETA e vistos', 'Outros'];
const size = (n: number) => n > 1e6 ? (n / 1e6).toFixed(1).replace('.', ',') + ' MB' : Math.max(1, Math.round(n / 1e3)) + ' KB';

export default function Documents({ t }: { t: Trip }) {
  const db = useDB();
  const toast = useToast();
  const people = peopleOf(db.settings);
  const docs = (db.docs || []).filter(d => d.trip === t.id);
  const fileRef = useRef<HTMLInputElement>(null);
  const [kind, setKind] = useState(KINDS[1]);
  const [person, setPerson] = useState('Os dois');
  const [title, setTitle] = useState('');
  const [confirm, setConfirm] = useState<string | null>(null);

  const add = async (files: FileList | null) => {
    if (!files?.length) return;
    for (const f of Array.from(files)) {
      if (f.size > 25e6) { toast(`${f.name} passa de 25 MB e não foi guardado.`); continue; }
      const id = uid();
      await saveDocBlob(id, f);
      const d: Doc = { id, trip: t.id, title: title.trim() || f.name.replace(/\.[^.]+$/, ''), kind, person: person === 'Os dois' ? undefined : person, name: f.name, type: f.type, size: f.size, ts: Date.now() };
      update(db => { db.docs = [...(db.docs || []), d]; });
    }
    setTitle(''); toast('Documento guardado.');
    if (fileRef.current) fileRef.current.value = '';
  };
  const open = async (d: Doc) => { const u = await docURL(d.id); if (u) window.open(u, '_blank', 'noopener'); else toast('Este arquivo não está neste aparelho.'); };
  const del = async (id: string) => { await deleteDocBlob(id); update(db => { db.docs = (db.docs || []).filter(x => x.id !== id); }); setConfirm(null); };

  return (
    <div className="stack">
      <section className="card pad stack-sm">
        <h2>Guardar documento</h2>
        <p className="muted small row"><Lock size={14} />Os arquivos ficam guardados só neste aparelho. Quando a sincronização for ligada, vocês dois vão ver os mesmos documentos.</p>
        <div className="grid2">
          <label className="f">Tipo<select id="doc-kind" value={kind} onChange={e => setKind(e.target.value)}>{KINDS.map(k => <option key={k}>{k}</option>)}</select></label>
          <label className="f">De quem<select id="doc-person" value={person} onChange={e => setPerson(e.target.value)}>{['Os dois', ...people].map(k => <option key={k}>{k}</option>)}</select></label>
        </div>
        <label className="f">Nome (opcional)<input id="doc-title" value={title} maxLength={80} onChange={e => setTitle(e.target.value)} placeholder="Ex.: Bilhete KLM 24/04" /></label>
        <input ref={fileRef} type="file" multiple accept="application/pdf,image/*" hidden onChange={e => add(e.target.files)} />
        <button className="btn btn-primary" style={{ alignSelf: 'start' }} onClick={() => fileRef.current?.click()}><Upload size={16} />Escolher arquivos (PDF ou foto)</button>
      </section>

      {!docs.length && <Empty icon={<FileText />} title="Nenhum documento ainda">Passaportes, bilhetes, reservas, seguro e ETA num lugar só.</Empty>}
      {KINDS.filter(k => docs.some(d => d.kind === k)).map(k => (
        <section key={k} className="card pad stack-sm">
          <h3>{k}</h3>
          <div className="doc-list">
            {docs.filter(d => d.kind === k).sort((a, b) => a.title.localeCompare(b.title)).map(d => (
              <div key={d.id} className="doc">
                <span className="doc-ico">{d.type.startsWith('image/') ? <ImageIcon size={18} /> : <FileText size={18} />}</span>
                <span className="doc-b"><b>{d.title}</b><small className="muted">{d.person ? d.person + ' · ' : ''}{size(d.size)}</small></span>
                <button className="btn btn-sm" onClick={() => open(d)}><ExternalLink size={14} />Abrir</button>
                {confirm === d.id
                  ? <button className="btn btn-sm danger" onClick={() => del(d.id)}>Confirmar</button>
                  : <button className="icon-btn" aria-label={`Excluir ${d.title}`} onClick={() => setConfirm(d.id)}><Trash2 size={15} /></button>}
              </div>
            ))}
          </div>
        </section>
      ))}
    </div>
  );
}
