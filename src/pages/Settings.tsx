import { useRef, useState } from 'react';
import { CheckCircle2, Download, Eye, EyeOff, KeyRound, Loader2, Plane, Upload } from 'lucide-react';
import { exportJSON, importJSON, resetDB, update, useDB } from '../lib/store';
import { useMaps } from '../lib/gmaps';
import { ConfirmDelete } from './trip/Tabs';
import { useToast } from '../App';
import SyncPanel from '../components/SyncPanel';
import { allTimeZones, cityInfo } from '../data/cities';
import { timeIn } from '../lib/util';

/** Fuso de casa e de cada cidade das viagens; dá para corrigir à mão. */
function TimeZones() {
  const db = useDB();
  const zones = allTimeZones();
  const home = db.settings.homeTz || 'America/Sao_Paulo';
  const names = [...new Set(db.trips.flatMap(t => [...t.cities, ...t.days.map(d => d.city)]).filter(c => c && c !== (db.settings.homeCity || 'Rio')))].sort((a, b) => a.localeCompare(b));
  const setTz = (n: string, tz: string) => update(d => { const base = cityInfo(n)!; d.customCities = { ...(d.customCities || {}), [n]: { lat: base.lat, lng: base.lng, country: base.country, q: base.q, tz } }; });
  return (
    <section className="card pad stack">
      <h2>Fusos horários</h2>
      <p className="muted small" style={{ margin: 0 }}>O relógio do topo mostra a hora do aparelho e, ao lado, a do destino. Quando o celular já estiver no fuso de lá, ao lado aparece a hora de casa. Cidades novas ganham o fuso sozinhas pela localização; se alguma estiver errada, corrija aqui.</p>
      <div className="grid2">
        <label className="f">Cidade de casa<input defaultValue={db.settings.homeCity || 'Rio'} maxLength={30} onBlur={e => update(d => { d.settings.homeCity = e.target.value.trim() || 'Rio'; })} /></label>
        <label className="f">Fuso de casa<select value={home} onChange={e => update(d => { d.settings.homeTz = e.target.value; })}>{zones.map(z => <option key={z} value={z}>{z.replace(/_/g, ' ')}</option>)}</select></label>
      </div>
      <details>
        <summary className="small"><b>Cidades das viagens ({names.length})</b></summary>
        <div className="tz-list">
          {names.map(n => { const ci = cityInfo(n); return (
            <div key={n} className="tz-row">
              <span className="small"><b>{n}</b>{ci?.tz ? <span className="muted"> · agora {timeIn(ci.tz)}</span> : null}</span>
              {ci ? <select value={ci.tz || ''} onChange={e => setTz(n, e.target.value)} aria-label={'Fuso de ' + n}><option value="">Sem fuso</option>{zones.map(z => <option key={z} value={z}>{z.replace(/_/g, ' ')}</option>)}</select>
                : <small className="muted">Ainda não localizada. Abra a viagem com o Google Maps conectado.</small>}
            </div>
          ); })}
        </div>
      </details>
    </section>
  );
}

