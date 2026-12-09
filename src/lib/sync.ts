import { useSyncExternalStore } from 'react';
import { createClient, type SupabaseClient, type Session } from '@supabase/supabase-js';
import { get as idbGet, set as idbSet } from 'idb-keyval';
import type { Goal, Deposit, DB, Eat, Expense, Message, Trip } from '../types';

/* Sincronização com o Supabase.
   O banco local continua sendo a fonte do app (funciona sem internet). Cada pedaço do banco
   (uma viagem, um gasto, um recado, uma foto...) vira uma linha em space_data. Quando algo muda
   aqui, só as linhas alteradas sobem; quando o outro celular muda algo, chega pelo realtime. */

export const SUPABASE_URL = 'https://qcwylxspvbrqugempzdj.supabase.co';
export const SUPABASE_KEY = 'sb_publishable_drHhbPSB6QfnmdJ460l7eA_uVI3Pc8E';
export const syncConfigured = () => !!(SUPABASE_URL && SUPABASE_KEY);

let sb: SupabaseClient | null = null;
export function supa() {
  if (!sb && syncConfigured()) sb = createClient(SUPABASE_URL, SUPABASE_KEY, { auth: { persistSession: true, autoRefreshToken: true, storageKey: 'travelos:auth', detectSessionInUrl: false, flowType: 'implicit' } });
  return sb;
}

export const spaceId = () => mem.space;

/* ---------- estado visível na tela de Ajustes ---------- */
export type SyncStatus = 'off' | 'signed-out' | 'connecting' | 'ok' | 'offline' | 'error';
interface SyncState { status: SyncStatus; email?: string; space?: string; last?: number; error?: string; pending: number }
let ui: SyncState = { status: syncConfigured() ? 'connecting' : 'off', pending: 0 };
const uiSubs = new Set<() => void>();
const setUI = (p: Partial<SyncState>) => { ui = { ...ui, ...p }; uiSubs.forEach(f => f()); };
export const useSync = () => useSyncExternalStore(cb => { uiSubs.add(cb); return () => uiSubs.delete(cb); }, () => ui);

/* ---------- banco em pedaços ---------- */
type Parts = Record<string, unknown>;
const LOCAL_ONLY = ['patches'] as const;

export function decompose(db: DB): Parts {
  const p: Parts = {};
  p['settings'] = db.settings;
  p['meta'] = { patches: db.patches || [], customCities: db.customCities || {} };
  db.trips.forEach(t => {
    // cada dia, hospedagem, trajeto e compra é um pedaço próprio: dois aparelhos mexendo em
    // partes diferentes da viagem ao mesmo tempo não apagam a mudança um do outro
    // (a viagem inteira continua indo junto por um tempo, para aparelhos com a versão antiga do app)
    const { finance, eats, ...rest } = t; const { days, stays, legs, purchases } = t;
    p['trip:' + t.id] = { ...(finance ? { ...rest, finance: { ...finance, expenses: [] } } : rest), split: 1 };
    days.forEach(d => { p[`day:${t.id}:${d.date}`] = d; });
    stays.forEach(x => { p[`stay:${t.id}:${x.id}`] = x; });
    legs.forEach(x => { p[`leg:${t.id}:${x.id}`] = x; });
    (purchases || []).forEach(x => { p[`pur:${t.id}:${x.id}`] = x; });
    finance?.expenses.forEach(e => { p[`exp:${t.id}:${e.id}`] = e; });
    eats?.forEach(e => { p[`eat:${t.id}:${e.id}`] = e; });
  });
  db.places.forEach(x => { p['place:' + x.id] = x; });
  db.photos.forEach(x => { p['photo:' + x.id] = x; });
  (db.docs || []).forEach(x => { p['doc:' + x.id] = x; });
  (db.board || []).forEach(x => { p['msg:' + x.id] = x; });
  (db.notes || []).forEach(x => { p['note:' + x.id] = x; });
  (db.wishes || []).forEach(x => { p['wish:' + x.id] = x; });
  (db.flights || []).forEach(x => { p['flight:' + x.id] = x; });
  (db.visited || []).forEach(x => { p['visit:' + x.id] = x; });
  (db.goals || []).forEach(g => { const { deposits, ...rest } = g; p['goal:' + g.id] = rest; deposits.forEach(d => { p[`dep:${g.id}:${d.id}`] = d; }); });
  return p;
}

