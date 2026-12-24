import { possibleId, redact } from './privacy.ts'

// Map the analyte, never infer its unit or meaning from the value. Keep ambiguous
// abbreviations (e.g. PCR) as written. A row is a reading aid, not an interpretation.
const vocabulary = [
  'Hemoglobina|Hb|Hgb',
  'Hematócrito|Ht|Hct',
  'Hemácias|Eritrócitos',
  'Leucócitos|Leuco|Leuc|WBC',
  'Plaquetas|Plaq|PLT',
  'Linfócitos',
  'Neutrófilos',
  'Monócitos',
  'Basófilos',
  'Eosinófilos',
  'Bastonetes',
  'Segmentados',
  'Reticulócitos',
  'VCM',
  'HCM',
  'CHCM',
  'RDW',
  'VPM',
  'VHS',
  'TP',
  'TTPa',
  'INR|RNI',
  'Fibrinogênio',
  'Ferritina',
  'Ferro',
  'Transferrina',
  'Glicose|Glic|Glicemia',
  'HGT',
  'HbA1c',
  'Insulina',
  'Ureia|Ur',
  'Creatinina|Cr|Creat',
  'TFG|eTFG',
  'Sódio|Na',
  'Potássio|K',
  'Magnésio|Mg',
  'Cálcio|Ca',
  'Cloro|Cl|Cloreto',
  'Fósforo|P',
  'Albumina',
  'Proteínas',
  'Bilirrubina',
  'BT',
  'BD',
  'BI',
  'AST|TGO',
  'ALT|TGP',
  'FA',
  'GGT',
  'Amilase',
  'Lipase',
  'Lactato',
  'LDH|DHL',
  'PCR',
  'Procalcitonina',
  'Troponina',
  'CK|CPK',
  'Colesterol',
  'LDL',
  'HDL',
  'VLDL',
  'Triglicerídeos',
  'TSH',
  'T4L',
  'T3',
  'PTH',
  'Vitamina',
  'β-hCG|BHCG',
  'pH',
  'pCO2|PaCO2',
  'pO2|PaO2',
  'HCO3',
  'BE',
  'SatO2|SaO2|SpO2',
  'Proteinúria',
  'Albuminúria',
  'VDRL',
  'HBsAg',
]
const normalize = (s: string) =>
  s.toLowerCase().normalize('NFD').replace(/\p{M}/gu, '').replace(/₂/g, '2').replace(/₃/g, '3')
const terms = new Map<string, { word: string; exam: string }>()
for (const line of vocabulary) {
  const names = line.split('|')
  for (const word of names) terms.set(normalize(word), { word, exam: names[0] })
}
export const dictionaryWords = Array.from(terms.values(), (v) => v.word)
  .filter((w) => w.length >= 5 && /^\p{L}+$/u.test(w))
  .sort((a, b) => a.localeCompare(b, 'pt'))
