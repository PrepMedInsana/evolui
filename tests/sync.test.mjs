import { test } from 'node:test'
import assert from 'node:assert/strict'
import { blank, change, prune, reconcile, acknowledge, accept } from '../src/lib/sync.ts'
import {
  DAY,
  empty,
  exportModels,
  importModels,
  id,
  makeDraft,
  transcribe,
  finalText,
} from '../src/lib/domain.ts'
import { masks, models } from '../src/lib/starter.ts'
const row = () => makeDraft(id(), 'Geral', 'Caso 1')
const saved = (d) => ({ ...blank(), data: { ...empty(), draft_evolutions: [d] } })

test('ao editar offline, voltar à rede não apaga o texto local', () => {
  const d = row(),
    s = saved(d)
  change(s, 'draft_evolutions', { ...d, content: 'offline' })
  reconcile(s, { ...empty(), draft_evolutions: [d] })
  assert.equal(s.data.draft_evolutions[0].content, 'offline')
  assert.equal(s.queue[d.id].base, d.revision)
})
test('uma resposta lenta não substitui a digitação mais recente', () => {
  const s = blank(),
    d = row()
  change(s, 'draft_evolutions', d)
  const first = { ...s.queue[d.id] },
    sent = s.data.draft_evolutions[0]
  change(s, 'draft_evolutions', { ...d, content: 'novo' })
  acknowledge(s, first, sent)
  assert.equal(s.data.draft_evolutions[0].content, 'novo')
  assert.equal(s.queue[d.id].base, sent.revision)
})
test('um rascunho apagado no outro aparelho não volta após a reconexão', () => {
  const d = row(),
    s = saved(d)
  change(s, 'draft_evolutions', { ...d, content: 'outra versão' })
  assert.equal(reconcile(s, empty()), true)
  assert.deepEqual(s.queue, {})
  assert.equal(s.data.draft_evolutions.length, 0)
})
test('alteração simultânea abre revisão e aceita a versão escolhida', () => {
  const d = row(),
    s = saved(d),
    other = { ...d, revision: id(), content: 'nota B' }
  change(s, 'draft_evolutions', { ...d, content: 'nota A' })
  reconcile(s, { ...empty(), draft_evolutions: [other] })
  assert.equal(s.queue[d.id].conflict.content, 'nota B')
  accept(s, s.queue[d.id], false)
  assert.equal(s.data.draft_evolutions[0].content, 'nota B')
  assert.deepEqual(s.queue, {})
})
test('TTL elimina conteúdo e fila de envio local', () => {
  const d = row(),
    s = saved(d)
  change(s, 'draft_evolutions', { ...d, content: 'privado' })
  assert.equal(prune(s, Date.now() + DAY + 1), true)
  assert.ok(!JSON.stringify(s).includes('privado'))
  assert.deepEqual(s.queue, {})
})
test('apagar sem rede deixa apenas a instrução de exclusão e o prazo', () => {
  const d = { ...row(), content: 'privado' },
    s = saved(d)
  change(s, 'draft_evolutions', d, true)
  assert.equal(s.queue[d.id].remove, true)
  assert.ok(!JSON.stringify(s).includes('privado'))
})
test('JSON não exporta campos privados nem aceita rascunhos', () => {
  const t = exportModels([{ ...row(), ...models[0], content: 'sigilo', user_id: 'segredo' }])
  assert.ok(!/sigilo|segredo|exams_notes/.test(t))
  assert.deepEqual(importModels(t), [models[0]])
  assert.throws(() => importModels(JSON.stringify([row()])))
  assert.throws(() => importModels('[{"category":"__proto__"}]'))
})
test('valores vazios são omitidos, zero e vírgula são preservados', () => {
  assert.equal(transcribe(masks[0], { Hb: '11,8', PCR: '0' }), 'Laboratório: Hb 11,8 | PCR 0')
  assert.equal(transcribe(masks[1], {}), '')
  assert.equal(
    finalText({ ...row(), content: 'texto', exams_notes: 'ECG' }),
    'texto\n\nExames complementares\nECG',
  )
})