/** Junta os ajustes sem deixar um aparelho sem chave apagar a chave do outro. */
function mergeSettings(local: DB['settings'], remote: Partial<DB['settings']>): DB['settings'] {
  const m = { ...local, ...remote } as DB['settings'];
  for (const k of ['mapsKey', 'mapId', 'flightKey', 'homeTz', 'homeCity', 'spaceName'] as const) if (!remote[k] && local[k]) (m as any)[k] = local[k];
  m.emails = { ...(local.emails || {}), ...(remote.emails || {}) };
  return m;
}

export function compose(parts: Parts, base: DB): DB {
  const of = <T,>(prefix: string) => Object.entries(parts).filter(([k]) => k.startsWith(prefix)).map(([, v]) => v as T);
  const meta = (parts['meta'] || {}) as { patches?: string[]; customCities?: DB['customCities'] };
  const trips = of<Trip>('trip:').map(t => {
    const exps = Object.entries(parts).filter(([k]) => k.startsWith(`exp:${t.id}:`)).map(([, v]) => v as Expense);
    const eats = Object.entries(parts).filter(([k]) => k.startsWith(`eat:${t.id}:`)).map(([, v]) => v as Eat);
    const sub = <T,>(k: string) => Object.entries(parts).filter(([key]) => key.startsWith(`${k}:${t.id}:`)).map(([, v]) => v as T);
    const { split, ...tt } = t as Trip & { split?: number };
    const hasSplit = split && Object.keys(parts).some(k => k.startsWith(`day:${t.id}:`));
    const base0: Trip = hasSplit ? { ...tt, days: sub<Trip['days'][number]>('day').sort((a, b) => a.date.localeCompare(b.date)), stays: sub<Trip['stays'][number]>('stay').sort((a, b) => a.checkin.localeCompare(b.checkin)), legs: sub<Trip['legs'][number]>('leg').sort((a, b) => (a.date + (a.dep || '')).localeCompare(b.date + (b.dep || ''))), purchases: sub<NonNullable<Trip['purchases']>[number]>('pur') } : tt as Trip;
    const t2 = eats.length ? { ...base0, eats } : base0;
    return t.finance || exps.length ? { ...t2, finance: { ...(t.finance || { fx: [] }), expenses: exps } } : t2;
  });
  const goals = of<Goal>('goal:').map(g => ({ ...g, deposits: Object.entries(parts).filter(([k]) => k.startsWith(`dep:${g.id}:`)).map(([, v]) => v as Deposit).sort((a, b) => a.date.localeCompare(b.date)) }));
  const order = (a: { start: string }, b: { start: string }) => a.start.localeCompare(b.start);
  return {
    ...base,
    settings: mergeSettings(base.settings, (parts['settings'] || {}) as Partial<DB['settings']>),
    patches: [...new Set([...(base.patches || []), ...(meta.patches || [])])],
    customCities: { ...(base.customCities || {}), ...(meta.customCities || {}) },
    trips: trips.sort(order),
    places: of('place:'), photos: of('photo:'), docs: of('doc:'), board: of('msg:'), notes: of('note:'), wishes: of('wish:'), flights: of('flight:'), visited: of('visit:'), goals: goals.sort((a, b) => a.ts - b.ts),
  } as DB;
}
void LOCAL_ONLY;

/* hash simples para saber se um pedaço mudou */
function h(v: unknown) { const s = JSON.stringify(v); let x = 5381; for (let i = 0; i < s.length; i++) x = ((x << 5) + x + s.charCodeAt(i)) | 0; return x.toString(36) + s.length; }

