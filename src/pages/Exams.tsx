import { useState, useRef, useEffect } from 'react'
import { possibleId } from '../lib/privacy'
import { Scanner } from './Scanner'
import {
  Activity,
  ArrowRight,
  Beaker,
  ClipboardPlus,
  Copy,
  FileText,
  FlaskConical,
  HeartPulse,
  Microscope,
  Pencil,
  Plus,
  RotateCcw,
  ScanLine,
  Search,
  LayoutGrid,
  TestTubeDiagonal,
  Trash2,
} from 'lucide-react'
import type { Workspace } from '../lib/useWorkspace'
import { extraMasks, searchMatch } from '../lib/clinical'
import { fields, owned, simple, transcribe, type Draft, type Snippet, type Mask } from '../lib/domain'
import { copyText, Footer, Modal, Specialty } from '../components/UI'

const icons: Record<string, typeof Activity> = {
  Laboratório: FlaskConical,
  Gasometria: Activity,
  ECG: HeartPulse,
  Imagem: ScanLine,
  Culturas: Microscope,
  Urina: TestTubeDiagonal,
}
function MaskForm({
  w,
  initial,
  close,
  selected,
}: {
  w: Workspace
  initial: Snippet
  close: () => void
  selected: (id: string) => void
}) {
  const [v, edit] = useState(initial)
  const current = w.data.exam_snippets.find((x) => x.id === initial.id)
  const saved = useRef(!!current)
  const [deleting, remove] = useState(false)
  const changed = saved.current && v.revision !== current?.revision
  const count = fields(v.template_text).length
  return (
    <Modal title={saved.current ? 'Editar máscara' : 'Nova máscara'} close={close} wide>
      <form
        className="form"
        onSubmit={(e) => {
          e.preventDefault()
          if (!changed) {
            w.save('exam_snippets', {
              ...v,
              shortcut_label: v.shortcut_label.trim(),
              exam_type: v.exam_type.trim(),
            })
            selected(v.id)
            close()
            w.notice('Máscara pessoal salva.')
          }
        }}
      >
        <div className="two">
          <label>
            Nome curto
            <input
              autoFocus
              required
              placeholder="Ex. Hemograma"
              maxLength={60}
              value={v.shortcut_label}
              onChange={(e) => edit({ ...v, shortcut_label: e.target.value })}
            />
          </label>
          <label>
            Tipo de exame
            <input
              required
              placeholder="Ex. Laboratório"
              maxLength={60}
              value={v.exam_type}
              onChange={(e) => edit({ ...v, exam_type: e.target.value })}
            />
          </label>
        </div>
        <label>
          Especialidade
          <Specialty value={v.specialty} onChange={(specialty) => edit({ ...v, specialty })} />
        </label>
        <label>
          Máscara ou frase rápida
          <textarea
            rows={6}
            required
            maxLength={3000}
            value={v.template_text}
            placeholder={'Hb {{Hb}}\nHt {{Ht}}'}
            onChange={(e) => edit({ ...v, template_text: e.target.value })}
          />
          <small>
            Use uma linha por achado e chaves duplas para os campos, como <b>{'Na {{Sódio}}'}</b>. Sem
            campos, a máscara funciona como frase fixa. Não salve resultados de pacientes aqui.
          </small>
        </label>
        <p className="hint">{count} campo(s) · Limite de 32 campos. Esta máscara é só sua.</p>
        {changed && (
          <p className="error">Essa máscara mudou em outro aparelho. Reabra antes de editar.</p>
        )}
        {saved.current && (
          <button
            type="button"
            className="link danger self-start"
            onClick={() => {
              if (!deleting) remove(true)
              else {
                w.save('exam_snippets', initial, true)
                selected('')
                close()
              }
            }}
          >
            <Trash2 size={16} />
            {deleting ? 'Confirmar exclusão' : 'Excluir máscara'}
          </button>
        )}
        <Footer
          cancel={close}
          label="Salvar máscara"
          disabled={
            changed ||
            !v.template_text.trim() ||
            !v.shortcut_label.trim() ||
            !v.exam_type.trim() ||
            count > 32
          }
        />
      </form>
    </Modal>
  )
}

