// Usa os componentes, armazenamento, fila e cliente Supabase verdadeiros.
// A camada HTTP de contas e banco recebe respostas sintéticas isoladas.
// Execute após o build. Não há chamadas a contas ou e-mails reais.
import { chromium } from 'playwright'
import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import { preview } from 'vite'
import { randomUUID } from 'node:crypto'
const manifest = JSON.parse(await readFile('dist/manifest.webmanifest', 'utf8'))
const base = manifest.scope
const server = await preview({ base, preview: { host: '127.0.0.1', port: 4591, strictPort: true } })
const site = 'http://127.0.0.1:4591' + base
const browser = await chromium.launch({
  executablePath: process.env.CHROMIUM_BIN || undefined,
  headless: true,
})
const errors = []
const btn = (p, name) => p.getByRole('button', { name, exact: true }).first()
const input = (p) => p.getByRole('textbox', { name: 'Texto do rascunho' })
const settle = (p) => p.waitForTimeout(900)
const ready = async (p) => {
  await p.locator('.editor').waitFor()
  await settle(p)
}
const state = {
  now: new Date().toISOString(),
  profiles: [],
  templates: [],
  library: [],
  exam_snippets: [],
  draft_evolutions: [],
}
const uid = randomUUID()
const email = 'teste@example.invalid'
const user = {
  id: uid,
  email,
  role: 'authenticated',
  aud: 'authenticated',
  user_metadata: {},
  app_metadata: { provider: 'email' },
}
const opts = {
  headers: {
    'Access-Control-Allow-Origin': '*',
    'Access-Control-Allow-Headers': '*',
    'Access-Control-Allow-Methods': 'GET, POST, PATCH, DELETE, OPTIONS',
    'Access-Control-Expose-Headers': 'Content-Range',
  },
}
let googleEnabled = false,
  googleURL,
  exchange
