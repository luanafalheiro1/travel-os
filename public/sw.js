// Modo sem internet: guarda o app, as fontes e as últimas cotações e previsões.
// Mapas e fotos do Google continuam precisando de conexão.
const C = 'travelos-v4';
const IMG = 'travelos-img-v1';
const SHELL = ['./', './index.html', './manifest.webmanifest', './icon.svg', './icon-192.png', './apple-touch-icon.png'];
const SWR = ['fonts.googleapis.com', 'fonts.gstatic.com', 'api.open-meteo.com', 'api.frankfurter.app', 'api.frankfurter.dev', 'open.er-api.com'];

self.addEventListener('install', e => { e.waitUntil(caches.open(C).then(c => c.addAll(SHELL)).catch(() => {})); self.skipWaiting(); });
self.addEventListener('activate', e => e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k !== C && k !== IMG).map(k => caches.delete(k)))).then(() => self.clients.claim())));

const put = (req, res) => { if (res && (res.ok || res.type === 'opaque')) { const copy = res.clone(); caches.open(C).then(c => c.put(req, copy)); } return res; };

self.addEventListener('fetch', e => {
  const req = e.request;
  if (req.method !== 'GET') return;
  const u = new URL(req.url);
  if (u.origin === location.origin) {
    // arquivos com hash no nome nunca mudam: cache primeiro
    if (u.pathname.includes('/assets/')) { e.respondWith(caches.match(req).then(r => r || fetch(req).then(res => put(req, res)))); return; }
    // páginas e o resto: rede primeiro, cache se estiver sem internet
    e.respondWith(fetch(req).then(res => put(req, res)).catch(() => caches.match(req).then(r => r || caches.match('./index.html') || caches.match('./'))));
    return;
  }
  // fotos do Google (capas e lugares): guardadas no aparelho, abrem na hora na próxima vez
  if (req.destination === 'image' && (u.hostname === 'places.googleapis.com' || u.hostname.endsWith('googleusercontent.com') || u.hostname === 'maps.googleapis.com')) {
    e.respondWith(caches.open(IMG).then(c => c.match(req).then(r => r || fetch(req).then(res => { if (res && (res.ok || res.type === 'opaque')) c.put(req, res.clone()); return res; }))));
    return;
  }
  if (u.hostname.startsWith('fonts.')) { e.respondWith(caches.match(req).then(r => r || fetch(req).then(res => put(req, res)))); return; }
  // clima e câmbio: rede primeiro, última resposta guardada se estiver sem internet
  if (SWR.includes(u.hostname)) e.respondWith(fetch(req).then(res => put(req, res)).catch(() => caches.match(req)));
});
