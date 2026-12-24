import assert from 'node:assert/strict'
import { test } from 'node:test'
import { bounds, checkFiles, cleanText, possibleId, pdfLines } from '../src/lib/transcription.ts'
test('recorte inverso e fora da borda mantém apenas a região selecionada', () => {
  assert.deepEqual(bounds(1.4, 0.75, -1, 0.25), { x: 0, y: 0.25, w: 1, h: 0.5 })
})
test('a leitura mantém sinais, vírgulas, linhas e unidades', () => {
  const item = (str, x, y) => ({ str, width: 10, height: 8, transform: [1, 0, 0, 1, x, y] })
  assert.equal(
    pdfLines([item('Hb', 1, 50), item('13,2 g/dL', 40, 50), item('BE −3,0', 1, 30)]),
    'Hb 13,2 g/dL\nBE −3,0',
  )
  assert.equal(cleanText('  TFG < 15   \r\nK 4,2   '), 'TFG < 15\nK 4,2')
})
test('a triagem sinaliza cabeçalhos e documentos reconhecíveis sem bloquear a palavra paciente no laudo', () => {
  for (const label of [
    'Nome:',
    'CPF:',
    'Registro:',
    'Prontuário 123',
    'Data de nascimento:',
    '000.000.000-00',
    'teste@example.invalid',
  ])
    assert.equal(possibleId(label), true)
  assert.equal(possibleId('Paciente em exame. Na 139 | K 4,2'), false)
})
test('seleção rejeita arquivos vazios, tipos incompatíveis ou tamanhos excessivos', () => {
  const pdf = { type: 'application/pdf', name: 'exemplo.pdf', size: 5000 }
  assert.equal(checkFiles([pdf]), '')
  assert.ok(checkFiles([{ ...pdf, size: 0 }]))
  assert.ok(checkFiles([{ ...pdf, size: 30 * 1024 ** 2 }]))
  assert.ok(checkFiles([{ ...pdf, name: 'doc.html', type: 'text/html' }]))
  assert.ok(checkFiles(Array(13).fill(pdf)))
})
