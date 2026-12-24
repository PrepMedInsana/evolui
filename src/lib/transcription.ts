// Pure helpers. No identifiers, filenames or documents are passed to analytics or storage.
export const fullPage = { x: 0, y: 0, w: 1, h: 1 }
export type Region = typeof fullPage
export function bounds(a: number, b: number, x: number, y: number): Region {
  const clamp = (v: number) => Math.max(0, Math.min(1, v))
  const left = Math.min(clamp(a), clamp(x)),
    top = Math.min(clamp(b), clamp(y))
  return {
    x: left,
    y: top,
    w: Math.max(clamp(a), clamp(x)) - left,
    h: Math.max(clamp(b), clamp(y)) - top,
  }
}
type Item = { str: string; hasEOL: boolean; transform: number[]; width: number; height: number }
// Preserve PDF reading order, separators and decimal marks. Never infer or round values.
export function pdfLines(items: Item[]) {
  let text = '',
    prev: Item | undefined
  for (const item of items) {
    if (prev && !text.endsWith('\n')) {
      const height = Math.max(Math.abs(item.height), Math.abs(prev.height), 1)
      const move = Math.abs(item.transform[5] - prev.transform[5])
      if (move > height * 0.65) text += '\n'
      else if (
        item.transform[4] - prev.transform[4] - prev.width > height * 0.15 &&
        !/\s$/.test(text) &&
        !/^\s/.test(item.str)
      )
        text += ' '
    }
    text += item.str
    if (item.hasEOL) text += '\n'
    prev = item
  }
  return cleanText(text)
}
export function cleanText(text: string) {
  return text
    .replace(/\r\n?/g, '\n')
    .replace(/[\u0000\u200b\u202a-\u202e\u2066-\u2069]/g, '')
    .replace(/[ \t]+\n/g, '\n')
    .replace(/\n{3,}/g, '\n\n')
    .trim()
}
// An additional warning only. This check cannot recognize every name or clinical identifier.
export function possibleId(s: string) {
  return /\b(?:cpf|cns|prontu[aá]rio|cart[aã]o\s+(?:do\s+)?sus|data\s+(?:de\s+)?nasc(?:imento)?|nasc(?:imento)?\.?|nome(?:\s+do\s+paciente)?|paciente|rg|registro|telefone|endere[cç]o|respons[aá]vel|m[aã]e)\s*(?:[:#=]|\d)|\b(?:cpf|cns|prontu[aá]rio|registro)\b.{0,10}\d|\b\d{3}\.?\d{3}\.?\d{3}-?\d{2}\b|\b\d{15}\b|[\w.+-]+@[\w.-]+\.\w{2,}/i.test(
    s,
  )
}
export function checkFiles(files: File[]) {
  if (files.length > 12 || files.reduce((n, f) => n + f.size, 0) > 50 * 1024 ** 2)
    return 'Escolha até 12 arquivos por vez, somando no máximo 50 MB.'
  if (files.some((f) => f.size > 25 * 1024 ** 2 || !f.size))
    return 'Cada arquivo precisa ter conteúdo e no máximo 25 MB.'
  if (
    files.some(
      (f) =>
        !isPdf(f) &&
        !/^image\/(?:png|jpeg|webp|heif|heic|avif|bmp)$/i.test(f.type) &&
        !/\.(?:png|jpe?g|webp|hei[cf]|avif|bmp)$/i.test(f.name),
    )
  )
    return 'Escolha uma foto, imagem compatível ou PDF.'
  return ''
}
export const isPdf = (file: File) => file.type === 'application/pdf' || /\.pdf$/i.test(file.name)
