import tailwindcss from '@tailwindcss/vite'
import react from '@vitejs/plugin-react'
import { resolve } from 'node:path'
import { defineConfig, type Plugin } from 'vite'

/** The engine asks for Node and better-sqlite3; in a browser it gets these instead. */
const instead = (): Plugin => ({ name: 'spensy-instead', enforce: 'pre', resolveId(id, from) {
  if (id.startsWith('node:')) return resolve('extension/node.ts')
  if (id === 'better-sqlite3') return resolve('extension/sqlite.ts')
  if (id === './backup.ts' && /[\\/]server[\\/]/.test(from ?? '')) return resolve('extension/backup.ts')
} })
export default defineConfig({
  root: 'extension',
  plugins: [instead(), react(), tailwindcss()],
  worker: { format: 'es', plugins: () => [instead()] },
  build: { target: 'chrome122', outDir: '../dist/extension', emptyOutDir: true, modulePreload: false, chunkSizeWarningLimit: 1500, rolldownOptions: { input: ['extension/index.html', 'extension/panel.html'] } }
})