export type Alias = { from: string; to: string }
const common: Alias[] = [
  { from: 'HemogIobina', to: 'Hemoglobina' },
  { from: 'Creatinlna', to: 'Creatinina' },
  { from: 'Leucocltos', to: 'Leucócitos' },
  { from: 'Piaquetas', to: 'Plaquetas' },
  { from: 'Sodlo', to: 'Sódio' },
  { from: 'Potasslo', to: 'Potássio' },
  { from: 'Giicose', to: 'Glicose' },
  { from: 'Uréla', to: 'Ureia' },
  { from: 'Heinoglobina', to: 'Hemoglobina' },
  { from: 'Cálclo', to: 'Cálcio' },
]
// Bounded Damerau-Levenshtein distance, with cheaper OCR confusions.
function distance(a: string, b: string) {
  let prev: number[] = [],
    row = Array.from({ length: b.length + 1 }, (_, i) => i)
  for (let i = 1; i <= a.length; i++) {
    const next = [i]
    for (let j = 1; j <= b.length; j++) {
      const x = a[i - 1],
        y = b[j - 1]
      const cost =
        x === y ? 0 : ['il1', 'o0', 'rn', 'uv'].some((g) => g.includes(x) && g.includes(y)) ? 0.35 : 1
      next[j] = Math.min(next[j - 1] + 1, row[j] + 1, row[j - 1] + cost)
      if (i > 1 && j > 1 && x === b[j - 2] && a[i - 2] === y)
        next[j] = Math.min(next[j], prev[j - 2] + 0.8)
    }
    prev = row
    row = next
  }
  return row[b.length]
}
export function permitted(pair: Alias) {
  if (
    !pair ||
    typeof pair.from !== 'string' ||
    typeof pair.to !== 'string' ||
    !dictionaryWords.includes(pair.to) ||
    !/^\p{L}[\p{L}01]{2,23}\p{L}$/u.test(pair.from)
  )
    return false
  const a = normalize(pair.from),
    b = normalize(pair.to)
  return !terms.has(a) && distance(a, b) <= Math.min(3, Math.ceil(b.length / 4))
}
function matcher(aliases: Alias[]) {
  const fixed = new Map(
    [...common, ...aliases.filter(permitted)].map((p) => [normalize(p.from), p.to]),
  )
  const cache = new Map<string, string>()
  function match(input: string) {
    const key = normalize(input)
    if (cache.has(key)) return cache.get(key)!
    let best = '',
      score = Infinity,
      second = Infinity
    if (key.length >= 6 && key.length <= 22 && cache.size < 256) {
      for (const term of dictionaryWords) {
        const target = normalize(term)
        if (Math.abs(key.length - target.length) > 1) continue
        const d = distance(key, target)
        if (d < score) {
          second = score
          score = d
          best = term
        } else second = Math.min(second, d)
      }
    }
    const found = score <= (key.length >= 9 ? 1.45 : 1) && second - score >= 0.65 ? best : ''
    if (cache.size < 256) cache.set(key, found)
    return found
  }
  return (input: string) => {
    const key = normalize(input)
    const exact = terms.get(key)
    if (exact) {
      const word =
        input.length >= 5 && /^\p{L}+$/u.test(input) && !/[A-Z].*[A-Z]/.test(exact.word)
          ? exact.word
          : input
      return { word, exam: exact.exam }
    }
    const word = fixed.get(key) || match(input)
    if (word) return terms.get(normalize(word))
  }
}

const valueStart =
  /^[ \t]*(?:[:=]|\.{2,})?[ \t]*(?:[<>≤≥]=?[ \t]*)?[+−-]?(?:\d|[OolI][\d.,]|[.,]\d|(?:n[ãa]o[ \t]+)?(?:reagente|detect[aá]vel)|positivo|negativo)/iu
const reading =
  /^[ \t]*(?:[:=]|\.{2,})?[ \t]*((?:[<>≤≥]=?[ \t]*)?[+−-]?(?:[\dOolI]+(?:[.,][\dOolI]+)*|[.,]\d+)|(?:n[ãa]o[ \t]+)?(?:reagente|detect[aá]vel)|positivo|negativo)(?=$|[^\p{L}\d]|(?:[umnpµμkdf]?(?:g|mol|eq|l|ui|u)|mmhg)\b)/iu
const unitPattern =
  /^[ \t]*(mm\s?Hg|(?:(?:[x×][ \t]*)?10(?:\^?[369]|[³⁶⁹])|(?:milh[õo]es|mil|c[ée]lulas|c[ée]l)\.?)?[ \t]*\/(?:mm[³3]|[uµμ]L|L)|(?:[munpfkµμd]?(?:g|mol|eq|UI|U|L|osm)|mm|mg|ng|pg|[uμµ]g)(?:\/(?:[mdµμu]?L|dia|24h|h|min(?:\/1[.,]73\s?m[²2])?|g(?:Cr)?|kg|mm[³3]))?|%|segundos?|seg|s|fL|UI)(?![\p{L}\d/])/iu
