import type { Mask, Model } from './domain.ts'

// As rotinas são estruturas vazias do aplicativo. Não se misturam à biblioteca
// pessoal nem precisam ser semeadas novamente no banco após uma atualização.
export const routines = ['Enfermaria', 'Ambulatório', 'Vascular', 'Parecer e alta'] as const
type Routine = (typeof routines)[number]
type Blueprint = {
  id: string
  title: string
  specialty: string
  category: Model['category']
  routines: Routine[]
  keywords: string
  labels: string[]
}
export type Guide = Blueprint & { body: string; revision: string; updated_at: string }
const ward: Routine = 'Enfermaria'
const clinic: Routine = 'Ambulatório'
const vascular: Routine = 'Vascular'
const liaison: Routine = 'Parecer e alta'
const surgery = 'Cirurgia Vascular'
const ob = 'Ginecologia e Obstetrícia'
const medicine = 'Clínica Médica'
const endocrine = 'Endocrinologia'
function guide(
  id: string,
  title: string,
  specialty: string,
  category: Model['category'],
  routines: Routine[],
  labels: string[],
  keywords = '',
): Blueprint {
  return { id: 'guia-' + id, title, specialty, category, routines, labels, keywords }
}
const designs: Blueprint[] = [
  guide(
    'visita',
    'Visita de enfermaria',
    medicine,
    'evolucao',
    [ward],
    [
      'Problemas ativos e dia de internação',
      'Intercorrências nas últimas 24 h',
      'Queixas e evolução',
      'Controles de 24 h',
      'Suporte e dispositivos',
      'Dieta, diurese, evacuação e sono',
      'Exame físico dirigido',
      'Antimicrobianos e culturas',
      'Exames relevantes',
      'Avaliação por problema',
      'Plano discutido',
      'Pendências e responsável',
    ],
    'rotina diária evolução clínica médica sinais vitais balanço atb',
  ),
  guide(
    'primeira',
    'Consulta inicial',
    'Ambulatório',
    'anamnese',
    [clinic],
    [
      'Queixa principal e duração',
      'História da doença atual',
      'Revisão de sistemas',
      'Antecedentes pessoais e cirurgias',
      'Medicamentos em uso, dose e frequência',
      'Alergias e reações',
      'História familiar',
      'Hábitos e contexto social',
      'Sinais vitais e antropometria',
      'Exame físico',
      'Exames disponíveis',
      'Hipóteses e avaliação',
      'Plano discutido e retorno',
    ],
    'primeira consulta qp hda hpp muc isda',
  ),
  guide(
    'turno',
    'Passagem de casos',
    'Geral',
    'checklist',
    [ward],
    [
      'Resumo do caso',
      'Problemas e riscos ativos',
      'Mudanças no turno',
      'Suporte e acessos',
      'Controles e balanço',
      'Resultados relevantes',
      'Pendências e horários',
      'Ações combinadas e responsável',
      'Quando chamar a equipe',
    ],
    'passômetro passagem de plantão lista visita interconsulta',
  ),
  guide(
    'controle',
    'Controles de 24 horas',
    medicine,
    'evolucao',
    [ward],
    [
      'Período',
      'PA mínima e máxima',
      'FC',
      'FR',
      'SpO₂ e suporte',
      'Temperatura',
      'Glicemias e horários',
      'Dieta e aceitação',
      'Entradas',
      'Diurese',
      'Outras perdas e drenos',
      'Balanço informado',
      'Evacuação',
      'Intercorrências',
    ],
    'sinais vitais hgt 24h temperatura sat balanço hídrico',
  ),
  guide(
    'admissao',
    'Admissão hospitalar',
    medicine,
    'anamnese',
    [ward],
    [
      'Motivo da internação',
      'História e cronologia',
      'Problemas ativos',
      'Antecedentes e cirurgias',
      'Alergias e reações',
      'Medicações de uso contínuo',
      'Hábitos e antecedentes familiares',
      'Funcionalidade habitual',
      'Sinais vitais',
      'Exame físico por sistemas',
      'Dispositivos e suporte',
      'Exames disponíveis',
      'Hipóteses',
      'Plano inicial discutido',
      'Pendências',
    ],
    'enfermaria qp hda hpma ap muc hpp',
  ),
  guide(
    'retorno',
    'Seguimento em ambulatório',
    'Ambulatório',
    'evolucao',
    [clinic],
    [
      'Problemas em acompanhamento',
      'Mudanças desde a última consulta',
      'Queixas atuais',
      'Tratamento em uso e adesão',
      'Efeitos adversos e alergias',
      'Exame dirigido',
      'Resultados novos',
      'Avaliação e metas discutidas',
      'Plano e orientações',
      'Retorno e pendências',
    ],
    'retorno ambulatorial consulta revisão',
  ),
  guide(
    'vascular',
    'Primeira consulta vascular',
    surgery,
    'anamnese',
    [vascular, clinic],
    [
      'Motivo e lateralidade',
      'História e evolução dos sintomas',
      'Dor, claudicação e limitação funcional',
      'Feridas e edema',
      'Antecedentes e intervenções vasculares',
      'Comorbidades e tabagismo',
      'Medicações e alergias',
      'Exame vascular à direita',
      'Exame vascular à esquerda',
      'Pulsos e perfusão',
      'ITB se disponível',
      'Exames de imagem',
      'Avaliação',
      'Plano e retorno',
    ],
    'daop isquemia doença arterial venosa varizes mid mie mmii hda',
  ),
  guide(
    'internacao-vascular',
    'Admissão vascular',
    surgery,
    'anamnese',
    [vascular, ward],
    [
      'Motivo da internação',
      'História do quadro atual',
      'Procedimentos prévios e lateralidade',
      'Antecedentes e riscos',
      'Uso contínuo e alergias',
      'Exame geral',
      'Membro direito',
      'Membro esquerdo',
      'Pulsos e perfusão',
      'Feridas e curativos',
      'Exames laboratoriais e de imagem',
      'Avaliação vascular',
      'Plano discutido e pendências',
    ],
    'hpma ap muc pulsos mid mie',
  ),
  guide(
    'membros',
    'Exame vascular dos membros',
    surgery,
    'exame',
    [vascular, ward, clinic],
    [
      'Território e lateralidade',
      'Temperatura, coloração e enchimento capilar',
      'Pulsos à direita por segmento',
      'Pulsos à esquerda por segmento',
      'Doppler portátil e ITB se aferidos',
      'Sensibilidade e motricidade',
      'Edema, varizes e pele',
      'Ferida, localização, dimensões e aspecto',
      'Curativo e observações',
    ],
    'arterial venoso mmii mmss mid mie itb perfusão',
  ),
  guide(
    'fav',
    'Acesso para hemodiálise',
    surgery,
    'evolucao',
    [vascular, clinic],
    [
      'Motivo e modalidade de diálise',
      'Acesso atual, local e lado',
      'História de acessos anteriores',
      'Uso e intercorrências nas sessões',
      'Inspeção do trajeto e pele',
      'Frêmito e sopro',
      'Perfusão distal e pulsos',
      'Doppler transcrito',
      'Avaliação e plano',
      'Retorno',
    ],
    'fav fístula arteriovenosa nefrologia retorno vascular',
  ),
  guide(
    'pos-op',
    'Revisão pós-operatória',
    surgery,
    'evolucao',
    [vascular, clinic, ward],
    [
      'Procedimento, lado e dia pós-operatório',
      'Evolução e intercorrências',
      'Dor e mobilidade',
      'Dieta e eliminações',
      'Ferida, curativo e drenos',
      'Perfusão e pulsos distais',
      'Exames recentes',
      'Avaliação e conduta discutida',
      'Pendências e seguimento',
    ],
    'retorno cirurgia vascular pós operatório po',
  ),
  guide(
    'parecer',
    'Resposta de parecer vascular',
    surgery,
    'evolucao',
    [vascular, liaison],
    [
      'Pergunta da equipe solicitante',
      'Hipóteses e história atual',
      'Antecedentes e medicamentos',
      'Alergias',
      'Exame geral',
      'Exame vascular por lado',
      'Pulsos e ITB se aferido',
      'Exames relevantes',
      'Impressão da equipe',
      'Resposta à pergunta',
      'Conduta discutida e reavaliação',
    ],
    'parecer interconsulta tvp gestação edema',
  ),
  guide(
    'interconsulta',
    'Solicitação de interconsulta',
    'Geral',
    'evolucao',
    [liaison, ward, clinic],
    [
      'Especialidade solicitada',
      'Pergunta clínica',
      'Motivo e prioridade discutida',
      'Resumo e evolução',
      'Achados relevantes',
      'Exames e tratamentos já realizados',
      'Objetivo da avaliação',
    ],
    'encaminhamento pedido parecer justificativa',
  ),
  guide(
    'solicitacao',
    'Justificativa de exame',
    'Geral',
    'checklist',
    [liaison, clinic],
    [
      'Exame solicitado',
      'Região e lateralidade',
      'Hipótese ou problema clínico',
      'Achados e exames prévios',
      'Pergunta a esclarecer',
      'Indicação e justificativa discutidas',
      'Pendências para solicitação',
    ],
    'pedido exames apac regulação autorização',
  ),
  guide(
    'internar',
    'Justificativa de internação',
    'Geral',
    'checklist',
    [liaison, ward],
    [
      'Motivo da solicitação',
      'Sinais e sintomas relevantes',
      'Hipótese principal',
      'Exames que sustentam a indicação',
      'Justificativa de internação',
      'Procedimento proposto pela equipe',
      'Pendências',
    ],
    'aih admissão regulação laudo',
  ),
  guide(
    'alta',
    'Resumo de alta hospitalar',
    'Geral',
    'evolucao',
    [liaison, ward],
    [
      'Motivo da internação',
      'Diagnósticos e problemas acompanhados',
      'Síntese da evolução',
      'Procedimentos e intercorrências',
      'Exames relevantes',
      'Condição na alta',
      'Medicações conciliadas pela equipe',
      'Cuidados e orientações discutidas',
      'Sinais de alerta explicados',
      'Resultados pendentes e responsável',
      'Seguimento e retorno',
    ],
    'relatório sumário alta hospitalar',
  ),
  guide(
    'cirurgia',
    'Registro de procedimento',
    'Cirurgia',
    'evolucao',
    [ward, vascular],
    [
      'Indicação',
      'Procedimento realizado e lateralidade',
      'Técnica e acesso descritos',
      'Achados',
      'Materiais e dispositivos',
      'Intercorrências',
      'Condição ao término',
      'Destino e plano pós-operatório discutido',
    ],
    'nota operatória descrição cirúrgica',
  ),
  guide(
    'diabetes',
    'Acompanhamento do diabetes',
    endocrine,
    'evolucao',
    [clinic],
    [
      'Tipo e tempo de diagnóstico',
      'Evolução e queixas',
      'Medicações e horários relatados',
      'Aplicação, técnica e adesão',
      'Glicemias por período',
      'Episódios de hipoglicemia',
      'Alimentação e atividade física',
      'Exame físico e pés',
      'Exames e rastreios disponíveis',
      'Itens discutidos com a equipe',
      'Plano e retorno',
    ],
    'endócrino dm1 dm2 hgt glicemia capilar insulina sensor',
  ),
  guide(
    'diario',
    'Recordatório alimentar e hídrico',
    endocrine,
    'anamnese',
    [clinic],
    [
      'Período e rotina',
      'Café da manhã',
      'Lanche da manhã',
      'Almoço',
      'Lanche da tarde',
      'Jantar',
      'Ceia',
      'Líquidos, volume e horários',
      'Glicemias relacionadas',
      'Observações',
    ],
    'diário alimentar água nutrição recordatório hídrico',
  ),
  guide(
    'prenatal',
    'Consulta de pré-natal',
    ob,
    'anamnese',
    [clinic],
    [
      'Idade gestacional e método de estimativa',
      'História obstétrica',
      'Antecedentes e riscos',
      'Queixas e intercorrências',
      'Medicamentos e alergias',
      'Sinais vitais e peso',
      'Exame obstétrico realizado',
      'Exames e ultrassonografia',
      'Vacinação referida',
      'Avaliação da equipe',
      'Orientações e sinais de alerta discutidos',
      'Plano e retorno',
    ],
    'go gestante gestação obstetrícia prenatal',
  ),
  guide(
    'gineco',
    'Consulta ginecológica',
    ob,
    'anamnese',
    [clinic],
    [
      'Queixa e evolução',
      'Ciclo e padrão de sangramento',
      'História ginecológica e obstétrica',
      'Sintomas associados',
      'Métodos contraceptivos e planos reprodutivos',
      'Antecedentes e medicações',
      'Exame realizado',
      'Exames e rastreios prévios',
      'Avaliação e plano discutido',
      'Retorno',
    ],
    'go ginecologia sop',
  ),
  guide(
    'pediatria',
    'Puericultura e alimentação',
    'Pediatria',
    'anamnese',
    [clinic],
    [
      'Faixa etária e motivo',
      'História e intercorrências',
      'Antecedentes perinatais',
      'Alimentação e aceitação',
      'Sono e eliminações',
      'Desenvolvimento e rotina',
      'Vacinação conferida',
      'Crescimento e medidas',
      'Exame físico',
      'Avaliação',
      'Orientações discutidas e retorno',
    ],
    'pediatria introdução alimentar ped criança',
  ),
  guide(
    'medicacoes',
    'Conferência de medicações',
    'Geral',
    'checklist',
    [clinic, ward, liaison],
    [
      'Fonte da informação',
      'Medicações e apresentações',
      'Doses, vias e horários relatados',
      'Uso efetivo e adesão',
      'Alergias e reações',
      'Divergências a esclarecer',
      'Mudanças confirmadas pela equipe',
      'Orientações e pendências',
    ],
    'mapa reconciliação medicamentosa uso contínuo muc',
  ),
]
export function serialize(guide: Blueprint, values: string[]) {
  return (
    guide.title +
    '\n\n' +
    guide.labels.map((label, i) => label + ': ' + (values[i] || '').replace(/\n/g, '\n  ')).join('\n')
  )
}
export const guides: Guide[] = designs.map((g) => ({
  ...g,
  body: serialize(g, []),
  revision: g.id,
  updated_at: '',
}))
export const isGuide = (item: Model & { id: string }): item is Guide =>
  item.id.startsWith('guia-') && 'labels' in item