type Props = {
  w: Workspace
  active?: Draft
  attach: (v: string) => boolean
  dirty: (value: boolean) => void
  go: () => void
  onNew: boolean
  clearNew: () => void
}
type Option = Mask & { id: string; revision: string }
type Entry = { mask: Option; values: Record<string, string>; period: string }
export function Exams({ w, active, attach, dirty, go, onNew, clearNew }: Props) {
  const masks: Option[] = [...w.data.exam_snippets, ...extraMasks]
  const [picker, browse] = useState(false)
  const [search, query] = useState('')
  const [batch, update] = useState<Entry[]>([])
  const appendReading = (reading: string) => {
    const revision = 'scan-' + crypto.randomUUID()
    update((old) => [
      ...old,
      {
        mask: {
          id: revision,
          revision,
          exam_type: 'Transcrição',
          shortcut_label: 'Transcrição',
          specialty: 'Geral',
          template_text: '{{Texto}}',
        },
        values: { Texto: reading },
        period: '',
      },
    ])
  }
  const scroll = useRef<HTMLDivElement>(null)
  const [key, pick] = useState('')
  const mask = masks.find((m) => m.id === key) ?? masks[0]
  const [draft, edit] = useState<Snippet>()
  const personalMask = w.data.exam_snippets.find((m) => m.id === mask?.id)
  const matches = masks.filter((m) =>
    searchMatch(
      simple([m.shortcut_label, m.specialty, m.exam_type, m.template_text].join(' ')),
      simple(search),
    ),
  )
  const [birth] = useState(w.now)
  const [newMask] = useState<Snippet>(() => ({
    ...owned(w.uid),
    specialty: w.data.profiles[0].default_specialty,
    shortcut_label: '',
    exam_type: '',
    template_text: '',
  }))
  const close = () => {
    edit(undefined)
    clearNew()
  }
  const entry = batch.find((e) => e.mask.revision === mask?.revision)
  const local = entry?.values || {}
  const revise = (patch: Partial<Pick<Entry, 'values' | 'period'>>) => {
    const next = { mask, period: '', values: {}, ...entry, ...patch }
    update(entry ? batch.map((e) => (e === entry ? next : e)) : [...batch, next])
  }
  const current =
    mask && !fields(mask.template_text).length && !entry && batch.length === 0
      ? [{ mask, period: '', values: {} }]
      : batch
  const parts = current.flatMap((e) => {
    const text = e.mask.id.startsWith('scan-') ? e.values.Texto : transcribe(e.mask, e.values)
    return text ? [{ ...e, text: (e.period.trim() ? '[' + e.period.trim() + '] ' : '') + text }] : []
  })
  const output = parts.map((p) => p.text).join('\n')
  const risk = possibleId(output)
  const modified = batch.some(
    (e) => e.period || Object.values(e.values).some(Boolean) || !fields(e.mask.template_text).length,
  )
  useEffect(() => {
    dirty(modified)
    const remind = (e: BeforeUnloadEvent) => {
      e.preventDefault()
      e.returnValue = true
    }
    if (modified) window.addEventListener('beforeunload', remind)
    return () => {
      dirty(false)
      window.removeEventListener('beforeunload', remind)
    }
  }, [modified, dirty])
  useEffect(() => {
    scroll.current?.querySelector('.active')?.scrollIntoView({ block: 'nearest', inline: 'nearest' })
  }, [key])
  const clear = (item = entry) => {
    update(batch.filter((e) => e !== item))
  }
  const choose = (id: string) => {
    pick(id)
    query('')
    browse(false)
  }
  const customize = () => {
    if (personalMask) edit(personalMask)
    else
      edit({
        ...owned(w.uid),
        specialty: mask.specialty,
        template_text: mask.template_text,
        exam_type: mask.exam_type,
        shortcut_label: mask.shortcut_label + ' (cópia)',
      })
  }
  const copy = async () =>
    w.notice(
      (await copyText(output))
        ? 'Copiado para a área de transferência'
        : 'Selecione o texto da prévia para copiar manualmente.',
    )
  if (w.now - birth >= 86400000)
    return (
      <div className="card empty">
        <p>Transcrição expirada.</p>
        <button className="btn" onClick={go}>
          Voltar
        </button>
      </div>
    )
  return (
    <>
      {mask ? (
        <div className="examPage">
          {import.meta.env.MODE !== 'standalone' && (
            <Scanner
              w={w}
              add={appendReading}
              target={active ? active.label + ' · ' + active.specialty : 'Novo rascunho'}
            />
          )}
          <div className="maskTop">
            <button className="btn maskBrowse" onClick={() => browse(true)}>
              <LayoutGrid size={17} />
              Todas <span>{masks.length}</span>
            </button>
            <div className="maskList" ref={scroll}>
              {masks.map((m) => {
                const Icon = icons[m.exam_type] || Beaker
                return (
                  <button
                    key={m.id}
                    className={m.id === mask.id ? 'active' : ''}
                    onClick={() => choose(m.id)}
                    aria-pressed={m.id === mask.id}
                    title={m.specialty}
                  >
                    <Icon />
                    {m.shortcut_label}
                    {parts.some((p) => p.mask.revision === m.revision) && (
                      <span className="dotMark" aria-label="Preenchido" />
                    )}
                  </button>
                )
              })}
            </div>
          </div>
          {picker && (
            <Modal
              title="Escolher máscara"
              wide
              close={() => {
                browse(false)
                query('')
              }}
            >
              <div className="inputIcon">
                <Search />
                <input
                  type="search"
                  autoFocus
                  aria-label="Buscar máscara"
                  value={search}
                  onChange={(e) => query(e.target.value)}
                  placeholder="Exame, campo ou especialidade"
                />
              </div>
              <div className="allMasks">
                {matches.map((m) => {
                  const Icon = icons[m.exam_type] || Beaker
                  return (
                    <button key={m.id} aria-pressed={m.id === mask.id} onClick={() => choose(m.id)}>
                      <Icon size={18} />
                      <span>
                        {m.shortcut_label}
                        <small>{m.specialty}</small>
                      </span>
                    </button>
                  )
                })}
                {!matches.length && <p className="hint">Nenhuma máscara encontrada.</p>}
              </div>
            </Modal>
          )}
          <div className="examBody">
            <section className="card fieldCard">
              <div className="sectionHead">
                <h2>{mask.shortcut_label}</h2>
                <button
                  className="link"
                  onClick={customize}
                  disabled={!!entry && !!personalMask}
                  title={
                    entry && personalMask
                      ? 'Anexe ou limpe os valores antes de editar a máscara.'
                      : undefined
                  }
                >
                  <Pencil size={15} />
                  {personalMask ? 'Editar máscara' : 'Personalizar'}
                </button>
              </div>
              <p className="hint">
                Inclua as unidades do laudo. Troque de máscara para juntar exames na mesma prévia.
              </p>
              <div className="fields">
                <label className="full periodField">
                  Coleta ou período (opcional)
                  <input
                    type="text"
                    maxLength={40}
                    autoComplete="off"
                    value={entry?.period || ''}
                    onChange={(e) => revise({ period: e.target.value })}
                    placeholder="Ex. manhã ou 08h"
                  />
                </label>
                {fields(mask.template_text).map((f) => {
                  const wide = /achados|conclusão|observações|outros|resultado/i.test(f)
                  const props = {
                    placeholder: wide ? 'Digite o texto do laudo…' : '—',
                    maxLength: wide ? 3000 : 120,
                    spellCheck: false,
                    value: Object.hasOwn(local, f) ? local[f] : '',
                    onChange: (e: { target: { value: string } }) =>
                      revise({ values: { ...local, [f]: e.target.value } }),
                  }
                  return (
                    <label className={wide ? 'full' : ''} key={f}>
                      {f}
                      {wide ? (
                        <textarea rows={2} {...props} />
                      ) : (
                        <input autoComplete="off" {...props} />
                      )}
                    </label>
                  )
                })}
              </div>
              {!fields(mask.template_text).length && !entry && batch.length > 0 && (
                <button className="btn mt-3" onClick={() => revise({})}>
                  Incluir frase na prévia
                </button>
              )}
              <button className="link clear" onClick={() => clear()}>
                <RotateCcw size={15} />
                Limpar campos
              </button>
            </section>
            <div className="examAside">
              <section className="card previewCard">
                <h2>
                  <FileText size={20} />
                  Prévia do texto
                </h2>
                <div className={'copyPreview ' + (!output ? 'blank' : '')}>
                  {output || 'Preencha os campos para visualizar o texto do exame.'}
                </div>
                {(parts.length > 1 || parts[0]?.mask.id.startsWith('scan-')) && (
                  <div className="batchTags" aria-label="Remover exames da prévia">
                    {parts.map((part, i) => (
                      <button
                        key={part.mask.revision}
                        aria-label={
                          'Remover ' +
                          part.mask.shortcut_label +
                          (part.mask.id.startsWith('scan-') ? ' ' + (i + 1) : '')
                        }
                        onClick={() =>
                          update(batch.filter((e) => e.mask.revision !== part.mask.revision))
                        }
                      >
                        {part.mask.shortcut_label}
                        {part.mask.id.startsWith('scan-') ? ' ' + (i + 1) : ''} ×
                      </button>
                    ))}
                  </div>
                )}
                {risk && (
                  <p role="alert" className="error">
                    Possível identificação. Remova os dados pessoais antes de anexar ou copiar.
                  </p>
                )}
                <div className="examTarget">
                  <span>Destino</span>
                  <b>{active ? active.label + ' · ' + active.specialty : 'Novo rascunho'}</b>
                </div>
                <button
                  className="btn primary w-full"
                  disabled={!output || risk}
                  onClick={() => {
                    if (attach(output)) update([])
                  }}
                >
                  <ClipboardPlus />
                  {parts.length > 1 ? 'Anexar ' + parts.length + ' exames' : 'Anexar ao rascunho'}
                </button>
                <button
                  className="btn w-full mt-2"
                  disabled={!output || risk}
                  onClick={() => void copy()}
                >
                  <Copy />
                  Copiar texto
                </button>
              </section>
              <p className="hint">
                Os valores só sincronizam depois de anexados. Confira a prévia e o destino antes de
                sair desta tela.
              </p>
              {active && (
                <button className="link" onClick={go}>
                  Voltar ao rascunho
                  <ArrowRight size={16} />
                </button>
              )}
            </div>
          </div>
        </div>
      ) : (
        <div className="card empty">
          <FlaskConical />
          <h2>Crie sua primeira máscara</h2>
          <button className="btn primary" onClick={() => edit(newMask)}>
            <Plus />
            Nova máscara
          </button>
        </div>
      )}
      {(onNew || draft) && (
        <MaskForm
          w={w}
          initial={draft || { ...newMask, ...owned(w.uid) }}
          close={close}
          selected={pick}
        />
      )}
    </>
  )
}
