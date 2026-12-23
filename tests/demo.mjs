import { build } from 'vite'
import { readFile, readdir, writeFile } from 'node:fs/promises'
await build({ mode: 'standalone' })
const assets = await readdir('.demo/assets')
const file = (extension) => readFile('.demo/assets/' + assets.find((x) => x.endsWith(extension)), 'utf8')
const css = await file('.css')
const js = await file('.js')
const logo = (await readFile('public/logo.svg')).toString('base64')
const html = (await readFile('.demo/index.html', 'utf8'))
  .replace(/<link rel="apple-touch-icon".*?>/, '')
  .replace('./logo.svg', 'data:image/svg+xml;base64,' + logo)
  .replace(/<script type="module".*?<\/script>/, '')
  .replace(/<link rel="stylesheet".*?>/, () => '<style>' + css + '</style>')
  .replace(
    '</body>',
    () => '<script type="module">' + js.replaceAll('</script', '<\\/script') + '</script></body>',
  )
  .replace('Evolui • Notas clínicas', 'Evolui • Demonstração local')
if (html.includes('sb_publishable_') || html.includes('.supabase.co/rest/'))
  throw new Error('Configuração inesperada na demonstração')
await writeFile('.demo/Evolui-Demo.html', html)
