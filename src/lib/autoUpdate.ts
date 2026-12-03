declare const __BUILD__: string;

/** O app do iPhone fica aberto em segundo plano por dias e não pega as versões novas.
    Ao voltar para ele (e a cada 10 min) confere se saiu versão nova e recarrega, sem atrapalhar quem está digitando. */
let checking = false;
async function check() {
  if (checking || document.visibilityState !== 'visible' || !navigator.onLine) return;
  checking = true;
  try {
    const r = await fetch('./version.json?t=' + Date.now(), { cache: 'no-store' });
    if (!r.ok) return;
    const { v } = await r.json();
    if (!v || v === __BUILD__) return;
    const typing = () => { const a = document.activeElement as HTMLElement | null; return !!a && (/INPUT|TEXTAREA|SELECT/.test(a.tagName) || a.isContentEditable); };
    const go = () => { try { sessionStorage.setItem('travelos:updated', v); } catch { /* */ } location.reload(); };
    if (!typing()) go(); else document.addEventListener('focusout', () => setTimeout(() => { if (!typing()) go(); }, 300), { once: true });
  } catch { /* sem conexão */ } finally { checking = false; }
}
export function startAutoUpdate() {
  if (location.protocol !== 'https:') return;
  document.addEventListener('visibilitychange', check);
  addEventListener('focus', check);
  setInterval(check, 10 * 60e3);
  setTimeout(check, 5000);
}