/* ---------- memória da sincronização neste aparelho ---------- */
const MKEY = 'travelos:sync:v1';
interface Mem { space?: string; hashes: Record<string, string>; cursor?: string }
let mem: Mem = (() => { try { return JSON.parse(localStorage.getItem(MKEY) || '') as Mem; } catch { return { hashes: {} }; } })();
const saveMem = () => { try { localStorage.setItem(MKEY, JSON.stringify(mem)); } catch { /* cheio */ } };

/* ---------- ligação com o store ---------- */
interface StoreApi { get: () => DB; set: (db: DB) => void; subscribe: (fn: () => void) => () => void }
let store: StoreApi | null = null;
let applyingRemote = false;
let pushTimer: number | undefined;
let channel: ReturnType<SupabaseClient['channel']> | null = null;

export async function initSync(api: StoreApi) {
  store = api;
  const c = supa(); if (!c) return;
  api.subscribe(() => { if (!applyingRemote) schedulePush(); });
  c.auth.onAuthStateChange((_e, s) => { if (s) start(s); else { setUI({ status: 'signed-out', email: undefined }); channel?.unsubscribe(); channel = null; } });
  const back = sessionStorage.getItem('travelos:login');
  if (back) { sessionStorage.removeItem('travelos:login'); try {
    const { error } = await c.auth.setSession(JSON.parse(back));
    if (error) throw error;
    sessionStorage.setItem('travelos:just-login', '1');
  } catch (e) { sessionStorage.removeItem('travelos:just-login'); sessionStorage.setItem('travelos:login-error', 'o login do Google não foi concluído: ' + ((e as Error).message || 'tente de novo')); } }
  const { data } = await c.auth.getSession();
  if (data.session) start(data.session); else setUI({ status: 'signed-out' });
  addEventListener('online', () => { if (mem.space) { pull(); schedulePush(0); } });
  // ao voltar para o app: busca o que mudou e reconecta o tempo real (o iPhone corta a conexão em segundo plano)
  document.addEventListener('visibilitychange', () => {
    if (!mem.space) return;
    if (document.visibilityState === 'visible') { pull(); if (!channel || (channel as any).state !== 'joined') subscribe(mem.space); }
    else { clearTimeout(pushTimer); push(); } // ao sair do app, envia na hora o que ficou pendente
  });
  addEventListener('pagehide', () => { if (mem.space) { clearTimeout(pushTimer); push(); } });
  // garantia: confere a nuvem a cada 20 s enquanto o app está aberto, mesmo se o tempo real cair
  setInterval(() => { if (mem.space && document.visibilityState === 'visible') pull(); }, 20000);
}

let started = '';
async function start(s: Session) {
  if (started === s.user.id) return; started = s.user.id;
  const c = supa()!;
  setUI({ status: 'connecting', email: s.user.email });
  try {
    await c.rpc('accept_invites');
    const { data: spaces, error } = await c.from('space_members').select('space_id').eq('user_id', s.user.id);
    if (error) throw error;
    let space = mem.space && spaces?.some(x => x.space_id === mem.space) ? mem.space : spaces?.[0]?.space_id;
    if (!space) {
      // primeiro aparelho: cria o espaço e sobe tudo o que está aqui
      const { data: id, error: e2 } = await c.rpc('create_space', { space_name: store!.get().settings.spaceName || 'Nossas viagens' });
      if (e2) throw e2;
      space = id as string;
      mem = { space, hashes: {} }; saveMem();
      await pushAll();
    } else if (mem.space !== space) {
      // aparelho novo num espaço que já existe: guarda uma cópia do que havia aqui e adota a nuvem
      try { localStorage.setItem('travelos:backup:' + Date.now(), JSON.stringify(store!.get())); } catch { /* cheio */ }
      mem = { space, hashes: {} }; saveMem();
      await pull(true);
    } else await pull();
    rescueLocal(s.user.email);
    subscribe(space);
    setUI({ status: navigator.onLine ? 'ok' : 'offline', space, last: Date.now() });
    schedulePush(500);
  } catch (e) {
    started = '';
    const m = (e as Error).message || '';
    // sessão velha ou revogada guardada no aparelho: limpa e volta para a tela de entrada
    // (só desconecta se nem renovar o login funcionar; "JWT expired" ao acordar o aparelho se resolve renovando)
    if (navigator.onLine && /jwt|token|session|refresh|not authenticated|401/i.test(m)) {
      const r = await c.auth.refreshSession().catch(() => null);
      if (r?.data.session) { start(r.data.session); return; }
      if (r && r.error && /refresh|session|token/i.test(r.error.message)) { await c.auth.signOut({ scope: 'local' }).catch(() => {}); setUI({ status: 'signed-out', email: undefined }); return; }
    }
    setUI({ status: 'error', error: m });
  }
}