export type Result = { name: string; value: string; unit: string; uncertain: boolean }
function scan(text: string, aliases: Alias[]) {
  const match = matcher(aliases)
  const rows: Result[] = [],
    repairs: string[] = []
  const output = text.replace(
    /(?<![\p{L}\d])(?:β-hCG|[\p{L}][\p{L}\d₂₃]{0,24})(?![\p{L}\d])/giu,
    (input: string, index: number) => {
      const after = text.slice(index + input.length, index + input.length + 90)
      const number = valueStart.test(after)
      if (!number) return input
      const entry = match(input)
      if (!entry) return input
      const found = after.match(reading)
      const rest = found ? after.slice(found[0].length) : after
      const value = found?.[1] || ''
      const unit = found ? (rest.match(unitPattern)?.[1] || '').trim() : ''
      const uncertain =
        !found ||
        (/[\d.,]/.test(value) && /[oIl]/i.test(value)) ||
        /^[.,]\d|^[.,][ \t]*(?:$|[a-z])|^[ \t]*[-−–][ \t]*\d|^[/:]\d/iu.test(rest)
      rows.push({ name: entry.exam, value, unit, uncertain })
      if (entry.word !== input) repairs.push(input + ' → ' + entry.word)
      return entry.word
    },
  )
  return { output, rows, repairs: [...new Set(repairs)] }
}

// Closed, auditable edits keep clinical facts out of an unconstrained rewrite.
const clinical: [RegExp, string][] = [
  [/\bpcte\b/giu, 'paciente'],
  [/\b(?:queixa-se de|se queixa de)\b/giu, 'refere'],
  [/\bdor de cabe[cç]a\b/giu, 'cefaleia'],
  [/\bfalta de ar\b/giu, 'dispneia'],
  [/\bdor (?:na barriga|de barriga)\b/giu, 'dor abdominal'],
  [/\bdor no peito\b/giu, 'dor torácica'],
  [/\benjoo\b/giu, 'náusea'],
  [/\benjoos\b/giu, 'náuseas'],
  [/\bha(?= +\d+ *(?:dias?|meses|m[eê]s|semanas?|anos?|horas?|minutos?|h|min)\b)/giu, 'há'],
  [/\bnao\b/giu, 'não'],
  [/\bvomitos?\b/giu, 'vômito'],
  [/\bnauseas?\b/giu, 'náusea'],
  [/\bintercorrencias?\b/giu, 'intercorrência'],
  [/\bmedicacoes\b/giu, 'medicações'],
  [/\bambulatorio\b/giu, 'ambulatório'],
  [/\bhipertensao\b/giu, 'hipertensão'],
  [/\bpressao\b/giu, 'pressão'],
  [/\bavaliacao\b/giu, 'avaliação'],
  [/\bevolucao\b/giu, 'evolução'],
  [/\bexame fisico\b/giu, 'exame físico'],
]
function clinicalText(line: string) {
  for (const [pattern, value] of clinical)
    line = line.replace(pattern, (old: string) => {
      const plural = old.toLowerCase().endsWith('s') && !value.endsWith('s') && !value.includes(' ')
      const term = value + (plural ? 's' : '')
      return /^\p{Lu}/u.test(old) ? term[0].toUpperCase() + term.slice(1) : term
    })
  return line
    .replace(/(\p{L})[ \t]+([,.])/gu, '$1$2')
    .replace(/(\p{Ll}{2})([.,])(?=\p{Ll})/gu, '$1$2 ')
    .replace(
      /(^\s*|[.!?]\s+)(paciente|refere|nega|sem|relata|apresenta|em uso|mantém|evolui|ao exame|queixa|retorna|com|dor|cefaleia|dispneia|não|há)\b/giu,
      (_, p: string, s: string) => p + s[0].toUpperCase() + s.slice(1),
    )
    .replace(
      /^(\s*)(nega|refere|relata|mantém|apresenta|evolui|sem|paciente|não|ao exame|retorna|em uso|há|cefaleia|dispneia|dor)\b(.*\p{Ll}{3})$/iu,
      (_, pre: string, start: string, rest: string) => pre + start + rest + '.',
    )
}
export function reviewText(text: string, aliases: Alias[] = [], writing = false) {
  const { clean, removed } = redact(text)
  const report = clean
    .replace(/\baltera[cç][oõ]es\b/giu, (v) => (/^\p{Lu}/u.test(v) ? 'Alterações' : 'alterações'))
    .replace(/\bconclusao\b/giu, (v) => (/^\p{Lu}/u.test(v) ? 'Conclusão' : 'conclusão'))
    .replace(/\bimpressao\b/giu, (v) => (/^\p{Lu}/u.test(v) ? 'Impressão' : 'impressão'))
  const scanned = scan(report, aliases)
  const proposal = writing ? scanned.output.split('\n').map(clinicalText).join('\n') : scanned.output
  return { ...scanned, clean, removed, proposal }
}

