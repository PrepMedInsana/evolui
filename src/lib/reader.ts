import type { Worker as ReaderWorker } from 'tesseract.js'
import { cleanText, isPdf, pdfLines, type Region } from './transcription'
import { baseURL } from './client'
const assets = new URL('leitor/', baseURL).href
function surface(w: number, h: number) {
  const el = document.createElement('canvas')
  el.width = Math.max(1, Math.round(w))
  el.height = Math.max(1, Math.round(h))
  const c = el.getContext('2d', { alpha: false })
  if (!c) throw Error('canvas')
  c.fillStyle = 'white'
  c.fillRect(0, 0, el.width, el.height)
  return { el, c }
}
export type Sheet = {
  image: HTMLCanvasElement
  count: number
  native?: () => Promise<string>
}
// Decode one page at a time. No object URLs, file uploads or persistent image cache.
export async function openPage(file: File, index: number, signal: AbortSignal): Promise<Sheet> {
  signal.throwIfAborted()
  if (!isPdf(file)) {
    const b = await createImageBitmap(file, { imageOrientation: 'from-image' })
    try {
      signal.throwIfAborted()
      const scale = Math.min(
        1,
        2700 / Math.max(b.width, b.height),
        Math.sqrt(5000000 / (b.width * b.height)),
      )
      const { el, c } = surface(b.width * scale, b.height * scale)
      c.drawImage(b, 0, 0, el.width, el.height)
      return { image: el, count: 1 }
    } finally {
      b.close()
    }
  }
  const pdf = await import('pdfjs-dist/legacy/build/pdf.mjs')
  pdf.GlobalWorkerOptions.workerSrc = assets + 'pdf.worker.min.js'
  const data = await file.arrayBuffer()
  signal.throwIfAborted()
  const task = pdf.getDocument({
    data,
    wasmUrl: assets + 'wasm/',
    standardFontDataUrl: assets + 'standard_fonts/',
    maxImageSize: 36000000,
    verbosity: 0,
    stopAtErrors: true,
  })
  signal.addEventListener('abort', () => void task.destroy().catch(() => {}), { once: true })
  const doc = await task.promise
  const page = await doc.getPage(index)
  const { width, height } = page.getViewport({ scale: 1 })
  if (!(width > 0 && height > 0)) throw Error('page')
  const viewport = page.getViewport({
    scale: Math.min(3, 2650 / Math.max(width, height), Math.sqrt(5000000 / (width * height))),
  })
  const { el } = surface(viewport.width, viewport.height)
  const rendering = page.render({ canvas: el, viewport })
  signal.addEventListener('abort', () => rendering.cancel(), { once: true })
  await rendering.promise
  return {
    image: el,
    count: doc.numPages,
    native: async () => {
      const { items } = await page.getTextContent()
      return pdfLines(items.filter((i) => 'str' in i))
    },
  }
}
export function rotate(image: HTMLCanvasElement) {
  const { el, c } = surface(image.height, image.width)
  c.translate(el.width, 0)
  c.rotate(Math.PI / 2)
  c.drawImage(image, 0, 0)
  return el
}
export function cut(image: HTMLCanvasElement, box: Region) {
  const sx = Math.ceil(image.width * box.x),
    sy = Math.ceil(image.height * box.y)
  const w = Math.floor(image.width * (box.x + box.w)) - sx,
    h = Math.floor(image.height * (box.y + box.h)) - sy
  if (w < 16 || h < 16) throw Error('small')
  const scale = Math.min(2, Math.max(1, 1550 / Math.max(w, h)))
  const { el, c } = surface(w * scale, h * scale)
  c.drawImage(image, sx, sy, w, h, 0, 0, el.width, el.height)
  return el
}
export async function readImage(
  image: HTMLCanvasElement,
  signal: AbortSignal,
  progress: (n: number) => void,
) {
  const { createWorker, OEM, PSM } = await import('tesseract.js')
  signal.throwIfAborted()
  let worker: ReaderWorker | undefined
  const run = async () => {
    worker = await createWorker('por', OEM.LSTM_ONLY, {
      workerPath: assets + 'worker.min.js',
      corePath: assets + 'core-lstm.wasm.js',
      langPath: assets,
      cacheMethod: 'none',
      workerBlobURL: false,
      errorHandler: () => {},
      logger: ({ status, progress: n }) => {
        if (!signal.aborted && status === 'recognizing text') progress(Math.round(n * 100))
      },
    })
    try {
      signal.throwIfAborted()
      await worker.setParameters({ tessedit_pageseg_mode: PSM.AUTO, user_defined_dpi: '300' })
      let { data } = await worker.recognize(image)
      if (!data.text.trim() && !signal.aborted) {
        await worker.setParameters({ tessedit_pageseg_mode: PSM.SINGLE_BLOCK })
        data = (await worker.recognize(image)).data
      }
      return cleanText(data.text)
    } finally {
      await worker.terminate()
    }
  }
  // Terminating a worker may leave its in-flight message unresolved.
  const canceled = new Promise<never>((_, reject) => {
    signal.addEventListener(
      'abort',
      () => {
        void worker?.terminate()
        reject(new DOMException('Cancelado', 'AbortError'))
      },
      { once: true },
    )
  })
  return Promise.race([run(), canceled])
}
