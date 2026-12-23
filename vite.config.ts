import { defineConfig, loadEnv } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'
import { VitePWA } from 'vite-plugin-pwa'
import { readFileSync } from 'node:fs'
import { parseEnv } from 'node:util'

export default defineConfig(({ mode, command }) => {
  const demo = mode === 'standalone'
  const defaults = parseEnv(readFileSync('.env.example', 'utf8'))
  const env = loadEnv(mode, process.cwd(), 'VITE_')
  const url = env.VITE_SUPABASE_URL || defaults.VITE_SUPABASE_URL!
  const key = env.VITE_SUPABASE_PUBLISHABLE_KEY || defaults.VITE_SUPABASE_PUBLISHABLE_KEY!
  if (
    !demo &&
    (!/^https:\/\/[a-z0-9-]+\.supabase\.co$/.test(url) || !/^sb_publishable_[a-zA-Z0-9_-]+$/.test(key))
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
            globPatterns: ['**/*.{js,css,html,woff2,png,svg,webmanifest}'],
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
    <meta http-equiv="Content-Security-Policy" content="default-src 'self'; connect-src 'self' ${allowed}; img-src 'self' data:; style-src 'self' 'unsafe-inline'; script-src 'self'; font-src 'self'; base-uri 'none'; form-action 'self'; object-src 'none'; worker-src 'self'">`,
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