/** O que foi escrito neste aparelho antes de ele entrar na conta (recados, anotações, desejos, metas e
    fotos) ficava só na cópia de segurança. Junta de volta, sem repetir, e sobe para o outro ver. */
const RESCUED = 'travelos:rescued';
function rescueLocal(email?: string) {
  if (!store) return;
  let done: string[] = []; try { done = JSON.parse(localStorage.getItem(RESCUED) || '[]'); } catch { /* */ }
  const keys = Object.keys(localStorage).filter(k => k.startsWith('travelos:backup:') && !done.includes(k));
  if (!keys.length) return;
  const who = email ? (store.get().settings.emails?.[email] || store.get().settings.emails?.[email.toLowerCase()]) : undefined;
  const cur = store.get();
  const has = (arr: { id: string }[] | undefined, id: string) => (arr || []).some(x => x.id === id);
  const add = { board: [] as Message[], notes: [] as DB['notes'], wishes: [] as NonNullable<DB['wishes']>, goals: [] as Goal[], photos: [] as DB['photos'] };
  for (const k of keys) {
    try {
      const b = JSON.parse(localStorage.getItem(k) || '{}') as Partial<DB>;
      // neste aparelho só escreve quem é dono da conta dele
      (b.board || []).forEach(m => { if (!has(cur.board, m.id) && !has(add.board, m.id)) add.board.push(who ? { ...m, author: who } : m); });
      (b.notes || []).forEach(n => { if (!has(cur.notes, n.id) && !has(add.notes, n.id)) add.notes!.push(n); });
      (b.wishes || []).forEach(w => { if (!has(cur.wishes, w.id) && !has(add.wishes, w.id)) add.wishes.push(w); });
      (b.goals || []).forEach(g => { if (!has(cur.goals, g.id) && !has(add.goals, g.id)) add.goals.push(g); });
      (b.photos || []).forEach(ph => { if (!has(cur.photos, ph.id) && !has(add.photos, ph.id)) add.photos.push(ph); });
    } catch { /* cópia estragada: ignora */ }
  }
  try { localStorage.setItem(RESCUED, JSON.stringify([...done, ...keys])); } catch { /* */ }
  if (!add.board.length && !add.notes!.length && !add.wishes.length && !add.goals.length && !add.photos.length) return;
  store.set({ ...cur, board: [...(cur.board || []), ...add.board], notes: [...(cur.notes || []), ...(add.notes || [])], wishes: [...(cur.wishes || []), ...add.wishes], goals: [...(cur.goals || []), ...add.goals], photos: [...cur.photos, ...add.photos] });
  schedulePush(200);
}

function subscribe(space: string) {
  const c = supa()!;
  channel?.unsubscribe();
  channel = c.channel('space:' + space)
    .on('postgres_changes', { event: '*', schema: 'public', table: 'space_data', filter: `space_id=eq.${space}` }, () => { pull(); })
    .subscribe();
}

