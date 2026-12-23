import { useRef, useState } from 'react'
import {
  ArrowUpRight,
  CheckSquare,
  ChevronDown,
  ClipboardList,
  Copy,
  Download,
  FileText,
  HeartPulse,
  LockKeyhole,
  MoreHorizontal,
  Pencil,
  Plus,
  Search,
  Stethoscope,
  Trash2,
  Upload,
  Users,
} from 'lucide-react'
import {
  categories,
  exportModels,
  importModels,
  owned,
  simple,
  type Model,
  type Published,
  type Template,
} from '../lib/domain'
import type { Workspace } from '../lib/useWorkspace'
import { Footer, Modal, Specialty } from '../components/UI'
type Item = Template | Published
const icons = {
  anamnese: Stethoscope,
  evolucao: ClipboardList,
  exame: HeartPulse,
  checklist: CheckSquare,
}
const isMine = (x: Item): x is Template => 'user_id' in x
const choices = Object.entries(categories).map(([k, v]) => (
  <option key={k} value={k}>
    {v}
  </option>
))
function Sharing({ value, set }: { value: boolean; set: (v: boolean) => void }) {
  return (
    <label className="check share">
      <input type="checkbox" checked={value} onChange={(e) => set(e.target.checked)} />
      <span>
        Compartilhar com a turma
        <small>
          {value
            ? 'Todas as contas logadas poderão ler e copiar. Use apenas modelos em branco.'
            : 'Somente você verá este modelo. Cópias anteriores de colegas permanecem com eles.'}
        </small>
      </span>
    </label>
  )
}
function ModelForm({ w, initial, close }: { w: Workspace; initial: Template; close: () => void }) {
  const [v, edit] = useState(initial)
  const server = w.data.templates.find((t) => t.id === initial.id)
  const wasSaved = useRef(!!server)
  const changed = wasSaved.current && server?.revision !== initial.revision
  return (
    <Modal wide title={wasSaved.current ? 'Editar modelo' : 'Novo modelo'} close={close}>
      <form
        className="form"
        onSubmit={(e) => {
          e.preventDefault()
          if (changed) return
          w.save('templates', { ...v, title: v.title.trim() })
          w.notice(v.shared ? 'Modelo salvo para a turma.' : 'Modelo privado salvo.')
          close()
        }}
      >
        <label>
          Título
          <input
            autoFocus
            placeholder="Ex. Retorno ambulatorial"
            maxLength={100}
            required
            value={v.title}
            onChange={(e) => edit({ ...v, title: e.target.value })}
          />
        </label>
        <div className="two">
          <label>
            Especialidade
            <Specialty value={v.specialty} onChange={(specialty) => edit({ ...v, specialty })} />
          </label>
          <label>
            Categoria
            <div className="selectWrap">
              <select
                value={v.category}
                onChange={(e) => edit({ ...v, category: e.target.value as Model['category'] })}
              >
                {choices}
              </select>
              <ChevronDown />
            </div>
          </label>
        </div>
        <label>
          Texto do modelo
          <textarea
            required
            rows={7}
            maxLength={24000}
            placeholder="Inclua só a estrutura, sem informações de pacientes."
            value={v.body}
            onChange={(e) => edit({ ...v, body: e.target.value })}
          />
        </label>
        <Sharing value={v.shared} set={(shared) => edit({ ...v, shared })} />
        {changed && (
          <p className="error">
            O original foi alterado em outro aparelho. Copie seu texto antes de reabrir o modelo.
          </p>
        )}
        <Footer
          cancel={close}
          label="Salvar modelo"
          disabled={changed || !v.body.trim() || !v.title.trim()}
        />
      </form>
    </Modal>
  )
}
export function Models({
  w,
  use,
  compact = false,
  onNew = false,
  clearNew = () => {},
}: {
  w: Workspace
  use: (m: Model) => void
  compact?: boolean
  onNew?: boolean
  clearNew?: () => void
}) {
  const [search, query] = useState('')
  const [specialty, choose] = useState('')
  const [cat, category] = useState('')
  const [group, scope] = useState('')
  const [detail, view] = useState<Item>()
  const [edit, form] = useState<Template>()
  const [toDelete, confirm] = useState<Template>()
  const [imported, load] = useState<Model[]>([])
  const [share, publish] = useState(true)
  const file = useRef<HTMLInputElement>(null)
  const fresh = (): Template => ({
    ...owned(w.uid),
    title: '',
    category: 'evolucao',
    specialty: w.data.profiles[0].default_specialty,
    body: '',
    shared: true,
  })

  const list = [...w.data.templates, ...w.data.library].filter(
    (x) =>
      (!group || (group === 'mine' ? isMine(x) : !isMine(x) || x.shared)) &&
      (!specialty || specialty === x.specialty) &&
      (!cat || cat === x.category) &&
      simple([x.title, x.body, x.specialty, categories[x.category]].join(' ')).includes(simple(search)),
  )
  const download = (arr: Model[]) => {
    const url = URL.createObjectURL(new Blob([exportModels(arr)], { type: 'application/json' }))
    const a = document.createElement('a')
    a.href = url
    a.download = 'Evolui-modelos.json'
    a.click()
    setTimeout(() => URL.revokeObjectURL(url), 2000)
  }
  const read = async (f?: File) => {
    if (!f) return
    try {
      if (f.size > 1_000_000) throw Error('Limite de importação de 1 MB.')
      load(importModels(await f.text()))
      publish(true)
    } catch (e) {
      w.notice(
        e instanceof SyntaxError
          ? 'JSON inválido. Selecione um arquivo de modelos.'
          : (e as Error).message,
      )
    }
  }
  const close = () => {
    form(undefined)
    clearNew()
  }
  return (
    <div className={'modelPage ' + (compact ? 'compact' : '')}>
      <div className="filters">
        <div className="inputIcon">
          <Search />
          <input
            aria-label="Buscar modelos"
            type="search"
            value={search}
            placeholder="Buscar modelos…"
            onChange={(e) => query(e.target.value)}
          />
        </div>
        <Specialty value={specialty} onChange={choose} all optional />
        <div className="selectWrap">
          <select aria-label="Categoria" value={cat} onChange={(e) => category(e.target.value)}>
            <option value="">Todas as categorias</option>
            {choices}
          </select>
          <ChevronDown />
        </div>
      </div>
      <div className="modelBar">
        <div className="segments">
          {[
            ['', 'Todos'],
            ['mine', 'Meus'],
            ['group', 'Da turma'],
          ].map(([k, v]) => (
            <button key={k} className={group === k ? 'on' : ''} onClick={() => scope(k)}>
              {v}
            </button>
          ))}
        </div>
        {!compact && (
          <div className="jsonTools">
            <input
              type="file"
              hidden
              accept=".json,application/json"
              ref={file}
              onChange={(e) => {
                void read(e.target.files?.[0])
                e.target.value = ''
              }}
            />
            <button onClick={() => file.current?.click()}>
              <Upload />
              Importar
            </button>
            <button
              disabled={!list.length}
              onClick={() => download(list)}
              title="Exportar modelos visíveis em JSON"
            >
              <Download />
              Exportar JSON
            </button>
          </div>
        )}
      </div>
      <div className="modelGrid">
        {list.map((x) => {
          const Icon = icons[x.category]
          return (
            <article className={'card model ' + x.category} key={x.id}>
              <div className="flex justify-between items-center gap-2">
                <span className="cat">
                  <Icon size={17} />
                  {categories[x.category]}
                </span>
                <button className="icon" aria-label={'Opções de ' + x.title} onClick={() => view(x)}>
                  <MoreHorizontal />
                </button>
              </div>
              <button className="modelRead" onClick={() => view(x)}>
                <h3>{x.title}</h3>
                <span>{x.specialty}</span>
                {!compact && <p>{x.body.replaceAll('\n', '  ')}</p>}
              </button>
              <div className="modelBottom">
                <span title={isMine(x) && x.shared ? 'Compartilhado por você' : undefined}>
                  {isMine(x) && !x.shared ? <LockKeyhole /> : <Users />}
                  {isMine(x) ? (x.shared ? 'Publicado' : 'Privado') : 'Turma'}
                </span>
                <button className="link" onClick={() => use(x)}>
                  {compact ? 'Inserir' : 'Usar no rascunho'}
                  <ArrowUpRight size={16} />
                </button>
              </div>
            </article>
          )
        })}
      </div>
      {!list.length && (
        <div className="card empty">
          <FileText />
          <h2>Nenhum modelo encontrado</h2>
          <button
            className="btn"
            onClick={() => {
              query('')
              choose('')
              category('')
              scope('')
            }}
          >
            Limpar filtros
          </button>
          <button className="link" onClick={() => form(fresh())}>
            <Plus />
            Novo modelo
          </button>
        </div>
      )}
      {detail && (
        <Modal title={detail.title} wide close={() => view(undefined)}>
          <p className="hint">
            {detail.specialty} · {categories[detail.category]} ·{' '}
            {isMine(detail) ? 'Seu modelo' : 'Modelo da turma'}
          </p>
          <pre className="readOnly">{detail.body}</pre>
          <div className="actions wrap">
            {isMine(detail) && (
              <>
                <button
                  className="icon danger"
                  aria-label="Apagar modelo"
                  onClick={() => {
                    confirm(detail)
                    view(undefined)
                  }}
                >
                  <Trash2 />
                </button>
                <button
                  className="btn"
                  onClick={() => {
                    form(detail)
                    view(undefined)
                  }}
                >
                  <Pencil />
                  Editar
                </button>
              </>
            )}
            <button
              className="btn"
              onClick={() => {
                form({
                  ...detail,
                  ...owned(w.uid),
                  title: (detail.title + ' (cópia)').slice(0, 100),
                  shared: false,
                })
                view(undefined)
              }}
            >
              <Copy />
              Duplicar
            </button>
            <button
              className="icon"
              title="Exportar modelo"
              aria-label="Exportar modelo"
              onClick={() => download([detail])}
            >
              <Download />
            </button>
            <button
              className="btn primary"
              onClick={() => {
                use(detail)
                view(undefined)
              }}
            >
              Usar no rascunho
            </button>
          </div>
        </Modal>
      )}
      {(onNew || edit) && <ModelForm w={w} initial={edit || fresh()} close={close} />}
      {toDelete && (
        <Modal title="Apagar modelo?" close={() => confirm(undefined)}>
          <p>
            “{toDelete.title}” sairá da biblioteca. As cópias que outros internos já fizeram serão
            mantidas.
          </p>
          <div className="actions">
            <button className="btn" onClick={() => confirm(undefined)}>
              Cancelar
            </button>
            <button
              className="btn destructive"
              onClick={() => {
                w.save('templates', toDelete, true)
                confirm(undefined)
              }}
            >
              Apagar
            </button>
          </div>
        </Modal>
      )}
      {!!imported.length && (
        <Modal title="Importar modelos" close={() => load([])}>
          <div className="form">
            <p>{imported.length} modelo(s) no arquivo. Confira antes de compartilhar.</p>
            <div className="importList">
              {imported.map((m, i) => (
                <details key={i}>
                  <summary>{m.title}</summary>
                  <pre>{m.body}</pre>
                </details>
              ))}
            </div>
            <Sharing value={share} set={publish} />
            <div className="actions">
              <button className="btn" onClick={() => load([])}>
                Cancelar
              </button>
              <button
                className="btn primary"
                onClick={() => {
                  imported.forEach((m) => w.save('templates', { ...m, ...owned(w.uid), shared: share }))
                  load([])
                  query('')
                  choose('')
                  category('')
                  scope('')
                  w.notice('Modelos importados.')
                }}
              >
                Importar {imported.length}
              </button>
            </div>
          </div>
        </Modal>
      )}
    </div>
  )
}