// Reject unconstrained generations. Numeric expressions, case-sensitive units,
// side, line order, negations, drugs and unrecognized words are locked. The
// model may select phrasing from these equivalents and fix common orthography.
const accents =
  'clínico clínica clínicos clínicas estável estáveis cardíaco cardíaca respiratório respiratória hidratação náusea náuseas vômito vômitos não evolução avaliação abdômen físico orofaringe ausculta pressão história prévia prévio início tontura após diálise última último últimas últimos insuficiência consciência frequência cardíacas torácica observação medicação medicações referência família orientações vômitos diarreia ausência hálito urinário palpação inapetência lúcido lúcida hipóteses diagnóstico conduta orientação internação saturação ambulatório admissão síncope há'.split(
    ' ',
  )
const flexible = new Set(
  [
    ...accents,
    ...'paciente relata refere informa nega febre sem queixa queixas dor cefaleia dispneia tosse apresenta exame retorno retorna evolui ao em com de da do e ontem hoje mantida mantido durante lombar abdominal seca produtiva quadro dias horas'.split(
      ' ',
    ),
  ].map(normalize),
)
function fingerprint(s: string) {
  const parts = s.split('\n').map((line) => {
    // Normalize only a short list of equivalent expressions.
    const words = line
      .replace(/\b(?:relata|refere|informa)\b/giu, 'refere')
      .replace(/\b(?:queixa-se de|se queixa de)\b/giu, 'refere')
      .replace(/\b(?:dor de cabe[cç]a|cefaleia)\b/giu, 'cefaleia')
      .replace(/\b(?:falta de ar|dispneia)\b/giu, 'dispneia')
      .replace(/\b(?:dor no peito|dor torácica)\b/giu, 'dor torácica')
      .replace(/\b(?:em uso de|faz uso de)\b/giu, 'em uso de')
      .replace(/\b(?:no momento|atualmente)\b/giu, 'atualmente')
      .replace(
        /(\p{L}{2})[,.]?\s+(?=(?:nega|refere|relata|mantém|apresenta|evolui|retorna)\b)/giu,
        '$1 ',
      )
      .replace(/(\p{L}{2})\.$/u, '$1')
    return (
      words.match(/\d+(?:[.,:/]\d+)*|\p{L}+|[^\s]/gu)?.map((w) => {
        const key = normalize(w)
        if (flexible.has(key) && (w.toLowerCase() === key || accents.includes(w.toLowerCase())))
          return key
        return w
      }) || []
    )
  })
  return JSON.stringify(parts)
}
export function equivalent(source: string, candidate: string) {
  if (!candidate.trim() || possibleId(candidate) || source.length > 600 || candidate.length > 900)
    return false
  const measures = (s: string) =>
    s
      .match(
        /[<>≤≥=+−-]?\s*\d+(?:[.,:/]\d+)*(?:[ \t]*(?:%|[A-Za-zµμ]+(?:\/[A-Za-zµμ]+)?)(?!\p{L}))?/gu,
      )
      ?.map((x) =>
        x
          .trim()
          .replace(/[ \t]/g, '')
          .replace(/(dias?|horas?|semanas?|meses?|anos?|vezes?)$/i, (v) => v.toLowerCase()),
      )
  return (
    fingerprint(source) === fingerprint(candidate) &&
    JSON.stringify(measures(source)) === JSON.stringify(measures(candidate))
  )
}
