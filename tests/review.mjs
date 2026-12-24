// Offline, synthetic content only. Set EVOLUI_QWEN_FILE to the verified official
// GGUF to exercise real inference. Normal CI never downloads model weights.
import { chromium } from 'playwright'
import { preview } from 'vite'
import { readFile } from 'node:fs/promises'
import assert from 'node:assert/strict'

const { scope: base } = JSON.parse(await readFile('dist/manifest.webmanifest', 'utf8'))
const server = await preview({ base, preview: { host: '127.0.0.1', port: 4628, strictPort: true } })
const app = 'http://127.0.0.1:4628' + base
const browser = await chromium.launch({ executablePath: process.env.CHROMIUM_BIN || undefined })
const ctx = await browser.newContext({ viewport: { width: 390, height: 844 } })
const p = await ctx.newPage()
p.setDefaultTimeout(5000)
const errors = [],
  requests = []
ctx.on('request', (r) => {
  if ((!r.url().startsWith(app) && r.url().startsWith('http')) || r.method() !== 'GET')
    requests.push(r.method() + ':' + new URL(r.url()).origin)
})
p.on('pageerror', (e) => errors.push(e.message))
p.on('console', (m) => {
  if (m.type() === 'error') errors.push(m.text().slice(0, 120))
})
const capture = async (tag) => {
  if (process.env.SCREEN_DIR)
    await p.screenshot({ path: process.env.SCREEN_DIR + '/' + tag + '.png' })
}
const button = (name) => p.getByRole('button', { name, exact: true }).first()
const label = (name) => p.getByLabel(name, { exact: true }).first()
const source = label('Texto para revisar'),
  result = label('Sugestão local'),
  approve = p.locator('.assistant .check input')
const widths = async (tag) => {
  for (const width of [320, 390, 768, 1230, 390]) {
    await p.setViewportSize({ width, height: 844 })
    const bad = await p.evaluate(() =>
      [document.documentElement, ...document.querySelectorAll('.toolbar,.assistant,dialog[open]')]
        .filter((el) => el.scrollWidth > el.clientWidth + 2)
        .map((el) => [el.className, el.clientWidth, el.scrollWidth]),
    )
    assert.deepEqual(bad, [], tag + ' ' + width + ': ' + JSON.stringify(bad))
    if ([320, 390, 1230].includes(width)) await capture(tag + width)
  }
}
try {
  await p.goto(app)
  await p.evaluate(() => navigator.serviceWorker.ready)
  await ctx.setOffline(true)
  await p.reload()
  await button('Explorar demonstração').click()
  await button('Novo rascunho').click()
  await widths('note')
  const draft = label('Texto do rascunho')
  await draft.fill('Nome: EXEMPLO FICTÍCIO\npcte refere dor de cabeca ha 2 dias. nega vomitos')
  await source.waitFor()
  assert.equal(await draft.inputValue(), '')
  assert.doesNotMatch(await source.inputValue(), /FICTÍCIO/)
  assert.equal(await result.inputValue(), 'Paciente refere cefaleia há 2 dias. Nega vômitos.')
  assert.equal(await button('Aplicar revisão').isDisabled(), true)
  await approve.check()
  await button('Aplicar revisão').click()
  assert.equal(await draft.inputValue(), 'Paciente refere cefaleia há 2 dias. Nega vômitos.')
  await button('Novo rascunho').click()
  await button('Consulta').click()
  await label('Queixa principal e duração').fill('exemplo livre')
  const hda = label('História da doença atual')
  await hda.fill('pcte refere falta de ar ha 4 dias. nega febre')
  await button('Revisar com IA').click()
  await p.locator('.assistant > label select').selectOption({ label: 'História da doença atual' })
  assert.match(await result.inputValue(), /dispneia há 4 dias/)
  await widths('guided-ai')
  await approve.check()
  await button('Aplicar revisão').click()
  assert.match(await hda.inputValue(), /dispneia há 4 dias/)
  assert.equal(await label('Queixa principal e duração').inputValue(), 'exemplo livre')
  await button('Anexar exames').click()
  await widths('exam-ai')
  await button('Colar e revisar').click()
  await source.fill('CPF: 000.000.000-00\nHemogIobina 13,3 g/dL | K 4,O mmol/L')
  assert.equal(await approve.isEnabled(), false)
  await source.fill('HemogIobina 13,3 g/dL | K 4,0 mmol/L | Hemmooglobina 11,2 g/dL')
  await p.getByText('Meu dicionário de OCR', { exact: false }).first().click()
  await label('Grafia do OCR').fill('Hemmooglobina')
  await button('Salvar grafia').click()
  assert.equal(
    await result.inputValue(),
    'Hemoglobina 13,3 g/dL | K 4,0 mmol/L | Hemoglobina 11,2 g/dL',
  )
  await p.locator('.assistantTool summary').first().click()
  await widths('compare')
  await approve.check()
  await button('Incluir na prévia').click()
  await button('Anexar ao rascunho').click()
  assert.match(await label('Exames anexados').inputValue(), /Hemoglobina 11,2 g\/dL/)
  await button('Revisar com IA').click()
  await p.locator('.assistant > label select').selectOption({ label: 'História da doença atual' })
  await p.locator('.assistantTool summary').last().click()
  const file = label('Selecionar modelo Qwen3')
  await file.setInputFiles({
    name: 'errado.gguf',
    buffer: Buffer.from('sem modelo'),
    mimeType: 'application/octet-stream',
  })
  await p.getByText(/Arquivo incorreto/).waitFor()
  await capture('qwen-settings')
  console.log(
    'OK • bloqueio antes de salvar, revisão guiada, dicionário, valores ambíguos, telas de 320 a 1230 px e recusa de arquivo inválido',
  )
  if (process.env.EVOLUI_QWEN_FILE) {
    await source.fill('paciente com historia de tosse. nega febre')
    await file.setInputFiles(process.env.EVOLUI_QWEN_FILE)
    await p
      .getByText(/Sugestão do Qwen3|O Qwen3 não sugeriu|resposta foi descartada|não concluiu/)
      .last()
      .waitFor({ timeout: 130000 })
    await capture('qwen-complete')
    console.log(
      'Qwen3',
      await p.locator('.assistant [role=status]').last().innerText(),
      await result.inputValue(),
    )
    await button('Desativar').waitFor()
    await button('Desativar').click()
  }
  assert.deepEqual(requests, [])
  assert.deepEqual(errors, [])
  console.log('OK • revisão offline sem chamadas externas')
} catch (e) {
  await capture('failed-review')
  console.log(errors, requests, (await p.locator('body').innerText()).slice(-550))
  throw e
} finally {
  await browser.close()
  await server.close()
}
