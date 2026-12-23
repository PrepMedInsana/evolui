import { useEffect, useRef, useState } from 'react'
import {
  ChevronDown,
  ClipboardPenLine,
  Clock3,
  Copy,
  CopyCheck,
  FileText,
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
import type { Workspace } from '../lib/useWorkspace'
import { finalText, remaining, time, type Draft } from '../lib/domain'
import { Footer, Modal, Privacy, Specialty, copyText } from '../components/UI'
type Props = {
  w: Workspace
  active?: Draft
  select: (key: string) => void
  create: () => void
  remove: (d: Draft, copied: boolean) => void
  models: () => void
  exams: () => void
}
export function Agora({ w, active: d, select, create, remove, models, exams }: Props) {
  const [panel, set] = useState<'' | 'list' | 'details' | 'delete' | 'menu' | 'preview'>('')
  const [focus, expand] = useState(false)
  const [label, name] = useState('')
  const [specialty, special] = useState('')
  const text = useRef<HTMLTextAreaElement>(null)
  const [more, openMore] = useState(false)
  const drafts = w.data.draft_evolutions
  const close = () => set('')
  const details = () => {
    if (d) {
      name(d.label)
      special(d.specialty)
      set('details')
    }
  }
  const save = (patch: Partial<Draft>) => {
    if (d) w.save('draft_evolutions', { ...d, ...patch })
  }
  const out = d ? finalText(d) : ''
  const copy = async (clear = false) => {
    if (!d || !out || Date.parse(d.expires_at) <= w.now) return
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
    if (!d) expand(false)
  }, [d?.id])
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
              <button onClick={models}>
                <LayoutTemplate />
                Inserir modelo
              </button>
              <span className="sep" />
              <button onClick={exams}>
                <FlaskConical />
                Anexar exames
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
            <div className="notes">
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
              <button className="btn" disabled={!out} title="Ctrl + Enter" onClick={() => void copy()}>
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
              if (label.trim()) {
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
            <Footer cancel={close} disabled={!label.trim()} />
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
          <textarea readOnly value={out} className="previewText" onFocus={(e) => e.target.select()} />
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