/** Busca o que mudou na nuvem desde a última vez e aplica aqui. */
let pulling = false, pullAgain = false;
let localKeys: Set<string> | null = null;
async function pull(full = false) {
  const c = supa(); if (!c || !mem.space || !store) return;
  if (pulling) { pullAgain = true; return; }
  pulling = true;
  try {
    let q = c.from('space_data').select('key,value,deleted,updated_at').eq('space_id', mem.space).order('updated_at', { ascending: true }).limit(5000);
    if (!full && mem.cursor) q = q.gt('updated_at', mem.cursor);
    const { data, error } = await q;
    if (error) throw error;
    if (data && data.length) {
      const parts = full ? {} as Parts : decompose(store.get());
      for (const r of data) {
        if (r.deleted) { delete parts[r.key]; delete mem.hashes[r.key]; }
        else { parts[r.key] = r.value; mem.hashes[r.key] = h(r.value); }
        mem.cursor = r.updated_at;
      }
      saveMem();
      applyingRemote = true;
      store.set(compose(parts, store.get()));
      applyingRemote = false;
    }
    localKeys = new Set([...(localKeys || []), ...Object.keys(decompose(store.get()))]);
    setUI({ status: 'ok', last: Date.now() });
  } catch (e) { setUI({ status: navigator.onLine ? 'error' : 'offline', error: (e as Error).message }); }
  pulling = false;
  if (pullAgain) { pullAgain = false; pull(); }
}

function schedulePush(ms = 600) { clearTimeout(pushTimer); pushTimer = window.setTimeout(push, ms); }

async function pushAll() { mem.hashes = {}; await push(); }

/** Sobe só os pedaços que mudaram desde a última sincronização. */
async function push() {
  const c = supa(); if (!c || !mem.space || !store) return;
  const parts = decompose(store.get());
  // só apaga na nuvem o que este aparelho tinha e removeu de verdade (um aparelho ou aba
  // desatualizado não pode apagar o que nunca recebeu)
  const prev = localKeys; localKeys = new Set(Object.keys(parts));
  const rows: { space_id: string; key: string; value: unknown; deleted: boolean; updated_at: string }[] = [];
  const now = new Date().toISOString();
  for (const [k, v] of Object.entries(parts)) { const hv = h(v); if (mem.hashes[k] !== hv) rows.push({ space_id: mem.space, key: k, value: v, deleted: false, updated_at: now }); }
  if (prev) for (const k of prev) if (!(k in parts) && k in mem.hashes) rows.push({ space_id: mem.space, key: k, value: null, deleted: true, updated_at: now });
  setUI({ pending: rows.length });
  if (!rows.length) return;
  if (!navigator.onLine) { setUI({ status: 'offline' }); return; }
  try {
    for (let i = 0; i < rows.length; i += 200) {
      const chunk = rows.slice(i, i + 200);
      const { error } = await c.from('space_data').upsert(chunk, { onConflict: 'space_id,key' });
      if (error) throw error;
      chunk.forEach(r => { if (r.deleted) delete mem.hashes[r.key]; else mem.hashes[r.key] = h(r.value); });
      saveMem();
    }
    setUI({ status: 'ok', pending: 0, last: Date.now() });
    uploadFiles();
  } catch (e) { setUI({ status: 'error', error: (e as Error).message }); schedulePush(15000); }
}

/* ---------- fotos e documentos (Supabase Storage) ---------- */
const UP = 'travelos:sync:files';
let uploading = false;
/** Sobe para a nuvem as fotos e documentos que ainda só existem neste aparelho. */
async function uploadFiles() {
  const c = supa(); if (!c || !mem.space || !store || uploading) return;
  uploading = true;
  let done: string[] = []; try { done = JSON.parse(localStorage.getItem(UP) || '[]'); } catch { /* */ }
  const db = store.get();
  const want = [...db.photos.map(p => 'photo:' + p.id), ...(db.docs || []).map(d => 'doc:' + d.id)].filter(k => !done.includes(k));
  for (const k of want) {
    const blob = await idbGet<Blob>(k); if (!blob) continue;
    const { error } = await c.storage.from('files').upload(`${mem.space}/${k.replace(':', '/')}`, blob, { upsert: true, contentType: blob.type || undefined });
    if (!error || /exists/i.test(error.message)) { done.push(k); try { localStorage.setItem(UP, JSON.stringify(done)); } catch { /* */ } }
  }
  uploading = false;
}

