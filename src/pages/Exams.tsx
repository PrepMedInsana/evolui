import { useState, useRef } from 'react'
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
  TestTubeDiagonal,
  Trash2,
} from 'lucide-react'
import type { Workspace } from '../lib/useWorkspace'
import { fields, owned, transcribe, type Draft, type Snippet } from '../lib/domain'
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
  go: () => void
  onNew: boolean
  clearNew: () => void
}
export function Exams({ w, active, attach, go, onNew, clearNew }: Props) {
  const masks = w.data.exam_snippets
  const [key, pick] = useState('')
  const mask = masks.find((m) => m.id === key) ?? masks[0]
  const [draft, edit] = useState<Snippet>()
  const [values, set] = useState<Record<string, Record<string, string>>>({})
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
  const local = mask ? values[mask.revision] || {} : {}
  const output = mask ? transcribe(mask, local) : ''
  const clear = () => {
    if (mask) set({ ...values, [mask.revision]: {} })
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
          <div className="maskList">
            {masks.map((m) => {
              const Icon = icons[m.exam_type] || Beaker
              return (
                <button
                  key={m.id}
                  className={m.id === mask.id ? 'active' : ''}
                  onClick={() => pick(m.id)}
                  title={m.specialty}
                >
                  <Icon />
                  {m.shortcut_label}
                </button>
              )
            })}
          </div>
          <div className="examBody">
            <section className="card fieldCard">
              <div className="sectionHead">
                <h2>{mask.shortcut_label}</h2>
                <button className="link" onClick={() => edit(mask)}>
                  <Pencil size={15} />
                  Editar máscara
                </button>
              </div>
              <p className="hint">
                Transcreva somente os achados disponíveis, com as unidades do laudo.
              </p>
              <div className="fields">
                {fields(mask.template_text).map((f) => {
                  const wide = /achados|conclusão|observações|outros|resultado/i.test(f)
                  const props = {
                    placeholder: wide ? 'Digite o texto do laudo…' : '—',
                    maxLength: wide ? 3000 : 120,
                    spellCheck: false,
                    value: Object.hasOwn(local, f) ? local[f] : '',
                    onChange: (e: { target: { value: string } }) =>
                      set({ ...values, [mask.revision]: { ...local, [f]: e.target.value } }),
                  }
                  return (
                    <label className={wide ? 'full' : ''} key={f}>
                      {f}
                      {wide ? <textarea rows={2} {...props} /> : <input autoComplete="off" {...props} />}
                    </label>
                  )
                })}
              </div>
              <button className="link clear" onClick={clear}>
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
                <div className="examTarget">
                  <span>Destino</span>
                  <b>{active ? active.label + ' · ' + active.specialty : 'Novo rascunho'}</b>
                </div>
                <button
                  className="btn primary w-full"
                  disabled={!output}
                  onClick={() => {
                    if (attach(output)) set({})
                  }}
                >
                  <ClipboardPlus />
                  Anexar ao rascunho
                </button>
                <button className="btn w-full mt-2" disabled={!output} onClick={() => void copy()}>
                  <Copy />
                  Copiar texto
                </button>
              </section>
              <p className="hint">
                Os valores só sincronizam depois de anexados. Confira a prévia e o destino antes de sair
                desta tela.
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
