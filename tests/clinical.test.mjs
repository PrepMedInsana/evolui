import { test } from 'node:test'
import assert from 'node:assert/strict'
import {
  guides,
  serialize,
  readGuide,
  printable,
  extraMasks,
  searchMatch,
} from '../src/lib/clinical.ts'
import {
  finalText,
  fields,
  importModels,
  exportModels,
  transcribe,
  simple,
} from '../src/lib/domain.ts'

test('os roteiros abrem vazios sem incluir achados na cópia', () => {
  assert.equal(new Set(guides.map((g) => g.id)).size, guides.length)
  for (const g of guides) {
    assert.ok(g.labels.length >= 3 && new Set(g.labels).size === g.labels.length)
    assert.equal(readGuide(g.body).guide.id, g.id)
    assert.equal(printable(g.body), '')
    assert.equal(finalText({ content: g.body, exams_notes: 'Hb 0' }), 'Exames complementares\nHb 0')
    const [copy] = importModels(exportModels([g]))
    assert.equal(readGuide(copy.body).guide.id, g.id)
  }
})
test('campo com várias linhas mantém valores e não muda os demais campos', () => {
  const g = guides[0]
  const values = g.labels.map((_, i) =>
    i === 0 ? '0' : i === 2 ? 'linha A\nlinha B: 0,15\n  outra linha' : '',
  )
  const text = serialize(g, values)
  assert.deepEqual(readGuide(text).values, values)
  assert.equal(
    printable(text),
    g.title +
      '\n\n' +
      g.labels[0] +
      ': 0\n' +
      g.labels[2] +
      ': linha A\nlinha B: 0,15\n  outra linha',
  )
  const custom = text + '\nTexto escrito manualmente'
  assert.equal(readGuide(custom), undefined)
  assert.equal(printable(custom), custom)
  assert.equal(printable('Anotação: teste'), 'Anotação: teste')
})
test('as máscaras usam campos opcionais e mantêm unidades, decimais e zero', () => {
  assert.equal(new Set(extraMasks.map((m) => m.id)).size, extraMasks.length)
  for (const m of extraMasks) {
    const keys = fields(m.template_text)
    assert.ok(keys.length > 1 && keys.length <= 32)
    assert.equal(transcribe(m, {}), '')
    assert.equal(
      transcribe(m, { [keys[0]]: '0,0 mg/dL' }),
      m.shortcut_label + ': ' + keys[0] + ' 0,0 mg/dL',
    )
  }
})
test('a busca de várias palavras aceita siglas, acentos e termos em ordem diferente', () => {
  const m = guides.find((g) => g.id === 'guia-fav')
  const source = simple([m.title, m.specialty, m.keywords].join(' '))
  assert.equal(searchMatch(source, simple('FAV  cirúrgia')), true)
  assert.equal(searchMatch(source, 'fav pediatria'), false)
})
