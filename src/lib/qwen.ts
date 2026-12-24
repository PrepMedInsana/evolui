// This module is only imported after explicit selection of a local model file.
import { Wllama } from '@wllama/wllama'
import wasm from '@wllama/wllama/esm/wasm/wllama.wasm?url'
import { sha256 } from '@noble/hashes/sha2.js'

const digest = '9465e63a22add5354d9bb4b99e90117043c7124007664907259bd16d043bb031'
const quiet = () => {}
const checked = new WeakSet<File>()
async function verify(file: File, signal: AbortSignal, status: (v: string) => void) {
  if (checked.has(file)) return
  if (file.size !== 639446688) throw Error('file')
  const hash = sha256.create()
  for (let i = 0; i < file.size; i += 4194304) {
    signal.throwIfAborted()
    hash.update(new Uint8Array(await file.slice(i, i + 4194304).arrayBuffer()))
    status('Verificando o modelo · ' + Math.floor((i * 100) / file.size) + '%')
  }
  if (Array.from(hash.digest(), (v) => v.toString(16).padStart(2, '0')).join('') !== digest)
    throw Error('file')
  checked.add(file)
}
// Fresh context per request. No history, adapters, downloads or prompt logging.
export async function writeLocal(
  file: File,
  source: string,
  signal: AbortSignal,
  status: (v: string) => void,
) {
  if (!source.trim() || source.length > 600 || /<\||\/(?:no_)?think/i.test(source))
    throw Error('input')
  await verify(file, signal, status)
  signal.throwIfAborted()
  const engine = new Wllama(
    { default: wasm },
    {
      allowOffline: true,
      suppressNativeLog: true,
      logger: { debug: quiet, log: quiet, warn: quiet, error: quiet },
    },
  )
  const release = () => engine.exit().catch(quiet)
  signal.addEventListener('abort', release, { once: true })
  try {
    status('Abrindo o Qwen3 neste aparelho…')
    await engine.loadModel([file], { n_threads: 1, n_ctx: 2048, n_batch: 256, n_gpu_layers: 0 })
    signal.throwIfAborted()
    status('Revisando a escrita no aparelho…')
    const result = await engine.createCompletion({
      prompt:
        '<|im_start|>system\nRevise texto médico em português brasileiro. Corrija acentuação, maiúsculas e pontuação. Use linguagem clínica concisa. Preserve a ordem, a negação, todas as palavras clínicas, números e unidades. Nunca invente dados. Retorne apenas o texto revisado, sem comentários. /no_think<|im_end|>\n<|im_start|>user\n' +
        source +
        '<|im_end|>\n<|im_start|>assistant\n<think>\n\n</think>\n\n',
      max_tokens: 384,
      temperature: 0,
      seed: 42,
      abortSignal: signal,
      stop: ['<|im_end|>', '<|endoftext|>'],
    })
    signal.throwIfAborted()
    const choice = result.choices[0]
    if (!choice || choice.finish_reason === 'length') throw Error('incomplete')
    return choice.text.trim()
  } finally {
    signal.removeEventListener('abort', release)
    await release()
  }
}