export default function Settings() {
  const db = useDB();
  const toast = useToast();
  const { status, error } = useMaps();
  const [key, setKey] = useState(db.settings.mapsKey);
  const [mid, setMid] = useState(db.settings.mapId);
  const [show, setShow] = useState(false);
  const file = useRef<HTMLInputElement>(null);
  const origin = location.origin + location.pathname.replace(/[^/]*$/, '');
  const download = () => {
    const blob = new Blob([exportJSON()], { type: 'application/json' });
    const a = document.createElement('a'); a.href = URL.createObjectURL(blob);
    a.download = `travel-os-backup-${new Date().toISOString().slice(0, 10)}.json`; a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 2000);
  };
  return (
    <div className="stack-lg" style={{ maxWidth: 760 }}>
      <div><span className="eyebrow">Configurações</span><h1>Ajustes</h1></div>
      <SyncPanel />

      <section className="card pad stack">
        <h2 className="row"><KeyRound size={20} />Google Maps</h2>
        <p className="muted">A chave fica salva só neste navegador. Cada aparelho (o seu e o do Pedro) precisa colar a chave uma vez.</p>
        <form className="stack-sm" onSubmit={e => { e.preventDefault(); update(d => { d.settings.mapsKey = key.trim(); d.settings.mapId = mid.trim(); }); toast('Chave salva. Carregando o Google Maps…'); if (db.settings.mapsKey && db.settings.mapsKey !== key.trim()) setTimeout(() => location.reload(), 600); }}>
          <label className="f">Chave da API (Maps JavaScript API + Places API New)
            <span className="row"><input id="cfg-key" type={show ? 'text' : 'password'} value={key} onChange={e => setKey(e.target.value)} placeholder="AIza…" autoComplete="off" spellCheck={false} />
              <button type="button" className="icon-btn" onClick={() => setShow(!show)} aria-label={show ? 'Esconder chave' : 'Mostrar chave'}>{show ? <EyeOff size={16} /> : <Eye size={16} />}</button></span></label>
          <label className="f">Map ID (opcional)<input id="cfg-mapid" value={mid} onChange={e => setMid(e.target.value)} placeholder="Deixe vazio para usar o padrão" /></label>
          <div className="row"><button className="btn btn-primary">Salvar chave</button>
            {status === 'ready' && <span className="tag ok"><CheckCircle2 size={14} />Google Maps conectado</span>}
            {status === 'loading' && <span className="tag"><Loader2 className="spin" size={14} />Conectando…</span>}
            {status === 'error' && <span className="tag bad">Erro</span>}</div>
          {status === 'error' && <p className="err">{error}</p>}
        </form>
        <details className="hours"><summary>Como criar a chave (passo a passo)</summary>
          <ol className="plain-ol">
            <li>Entre em console.cloud.google.com e crie um projeto chamado <b>travel-os</b>.</li>
            <li>Ative o faturamento com um cartão. O Google exige, mesmo com uso dentro da cota gratuita mensal.</li>
            <li>Em <i>APIs e serviços → Biblioteca</i>, ative <b>Maps JavaScript API</b> e <b>Places API (New)</b>.</li>
            <li>Em <i>Credenciais</i>, crie uma <b>Chave de API</b>.</li>
            <li>Restrinja a chave a <b>Referenciadores HTTP</b> e adicione <code>{origin}*</code>.</li>
            <li>Em <i>Restrições de API</i>, deixe só as duas APIs acima.</li>
            <li>Crie um alerta de orçamento em <i>Faturamento → Orçamentos e alertas</i>.</li>
            <li>No fim do teste grátis de 90 dias, clique em <b>Fazer upgrade</b> no Google Cloud, senão o mapa para de funcionar.</li>
          </ol>
          <p className="muted small">O que gasta cota: abrir mapas, buscar lugares, ver fotos e sugestões. As localizações encontradas ficam guardadas para não repetir buscas.</p>
        </details>
      </section>

      <section className="card pad stack">
        <h2 className="row"><Plane size={20} />Dados de voos (opcional)</h2>
        <p className="muted small">Com esta chave, ao digitar o número do voo (ex.: KL1000) o app preenche aeroportos e horários e, perto do dia, mostra atraso, terminal e portão. O plano gratuito tem um limite mensal de consultas; para uso de vocês dois costuma bastar.</p>
        <form className="row wrap" onSubmit={e => { e.preventDefault(); const v = (e.currentTarget.elements.namedItem('fk') as HTMLInputElement).value.trim(); update(d => { d.settings.flightKey = v || undefined; }); toast(v ? 'Chave de voos salva' : 'Chave de voos removida'); }}>
          <input name="fk" type="password" defaultValue={db.settings.flightKey || ''} placeholder="Chave X-RapidAPI-Key" autoComplete="off" style={{ flex: '1 1 260px' }} />
          <button className="btn">Salvar</button>{db.settings.flightKey && <span className="tag ok"><CheckCircle2 size={14} />Configurada</span>}
        </form>
        <details className="hours"><summary>Como conseguir a chave (5 minutos, grátis)</summary>
          <ol className="plain-ol">
            <li>Crie uma conta em <b>rapidapi.com</b> (dá para entrar com Google).</li>
            <li>Procure <b>AeroDataBox</b>, abra a aba <i>Pricing</i> e assine o plano gratuito (Basic).</li>
            <li>Na página da API, copie o valor de <b>X-RapidAPI-Key</b> e cole aqui.</li>
          </ol>
        </details>
      </section>

      <section className="card pad stack">
        <h2>Nosso espaço</h2>
        <div className="grid2">
          <label className="f">Nome do nosso espaço<input id="cfg-space" defaultValue={db.settings.spaceName || 'Pelu Mundo'} maxLength={40} onBlur={e => update(d => { d.settings.spaceName = e.target.value.trim() || 'Pelu Mundo'; })} /></label>
          <label className="f">Aparência<select id="cfg-theme" value={db.settings.theme || 'auto'} onChange={e => update(d => { d.settings.theme = e.target.value as any; })}>
            <option value="auto">Igual ao aparelho</option><option value="light">Modo normal</option><option value="dark">Modo noturno</option></select></label>
          <label className="f">Viajante 1<input id="cfg-p1" defaultValue={(db.settings.people || ['Luana', 'Pedro'])[0]} maxLength={20} onBlur={e => update(d => { const p = d.settings.people || ['Luana', 'Pedro']; d.settings.people = [e.target.value.trim() || 'Luana', p[1]]; })} /></label>
          <label className="f">Viajante 2<input id="cfg-p2" defaultValue={(db.settings.people || ['Luana', 'Pedro'])[1]} maxLength={20} onBlur={e => update(d => { const p = d.settings.people || ['Luana', 'Pedro']; d.settings.people = [p[0], e.target.value.trim() || 'Pedro']; })} /></label>
        </div>
      </section>

      <TimeZones />

      <section className="card pad stack">
        <h2>Seus dados</h2>
        <p className="muted">Por enquanto, viagens, marcações, diário e lugares ficam guardados neste navegador, e as fotos neste aparelho. Faça um backup de vez em quando, e sempre antes de trocar de celular ou limpar o navegador.</p>
        <div className="row wrap">
          <button className="btn btn-primary" onClick={download}><Download size={16} />Baixar backup</button>
          <button className="btn" onClick={() => file.current?.click()}><Upload size={16} />Restaurar backup</button>
          <input ref={file} id="cfg-restore" type="file" accept=".json" hidden onChange={async e => {
            const f = e.target.files?.[0]; e.target.value = ''; if (!f) return;
            try { importJSON(await f.text()); toast('Backup restaurado.'); } catch (err: any) { toast(err.message || 'Não foi possível restaurar.'); }
          }} />
        </div>
        <p className="muted small">O backup não inclui as fotos nem a chave do Google.</p>
        <div className="row"><span className="muted small">{db.trips.length} viagens · {db.places.length} lugares · {db.photos.length} fotos</span><span className="sp" />
          <ConfirmDelete label="Apagar tudo e recomeçar" onConfirm={() => { resetDB(); toast('Dados reiniciados com as viagens originais.'); }} /></div>
      </section>
    </div>
  );
}
