import { createContext, useCallback, useContext, useEffect, useState , lazy, Suspense } from 'react';
import { HashRouter, NavLink, Route, Routes, useLocation } from 'react-router-dom';
import { BookHeart, Compass, Globe2, Home as HomeIcon, Images, LayoutGrid, Luggage, MapPinned, Moon, PiggyBank, Plane, ReceiptText, Settings as Cog, Sun, WifiOff, X } from 'lucide-react';
import { update, useDB } from './lib/store';
import { ensureMaps } from './lib/gmaps';
import { Clock } from './components/bits';
import { SyncBadge, SyncWarning } from './components/SyncBadge';
import AuthGate from './components/AuthGate';
import WhoAmI from './components/WhoAmI';
import { fillMissingTz } from './data/cities';
import { today } from './lib/util';
import Home from './pages/Home';
import Trips from './pages/Trips';
/** Se o app foi atualizado enquanto estava aberto, a tela pedida pode não existir mais: recarrega uma vez. */
function lazyRetry<T extends React.ComponentType<any>>(f: () => Promise<{ default: T }>) {
  return lazy(() => f().then(m => { try { sessionStorage.removeItem('travelos:reloaded'); } catch { /* */ } return m; }).catch(e => {
    let done = false; try { done = sessionStorage.getItem('travelos:reloaded') === '1'; sessionStorage.setItem('travelos:reloaded', '1'); } catch { /* */ }
    if (!done) { location.reload(); return new Promise<never>(() => {}); }
    throw e;
  }));
}
const TripPage = lazyRetry(() => import('./pages/TripPage'));
const Places = lazyRetry(() => import('./pages/Places'));
const Explore = lazyRetry(() => import('./pages/Explore'));
const Settings = lazyRetry(() => import('./pages/Settings'));
const Mural = lazyRetry(() => import('./pages/Mural'));
const Visited = lazyRetry(() => import('./pages/Visited'));
const Memories = lazyRetry(() => import('./pages/Memories'));
const Flights = lazyRetry(() => import('./pages/Flights'));
const Spend = lazyRetry(() => import('./pages/Spend'));
import Goals from './pages/Goals';
const Guide = lazyRetry(() => import('./pages/Guide'));
const TripPdf = lazyRetry(() => import('./pages/trip/TripPdf'));

const ToastCtx = createContext<(m: string) => void>(() => {});
export const useToast = () => useContext(ToastCtx);

const NAV = [
  { to: '/', label: 'Início', icon: HomeIcon, end: true },
  { to: '/viagens', label: 'Viagens', icon: Luggage },
  { to: '/memorias', label: 'Memórias', icon: Images },
  { to: '/explorar', label: 'Explorar', icon: Compass },
  { to: '/passagens', label: 'Passagens', icon: Plane, more: true },
  { to: '/metas', label: 'Metas', icon: PiggyBank, more: true },
  { to: '/lugares', label: 'Meus lugares', icon: MapPinned, more: true },
  { to: '/mapa', label: 'Nosso mapa', icon: Globe2, more: true },
  { to: '/nos', label: 'Nosso diário', icon: BookHeart, more: true },
];
/** só no menu "Mais" do celular */
const EXTRA = [
  { to: '/gastei', label: 'Lançar gasto', icon: ReceiptText },
  { to: '/config', label: 'Ajustes', icon: Cog },
];

function MoreSheet({ onClose }: { onClose: () => void }) {
  return (
    <div className="more-wrap" onClick={onClose}>
      <div className="more-sheet" onClick={e => e.stopPropagation()} role="dialog" aria-label="Menu">
        <div className="row"><b>Menu</b><span className="sp" /><button className="icon-btn" onClick={onClose} aria-label="Fechar"><X size={18} /></button></div>
        <div className="more-grid">
          {[...NAV, ...EXTRA].map(n => <NavLink key={n.to} to={n.to} end={'end' in n ? Boolean(n.end) : undefined} onClick={onClose}><n.icon size={22} /><span>{n.label}</span></NavLink>)}
        </div>
      </div>
    </div>
  );
}

export function useTheme() {
  const db = useDB();
  const pref = db.settings.theme || 'auto';
  const [sys, setSys] = useState(() => matchMedia('(prefers-color-scheme: dark)').matches);
  useEffect(() => { const m = matchMedia('(prefers-color-scheme: dark)'); const f = () => setSys(m.matches); m.addEventListener('change', f); return () => m.removeEventListener('change', f); }, []);
  const dark = pref === 'dark' || (pref === 'auto' && sys);
  useEffect(() => { document.documentElement.dataset.theme = dark ? 'dark' : 'light'; document.querySelector('meta[name=theme-color]')?.setAttribute('content', dark ? '#16131f' : '#f6efe6'); }, [dark]);
  return dark;
}

function ThemeToggle() {
  const dark = useTheme();
  return <button className="icon-btn" aria-label={dark ? 'Mudar para o modo normal' : 'Mudar para o modo noturno'} title={dark ? 'Modo normal' : 'Modo noturno'}
    onClick={() => update(d => { d.settings.theme = dark ? 'light' : 'dark'; })}>{dark ? <Sun size={18} /> : <Moon size={18} />}</button>;
}