/** Baixa da nuvem uma foto ou documento que foi enviado pelo outro aparelho. */
export async function fetchFile(kind: 'photo' | 'doc', id: string): Promise<Blob | null> {
  const c = supa(); if (!c || !mem.space) return null;
  const { data, error } = await c.storage.from('files').download(`${mem.space}/${kind}/${id}`);
  if (error || !data) return null;
  await idbSet(`${kind}:${id}`, data);
  try { const d: string[] = JSON.parse(localStorage.getItem(UP) || '[]'); d.push(`${kind}:${id}`); localStorage.setItem(UP, JSON.stringify(d)); } catch { /* */ }
  return data;
}

export async function removeFile(kind: 'photo' | 'doc', id: string) {
  const c = supa(); if (!c || !mem.space) return;
  await c.storage.from('files').remove([`${mem.space}/${kind}/${id}`]);
}

/* ---------- entrar, convidar, sair ---------- */
export const APP_URL = 'https://luanafalheiro1.github.io/travel-os/';
/** Senha da conta (criada depois de entrar com o Google). É o jeito de entrar no app da tela de início do iPhone,
    que não recebe o login do Google feito no Safari. */
export async function setPassword(pw: string) {
  const c = supa(); if (!c) throw new Error('Sincronização não configurada.');
  if (pw.length < 6) throw new Error('A senha precisa ter pelo menos 6 caracteres.');
  // garante a sessão antes (o Safari pode ter perdido o login no meio do caminho)
  let { data } = await c.auth.getSession();
  if (!data.session) { const r = await c.auth.refreshSession(); data = { session: r.data.session } as typeof data; }
  if (!data.session) throw new Error('SEM_SESSAO');
  const { error } = await c.auth.updateUser({ password: pw });
  if (error && /session/i.test(error.message)) throw new Error('SEM_SESSAO');
  if (error) throw new Error(/same|different/i.test(error.message) ? 'Essa já é a sua senha. Pode usar no app.' : 'Não consegui salvar a senha: ' + error.message);
}
export async function signInPassword(email: string, pw: string) {
  const c = supa(); if (!c) throw new Error('Sincronização não configurada.');
  const { error } = await c.auth.signInWithPassword({ email: email.trim().toLowerCase(), password: pw });
  if (error) throw new Error(/invalid/i.test(error.message) ? 'E-mail ou senha errados. A senha é criada no Safari, depois de entrar com o Google.' : error.message);
}
export async function signInGoogle() {
  const c = supa(); if (!c) throw new Error('Sincronização não configurada.');
  const { error } = await c.auth.signInWithOAuth({ provider: 'google', options: { redirectTo: APP_URL, queryParams: { prompt: 'select_account' } } });
  if (error) throw error;
}
export const currentEmail = () => ui.email;
export async function sendCode(email: string) {
  const c = supa(); if (!c) throw new Error('Sincronização não configurada.');
  const { error } = await c.auth.signInWithOtp({ email: email.trim().toLowerCase(), options: { shouldCreateUser: true, emailRedirectTo: APP_URL } });
  if (error) throw error;
}
/** Aceita o código de 6 dígitos ou o link do e-mail colado (útil no app instalado no iPhone, que não abre links). */
export async function verifyCode(email: string, input: string) {
  const c = supa(); if (!c) throw new Error('Sincronização não configurada.');
  const v = input.trim();
  if (/^\d{6,8}$/.test(v)) {
    const { error } = await c.auth.verifyOtp({ email: email.trim().toLowerCase(), token: v, type: 'email' });
    if (error) throw error; return;
  }
  let u: URL; try { u = new URL(v); } catch { throw new Error('Cole o link inteiro do e-mail ou o código.'); }
  const token = u.searchParams.get('token') || u.searchParams.get('token_hash');
  const type = (u.searchParams.get('type') || 'magiclink') as 'magiclink' | 'signup' | 'email';
  if (!token) throw new Error('Esse link não tem o código de acesso. Copie o link do botão do e-mail.');
  const { error } = await c.auth.verifyOtp({ token_hash: token, type });
  if (error) throw error;
}
/* ---------- levar o login do Safari para o app da tela inicial (iPhone) ----------
   No iPhone, o app instalado na tela de início guarda os dados separados do Safari. O login
   do Google abre no Safari, então o app instalado não fica conectado. Aqui o Safari gera um
   código de uso único e o app instalado entra com ele. */
