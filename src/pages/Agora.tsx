import { useEffect, useRef, useState } from 'react'
import {
  ChevronDown,
  Sparkles,
  ClipboardPenLine,
  Clock3,
  Copy,
  CopyCheck,
  FileText,
  ClipboardList,
  ListChecks,
  Stethoscope,
  Eye,
  NotepadText,
  FlaskConical,
  LayoutTemplate,
  Maximize2,
  Minimize2,
  MoreHorizontal,
  Pencil,
  Plus,
  Trash2,
  X,
} from 'lucide-react'
import { Review, type Segment } from './Review'
import { possibleId } from '../lib/privacy'
import type { Workspace } from '../lib/useWorkspace'
import { finalText, remaining, time, type Draft, type Model } from '../lib/domain'
import { guides, readGuide, serialize, type Guide } from '../lib/clinical'
import { Footer, Modal, Privacy, Specialty, copyText } from '../components/UI'
type Props = {
  w: Workspace
  active?: Draft
  select: (key: string) => void
  create: () => void
  remove: (d: Draft, copied: boolean) => void
  models: () => void
  use: (m: Model) => void
  exams: () => void
}
function Shortcuts({ use, preferred }: { use: (m: Model) => void; preferred: string }) {
  const options = [
    { id: 'guia-visita', icon: ClipboardList, name: 'Visita' },
    { id: 'guia-primeira', icon: Stethoscope, name: 'Consulta' },
    { id: 'guia-turno', icon: ListChecks, name: 'Plantão' },
  ]
  const preferredGuide = guides.find(
    (g) => g.specialty === preferred && !options.some((o) => o.id === g.id),
  )
  if (preferredGuide && !['Geral', 'Clínica Médica'].includes(preferred))
    options.push({ id: preferredGuide.id, icon: NotepadText, name: preferredGuide.title })
  return (
    <div className="quickStart">
      <span>Preencher por campos</span>
      <div>
        {options.map((o) => {
          const m = guides.find((g) => g.id === o.id)!
          return (
            <button key={o.id} type="button" title={m.title} onClick={() => use(m)}>
              <o.icon size={15} />
              {o.name}
            </button>
          )
        })}
      </div>
    </div>
  )
}
function GuidedNote({
  guide,
  values,
  change,
}: {
  guide: Guide
  values: string[]
  change: (s: string) => void
}) {
  return (
    <div className="guidedNote">
      <div className="routeIntro">
        <h3>{guide.title}</h3>
        <span>Somente o que você preencher entra na cópia.</span>
      </div>
      {guide.labels.map((label, i) => (
        <label key={label}>
          <span>{label}</span>
          <textarea
            aria-label={label}
            autoComplete="off"
            spellCheck={false}
            rows={1}
            placeholder="Preencher…"
            value={values[i]}
            onChange={(event) => {
              const updated = [...values]
              updated[i] = event.target.value
              change(serialize(guide, updated))
            }}
          />
        </label>
      ))}
    </div>
  )
}
export function Agora({ w, active: d, select, create, remove, models, use, exams }: Props) {
  const [panel, set] = useState<'' | 'list' | 'details' | 'delete' | 'menu' | 'preview'>('')
  const [focus, expand] = useState(false)
  const [label, name] = useState('')
  const [specialty, special] = useState('')
  const text = useRef<HTMLTextAreaElement>(null)
  const [more, openMore] = useState(false)
  const [free, setFree] = useState(false)
  const [review, reviewing] = useState<{ source: Draft; revision: string; initial: number }>()
  const structure = d && readGuide(d.content)
  const guided = structure && !free
  const drafts = w.data.draft_evolutions
  const close = () => set('')
  const details = () => {
    if (d) {
      name(d.label)
      special(d.specialty)
      set('details')
    }
  }
  function openReview(source: Draft, field?: 'content' | 'exams_notes') {
    if (!d) return
    const form = readGuide(source.content)
    const values = form?.values || [source.content]
    const changed = values.findIndex((v, i) => v !== (structure?.values[i] ?? d.content))
    const first = values.findIndex((v) => !!v.trim())
    const initial =
      field === 'exams_notes' || (!field && first < 0 && source.exams_notes)
        ? values.length
        : changed >= 0
          ? changed
          : Math.max(first, 0)
    reviewing({ source, revision: d.revision, initial })
  }
  const save = (patch: Partial<Draft>) => {
    if (!d) return
    const next = { ...d, ...patch }
    for (const field of ['content', 'exams_notes'] as const) {
      if (patch[field] !== undefined && possibleId(next[field])) {
        openReview(next, field)
        return
      }
    }
    w.save('draft_evolutions', next)
  }
  const reviewed = review && readGuide(review.source.content)
  const sections: Segment[] = !review
    ? []
    : reviewed
      ? reviewed.values.map((value, i) => ({
          title: reviewed.guide.labels[i],
          text: value,
          exam: /exames? (?:complementares|disponíveis)|laborat[oó]rio/i.test(
            reviewed.guide.labels[i],
          ),
        }))
      : [{ title: 'Anamnese ou evolução', text: review.source.content }]
  if (review?.source.exams_notes)
    sections.push({ title: 'Exames anexados', text: review.source.exams_notes, exam: true })
  const stale =
    !!review &&
    (!d ||
      d.id !== review.source.id ||
      d.revision !== review.revision ||
      Date.parse(d.expires_at) <= w.now)
  const applyReview = (index: number, value: string) => {
    if (!review || !d || stale) return
    const exams = index === (reviewed?.values.length ?? 1)
    const body = exams
      ? value
      : reviewed
        ? serialize(
            reviewed.guide,
            reviewed.values.map((v, i) => (i === index ? value : v)),
          )
        : value
    if (body.length > (exams ? 30000 : 60000)) {
      w.notice('Limite do rascunho atingido. Reduza o trecho.')
      return
    }
    const updated = exams ? { ...d, exams_notes: body } : { ...d, content: body }
    if (w.save('draft_evolutions', updated) === false) return
    reviewing(undefined)
    w.notice('Revisão aplicada ao rascunho.')
  }
  const out = d ? finalText(d) : ''
  const copy = async (clear = false) => {
    if (!d || !out || Date.parse(d.expires_at) <= w.now) return
    if (possibleId(out)) {
      w.notice('Revise os possíveis identificadores antes de copiar.')
      openReview(d, possibleId(d.exams_notes) ? 'exams_notes' : 'content')
      close()
      return
    }
    if (!(await copyText(out))) {
      w.notice('A cópia falhou. Selecione e copie o texto manualmente.')
      set('preview')
      return
    }
    const latest = w.data.draft_evolutions.find((x) => x.id === d.id)
    if (clear && latest?.revision === d.revision) {
      remove(d, true)
      close()
    } else {
      close()
      w.notice(
        clear
          ? 'A nota mudou. Copiei a versão anterior e mantive o rascunho.'
          : 'Copiado para a área de transferência',
      )
    }
  }
  useEffect(() => {
    close()
    openMore(false)
    reviewing(undefined)
    setFree(false)
    if (!d) expand(false)
  }, [d?.id])
  useEffect(() => {
    if (!d?.content) setFree(false)
  }, [d?.content])
  useEffect(() => {
    const key = (e: KeyboardEvent) => {
      if (document.querySelector('dialog[open]')) return
      if (e.key === 'Escape') expand(false)
      if ((e.ctrlKey || e.metaKey) && e.key === 'Enter') {
        e.preventDefault()
        void copy(false)
      }
    }
    window.addEventListener('keydown', key)
    return () => window.removeEventListener('keydown', key)
  })
  const list = (
    <div className="draftRows">
      {drafts.map((item) => (
        <button
          key={item.id}
          className={'draftRow ' + (item.id === d?.id ? 'chosen' : '')}
          onClick={() => {
            select(item.id)
            close()
          }}
        >
          <FileText size={18} />
          <span>
            <b>{item.label}</b>
            <small>{item.specialty}</small>
          </span>
          <time>{time(item.updated_at)}</time>
        </button>
      ))}
      {!drafts.length && <p className="hint p-4">Nenhum rascunho aberto.</p>}
    </div>
  )
  return (
    <>
      <Privacy full />
      <div className={'work ' + (focus ? 'focus' : '')}>
        <aside className="card draftPanel">
          <div className="panelTitle">
            <h2>Rascunhos</h2>
            <span className="count">{drafts.length}</span>
          </div>
          {list}
          <div className="ttl">
            <Clock3 />
            Rascunhos expiram em 24h
          </div>
        </aside>
        {!focus && !!drafts.length && (
          <button className="mobileList btn" onClick={() => set('list')}>
            <FileText />
            Rascunhos <span className="count">{drafts.length}</span>
            <ChevronDown className="ml-auto" />
          </button>
        )}
        {!d ? (
          <section className="card empty">
            <div className="emptyIcon">
              <ClipboardPenLine />
            </div>
            <h2>{drafts.length ? 'Selecione um rascunho' : 'Crie seu primeiro rascunho'}</h2>
            <p>
              {drafts.length
                ? 'Escolha uma nota para continuar ou comece outro atendimento.'
                : 'Comece em branco ou use um modelo da sua biblioteca.'}
            </p>
            <div className="flex flex-wrap justify-center gap-2">
              <button className="btn primary" onClick={create}>
                <Plus />
                Novo rascunho
              </button>
              <button className="btn" onClick={models}>
                <LayoutTemplate />
                Usar modelo
              </button>
            </div>
            <Shortcuts use={use} preferred={w.data.profiles[0].default_specialty} />
          </section>
        ) : (
          <section className="card editor">
            <div className="editorHead">
              <div className="draftMeta">
                <button className="draftName" onClick={details} title="Editar identificação">
                  <h2>{d.label}</h2>
                  <Pencil size={15} />
                </button>
                <button className="badge" onClick={details}>
                  {d.specialty}
                </button>
              </div>
              <button
                className="expires"
                title={'Expira em ' + new Date(d.expires_at).toLocaleString('pt-BR')}
                onClick={details}
              >
                <Clock3 size={15} />
                <span>Expira em </span>
                {remaining(d.expires_at, w.now)}
              </button>
              <button className="icon" aria-label="Opções do rascunho" onClick={() => set('menu')}>
                <MoreHorizontal />
              </button>
            </div>
            <div className="toolbar">
              <button onClick={models} aria-label="Inserir modelo">
                <LayoutTemplate />
                <span className="wideVerb">Inserir modelo</span>
                <span className="shortVerb">Modelo</span>
              </button>
              <span className="sep" />
              <button onClick={exams} aria-label="Anexar exames">
                <FlaskConical />
                <span className="wideVerb">Anexar exames</span>
                <span className="shortVerb">Exames</span>
              </button>
              <button
                className="localReview"
                aria-label="Revisar com IA"
                title="Revisar com IA no aparelho"
                onClick={() => openReview(d)}
              >
                <Sparkles />
                <span className="wideVerb">Revisar com IA</span>
                <span className="shortVerb">Revisar IA</span>
              </button>
              <button
                className="icon ml-auto"
                title={focus ? 'Sair do modo foco' : 'Modo foco'}
                aria-label="Alternar modo foco"
                onClick={() => {
                  expand(!focus)
                  text.current?.focus()
                }}
              >
                {focus ? <Minimize2 /> : <Maximize2 />}
              </button>
            </div>
            {structure && (
              <div className="editorSwitch">
                <div role="group" className="segments" aria-label="Modo de edição">
                  <button
                    aria-pressed={!free}
                    className={!free ? 'on' : ''}
                    onClick={() => setFree(false)}
                  >
                    Campos
                  </button>
                  <button
                    aria-pressed={free}
                    className={free ? 'on' : ''}
                    onClick={() => setFree(true)}
                  >
                    Texto livre
                  </button>
                </div>
                <button className="link" onClick={() => set('preview')}>
                  <Eye size={16} />
                  Prévia
                </button>
              </div>
            )}
            <div className="notes" key={d.id + (guided ? 'fields' : 'text')}>
              {guided ? (
                <GuidedNote
                  guide={structure.guide}
                  values={structure.values}
                  change={(content) => {
                    if (content.length <= 60000) save({ content })
                    else w.notice('Limite da nota atingido. Reduza o texto antes de continuar.')
                  }}
                />
              ) : (
                <>
                  {!d.content && !focus && <Shortcuts use={use} preferred={d.specialty} />}
                  {structure && free && (
                    <small className="hint">
                      Edite após os dois-pontos. Se mudar a estrutura, a nota passa a texto livre e a
                      cópia inclui as linhas em branco.
                    </small>
                  )}
                  <textarea
                    className="noteText"
                    aria-label="Texto do rascunho"
                    key={d.id}
                    value={d.content}
                    ref={text}
                    maxLength={60000}
                    onChange={(e) => save({ content: e.target.value })}
                    spellCheck={false}
                    autoComplete="off"
                    placeholder="Escreva sua evolução ou insira um modelo…"
                  />
                </>
              )}
              {(d.exams_notes || more) && (
                <div className="notesExams">
                  <div className="flex items-center justify-between">
                    <h3>
                      <FlaskConical size={16} /> Exames complementares
                    </h3>
                    <button
                      className="icon"
                      aria-label="Limpar exames"
                      onClick={() => {
                        save({ exams_notes: '' })
                        openMore(false)
                      }}
                    >
                      <X />
                    </button>
                  </div>
                  <textarea
                    spellCheck={false}
                    aria-label="Exames anexados"
                    value={d.exams_notes}
                    maxLength={30000}
                    onChange={(e) => {
                      openMore(true)
                      save({ exams_notes: e.target.value })
                    }}
                  />
                </div>
              )}
            </div>
            <div className="editorFoot">
              <button
                className="charCount"
                title="Visualizar texto final"
                onClick={() => set('preview')}
              >
                {out.length.toLocaleString('pt-BR')} caracteres
              </button>
              <button
                className="btn"
                disabled={!out}
                title="Ctrl + Enter"
                onClick={() => void copy()}
              >
                <Copy />
                Copiar texto
              </button>
              <button className="btn primary" disabled={!out} onClick={() => void copy(true)}>
                <CopyCheck />
                Copiar e Apagar
              </button>
            </div>
          </section>
        )}
      </div>
      {d && review && (
        <Review
          w={w}
          items={sections}
          stale={stale}
          initial={review.initial}
          close={() => reviewing(undefined)}
          apply={applyReview}
        />
      )}
      {panel === 'list' && (
        <Modal title="Rascunhos" close={close}>
          {list}
          <button
            className="btn primary w-full mt-4"
            onClick={() => {
              create()
              close()
            }}
          >
            <Plus />
            Novo rascunho
          </button>
        </Modal>
      )}
      {d && panel === 'details' && (
        <Modal title="Editar rascunho" close={close}>
          <form
            className="form"
            onSubmit={(e) => {
              e.preventDefault()
              if (label.trim() && !possibleId(label)) {
                save({ label: label.trim(), specialty })
                close()
              }
            }}
          >
            <label>
              Rótulo genérico
              <input
                autoFocus
                required
                maxLength={64}
                value={label}
                onChange={(e) => name(e.target.value)}
              />
              <small>Use “Caso 1” ou “Leito A”. Nunca identifique o paciente.</small>
            </label>
            <label>
              Especialidade
              <Specialty value={specialty} onChange={special} />
            </label>
            <p className="hint">
              Expira em {new Date(d.expires_at).toLocaleString('pt-BR')}. Editar não renova o prazo.
            </p>
            {possibleId(label) && (
              <p className="error">Use um rótulo genérico sem identificação pessoal.</p>
            )}
            <Footer cancel={close} disabled={!label.trim() || possibleId(label)} />
          </form>
        </Modal>
      )}
      {d && panel === 'menu' && (
        <Modal title={d.label} close={close}>
          <div className="menu">
            <button onClick={details}>
              <Pencil />
              Editar rótulo e especialidade
            </button>
            <button onClick={() => set('preview')}>
              <FileText />
              Visualizar texto final
            </button>
            <button className="danger" onClick={() => set('delete')}>
              <Trash2 />
              Apagar sem copiar
            </button>
          </div>
        </Modal>
      )}
      {d && panel === 'preview' && (
        <Modal title="Texto para o prontuário" wide close={close}>
          <textarea
            aria-label="Prévia para copiar"
            readOnly
            placeholder="Preencha ao menos um campo para gerar o texto."
            value={out}
            className="previewText"
            onFocus={(e) => e.target.select()}
          />
          <div className="actions">
            <button className="btn" onClick={close}>
              Voltar
            </button>
            <button className="btn primary" disabled={!out} onClick={() => void copy()}>
              <Copy />
              Copiar texto
            </button>
          </div>
        </Modal>
      )}
      {d && panel === 'delete' && (
        <Modal title="Apagar sem copiar?" close={close}>
          <p>O rascunho “{d.label}” será apagado de todos os seus aparelhos quando houver conexão.</p>
          <div className="actions">
            <button className="btn" onClick={close}>
              Cancelar
            </button>
            <button
              className="btn destructive"
              onClick={() => {
                remove(d, false)
                close()
              }}
            >
              Apagar
            </button>
          </div>
        </Modal>
      )}
    </>
  )
}