function useOnline() {
  const [on, setOn] = useState(() => navigator.onLine);
  useEffect(() => { const a = () => setOn(true), b = () => setOn(false); addEventListener('online', a); addEventListener('offline', b); return () => { removeEventListener('online', a); removeEventListener('offline', b); }; }, []);
  return on;
}

function Shell() {
  const online = useOnline();
  const db = useDB();
  const loc = useLocation();
  const td = today();
  // relógio: sempre a viagem em andamento ou a próxima
  const nextTrip = db.trips.find(t => t.start <= td && td <= t.end) || [...db.trips].filter(t => t.start > td).sort((a, b) => a.start.localeCompare(b.start))[0];
  useEffect(() => { window.scrollTo(0, 0); }, [loc.pathname]);
  const [more, setMore] = useState(false);
  const moreActive = [...NAV.filter(n => n.more), ...EXTRA].some(n => loc.pathname.startsWith(n.to));
  // guia público: página limpa, sem o menu do app
  if (loc.pathname.startsWith('/guia/')) return <main className="guide-page"><Suspense fallback={<div className="page-loading" />}><Routes><Route path="/guia/:gid" element={<Guide />} /></Routes></Suspense></main>;
  return (
    <AuthGate>
    <>
      <header className="topbar">
        <div className="topbar-in">
          <NavLink to="/" className="brand"><span className="brand-mark">✈</span><span className="brand-t brand-solo">{db.settings.spaceName || 'Nossas viagens'}</span></NavLink>
          <nav className="topnav">
            {NAV.map(n => <NavLink key={n.to} to={n.to} end={n.end} title={n.label}><n.icon size={16} /><span>{n.label}</span></NavLink>)}
          </nav>
          <span className="sp" />
          <Clock trip={nextTrip} />
          <SyncBadge />
          <ThemeToggle />
          <NavLink to="/config" className="icon-btn" aria-label="Configurações"><Cog size={18} /></NavLink>
        </div>
      </header>
      {!online && <div className="offline-bar" role="status"><WifiOff size={15} />Sem internet. Roteiro, reservas, documentos e fotos continuam aqui; mapas, fotos do Google, clima e câmbio voltam quando a conexão voltar.</div>}
      <main className="page">
        <SyncWarning />
        <Suspense fallback={<div className="page-loading" aria-label="Carregando" />}>
        <Routes>
          <Route path="/" element={<Home />} />
          <Route path="/viagens" element={<Trips />} />
          <Route path="/viagem/:id/pdf" element={<TripPdf />} />
          <Route path="/viagem/:id" element={<TripPage />} />
          <Route path="/viagem/:id/:tab" element={<TripPage />} />
          <Route path="/lugares" element={<Places />} />
          <Route path="/explorar" element={<Explore />} />
          <Route path="/config" element={<Settings />} />
          <Route path="/nos" element={<Mural />} />
          <Route path="/diario" element={<Mural />} />
          <Route path="/mapa" element={<Visited />} />
          <Route path="/memorias" element={<Memories />} />
          <Route path="/passagens" element={<Flights />} />
          <Route path="/gastei" element={<Spend />} />
          <Route path="/metas" element={<Goals />} />
          <Route path="*" element={<Home />} />
        </Routes>
        </Suspense>
      </main>
      <nav className="bottomnav">
        {NAV.filter(n => !n.more).map(n => <NavLink key={n.to} to={n.to} end={n.end}><n.icon size={21} /><span>{n.label}</span></NavLink>)}
        <button className={moreActive ? 'active' : ''} onClick={() => setMore(true)} aria-label="Mais opções do menu"><LayoutGrid size={21} /><span>Mais</span></button>
      </nav>
      {more && <MoreSheet onClose={() => setMore(false)} />}
      <WhoAmI />
    </>
    </AuthGate>
  );
}

export default function App() {
  const [msg, setMsg] = useState('');
  const toast = useCallback((m: string) => { setMsg(m); window.clearTimeout((toast as any).t); (toast as any).t = window.setTimeout(() => setMsg(''), 3200); }, []);
  const db = useDB();
  useEffect(() => { if (db.settings.mapsKey) ensureMaps().catch(() => {}); }, [db.settings.mapsKey]);
  useEffect(() => { fillMissingTz(); }, [Object.keys(db.customCities || {}).length]);
  return (
    <ToastCtx.Provider value={toast}>
      <HashRouter><Shell /></HashRouter>
      {msg && <div className="toast" role="status">{msg}</div>}
    </ToastCtx.Provider>
  );
}

// carrega a tela da viagem em segundo plano, para abrir na hora quando tocarem
if (typeof window !== 'undefined') { const pre = () => { import('./pages/TripPage'); }; ('requestIdleCallback' in window) ? (window as any).requestIdleCallback(pre, { timeout: 3000 }) : setTimeout(pre, 1500); }
