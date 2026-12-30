import { defineConfig } from 'vite'
import { fileURLToPath, URL } from 'node:url'
import react from '@vitejs/plugin-react'
import { visualEditingPlugin } from './scripts/visual-editing-plugin.mjs'
import { execFileSync } from 'node:child_process'

/* cwd-independent absolute output paths (the build must always land in
   the repo-root react/ dir regardless of where npm is invoked from) */
const repoReact = fileURLToPath(new URL('../../react', import.meta.url))
const publishDir = fileURLToPath(new URL('../../publish-openfund', import.meta.url))

export default defineConfig(({ mode }) => ({
  plugins: [visualEditingPlugin(), react(), {
    name: 'local-runtime-config',
    configureServer(server) {
      const serve = (_req: unknown, res: {setHeader: (key: string, value: string) => void; end: (value: string) => void}) => {
        const cmsUrl = process.env.VITE_DIRECTUS_URL || 'http://localhost:8055'
        res.setHeader('Content-Type', 'application/javascript')
        res.setHeader('Cache-Control', 'no-store')
        res.end(`window.__OPENFUND_RUNTIME_CONFIG__=${JSON.stringify({cmsUrl})};\n`)
      }
      server.middlewares.use('/runtime-config.js', serve)
      server.middlewares.use('/react/runtime-config.js', serve)
      server.middlewares.use('/react/react/runtime-config.js', serve)
    }
  }],
  define: { __OPENFUND_BUILD__: JSON.stringify({
    version: process.env.RELEASE_VERSION || 'development',
    commit: process.env.RELEASE_SOURCE_COMMIT || process.env.RENDER_GIT_COMMIT || execFileSync('git',['rev-parse','HEAD'],{encoding:'utf8'}).trim()
  }) },
  base: '/',
  /* the AGPL package stays out of the bundle; see src/wallet/platform.ts */
  resolve: { alias: { 'ua-parser-js': fileURLToPath(new URL('./src/wallet/platform.ts', import.meta.url)) } },
  build: {
    /* default target: repo-root 'react/' — the backend serves it at the site
       root (/) for clean history-routed URLs; `vite build --mode publish`
       targets publish-openfund/ */
    outDir: mode === 'publish' ? publishDir : repoReact,
    emptyOutDir: true,
    rollupOptions: {
      /* the app, and the live scene of the server-written error pages
         (apps/backend/errors.js loads it by its fixed, revalidated name) */
      input: {
        index: fileURLToPath(new URL('./index.html', import.meta.url)),
        'error-scene': fileURLToPath(new URL('./src/errorScene.ts', import.meta.url)),
      },
      output: {
        entryFileNames: chunk => chunk.name === 'error-scene' ? 'assets/error-scene.js' : 'assets/[name]-[hash].js',
      },
    },
  },
  server: { port: 5173 }
}))
