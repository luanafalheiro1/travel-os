// volta do link de login do e-mail: guarda o acesso e manda para Ajustes antes do roteador ler o endereço
if (/access_token=|error_description=/.test(location.hash)) {
  const q = new URLSearchParams(location.hash.slice(1))
  if (q.get('access_token')) sessionStorage.setItem('travelos:login', JSON.stringify({ access_token: q.get('access_token'), refresh_token: q.get('refresh_token') }))
  else sessionStorage.setItem('travelos:login-error', q.get('error_description') || 'erro')
  history.replaceState(null, '', location.pathname + location.search + '#/ajustes')
}
export {}
