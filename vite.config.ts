import { defineConfig, loadEnv, type Plugin } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'
import { VitePWA } from 'vite-plugin-pwa'
import { readdirSync, readFileSync } from 'node:fs'
import { parseEnv } from 'node:util'

// Recursos da leitura local publicados junto do app, sem CDN nem envio de arquivos.
function readerAssets(base: string): Plugin {
  let build = false
  const files: Record<string, string> = {
    'worker.min.js': 'tesseract.js/dist/worker.min.js',
    'core-lstm.wasm.js': 'tesseract.js-core/tesseract-core-lstm.wasm.js',
    'por.traineddata.gz': '@tesseract.js-data/por/4.0.0_best_int/por.traineddata.gz',
    'pdf.worker.min.js': 'pdfjs-dist/legacy/build/pdf.worker.min.mjs',
    'LICENSE-tesseract.txt': 'tesseract.js/LICENSE.md',
    'LICENSE-core.txt': 'tesseract.js-core/LICENSE',
    'LICENSE-pdfjs.txt': 'pdfjs-dist/LICENSE',
    'LICENSE-wllama.txt': '@wllama/wllama/LICENCE',
    'LICENSE-hashes.txt': '@noble/hashes/LICENSE',
    'por.txt': '@tesseract.js-data/por/README.md',
  }
  for (const dir of ['wasm', 'standard_fonts']) {
    for (const file of readdirSync('node_modules/pdfjs-dist/' + dir)) {
      if (file.includes('quickjs')) continue
      files[dir + '/' + file] = 'pdfjs-dist/' + dir + '/' + file
    }
  }
  const data = (key: string) => readFileSync('node_modules/' + files[key])
  return {
    name: 'evolui-reader',
    apply: (_c, env) => env.mode !== 'standalone',
    configResolved(config) {
      build = config.command === 'build'
    },
    buildStart() {
      if (!build) return
      for (const key in files)
        this.emitFile({ type: 'asset', fileName: 'leitor/' + key, source: data(key) })
    },
    configureServer(server) {
      server.middlewares.use((req, res, next) => {
        const path = (req.url || '').split('?')[0]
        const prefix = base + 'leitor/'
        if (!path.startsWith(prefix) || !Object.hasOwn(files, path.slice(prefix.length)))
          return next()
        const key = path.slice(prefix.length)
        res.setHeader(
          'Content-Type',
          /\.m?js$/.test(key)
            ? 'text/javascript'
            : key.endsWith('.wasm')
              ? 'application/wasm'
              : 'application/octet-stream',
        )
        res.end(data(key))
      })
    },
  }
}
export default defineConfig(({ mode, command }) => {
  const demo = mode === 'standalone'
  const defaults = parseEnv(readFileSync('.env.example', 'utf8'))
  const env = loadEnv(mode, process.cwd(), 'VITE_')
  const url = env.VITE_SUPABASE_URL || defaults.VITE_SUPABASE_URL!
  const key = env.VITE_SUPABASE_PUBLISHABLE_KEY || defaults.VITE_SUPABASE_PUBLISHABLE_KEY!
  if (
    !demo &&
    (!/^https:\/\/[a-z0-9-]+\.supabase\.co$/.test(url) ||
      !/^sb_publishable_[a-zA-Z0-9_-]+$/.test(key))
  )
    throw Error('Use a URL do projeto e somente a chave pública sb_publishable_…')
  const repo = process.env.GITHUB_REPOSITORY?.split('/')[1]
  const base = demo
    ? './'
    : env.VITE_BASE_PATH || (repo && !repo.endsWith('.github.io') ? '/' + repo + '/' : '/')
  return {
    base,
    define: {
      'import.meta.env.VITE_SUPABASE_URL': JSON.stringify(demo ? '' : url),
      'import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY': JSON.stringify(demo ? '' : key),
    },
    plugins: [
      react(),
      readerAssets(base),
      tailwindcss(),
      !demo &&
        VitePWA({
          registerType: 'prompt',
          injectRegister: 'script',
          scope: base,
          includeAssets: ['logo.svg', 'apple-touch-icon.png'],
          manifest: {
            id: base,
            name: 'Evolui • Notas clínicas',
            short_name: 'Evolui',
            lang: 'pt-BR',
            description: 'Rascunhos temporários, modelos de atendimento e transcrição de exames.',
            start_url: base,
            scope: base,
            display: 'standalone',
            background_color: '#F8FAFC',
            theme_color: '#0369A1',
            icons: [
              { src: 'icon-192.png', sizes: '192x192', type: 'image/png' },
              { src: 'icon-512.png', sizes: '512x512', type: 'image/png' },
              { src: 'maskable-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
            ],
          },
          workbox: {
            cacheId: 'evolui-' + base.replaceAll('/', '-'),
            cleanupOutdatedCaches: true,
            globPatterns: ['**/*.{js,mjs,css,html,woff2,png,svg,webmanifest,wasm,gz,ttf,pfb}'],
            maximumFileSizeToCacheInBytes: 12 * 1024 * 1024,
            navigateFallback: base + 'index.html',
            navigateFallbackDenylist: [/\/auth\/v1\//, /\/rest\/v1\//],
            runtimeCaching: [],
          },
        }),
      command === 'build' &&
        !demo && {
          name: 'evolui-csp',
          transformIndexHtml(html: string) {
            const allowed = url + ' ' + url.replace('https:', 'wss:')
            return html.replace(
              '<head>',
              `<head>
    <meta http-equiv="Content-Security-Policy" content="default-src 'self'; connect-src 'self' ${allowed}; img-src 'self' data:; style-src 'self' 'unsafe-inline'; script-src 'self' 'wasm-unsafe-eval'; font-src 'self' blob: data:; base-uri 'none'; form-action 'self'; object-src 'none'; worker-src 'self' blob:">`,
            )
          },
        },
    ],
    build: {
      assetsInlineLimit: demo ? 1000000 : 4096,
      outDir: demo ? '.demo' : 'dist',
      chunkSizeWarningLimit: 650,
    },
  }
})