async function fake(route) {
  const r = route.request(),
    url = new URL(r.url()),
    method = r.method()
  const send = (json, status = 200) => route.fulfill({ ...opts, status, json })
  if (method === 'OPTIONS') return route.fulfill({ ...opts, status: 200 })
  if (url.pathname.endsWith('/settings')) return send({ external: { google: googleEnabled } })
  if (url.pathname.endsWith('/authorize')) {
    googleURL = url.searchParams
    return route.fulfill({ status: 302, headers: { location: site + '?code=amostra-simulada' } })
  }
  if (url.pathname.endsWith('/token') && url.searchParams.get('grant_type') === 'pkce')
    exchange = r.postDataJSON()
  if (url.pathname.endsWith('/token'))
    return send({
      provider_token: 'google-simulado',
      access_token: 'test-session-only',
      refresh_token: 'test-refresh-only',
      expires_in: 3600,
      token_type: 'bearer',
      user,
    })
  if (url.pathname.endsWith('/user')) return send(user)
  if (url.pathname.endsWith('/logout')) return send({})
  const t = url.pathname.split('/').pop(),
    data = r.postDataJSON()
  if (t === 'evolui_start') {
    if (!state.profiles.length) {
      state.profiles.push({
        id: uid,
        default_specialty: 'Clínica Médica',
        display_name: '',
        revision: randomUUID(),
      })
      for (const [table, items] of [
        ['templates', data.models],
        ['exam_snippets', data.masks],
      ])
        state[table] = items.map((o) => ({
          ...o,
          id: randomUUID(),
          user_id: uid,
          revision: randomUUID(),
          updated_at: new Date().toISOString(),
        }))
    }
    return send(null)
  }
  if (t === 'evolui_snapshot') return send({ ...state, now: new Date().toISOString() })
  const list = state[t]
  if (!Array.isArray(list)) return send({}, 400)
  if (method === 'POST') {
    const row = { ...data, updated_at: new Date().toISOString() }
    list.push(row)
    return send([row], 201)
  }
  const idx = list.findIndex(
    (x) =>
      x.id === url.searchParams.get('id')?.slice(3) &&
      x.revision === url.searchParams.get('revision')?.slice(3),
  )
  if (idx < 0) return send([])
  if (method === 'PATCH') {
    Object.assign(list[idx], data)
    return send([list[idx]])
  }
  if (method === 'DELETE') return send(list.splice(idx, 1))
  return send({})
}
async function page(width, mock = false) {
  const ctx = await browser.newContext({
    viewport: { width, height: 844 },
    permissions: ['clipboard-read', 'clipboard-write'],
  })
  if (mock) {
    await ctx.route('https://*.supabase.co/**', fake)
    await ctx.routeWebSocket('wss://*.supabase.co/**', () => {})
  }
  const p = await ctx.newPage()
  p.on('pageerror', (e) => errors.push(console.warn(e.message) || e.message))
  p.setDefaultTimeout(6500)
  await p.goto(site)
  return p
}
async function signin(p, personal = false) {
  await p.locator('[type=email]').fill(email)
  await p.locator('[type=password]').fill('test-login-only')
  if (personal) await p.locator('[type=checkbox]').check()
  await btn(p, 'Entrar').click()
  await p.locator('.pageHead').waitFor()
}
try {
  const google = await page(390, true)
  await btn(google, 'Continuar com o Google').click()
  await google.getByText(/ainda não foi ativado/).waitFor()
  googleEnabled = true
  await btn(google, 'Continuar com o Google').click()
  await google.locator('.pageHead').waitFor({ timeout: 12000 })
  assert.equal(googleURL.get('provider'), 'google')
  assert.equal(googleURL.get('prompt'), 'select_account')
  assert.equal(googleURL.get('redirect_to'), site)
  assert.equal(googleURL.get('code_challenge_method').toLowerCase(), 's256')
  assert.ok(googleURL.get('code_challenge'))
  assert.equal(exchange.auth_code, 'amostra-simulada')
  assert.ok(exchange.code_verifier)
  assert.equal(google.url(), site)
  assert.ok(
    await google.evaluate(
      () =>
        !JSON.stringify(localStorage).includes('test-session-only') &&
        !JSON.stringify(sessionStorage).includes('google-simulado') &&
        JSON.stringify(sessionStorage).includes('test-session-only'),
    ),
  )
  await google.context().close()
  console.log('OK • Google PKCE e sessão de aba com provedor simulado')
  const p = await page(1410)
  await btn(p, 'Criar conta').click()
  await btn(p, 'Voltar para o login').click()
  await p.getByText('Esqueci minha senha', { exact: true }).click()
  await btn(p, 'Voltar para o login').click()
  await btn(p, 'Explorar demonstração').click()
  await ready(p)
  await btn(p, 'Modelos').click()
  await btn(p, 'Guiados').click()
  for (const term of ['HGT', 'AIH', 'APAC', 'FAV']) {
    await p.getByPlaceholder('Buscar modelos…').fill(term)
    assert.ok((await p.locator('.model').count()) > 0)
  }
  await p.getByPlaceholder('Buscar modelos…').fill('')
  await btn(p, 'Vascular').click()
  await p.getByPlaceholder('Buscar modelos…').fill('FAV hemodialise')
  assert.equal(await p.locator('.model').count(), 1)
  await btn(p, 'Opções de Acesso para hemodiálise').click()
  await btn(p, 'Duplicar').click()
  assert.match(await p.getByLabel('Título', { exact: true }).inputValue(), /cópia/)
  assert.equal(await p.getByRole('dialog').locator('[type=checkbox]').isChecked(), false)
  await btn(p, 'Cancelar').click()
  await btn(p, 'Usar no rascunho').click()
  await btn(p, 'Cancelar').click()
  await btn(p, 'Usar no rascunho').click()
  await btn(p, 'Abrir em novo rascunho').click()
  await p.getByLabel('Perfusão distal e pulsos', { exact: true }).fill('Exemplo fictício')
  await btn(p, 'Texto livre').click()
  assert.match(await input(p).inputValue(), /Perfusão distal e pulsos: Exemplo fictício/)
  await btn(p, 'Campos').click()
  await btn(p, 'Prévia').click()
  assert.equal(
    await p.getByLabel('Prévia para copiar').inputValue(),
    'Acesso para hemodiálise\n\nPerfusão distal e pulsos: Exemplo fictício',
  )
  await btn(p, 'Voltar').click()
  await btn(p, 'Anexar exames').click()
  await p.getByLabel('Hb', { exact: true }).fill('12,1 g/dL')
  await p.getByLabel('Coleta ou período (opcional)').fill('D1')
  await p.locator('.maskBrowse').click()
  await p.getByLabel('Buscar máscara').fill('doppler fav')
  await p.locator('.allMasks button').first().click()
  await p.getByLabel('Fluxo', { exact: true }).fill('Texto de teste')
  await btn(p, 'Voltar ao rascunho').click()
  await btn(p, 'Revisar exames').click()
  await btn(p, 'Anexar 2 exames').click()
  const expected = '[D1] Laboratório: Hb 12,1 g/dL\nDoppler de FAV: Fluxo Texto de teste'
  assert.equal(await p.getByLabel('Exames anexados').inputValue(), expected)
  await btn(p, 'Copiar texto').click()
  assert.match(
    await p.evaluate(() => navigator.clipboard.readText()),
    /Exemplo fictício\n\nExames complementares/,
  )
  await btn(p, 'Novo rascunho').click()
  for (const s of ['Visita', 'Consulta', 'Plantão']) assert.ok(await btn(p, s).isVisible())
  await btn(p, 'Visita').click()
  await p.getByLabel('Queixas e evolução', { exact: true }).fill('Relato fictício\nSegunda linha')
  await btn(p, 'Copiar e Apagar').click()
  await btn(p, 'Desfazer').click()
  assert.equal(
    await p.getByLabel('Queixas e evolução', { exact: true }).inputValue(),
    'Relato fictício\nSegunda linha',
  )
  console.log('OK • nova nota guiada, edição livre, prévia, seleção, preservação e anexo em lote')
  await btn(p, 'Novo rascunho').click()
  await input(p).fill('rascunho de teste')
  await btn(p, 'Inserir modelo').click()
  await p.getByPlaceholder('Buscar modelos…').fill('SOAP')
  await btn(p, 'Inserir').click()
  await p.getByRole('button', { name: /^Acrescentar em .* como texto/ }).click()
  assert.match(await input(p).inputValue(), /rascunho de teste[\s\S]*Subjetivo/)
  await btn(p, 'Anexar exames').click()
  await p.getByLabel('Hb', { exact: true }).fill('13,1')
  await btn(p, 'Anexar ao rascunho').click()
  await btn(p, 'Copiar e Apagar').click()
  await btn(p, 'Desfazer').click()
  assert.ok((await p.evaluate(() => navigator.clipboard.readText())).includes('Hb 13,1'))
  assert.ok((await input(p).inputValue()).includes('rascunho de teste'))
  await btn(p, 'Modelos').click()
  for (const title of ['Pessoal 1', 'Pessoal 2']) {
    await btn(p, 'Novo modelo').click()
    await p.getByLabel('Título', { exact: true }).fill(title)
    await p.getByLabel('Texto do modelo').fill('estrutura vazia')
    await btn(p, 'Salvar modelo').click()
  }
  await btn(p, 'Da turma').click()
  assert.equal(await p.locator('.model').count(), 3)
  await p.locator('input[type=file]').setInputFiles({
    name: 'modelos.json',
    mimeType: 'application/json',
    buffer: Buffer.from(
      JSON.stringify([
        { title: 'Importado', category: 'anamnese', specialty: 'Geral', body: 'exemplo' },
      ]),
    ),
  })
  await btn(p, 'Importar 1').click()
  await p.getByText('Importado', { exact: true }).waitFor()
  await btn(p, 'Opções de Importado').click()
  await btn(p, 'Duplicar').click()
  await btn(p, 'Salvar modelo').click()
  await p.getByText('Importado (cópia)', { exact: true }).waitFor()
  await btn(p, 'Exames').click()
  await btn(p, 'Nova máscara').click()
  await p.getByLabel('Nome curto').fill('Teste')
  await p.getByLabel('Tipo de exame').fill('Laboratório')
  await p.getByLabel('Máscara ou frase rápida').fill('X {{Valor}}')
  await btn(p, 'Salvar máscara').click()
  await p.getByLabel('Valor', { exact: true }).fill('0')
  await btn(p, 'Anexar ao rascunho').click()
  assert.match(await p.getByLabel('Exames anexados').inputValue(), /Teste: X 0/)
  console.log('OK • formulários, modelos, máscaras, anexar, copiar e desfazer')
  for (const width of [320, 390, 768, 820, 1024, 1440]) {
    await p.setViewportSize({ width, height: 844 })
    for (const title of ['Exames', 'Modelos', 'Agora']) {
      await p
        .locator('nav:visible')
        .getByRole('button', { name: new RegExp('^' + title) })
        .click()
      assert.equal(
        await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1),
        true,
        title + ' largura ' + width,
      )
    }
  }
  await p.evaluate(() => {
    Object.defineProperty(navigator, 'clipboard', {
      value: { writeText: () => Promise.reject(Error('denied')) },
    })
    document.execCommand = () => false
  })
  const before = await input(p).inputValue()
  await btn(p, 'Copiar e Apagar').click()
  await p.getByRole('dialog').waitFor()
  await btn(p, 'Voltar').click()
  assert.equal(await input(p).inputValue(), before)
  console.log('OK • cópia bloqueada preserva a nota')
  await p.evaluate(() => navigator.serviceWorker.ready)
  await p.context().setOffline(true)
  await p.reload()
  await btn(p, 'Explorar demonstração').click()
  await ready(p)
  assert.equal(
    await p.evaluate(async () => {
      const cache = await caches.open((await caches.keys())[0])
      return (await cache.keys()).every((k) => new URL(k.url).origin === location.origin)
    }),
    true,
  )
  console.log('OK • seis larguras, service worker e reabertura offline')
  const a = await page(390, true),
    b = await page(1280, true)
  await signin(a, true)
  await a.locator('.add').click()
  await btn(a, 'Visita').click()
  await a.getByLabel('Queixas e evolução', { exact: true }).fill('Edição entre telas')
  await settle(a)
  assert.match(state.draft_evolutions[0].content, /Queixas e evolução: Edição entre telas/)
  await signin(b)
  await ready(b)
  assert.equal(
    await b.getByLabel('Queixas e evolução', { exact: true }).inputValue(),
    'Edição entre telas',
  )
  await btn(b, 'Revisar com IA').click()
  await b.locator('.assistant textarea').first().fill('refere dor de cabeca')
  await b.locator('.assistant .check input').check()
  assert.equal(await btn(b, 'Aplicar revisão').isEnabled(), true)
  await btn(a, 'Texto livre').click()
  await input(a).fill('primeiro texto')
  await settle(a)
  assert.equal(state.draft_evolutions[0]?.content, 'primeiro texto')
  await b.evaluate(() => document.dispatchEvent(new Event('visibilitychange')))
  await settle(b)
  await b.getByText(/Esta nota mudou ou expirou/).waitFor()
  assert.equal(await btn(b, 'Aplicar revisão').isDisabled(), true)
  await b.locator('.assistantActions button').first().click()
  await b.locator('.assistantActions button').first().click()
  assert.equal(await input(b).inputValue(), 'primeiro texto')
  await a.context().setOffline(true)
  await input(a).fill('edição sem rede')
  await settle(a)
  assert.equal(state.draft_evolutions[0].content, 'primeiro texto')
  await a.reload()
  await ready(a)
  assert.equal(await input(a).inputValue(), 'edição sem rede')
  await a.context().setOffline(false)
  await settle(a)
  assert.equal(state.draft_evolutions[0].content, 'edição sem rede')
  await b.evaluate(() => document.dispatchEvent(new Event('visibilitychange')))
  await settle(b)
  assert.equal(await input(b).inputValue(), 'edição sem rede')
  await a.context().setOffline(true)
  await input(a).fill('minha versão')
  await input(b).fill('versão do PC')
  await settle(b)
  await a.context().setOffline(false)
  await settle(a)
  await a.locator('.alert').click()
  await btn(a, 'Usar a do servidor').click()
  assert.equal(await input(a).inputValue(), 'versão do PC')
  await btn(b, 'Copiar e Apagar').click()
  await settle(b)
  await a.evaluate(() => document.dispatchEvent(new Event('visibilitychange')))
  await settle(a)
  assert.equal(await input(a).count(), 0)
  assert.equal(state.draft_evolutions.length, 0)
  await btn(b, 'Sair da conta').click()
  await b.locator('[type=email]').waitFor()
  assert.equal(
    await b.evaluate(() => Object.keys(sessionStorage).some((x) => x.startsWith('evolui-v1:'))),
    false,
  )
  assert.deepEqual(errors, [])
  console.log('OK • dois navegadores com API simulada, conflito, reconexão, exclusão e logout')
} finally {
  await browser.close()
  await server.close()
}
