import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

const BUILD = String(Date.now())

// base relativa para funcionar em luanafalheiro1.github.io/travel-os/
export default defineConfig({
  plugins: [react(), {
    name: 'versao',
    // version.json: o app aberto compara com a própria versão e se atualiza sozinho
    generateBundle() { this.emitFile({ type: 'asset', fileName: 'version.json', source: JSON.stringify({ v: BUILD }) }) },
  }],
  define: { __BUILD__: JSON.stringify(BUILD) },
  base: './',
  build: { chunkSizeWarningLimit: 900 },
})
