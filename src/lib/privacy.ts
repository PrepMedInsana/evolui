// Best-effort triage for Brazilian documents. All processing is local.
// Restrict ambiguous labels to the start of a column ("e responsável:" is
// a legitimate guide field). Avoid swallowing an exam on the same PDF line.
const labels = [
  /(?:n[o0]me(?:[ \t]+(?:completo|social|d[oa][ \t]+paciente|da[ \t]+m[ãa]e))?|pac[i1l]ente|endere[cç]o|telefone|celular|e-?mail|filia[cç][ãa]o|registro|matr[íi]cula|m[ée]dico[ \t]+solicitante|dn|d\.n\.|c[oó]digo[ \t]+do[ \t]+paciente)[ \t]*[:#=]/u,
  /(?<!\p{L} )(?:solicitante|respons[áa]vel|m[ãa]e)[ \t]*[:#=]/u,
  /(?:atendimento|id)[ \t]*[:#=][ \t]*(?=\d)/u,
  /(?:cpf|cns|rg|cart[ãa]o[ \t]+(?:do[ \t]+)?sus|prontu[áa]rio|(?:data|dt\.?)[ \t]+(?:de[ \t]+)?nasc(?:imento)?\.?|nasc(?:imento)?\.?|identidade|registro|telefone|celular|dn|cep|matr[íi]cula)[ \t]*(?:n[°ºo.]*)?[ \t]*(?:[:#=]|(?=[(+\d]))/u,
  /n[o0]me[ \t]+(?:d[oa][ \t]+paciente[ \t]+)?(?=\p{L})/u,
]
const header = new RegExp(
  '(?:^|(?<=[\\s|;,•]))(?:' + labels.map((r) => r.source).join('|') + ')',
  'giu',
)
const boundary =
  /[|;•]|\s+(?=(?:refere|relata|nega|apresenta|admitid[ao]|em\s+uso|com\s+dor|queixa|resultado|coleta|exames?|laudo|material)\b|\d{1,3}\s+anos\b|(?:hb|ht|leuco|plaq|na|k|cr|ur|mg|ca|pcr|hemog\p{L}{3,12}|hemat[oó]crito|creat\p{L}{3,12}|s[oó]d\p{L}{2}|pot[aá]ssio|glic\p{L}{2,7}|ureia|leuc[oó]citos|plaquetas|troponina|colesterol|tsh|hba1c)\s*[:=]?\s*[><≤≥+\-−]?\s*\d)/iu
const personal =
  /[\w.+-]{1,80}@[\w.-]{1,180}\.\w{2,20}|\b\d{3}\.?\d{3}\.?\d{3}-?\d{2}\b|\b\d{3} ?\d{4} ?\d{4} ?\d{4}\b|(?:\+55\s*)?(?:\(\d{2}\)\s*|\b\d{2}[\s-])9?\d{4}[- ]?\d{4}\b|\b9\d{4}-\d{4}\b/giu
const namedPatient =
  /\b(?:Paciente|PACIENTE|paciente|Sr\.|Sra\.)[ \t]+(?!(?:EM|Em|Com|COM|Sem|SEM|Nega|NEGA|Refere|REFERE|Relata|RELATA|Apresenta|APRESENTA|Foi|FOI|Adult[oa]|ADULT[OA]|Estável|ESTÁVEL|Sexo|SEXO|Alerta|ALERTA)\b)\p{Lu}[\p{L}'’-]{1,30}(?:[ \t]+(?:(?:[dD][aeo]s?|D[AEOS]+)[ \t]+)?\p{Lu}[\p{L}'’-]{1,30}){1,5}/gu
const loneLabel =
  /^(?:n[o0]me|paciente|nome do paciente|m[ãa]e|respons[áa]vel|cpf|cns|prontu[áa]rio|nasc(?:imento)?|data de nascimento|dn)\s*[:#=]?\s*$/i
const resume =
  /^(?:exames?|laudo|coleta|resultado|conclus[ãa]o|material|hemograma|bioqu[íi]mica|refere|relata|nega)\b|^\p{L}{1,25}\s*[:=]?\s*[<>≤≥]?\s*\d/iu

export function possibleId(text: string) {
  return (
    [header, personal, namedPatient].some((re) => {
      re.lastIndex = 0
      return re.test(text)
    }) ||
    text
      .split('\n')
      .slice(0, -1)
      .some((line) => loneLabel.test(line.trim()))
  )
}

export function redact(text: string) {
  let removed = 0,
    next = false
  const lines: string[] = []
  for (const raw of text.replace(/\r\n?/g, '\n').split('\n')) {
    const line = raw.trim()
    if (loneLabel.test(line) && (text.includes('\n') || /[:#=]/.test(line))) {
      removed++
      next = true
      continue
    }
    if (next && line) {
      next = false
      if (!resume.test(line)) {
        removed++
        continue
      }
    }
    const before = removed
    let safe = raw.replace(namedPatient, () => {
      removed++
      return 'Paciente'
    })
    header.lastIndex = 0
    const matches = [...safe.matchAll(header)]
    // Work left-to-right over disjoint slices, including on very long OCR lines.
    const original = safe
    if (matches.length) {
      safe = original.slice(0, matches[0].index)
      for (let i = 0; i < matches.length; i++) {
        const m = matches[i]
        const after = original.slice(m.index! + m[0].length, matches[i + 1]?.index)
        const at = after.search(boundary)
        if (at >= 0) safe += after.slice(at)
        removed++
      }
    }
    safe = safe.replace(personal, () => {
      removed++
      return ''
    })
    if (removed !== before) {
      safe = safe.replace(/^[\s|;•,]+|[\s|;•,]+$/g, '').replace(/ {2,}/g, ' ')
      if (!safe) continue
    }
    lines.push(safe)
  }
  return { clean: lines.join('\n'), removed }
}