// O formato é texto simples, inclusive ao alternar dispositivos. Se alguém
// mudar a estrutura à mão, o editor livre preserva a nota integralmente.
export function readGuide(text: string) {
  const title = text.split('\n', 1)[0]
  const guide = guides.find((g) => g.title === title)
  if (!guide || !text.startsWith(title + '\n\n')) return
  const lines = text.slice(title.length + 2).split('\n')
  const values: string[] = []
  for (const line of lines) {
    if (line.startsWith('  ') && values.length) {
      values[values.length - 1] += '\n' + line.slice(2)
      continue
    }
    const label = guide.labels[values.length]
    if (!label || !line.startsWith(label + ':')) return
    values.push(line.slice(label.length + 1).replace(/^ /, ''))
  }
  if (values.length === guide.labels.length) return { guide, values }
}
export function printable(text: string) {
  const form = readGuide(text)
  if (!form) return text
  const rows = form.values.flatMap((v, i) =>
    v.trim() ? [form.guide.labels[i] + ': ' + v.trim()] : [],
  )
  return rows.length ? form.guide.title + '\n\n' + rows.join('\n') : ''
}
export const searchMatch = (source: string, query: string) =>
  query.split(/\s+/).every((token) => source.includes(token))
export const extraMasks: (Mask & { id: string; revision: string })[] = [
  ['Controles', 'Sinais vitais', medicine, 'PA|FC|FR|SpO₂|Suporte|Temperatura|Outros'],
  [
    'Laboratório',
    'HGT',
    endocrine,
    'Jejum|Após café|Antes do almoço|Após almoço|Antes do jantar|Após jantar|Ao deitar|Madrugada|Observações',
  ],
  [
    'Controles',
    'Balanço hídrico',
    medicine,
    'Entradas|Diurese|Drenos|Outras perdas|Balanço informado|Observações',
  ],
  [
    'Imagem',
    'Doppler arterial',
    surgery,
    'Região|Lado|Segmentos|Perviedade|Padrão de fluxo|Velocidades|Estenoses descritas|Outros achados|Conclusão',
  ],
  [
    'Imagem',
    'Doppler venoso',
    surgery,
    'Região|Lado|Sistema profundo|Sistema superficial|Compressibilidade|Fluxo|Refluxo|Outros achados|Conclusão',
  ],
  [
    'Imagem',
    'Doppler de FAV',
    surgery,
    'Local e lado|Artéria nutridora|Anastomose|Veia de drenagem|Diâmetro|Profundidade|Fluxo|Achados|Conclusão',
  ],
  [
    'Laboratório',
    'Função renal',
    'Nefrologia',
    'Ureia|Creatinina|TFG informada|Na|K|Bicarbonato|Ca|P|Relação albumina/creatinina|Outros',
  ],
  ['Laboratório', 'Perfil hepático', medicine, 'AST/TGO|ALT/TGP|FA|GGT|BT|BD|BI|Albumina|Outros'],
  ['Laboratório', 'Coagulação', medicine, 'TP|INR|TTPa|Fibrinogênio|D-dímero|Outros'],
  ['Imagem', 'Ultrassonografia', 'Geral', 'Região|Técnica|Achados|Conclusão'],
  [
    'Laboratório',
    'Hemograma',
    medicine,
    'Hb|Ht|VCM|HCM|RDW|Leucócitos|Neutrófilos|Linfócitos|Plaquetas|Outros',
  ],
  [
    'Laboratório',
    'Perfil metabólico',
    endocrine,
    'Glicemia de jejum|HbA1c|Colesterol total|HDL|LDL|Triglicerídeos|Outros',
  ],
].map(([exam_type, shortcut_label, specialty, labels]) => ({
  id: 'base-' + shortcut_label,
  revision: 'base-' + shortcut_label,
  exam_type,
  shortcut_label,
  specialty,
  template_text: labels
    .split('|')
    .map((l) => l + ' {{' + l + '}}')
    .join('\n'),
}))
