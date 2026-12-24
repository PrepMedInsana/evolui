import { useState, useMemo, useRef, useEffect } from 'react'
import { Check, LockKeyhole, BookOpen, Sparkles, Trash2, TriangleAlert, Cpu } from 'lucide-react'
import { Modal } from '../components/UI'
import { possibleId, redact } from '../lib/privacy'
import { dictionaryWords, equivalent, permitted, reviewText } from '../lib/review'
import type { Workspace } from '../lib/useWorkspace'

const download =
  'https://huggingface.co/Qwen/Qwen3-0.6B-GGUF/resolve/main/Qwen3-0.6B-Q8_0.gguf?download=true'
function Dictionary({ w, reset }: { w: Workspace; reset: () => void }) {
  const [from, change] = useState('')
  const [to, choose] = useState('Hemoglobina')
  const [warning, warn] = useState('')
  const pairs = w.aliases
  const save = () => {
    const pair = { from: from.trim(), to }
    if (!permitted(pair)) {
      warn('Use apenas uma grafia parecida com o exame. Nunca inclua resultados ou nomes de pessoas.')
      return
    }
    const rest = pairs.filter((p) => p.from.toLowerCase() !== pair.from.toLowerCase())
    if (rest.length >= 100) {
      warn('Remova uma das 100 correções antes de incluir outra.')
      return
    }
    w.dictionary([pair, ...rest])
    reset()
    change('')
    warn('')
  }
  return (
    <details className="assistantTool">
      <summary>
        <BookOpen size={16} />
        Meu dicionário de OCR <small>{pairs.length}</small>
      </summary>
      <p>
        Cadastre só grafias incorretas de exames. Valem perto de um resultado.{' '}
        {w.demo
          ? 'Na demonstração, ficam apenas em memória.'
          : 'Ficam neste navegador, na sua conta, até sair.'}
      </p>
      <div className="aliasRow">
        <label>
          Como veio
          <input
            aria-label="Grafia do OCR"
            autoComplete="off"
            spellCheck={false}
            maxLength={25}
            placeholder="HemogIobina"
            value={from}
            onChange={(e) => {
              change(e.target.value)
              warn('')
            }}
          />
        </label>
        <label>
          Substituir por
          <select value={to} onChange={(e) => choose(e.target.value)}>
            {dictionaryWords.map((term) => (
              <option key={term}>{term}</option>
            ))}
          </select>
        </label>
        <button className="btn" disabled={!from.trim()} onClick={save}>
          Salvar grafia
        </button>
      </div>
      {warning && (
        <p role="alert" className="error">
          {warning}
        </p>
      )}
      {pairs.map((pair, i) => (
        <div className="pair" key={pair.from}>
          <span>
            {pair.from} → {pair.to}
          </span>
          <button
            className="icon"
            aria-label={'Excluir grafia ' + pair.from}
            onClick={() => {
              w.dictionary(pairs.filter((_, j) => j !== i))
              reset()
            }}
          >
            <Trash2 />
          </button>
        </div>
      ))}
    </details>
  )
}
export type Segment = { title: string; text: string; exam?: boolean }
type Props = {
  w: Workspace
  items: Segment[]
  initial?: number
  close: () => void
  apply: (index: number, value: string) => void
  stale?: boolean
  action?: string
}
export function Review({
  w,
  items,
  initial = 0,
  close,
  apply,
  stale = false,
  action = 'Aplicar revisão',
}: Props) {
  const [index, pick] = useState(initial)
  const item = items[index]
  const [base] = useState(() => items.map((o) => redact(o.text)))
  const [fields, setFields] = useState(() => base.map((p) => p.clean))
  const source = fields[index]
  const changes = useMemo(
    () => reviewText(source, w.aliases, !item.exam),
    [source, w.aliases, item.exam],
  )
  const [omitted, mark] = useState(() => base.map((r) => r.removed))
  const [extra, setExtra] = useState('')
  const [check, confirm] = useState(false)
  const [message, tell] = useState('')
  const [progress, report] = useState('')
  const [loaded, ready] = useState(!!w.model.current)
  const pickModel = useRef<HTMLInputElement>(null)
  const run = useRef<AbortController | null>(null)
  const [abandon, ask] = useState(false)
  const reset = () => {
    setExtra('')
    confirm(false)
    tell('')
    ask(false)
  }
  const result = extra || changes.proposal
  const risk = possibleId(result)
  const changed = item.text !== result
  const limit = item.exam ? 30000 : 60000
  const withheld = omitted[index] + changes.removed
  const uncertain = changes.rows.some((r) => r.uncertain)
  const eligible = !!result.trim() && !risk && result.length <= limit
  const modified = source !== base[index].clean
  const leave = () => {
    if (!abandon && modified) {
      ask(true)
      return
    }
    close()
  }
  useEffect(() => {
    function notify(e: BeforeUnloadEvent) {
      e.preventDefault()
      e.returnValue = true
    }
    window.addEventListener('beforeunload', notify)
    return () => {
      run.current?.abort()
      window.removeEventListener('beforeunload', notify)
    }
  }, [])
  const stop = () => {
    run.current?.abort()
    run.current = null
    report('')
    tell('Revisão do Qwen3 cancelada.')
    confirm(false)
  }
  const generate = async (file: File) => {
    if (
      run.current ||
      import.meta.env.MODE === 'standalone' ||
      !eligible ||
      changes.proposal.length > 600 ||
      stale
    )
      return
    reset()
    const ctrl = new AbortController()
    run.current = ctrl
    const timer = setTimeout(() => ctrl.abort(), 120000)
    report('Preparando o modelo…')
    try {
      const { writeLocal } = await import('../lib/qwen')
      ctrl.signal.throwIfAborted()
      const revised = await writeLocal(file, changes.proposal, ctrl.signal, (v) => {
        if (!ctrl.signal.aborted) report(v)
      })
      if (ctrl.signal.aborted) return
      w.model.current = file
      ready(true)
      if (!equivalent(changes.proposal, revised)) {
        tell(
          'O Qwen3 alterou termos ou dados protegidos. A resposta foi descartada. Mantivemos a revisão básica.',
        )
      } else if (revised === changes.proposal) tell('O Qwen3 não sugeriu outras mudanças.')
      else {
        setExtra(revised)
        tell('Sugestão do Qwen3. Compare o sentido com o original.')
      }
    } catch (error) {
      if (run.current !== ctrl) return
      if (error instanceof Error && error.message === 'file') {
        w.model.current = undefined
        ready(false)
        tell('Arquivo incorreto ou incompleto. Escolha o Qwen3 oficial indicado acima.')
      } else tell('O Qwen3 não concluiu neste aparelho. A revisão básica segue disponível.')
    } finally {
      clearTimeout(timer)
      if (run.current === ctrl) {
        report('')
        run.current = null
      }
    }
  }
  return (
    <Modal wide title="Revisão local" close={leave}>
      <div className="assistant">
        <div className="assistantNotice">
          <LockKeyhole size={16} />
          <span>
            A revisão ocorre no aparelho. Os rascunhos já sincronizam com a sua conta. Aplicar uma
            sugestão atualiza só o trecho escolhido.
          </span>
        </div>
        {items.length > 1 && (
          <label>
            Trecho a revisar
            <select
              value={index}
              disabled={!!progress || modified}
              onChange={(e) => {
                pick(+e.target.value)
                reset()
              }}
            >
              {items.map((o, i) => (
                <option key={i} value={i}>
                  {o.title}
                  {o.text.trim() ? '' : ' · vazio'}
                </option>
              ))}
            </select>
          </label>
        )}
        {items.length > 1 && modified && (
          <p className="hint">
            Aplique ou{' '}
            <button
              className="link"
              onClick={() => {
                setFields(base.map((p) => p.clean))
                mark(base.map((p) => p.removed))
                reset()
              }}
            >
              desfaça a edição
            </button>{' '}
            antes de trocar de campo.
          </p>
        )}
        {!!withheld && (
          <p className="assistantWarn" role="status">
            <TriangleAlert size={16} /> Possíveis identificadores removidos. Confira se algum
            resultado saiu junto e se ainda restam dados pessoais.
          </p>
        )}
        <div className="compareText">
          <label>
            {item.text ? 'Texto para revisar' : 'Cole ou digite o texto'}
            <textarea
              aria-label="Texto para revisar"
              rows={5}
              autoComplete="off"
              spellCheck={false}
              disabled={!!progress}
              placeholder={
                item.exam ? 'Ex. HemogIobina 13,2 g/dL' : 'Ex. pcte refere dor de cabeça ha 2 dias'
              }
              value={source}
              onChange={(e) => {
                const value = e.target.value
                if (value.length > limit) {
                  tell('Trecho muito longo. Divida o texto antes de colar.')
                  return
                }
                const paste =
                  value.length - source.length > 1 ? redact(value) : { clean: value, removed: 0 }
                if (paste.removed) mark(omitted.map((n, i) => (i === index ? n + paste.removed : n)))
                setFields(fields.map((f, i) => (i === index ? paste.clean : f)))
                reset()
              }}
            />
          </label>
          <label>
            <span>
              <Sparkles size={15} /> {extra ? 'Sugestão do Qwen3' : 'Sugestão local'}
            </span>
            <textarea
              aria-label="Sugestão local"
              className="proposal"
              readOnly
              spellCheck={false}
              rows={5}
              placeholder="A revisão aparecerá aqui."
              value={result}
            />
          </label>
        </div>
        {changes.repairs.length > 0 && (
          <p className="repair">
            {changes.repairs.slice(0, 12).join(' · ')}
            {changes.repairs.length > 12 ? ' …' : ''}
          </p>
        )}
        {changes.rows.length > 0 && (
          <section className="labTable" aria-label="Resultados reconhecidos">
            <table>
              <thead>
                <tr>
                  <th>Exame</th>
                  <th>Valor</th>
                  <th>Unidade</th>
                </tr>
              </thead>
              <tbody>
                {changes.rows.slice(0, 100).map((r, i) => (
                  <tr key={i} className={r.uncertain ? 'dubious' : ''}>
                    <td>{r.name}</td>
                    <td>
                      {r.value || '—'}
                      {r.uncertain && <b> · conferir</b>}
                    </td>
                    <td>{r.unit || '—'}</td>
                  </tr>
                ))}
              </tbody>
            </table>
            {changes.rows.length > 100 && (
              <p>Exibindo as 100 primeiras leituras. O texto integral está acima.</p>
            )}
          </section>
        )}
        {uncertain && (
          <p className="assistantWarn">
            <TriangleAlert size={16} /> Leitura duvidosa. Compare com o documento e corrija o texto de
            entrada antes de aplicar.
          </p>
        )}
        {!progress && <Dictionary w={w} reset={reset} />}
        {import.meta.env.MODE !== 'standalone' && (
          <details className="assistantTool">
            <summary>
              <Cpu size={16} />
              IA de escrita · Qwen3 <small>{loaded ? 'Ativa' : 'Opcional'}</small>
            </summary>
            <p>
              Para trechos de até 600 caracteres, em aparelhos com memória disponível. Baixe o{' '}
              <a href={download} rel="noopener noreferrer" target="_blank">
                modelo oficial (639 MB)
              </a>{' '}
              uma vez em um aparelho pessoal. Selecione o arquivo .gguf nesta sessão. A revisão
              funciona offline e pode levar alguns segundos.
            </p>
            <input
              type="file"
              hidden
              ref={pickModel}
              aria-label="Selecionar modelo Qwen3"
              accept=".gguf"
              onChange={(e) => {
                const file = e.target.files?.[0]
                e.target.value = ''
                if (file) void generate(file)
              }}
            />
            {changes.proposal.length > 600 && (
              <p>
                Para usar o Qwen3, revise um campo menor. A revisão básica cobre todo este trecho.
              </p>
            )}
            {!progress && (
              <div className="flex flex-wrap gap-2">
                <button
                  className="btn"
                  disabled={!eligible || changes.proposal.length > 600 || stale || uncertain}
                  onClick={() =>
                    w.model.current ? void generate(w.model.current) : pickModel.current?.click()
                  }
                >
                  {loaded ? 'Revisar com Qwen3' : 'Selecionar modelo e revisar'}
                </button>
                {loaded && (
                  <button
                    className="link"
                    onClick={() => {
                      w.model.current = undefined
                      ready(false)
                      reset()
                    }}
                  >
                    Desativar
                  </button>
                )}
              </div>
            )}
          </details>
        )}
        {progress && (
          <div className="pair">
            <span role="status">{progress}</span>
            <button className="link" onClick={stop}>
              Cancelar IA
            </button>
          </div>
        )}
        {message && (
          <p role="status" className="hint">
            {message}{' '}
            {extra && (
              <button className="link" onClick={reset}>
                Voltar à revisão básica
              </button>
            )}
          </p>
        )}
        {risk && (
          <p className="error" role="alert">
            Ainda há uma possível identificação. Revise o texto acima.
          </p>
        )}
        {stale && (
          <p className="error" role="alert">
            Esta nota mudou ou expirou. Feche e reabra a revisão.
          </p>
        )}
        {!changed && !!result && (
          <p className="hint">Sem mudanças sugeridas. Confira o original mesmo assim.</p>
        )}
        {result.length > limit && <p className="error">Reduza o trecho antes de aplicar.</p>}
        <label className="check">
          <input
            type="checkbox"
            checked={check}
            disabled={!!progress || !eligible || uncertain || stale || !changed}
            onChange={(e) => confirm(e.target.checked)}
          />
          <span>
            Conferi o sentido, as negações, os valores e as unidades. Removi dados pessoais.
          </span>
        </label>
        {abandon && (
          <p className="assistantWarn">
            Há edições nesta janela. Fechar descarta o que ainda não foi aplicado.
          </p>
        )}
        <div className="assistantActions">
          <button className="btn" onClick={leave}>
            {abandon ? 'Descartar' : 'Voltar'}
          </button>
          <button
            className="btn primary"
            disabled={!!progress || stale || !eligible || !check || uncertain || !changed}
            onClick={() => apply(index, result)}
          >
            <Check />
            {action}
          </button>
        </div>
      </div>
    </Modal>
  )
}