export const isStandalone = () => matchMedia('(display-mode: standalone)').matches || (navigator as any).standalone === true;
export const isIOS = () => /iPhone|iPad|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
export async function handoffCode(): Promise<string> {
  const c = supa(); if (!c) throw new Error('Sincronização não configurada.');
  const { data } = await c.auth.getSession();
  if (!data.session) throw new Error('Entre primeiro.');
  // leva a sessão inteira (vale 1 hora sem precisar renovar). Não usa "sair" do servidor:
  // isso invalidava o código. Este navegador só esquece a sessão e recarrega.
  const code = 'PM-' + btoa(JSON.stringify({ a: data.session.access_token, r: data.session.refresh_token }));
  try { await c.auth.stopAutoRefresh(); } catch { /* */ }
  try { localStorage.removeItem('travelos:auth'); sessionStorage.setItem('travelos:handoff', code); sessionStorage.removeItem('travelos:just-login'); } catch { /* */ }
  return code;
}
export async function useHandoff(input: string) {
  const c = supa(); if (!c) throw new Error('Sincronização não configurada.');
  const raw = input.replace(/\s+/g, '');
  if (raw.startsWith('PM-')) {
    let tok: { a: string; r: string };
    try { tok = JSON.parse(atob(raw.slice(3))); } catch { throw new Error('Código incompleto. Copie de novo no Safari.'); }
    const { error } = await c.auth.setSession({ access_token: tok.a, refresh_token: tok.r });
    if (error) throw new Error('Esse código venceu (vale cerca de 1 hora). Entre de novo pelo Google no Safari e gere outro.');
    return;
  }
  const rt = raw.replace(/^TOS-/, '');
  if (rt.length < 8) throw new Error('Código incompleto. Copie de novo no Safari.');
  const { error } = await c.auth.refreshSession({ refresh_token: rt });
  if (error) throw new Error('Esse código é da versão antiga e não vale mais. Entre de novo pelo Google no Safari e gere outro.');
}
export const justLoggedIn = () => sessionStorage.getItem('travelos:just-login') === '1';

export function loginError() { const e = sessionStorage.getItem('travelos:login-error'); sessionStorage.removeItem('travelos:login-error'); return e; }
export async function invite(email: string) {
  const c = supa(); if (!c || !mem.space) throw new Error('Entre primeiro.');
  const { error } = await c.from('space_invites').upsert({ space_id: mem.space, email: email.trim().toLowerCase() });
  if (error) throw error;
}
export async function members(): Promise<{ email: string; pending?: boolean }[]> {
  const c = supa(); if (!c || !mem.space) return [];
  const [m, i] = await Promise.all([c.from('space_members').select('email').eq('space_id', mem.space), c.from('space_invites').select('email').eq('space_id', mem.space)]);
  return [...(m.data || []).map(x => ({ email: x.email as string })), ...(i.data || []).map(x => ({ email: x.email as string, pending: true }))];
}
export async function signOut() { try { sessionStorage.removeItem('travelos:skip-login'); } catch { /* */ } await supa()?.auth.signOut({ scope: 'local' }); started = ''; location.reload(); }
export const syncNow = () => { pull(); schedulePush(0); };
