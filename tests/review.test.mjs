import test from 'node:test'
import assert from 'node:assert/strict'
import { possibleId, redact } from '../src/lib/privacy.ts'
import { reviewText, permitted, equivalent } from '../src/lib/review.ts'
import { guides } from '../src/lib/clinical.ts'
import { masks, models } from '../src/lib/starter.ts'

test('identificadores rotulados e contatos saem antes da revisão, sem perder exames na mesma linha', () => {
  const raw = [
    'Nome: TESTE DA SILVA 14/10/1990',
    'Paciente: EXEMPLO FICTÍCIO CPF: 000.000.000-00 Hemoglobina 12,4 g/dL',
    'Dt. Nasc.: 01/01/1990',
    'CNS: 999 1111 2222 3333',
    'RG 000000',
    'Registro: 0000',
    'Prontuário nº 123456 | Creatinina 1,2',
    'Endereço: Rua fictícia',
    'Telefone: (62) 99999-0000',
    'exemplo@example.invalid',
    'Nome do paciente:\nEXEMPLO FICTÍCIO',
    'Sódio 140',
  ].join('\n')
  const result = redact(raw)
  assert.equal(result.clean, 'Hemoglobina 12,4 g/dL\nCreatinina 1,2\nSódio 140')
  assert.equal(possibleId(result.clean), false)
  assert.equal(possibleId(raw), true)
  assert.equal(redact('Paciente Exemplo da Silva refere dor.').clean, 'Paciente refere dor.')
  assert.equal(redact('Paciente: EXEMPLO 42 anos, nega febre.').clean, '42 anos, nega febre.')
  assert.equal(possibleId('Paciente em uso de medicação'), false)
})
test('roteiros e modelos padrão não geram um bloqueio por falso identificador', () => {
  for (const item of [...guides, ...masks, ...models]) {
    const raw = item.body ?? item.template_text
    assert.equal(possibleId(raw), false, item.title)
    assert.equal(redact(raw).clean, raw)
  }
})
test('correção do nome do analito preserva concentrações, contagens, intervalos, sinais e unidades', () => {
  const a = reviewText(
    'HemogIobina 12,4 g/dL | Creatinlna < 0,7 mg/dL\nLeucocltos 8.450/mm³ | K 4,2 mmol/L | BE −3,0 | pO₂ 85 mmHg | HbA1c 5,9 %\nSodlo 142 mEq/L (135–145)',
  )
  assert.equal(
    a.proposal,
    'Hemoglobina 12,4 g/dL | Creatinina < 0,7 mg/dL\nLeucócitos 8.450/mm³ | K 4,2 mmol/L | BE −3,0 | pO₂ 85 mmHg | HbA1c 5,9 %\nSódio 142 mEq/L (135–145)',
  )
  assert.deepEqual(
    a.rows.map((r) => r.value),
    ['12,4', '< 0,7', '8.450', '4,2', '−3,0', '85', '5,9', '142'],
  )
  assert.deepEqual(
    a.rows.map((r) => r.unit),
    ['g/dL', 'mg/dL', '/mm³', 'mmol/L', '', 'mmHg', '%', 'mEq/L'],
  )
  assert.equal(a.rows[3].name, 'Potássio')
  assert.equal(
    a.rows.some((r) => r.uncertain),
    false,
  )
  assert.equal(reviewText('VDRL não reagente').rows[0].value, 'não reagente')
})
test('sinaliza valores ambíguos de OCR sem transformá-los em números', () => {
  for (const raw of ['K 4,O mmol/L', 'Hemoglobina l2,3 g/dL', 'Plaquetas 2O0.000/mm³', 'Sódio 14O']) {
    const r = reviewText(raw)
    assert.equal(r.proposal, raw)
    assert.ok(r.rows[0].uncertain, raw)
  }
})
test('a grafia personalizada é restrita a nomes próximos e ao contexto de resultado', () => {
  const pair = { from: 'Hemmooglobina', to: 'Hemoglobina' }
  assert.ok(permitted(pair))
  const sample = 'Hemmooglobina 11,4 g/dL'
  assert.equal(reviewText(sample, [pair]).proposal, 'Hemoglobina 11,4 g/dL')
  assert.equal(reviewText(pair.from, [pair]).proposal, pair.from)
  for (const from of [
    '4.2',
    '123456',
    'Nega',
    'Creatinina',
    'hemoglobina',
    'fulano de tal',
    '<script>',
  ])
    assert.ok(!permitted({ ...pair, from }))
  assert.ok(!permitted({ ...pair, to: 'diagnóstico' }))
})
test('revisão de prontuário mantém negações, tempo e dose', () => {
  assert.equal(
    reviewText('pcte refere dor de cabeca ha 2 dias. nega vomitos\nEm uso de teste 12,5 mg', [], true)
      .proposal,
    'Paciente refere cefaleia há 2 dias. Nega vômitos.\nEm uso de teste 12,5 mg',
  )
  assert.equal(
    reviewText('sem intercorrencias. nao refere falta de ar', [], true).proposal,
    'Sem intercorrências. Não refere dispneia.',
  )
})
test('descarta reescritas que inventem condutas ou mudem lado, números, doses, unidades e negações', () => {
  const base =
    'Paciente com historia de dor à direita há 2 dias. Nega febre. Na 142 mmol/L. Dose 0,25 mg. PCR < 5'
  assert.ok(equivalent(base, base.replace('historia', 'história')))
  for (const [orig, dest] of [
    ['à direita', 'à esquerda'],
    ['Nega', 'Apresenta'],
    ['Nega ', ''],
    ['Na 142', 'Na 124'],
    ['< 5', '> 5'],
    ['0,25', '0.25'],
    ['0,25', '0,025'],
    ['mg', 'µg'],
    ['mmol/L', 'mEq/L'],
    ['há', 'por'],
    ['dias', 'horas'],
    ['dor', 'dor intensa'],
    ['febre', 'febre. Solicito exame'],
  ])
    assert.ok(!equivalent(base, base.replace(orig, dest)), dest)
  assert.equal(equivalent('Hb 13,2 g/dL', 'Hb 13,2 G/dl'), false)
  assert.equal(equivalent('Nega dispneia', 'Refere dispneia'), false)
})
