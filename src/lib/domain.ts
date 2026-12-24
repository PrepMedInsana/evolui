import { printable } from './clinical.ts'
export const categories = {
  anamnese: 'Anamnese',
  evolucao: 'Evolução',
  exame: 'Exame',
  checklist: 'Checklist',
}
export const specialties = [
  'Clínica Médica',
  'Ambulatório',
  'Cirurgia',
  'Cirurgia Vascular',
  'Endocrinologia',
  'Ginecologia e Obstetrícia',
  'Medicina de Família',
  'Nefrologia',
  'Neurologia',
  'Pediatria',
  'Pronto-socorro',
  'UTI',
  'Geral',
]
export const id = (): string => crypto.randomUUID()
export const DAY = 86_400_000
export const stamp = (at = Date.now()) => new Date(at).toISOString()
export const simple = (s: string) =>
  s
    .trim()
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
export const join = (...parts: string[]) =>
  parts
    .map((s) => s.trim())
    .filter(Boolean)
    .join('\n\n')
export interface Entity {
  id: string
  revision: string
}
export interface Owned extends Entity {
  user_id: string
  updated_at: string
}
export interface Profile extends Entity {
  display_name: string
  default_specialty: string
}
export interface Draft extends Owned {
  label: string
  specialty: string
  content: string
  exams_notes: string
  expires_at: string
}
export interface Model {
  title: string
  specialty: string
  body: string
  category: keyof typeof categories
}
export interface Template extends Model, Owned {
  shared: boolean
}
export interface Published extends Model, Entity {
  updated_at: string
}
export interface Mask {
  specialty: string
  exam_type: string
  shortcut_label: string
  template_text: string
}
export interface Snippet extends Mask, Owned {}
export interface Tables {
  profiles: Profile
  templates: Template
  exam_snippets: Snippet
  draft_evolutions: Draft
}
export type Table = keyof Tables
export type Row = Tables[Table]
export type Data = { [K in Table]: Tables[K][] } & { library: Published[] }
export const empty = (): Data => ({
  profiles: [],
  templates: [],
  exam_snippets: [],
  draft_evolutions: [],
  library: [],
})
export const owned = (uid: string) => ({
  id: id(),
  revision: id(),
  user_id: uid,
  updated_at: stamp(),
})
export function makeDraft(uid: string, specialty: string, label: string, now = Date.now()): Draft {
  return {
    ...owned(uid),
    label,
    specialty,
    content: '',
    exams_notes: '',
    expires_at: stamp(now + DAY),
  }
}
export const finalText = (d: Draft) =>
  join(
    printable(d.content),
    d.exams_notes.trim() ? 'Exames complementares\n' + d.exams_notes.trim() : '',
  )
export const time = (iso: string) =>
  new Date(iso).toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' })
export function remaining(iso: string, now: number) {
  const m = Math.max(0, Math.ceil((Date.parse(iso) - now) / 60000))
  return (m >= 60 ? Math.floor(m / 60) + 'h ' : '') + String(m % 60).padStart(2, '0') + 'min'
}
// Uma linha por achado. Linhas com campos inteiramente vazios são omitidas.
const field = /\{\{([^{}\n]{1,50})\}\}/g
export const fields = (pattern: string) => [
  ...new Set(Array.from(pattern.matchAll(field), (m) => m[1].trim()).filter(Boolean)),
]
export function transcribe(mask: Mask, values: Record<string, string>) {
  const lines = mask.template_text
    .split('\n')
    .flatMap((line) => {
      const keys = fields(line)
      if (keys.length && !keys.some((k) => Object.hasOwn(values, k) && values[k]?.trim())) return []
      return [
        line
          .replace(
            field,
            (_, name: string) =>
              (Object.hasOwn(values, name.trim()) && values[name.trim()]?.trim()) || '—',
          )
          .trim(),
      ]
    })
    .filter(Boolean)
  if (
    !lines.length ||
    (fields(mask.template_text).length &&
      !fields(mask.template_text).some((k) => Object.hasOwn(values, k) && values[k]?.trim()))
  )
    return ''
  return mask.shortcut_label + ': ' + lines.join(' | ')
}
export const exportModels = (models: Model[]) =>
  JSON.stringify(
    {
      format: 'evolui',
      version: 1,
      templates: models.map(({ title, category, body, specialty }) => ({
        title,
        category,
        body,
        specialty,
      })),
    },
    null,
    2,
  )
export function importModels(text: string): Model[] {
  if (text.length > 1_000_000) throw Error('Arquivo maior que 1 MB.')
  const v = JSON.parse(text)
  const arr = Array.isArray(v) ? v : v?.templates
  if (!Array.isArray(arr) || !arr.length || arr.length > 60)
    throw Error('Escolha um JSON com 1 a 60 modelos.')
  return arr.map((v, i) => {
    const valid = (s: unknown, max: number) => typeof s === 'string' && !!s.trim() && s.length <= max
    if (
      !v ||
      !valid(v.title, 100) ||
      !valid(v.body, 24000) ||
      !valid(v.specialty, 64) ||
      typeof v.category !== 'string' ||
      !Object.hasOwn(categories, v.category) ||
      'content' in v ||
      'exams_notes' in v
    )
      throw Error('Confira o formato do modelo ' + (i + 1) + '.')
    return {
      title: v.title.trim(),
      category: v.category,
      body: v.body,
      specialty: v.specialty.trim(),
    }
  })
}
