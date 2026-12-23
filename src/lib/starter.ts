import { id, owned, stamp, makeDraft, type Mask, type Model, type Data } from './domain.ts'
export const models: Model[] = [
  {
    title: 'Evolução diária',
    specialty: 'Clínica Médica',
    category: 'evolucao',
    body: 'Problemas ativos\n• \n\nEvolução nas últimas 24 horas\n\nSinais vitais\nPA:    | FC:    | FR:    | SpO₂:    | T:   \n\nExame físico\nGeral: \nCardiovascular: \nRespiratório: \nAbdome: \nExtremidades: \n\nAvaliação\n\nConduta discutida com a equipe\n• ',
  },
  {
    title: 'Primeira consulta',
    specialty: 'Ambulatório',
    category: 'anamnese',
    body: 'Queixa principal e duração\n\nHistória da doença atual\n\nRevisão de sistemas\n\nAntecedentes pessoais e familiares\n\nMedicações em uso e alergias\n\nHábitos e contexto social\n\nExame físico\n\nHipóteses e plano discutido\n',
  },
  {
    title: 'Retorno ambulatorial',
    specialty: 'Ambulatório',
    category: 'evolucao',
    body: 'Problemas acompanhados\n\nEvolução desde a última consulta\n\nAdesão, medicações e efeitos adversos\n\nExame físico dirigido\n\nAvaliação e plano\n',
  },
  {
    title: 'Registro SOAP',
    specialty: 'Medicina de Família',
    category: 'evolucao',
    body: 'S — Subjetivo\n\nO — Objetivo\n\nA — Avaliação\n\nP — Plano\n',
  },
  {
    title: 'Pós-operatório',
    specialty: 'Cirurgia',
    category: 'evolucao',
    body: 'Procedimento e dia pós-operatório\n\nIntercorrências\nDor e mobilidade: \nDieta e eliminações: \n\nExame físico\nFerida operatória: \nDrenos e débito: \n\nAvaliação e plano\n',
  },
  {
    title: 'Exame neurológico',
    specialty: 'Neurologia',
    category: 'exame',
    body: 'Consciência e funções corticais: \nNervos cranianos: \nForça e tônus: \nReflexos: \nSensibilidade: \nCoordenação: \nMarcha e equilíbrio: \n',
  },
  {
    title: 'Avaliação renal',
    specialty: 'Nefrologia',
    category: 'anamnese',
    body: 'Motivo da avaliação\n\nEvolução da função renal\n\nDiurese e balanço hídrico\n\nAntecedentes e exposições\n\nMedicações e alergias\n\nExame físico\n\nAvaliação e plano\n',
  },
  {
    title: 'Passagem de plantão',
    specialty: 'Geral',
    category: 'checklist',
    body: '☐ Situação e problemas ativos\n☐ Antecedentes relevantes\n☐ Alergias e medicações\n☐ Dispositivos e suporte\n☐ Resultados pendentes\n☐ Condutas combinadas e pontos de atenção\n',
  },
]
export const masks: Mask[] = [
  [
    'Laboratório',
    'Laboratório',
    'Hb {{Hb}}\nHt {{Ht}}\nLeuco {{Leucócitos}}\nPlaq {{Plaquetas}}\nNa {{Na}}\nK {{K}}\nUr {{Ureia}}\nCr {{Creatinina}}\nPCR {{PCR}}\nGlic {{Glicose}}\nMg {{Mg}}\nCa {{Ca}}\n{{Outros}}',
  ],
  [
    'Gasometria',
    'Gasometria',
    '{{Amostra}}\npH {{pH}}\npCO₂ {{pCO₂}}\npO₂ {{pO₂}}\nHCO₃ {{HCO₃}}\nBE {{BE}}\nSatO₂ {{SatO₂}}\nLactato {{Lactato}}\nFiO₂ {{FiO₂}}',
  ],
  [
    'ECG',
    'ECG',
    'Ritmo {{Ritmo}}\nFC {{FC}}\nEixo {{Eixo}}\nPR {{PR}}\nQRS {{QRS}}\nQTc {{QTc}}\n{{Achados}}\n{{Conclusão}}',
  ],
  ['Imagem', 'TC / RM', '{{Modalidade}}\n{{Região}}\n{{Contraste}}\n{{Achados}}\n{{Conclusão}}'],
  [
    'Culturas',
    'Cultura',
    'Amostra {{Amostra}}\n{{Resultado}}\nSensível a {{Sensível a}}\nResistente a {{Resistente a}}\n{{Observações}}',
  ],
  [
    'Urina',
    'EAS',
    'Densidade {{Densidade}}\npH {{pH}}\nProteínas {{Proteínas}}\nNitrito {{Nitrito}}\nLeucócitos {{Leucócitos}}\nHemácias {{Hemácias}}\n{{Outros}}',
  ],
].map(([exam_type, shortcut_label, template_text]) => ({
  exam_type,
  shortcut_label,
  template_text,
  specialty: 'Geral',
}))

export function example(uid: string): Data {
  const sample = (label: string, specialty: string, minutes: number, content: string) => ({
    ...makeDraft(uid, specialty, label, Date.now() - minutes * 60_000),
    updated_at: stamp(Date.now() - minutes * 60_000),
    content,
  })
  return {
    profiles: [
      { id: uid, revision: id(), display_name: 'Vinícius', default_specialty: 'Clínica Médica' },
    ],
    templates: models.map((m) => ({ ...m, ...owned(uid), shared: false })),
    exam_snippets: masks.map((m) => ({ ...m, ...owned(uid) })),
    library: [
      { ...models[3], title: 'SOAP de acompanhamento', id: id(), revision: id(), updated_at: stamp() },
    ],
    draft_evolutions: [
      sample(
        'Caso 1',
        'Clínica Médica',
        12,
        'Evolução diária\n\nSubjetivo\nRefere melhora da dispneia desde ontem. Aceitou a dieta e relata sono tranquilo. Sem novas queixas.\n\nObjetivo\nPA 118/76 mmHg  |  FC 78 bpm  |  SpO₂ 97% em ar ambiente\nConsciente e orientado. Respiração confortável em repouso.\n\nAvaliação e plano\nAguardando resultados dos exames para discussão com a equipe.',
      ),
      sample('Leito A', 'Cirurgia', 34, 'Pós-operatório\n\nIntercorrências\n\nExame físico\n'),
      sample(
        'Caso 2',
        'Ambulatório',
        83,
        'Retorno ambulatorial\n\nQueixa atual\n\nExame físico dirigido\n',
      ),
    ],
  }
}
