// Teste local, sem credenciais. PNG e PDFs são gerados na memória pelo próprio Chromium.
import { chromium } from 'playwright'
import { preview } from 'vite'
import { readFile } from 'node:fs/promises'
import assert from 'node:assert/strict'
const { scope: base } = JSON.parse(await readFile('dist/manifest.webmanifest', 'utf8'))
const server = await preview({ base, preview: { host: '127.0.0.1', port: 4592, strictPort: true } })
const app = 'http://127.0.0.1:4592' + base
const browser = await chromium.launch({ executablePath: process.env.CHROMIUM_BIN || undefined })
const ctx = await browser.newContext({ viewport: { width: 390, height: 844 } })
const p = await ctx.newPage()
const capture = async (name) => {
  if (process.env.SCREEN_DIR)
    await p.screenshot({ path: process.env.SCREEN_DIR + '/' + name + '.png' })
}
const errors = [],
  requests = []
ctx.on('request', (r) => {
  if ((!r.url().startsWith(app) && r.url().startsWith('http')) || r.method() !== 'GET')
    requests.push(r.method() + ':' + new URL(r.url()).origin)
})
p.on('pageerror', (e) => errors.push(e.message))
p.on('console', (m) => {
  if (m.type() === 'error') console.log(m.text().slice(0, 190))
})
p.setDefaultTimeout(10000)
const button = (name) => p.getByRole('button', { name, exact: true }).first()
const text = p.getByLabel('Texto extraído', { exact: true })
const submit = button('Incluir na prévia')
const check = p.locator('.reviewCheck input')
const overflow = async () =>
  assert.equal(
    await p.evaluate(
      () =>
        document.documentElement.scrollWidth > innerWidth + 1 ||
        Array.from(document.querySelectorAll('dialog[open]')).some(
          (el) => el.scrollWidth > el.clientWidth + 2,
        ),
    ),
    false,
  )
const load = async (label, files) => {
  const [chooser] = await Promise.all([p.waitForEvent('filechooser'), button(label).click()])
  await chooser.setFiles(files)
  await p.getByRole('dialog').waitFor()
}
const getText = async (buttonText = 'Transcrever página') => {
  await button(buttonText).click()
  await text.waitFor({ timeout: 45000 })
  assert.equal(await check.isChecked(), false)
  await overflow()
  return text.inputValue()
}
try {
  const fixture = await browser.newPage()
  const png = await fixture.evaluate(() => {
    const c = document.createElement('canvas')
    c.width = 1450
    c.height = 620
    const brush = c.getContext('2d')
    brush.fillStyle = 'white'
    brush.fillRect(0, 0, c.width, c.height)
    brush.fillStyle = 'black'
    brush.font = '50px Arial'
    const rows = [
      'Cabecalho ficticio',
      'Exames de teste',
      'Hemoglobina 13,2 g/dL',
      'Sodio 139 mmol/L',
      'Potassio 4,2 mmol/L',
    ]
    rows.forEach((line, i) => brush.fillText(line, 60, 80 + i * 115))
    return c.toDataURL()
  })
  const picture = {
    buffer: Buffer.from(png.split(',')[1], 'base64'),
    mimeType: 'image/png',
    name: 'quadro.png',
  }
  await fixture.setContent(
    '<style>p{font:22px Arial}</style><p>Nome: EXEMPLO FICTICIO</p><p>HemogIobina 12,3 g/dL</p><p style="page-break-before:always">Segunda folha de teste</p><p>Glicemia 95 mg/dL</p>',
  )
  const pdf = { buffer: await fixture.pdf(), name: 'digital.pdf', mimeType: 'application/pdf' }
  await fixture.setContent('<img src="' + png + '" width="710" />')
  const scan = { buffer: await fixture.pdf(), name: 'digitalizado.pdf', mimeType: 'application/pdf' }
  await fixture.close()
  await p.goto(app)
  await button('Explorar demonstração').waitFor()
  await capture('login')
  await p.evaluate(() => navigator.serviceWorker.ready)
  await ctx.setOffline(true)
  await p.reload()
  await button('Explorar demonstração').click()
  await button('Novo rascunho').click()
  await button('Consulta').click()
  await button('Anexar exames').click()
  await capture('menu')
  for (const width of [320, 390, 810, 1360, 390]) {
    await p.setViewportSize({ width, height: 844 })
    await overflow()
  }
  assert.equal(await p.locator('input[capture]').getAttribute('capture'), 'environment')
  await load('Fotografar', picture)
  await button('Transcrever página').waitFor()
  await capture('recorte')
  await p.locator('.fineCrop summary').click()
  await p.getByLabel('Superior', { exact: false }).fill('21')
  const read = await getText('Transcrever recorte')
  assert.match(read, /139/)
  assert.doesNotMatch(read, /cabecalho/i)
  console.log('OK • leitura offline da região selecionada com Tesseract.js')
  await capture('revisao')
  assert.equal(await submit.isEnabled(), false)
  await text.fill('Nome: EXEMPLO FICTÍCIO\nAmostra')
  assert.equal(await check.isEnabled(), false)
  await text.fill('Conferido 139 mmol/L')
  await check.check()
  await text.fill('Exame de teste 139 mmol/L')
  assert.equal(await submit.isEnabled(), false)
  await check.check()
  await submit.click()
  assert.match(await p.locator('.copyPreview').innerText(), /Exame de teste 139 mmol/)
  await p.setViewportSize({ width: 1300, height: 860 })
  await load('Imagem ou PDF', [pdf, scan])
  const d = await getText()
  assert.match(d, /12,3 g\/dL/)
  assert.doesNotMatch(d, /Glicemia/)
  await p.getByText('Texto extraído · PDF').waitFor()
  assert.doesNotMatch(d, /FICTICIO/)
  await capture('pdf')
  await button('Revisar com IA').click()
  await p.locator('.assistant .check input').check()
  await button('Aplicar revisão').click()
  assert.match(await text.inputValue(), /Hemoglobina 12,3/)
  assert.equal(await check.isChecked(), false)
  await check.check()
  await button('Incluir e avançar').click()
  await p.locator('select[aria-label="Página do PDF"]').waitFor()
  const d2 = await getText()
  assert.match(d2, /Glicemia 95/)
  await check.check()
  await button('Incluir e avançar').click()
  const d3 = await getText()
  await p.getByText('Texto extraído · OCR').waitFor()
  assert.match(d3, /139/)
  await check.check()
  await submit.click()
  await button('Voltar ao rascunho').click()
  await button('Revisar exames').click()
  await button('Anexar 4 exames').click()
  const all = await p.getByLabel('Exames anexados').inputValue()
  assert.match(all, /Exame de teste 139 mmol\/L[\s\S]*12,3 g\/dL[\s\S]*Glicemia 95[\s\S]*139/)
  await button('Anexar exames').click()
  await load('Imagem ou PDF', {
    buffer: Buffer.from('ficticio'),
    mimeType: 'application/pdf',
    name: 'invalido.pdf',
  })
  await p.getByRole('alert').waitFor()
  await button('Fechar').click()
  assert.deepEqual(requests, [])
  assert.deepEqual(errors, [])
  console.log(
    'OK • PDF de 2 páginas, PDF escaneado, múltiplos arquivos, bloqueio de identificadores, revisão e anexo offline',
  )
} catch (e) {
  console.error(
    await p
      .locator('dialog[open]')
      .innerText({ timeout: 500 })
      .catch(() => ''),
    errors,
    requests,
  )
  throw e
} finally {
  await browser.close()
  await server.close()
}
