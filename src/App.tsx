import { useEffect, useRef, useState } from 'react'
import {
  ArrowLeft,
  BookOpen,
  Check,
  ChevronRight,
  CircleHelp,
  CloudCheck,
  FilePenLine,
  FlaskConical,
  Keyboard,
  LayoutTemplate,
  LogOut,
  Plus,
  RefreshCw,
  Settings2,
  WifiOff,
  X,
} from 'lucide-react'
import { Agora } from './pages/Agora'
import { Models } from './pages/Models'
import { Exams } from './pages/Exams'
import { Brand, Footer, Modal, Specialty, Status } from './components/UI'
import { personal, standalone } from './lib/client'
import { useWorkspace, type Workspace } from './lib/useWorkspace'
import {
  finalText,
  id,
  join,
  makeDraft,
  stamp,
  time,
  type Draft,
  type Model,
  type Row,
} from './lib/domain'
import { find } from './lib/sync'
import { readGuide, printable } from './lib/clinical'

const tabs = [
  { name: 'Agora', icon: FilePenLine, create: 'Novo rascunho' },
  { name: 'Modelos', icon: LayoutTemplate, create: 'Novo modelo' },
  { name: 'Exames', icon: FlaskConical, create: 'Nova máscara' },
]
type ModalName = '' | 'account' | 'help' | 'keys' | 'models' | 'sync' | 'logout'
type User = { id: string; email: string; demo: boolean; logout: () => void }
type Toast = { text: string; undo?: () => void }
function describe(row?: Row) {
  if (!row) return 'Exclusão solicitada'
  if ('label' in row) return row.label + ' · ' + row.specialty + '\n' + finalText(row)
  if ('title' in row) return row.title + '\n' + row.body
  if ('shortcut_label' in row) return row.shortcut_label + '\n' + row.template_text
  return row.display_name + ' · ' + row.default_specialty
}
function SyncDetails({ w, close }: { w: Workspace; close: () => void }) {
  const op = w.conflict
  return (
    <Modal title={op ? 'Duas versões em edição' : 'Sincronização'} close={close} wide={!!op}>
      {op ? (
        <>
          <p>Outro aparelho alterou este registro. Compare as versões antes de escolher.</p>
          <div className="two mt-4">
            <div>
              <h3>Neste aparelho</h3>
              <pre className="readOnly">{describe(find(w.data, op))}</pre>
            </div>
            <div>
              <h3>No servidor</h3>
              <pre className="readOnly">{describe(op.conflict)}</pre>
            </div>
          </div>
          <div className="actions wrap">
            <button
              className="btn"
              onClick={() => {
                w.resolve(op, false)
                close()
              }}
            >
              Usar a do servidor
            </button>
            <button
              className="btn primary"
              onClick={() => {
                w.resolve(op, true)
                close()
              }}
            >
              {op.remove ? 'Confirmar exclusão' : 'Usar a deste aparelho'}
            </button>
          </div>
        </>
      ) : w.demo ? (
        <p>
          Esta demonstração usa casos fictícios e funciona em memória. Ao recarregar, os exemplos
          voltam ao estado inicial. Não há conexão com uma conta.
        </p>
      ) : (
        <div className="form">
          <h3>
            {w.online ? <CloudCheck /> : <WifiOff />}
            {w.status}
          </h3>
          <p>
            Último contato com o servidor {w.last ? 'às ' + time(stamp(w.last)) : 'ainda pendente'}.
            Alterações na fila neste aparelho — {w.pending}.
          </p>
          {(!!w.error || !w.online) && (
            <p className="error">
              {w.error || 'Aguardando conexão.'} Mantenha a aba aberta até a sincronização.
            </p>
          )}
          <p className="hint">
            {personal()
              ? 'Dispositivo pessoal. A sessão e as alterações permanecem no navegador até sair.'
              : 'Modo compartilhado. Antes de fechar a aba, espere o envio e saia da conta.'}
          </p>
          <button
            className="btn primary"
            disabled={!w.online || w.busy}
            onClick={() => {
              w.retry()
              close()
            }}
          >
            <RefreshCw />
            Sincronizar agora
          </button>
        </div>
      )}
    </Modal>
  )
}
function Account({
  w,
  close,
  user,
  logout,
}: {
  w: Workspace
  close: () => void
  user: User
  logout: () => void
}) {
  const [p, edit] = useState(w.data.profiles[0])
  const changed = w.data.profiles[0].revision !== p.revision
  return (
    <Modal title="Minha conta" close={close}>
      <form
        className="form"
        onSubmit={(e) => {
          e.preventDefault()
          if (!changed) {
            w.save('profiles', p)
            close()
            w.notice('Preferências salvas.')
          }
        }}
      >
        <p className="hint">{user.demo ? 'Demonstração com dados fictícios' : user.email}</p>
        <label>
          Nome de exibição
          <input
            maxLength={64}
            value={p.display_name}
            placeholder="Seu nome"
            onChange={(e) => edit({ ...p, display_name: e.target.value })}
          />
        </label>
        <label>
          Especialidade padrão
          <Specialty
            value={p.default_specialty}
            onChange={(default_specialty) => edit({ ...p, default_specialty })}
          />
        </label>
        {changed && <p className="error">O perfil mudou. Reabra esta janela.</p>}
        <Footer cancel={close} disabled={changed} />
        {!standalone && (
          <button type="button" className="link danger justify-center" onClick={logout}>
            <LogOut size={17} />
            {user.demo ? 'Sair da demonstração' : 'Sair da conta'}
          </button>
        )}
      </form>
    </Modal>
  )
}
function Help({ keys, close }: { keys: boolean; close: () => void }) {
  return (
    <Modal title={keys ? 'Atalhos de teclado' : 'Ajuda rápida'} close={close}>
      {keys ? (
        <div className="shortcuts">
          {[
            ['Novo rascunho', 'Alt + N'],
            ['Agora', 'Alt + 1'],
            ['Modelos', 'Alt + 2'],
            ['Exames', 'Alt + 3'],
            ['Copiar texto do rascunho', 'Ctrl / ⌘ + Enter'],
            ['Fechar janela ou modo foco', 'Esc'],
          ].map(([k, v]) => (
            <p key={k}>
              {k}
              <kbd>{v}</kbd>
            </p>
          ))}
        </div>
      ) : (
        <div className="guide">
          <h3>Comece em Agora</h3>
          <p>
            Crie um rascunho e toque no lápis para usar um rótulo genérico. Nunca inclua
            identificadores. A nota expira em até 24 horas, mesmo se você a editar.
          </p>
          <h3>Modelos e exames</h3>
          <p>
            Filtre por rotina ou procure por sigla. Os modelos guiados abrem como formulário em notas
            vazias. A prévia e a cópia omitem os campos em branco.
          </p>
          <p>
            Compartilhe somente estruturas vazias. Todas as contas logadas veem os modelos da turma.
            Em Exames, anexe os valores à nota antes de mudar de tela.
          </p>
          {import.meta.env.MODE !== 'standalone' && (
            <>
              <h3>Fotografar ou importar um laudo</h3>
              <p>
                Em Exames, use Fotografar ou Imagem ou PDF. Recorte apenas os resultados e toque em
                Transcrever. Confira a leitura página por página, retire identificadores, inclua na
                prévia e confirme o destino. Só o texto anexado sincroniza. A câmera pode salvar uma
                cópia na galeria do aparelho.
              </p>
            </>
          )}
          <h3>Continue no computador</h3>
          <p>
            Com a mesma conta, aguarde “Sincronizado”. Confira o texto e o prontuário de destino.
            “Copiar e Apagar” permite desfazer por 6 segundos.
          </p>
          <h3>Ao terminar</h3>
          <p>
            Limpe a área de transferência e o histórico de cópias. Em PC compartilhado, saia da conta.
            Se usou Google, encerre também a sessão Google ou feche a janela privativa. Siga as regras
            do serviço.
          </p>
          <h3>Instalação</h3>
          <p>
            Abra o link no Chrome ou Edge e escolha “Instalar”. No Safari do iPhone, toque em
            Compartilhar e em “Adicionar à Tela de Início”.
          </p>
        </div>
      )}
    </Modal>
  )
}
export default function App(user: User) {
  const [tab, nav] = useState(0)
  const [panel, set] = useState<ModalName>('')
  const [pendingModel, setPendingModel] = useState<{
    model: Model
    target: string
    revision: string
  }>()
  const [creating, toggle] = useState(false)
  const [selection, select] = useState<string | undefined>()
  const [unsent, setUnsent] = useState(false)
  const [leave, setLeave] = useState<'now' | 'models' | 'new' | 'exit'>()
  const [toast, tell] = useState<Toast>()
  const [undo, offer] = useState<Toast>()
  const msgTimer = useRef(0),
    undoTimer = useRef(0)
  const notice = (text: string) => {
    clearTimeout(msgTimer.current)
    tell({ text })
    msgTimer.current = window.setTimeout(() => tell(undefined), 3500)
  }
  const w = useWorkspace(user.id, user.demo, notice)
  const { data } = w
  const p = data.profiles[0]
  const name = p?.display_name || user.email.split('@')[0] || 'Interno'
  const initials = name
    .split(/[ ._-]+/)
    .slice(0, 2)
    .map((s) => s[0])
    .join('')
    .toUpperCase()
  const active = data.draft_evolutions.find((d) => d.id === selection)
  const close = () => set('')
  const go = (n: number) => {
    nav(n)
    toggle(false)
    close()
    window.scrollTo(0, 0)
  }
  const away = (intent: 'now' | 'models' | 'new' | 'exit', confirmed = false) => {
    if (tab === 2 && unsent && !confirmed) {
      setLeave(intent)
      return
    }
    setLeave(undefined)
    if (intent === 'exit') logout()
    else if (intent === 'new') create()
    else go(intent === 'models' ? 1 : 0)
  }
  const logout = () => {
    if (w.pending) set('logout')
    else {
      w.end()
      user.logout()
    }
  }
  const draft = (specialty = p.default_specialty) => {
    let i = 1
    while (data.draft_evolutions.some((d) => d.label === 'Caso ' + i)) i++
    return makeDraft(user.id, specialty, 'Caso ' + i, w.now)
  }
  const activate = (d: Draft) => {
    if (w.save('draft_evolutions', d) === false) return false
    select(d.id)
    go(0)
  }
  const create = () => activate(draft())
  const insert = (m: Model, existing?: Draft) => {
    const guided = readGuide(m.body)
    const d = existing || draft(m.specialty === 'Geral' ? p.default_specialty : m.specialty)
    const content = d.content.trim() ? join(printable(d.content), m.body) : m.body
    if (!d.content.trim() && !d.exams_notes.trim() && guided && m.specialty !== 'Geral') {
      // Nunca alterar a referência do objeto que a fila de sincronização usa.
      return finish({ ...d, specialty: m.specialty }, content)
    }
    return finish(d, content)
  }
  function finish(d: Draft, content: string) {
    if (content.length > 60000) {
      notice('O modelo excede o limite da nota.')
      return
    }
    if (activate({ ...d, content }) === false) return
    notice('Modelo inserido em ' + d.label + '.')
  }
  const useModel = (model: Model) => {
    if (active && (active.content.trim() || active.exams_notes.trim())) {
      close()
      setPendingModel({ model, target: active.id, revision: active.revision })
      return
    }
    insert(model, active)
  }
  const attach = (value: string) => {
    const d = active || draft()
    const exams_notes = join(d.exams_notes, value)
    if (exams_notes.length > 30000) {
      notice('Limite de exames atingido.')
      return false
    }
    if (activate({ ...d, exams_notes }) === false) return false
    notice('Exame anexado a ' + d.label + '.')
    return true
  }
  const remove = (d: Draft, copied: boolean) => {
    w.save('draft_evolutions', d, true)
    select('')
    clearTimeout(undoTimer.current)
    const expires = Date.now() + Math.min(6000, Date.parse(d.expires_at) - w.now)
    offer({
      text: copied ? 'Copiado e apagado' : 'Rascunho apagado',
      undo: () => {
        offer(undefined)
        if (Date.now() >= expires) return
        activate({ ...d, id: id(), revision: id() })
        notice('Rascunho restaurado com o prazo original.')
      },
    })
    undoTimer.current = window.setTimeout(
      () => offer(undefined),
      Math.max(0, Math.min(6000, Date.parse(d.expires_at) - w.now)),
    )
  }
  useEffect(
    () => () => {
      clearTimeout(msgTimer.current)
      clearTimeout(undoTimer.current)
    },
    [],
  )
  useEffect(() => {
    if (w.ready && selection === undefined) select(data.draft_evolutions[0]?.id || '')
  }, [w.ready, selection, data])
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (!w.ready || !e.altKey || document.querySelector('dialog[open]')) return
      if (['1', '2', '3'].includes(e.key)) {
        e.preventDefault()
        if (e.key === '3') go(2)
        else away(e.key === '1' ? 'now' : 'models')
      }
      if (e.key.toLowerCase() === 'n') {
        e.preventDefault()
        away('new')
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  })
  if (!p || !w.ready)
    return (
      <div className="loading">
        <Brand />
        <p>{w.error || (!w.online ? 'Conecte-se para o primeiro acesso.' : 'Abrindo sua conta…')}</p>
        <button className="btn" onClick={w.retry}>
          Tentar novamente
        </button>
        <button className="link" onClick={logout}>
          Sair da conta
        </button>
      </div>
    )
  const menu = (
    <nav>
      {tabs.map((x, i) => (
        <button
          key={i}
          aria-current={tab === i ? 'page' : undefined}
          className={tab === i ? 'active' : ''}
          onClick={() => (i === 2 ? go(2) : away(i === 0 ? 'now' : 'models'))}
        >
          <x.icon />
          {x.name}
          {i === 0 && data.draft_evolutions.length > 0 && (
            <span className="navCount">{data.draft_evolutions.length}</span>
          )}
        </button>
      ))}
    </nav>
  )
  const avatar = (
    <button className="avatar" onClick={() => set('account')} aria-label="Minha conta">
      {initials}
    </button>
  )
  const header = tabs[tab]
  return (
    <div className="shell">
      <aside className="sidebar">
        <Brand />
        {menu}
        <div className="sideBottom">
          <button onClick={() => set('keys')}>
            <Keyboard />
            Atalhos
          </button>
          <button onClick={() => set('help')}>
            <CircleHelp />
            Ajuda
          </button>
          <div className="sideUser">
            {avatar}
            <button className="userName" onClick={() => set('account')}>
              <b>{name}</b>
              <small>
                {user.demo ? 'Demonstração' : personal() ? 'Dispositivo pessoal' : 'Sessão nesta aba'}
              </small>
            </button>
            {standalone ? (
              <button className="icon" onClick={() => set('account')} aria-label="Preferências">
                <Settings2 />
              </button>
            ) : (
              <button
                title="Sair"
                aria-label="Sair da conta"
                className="icon"
                onClick={() => away('exit')}
              >
                <LogOut />
              </button>
            )}
          </div>
        </div>
      </aside>
      <div className="mobileHead">
        <Brand />
        <Status w={w} open={() => set('sync')} />
        {avatar}
      </div>
      <main className="main">
        <div className="content">
          <header className="pageHead">
            <div className="titleRow">
              <h1>{header.name}</h1>
              <span className="date">
                {tab === 0
                  ? new Date(w.now).toLocaleDateString('pt-BR', {
                      weekday: 'long',
                      day: 'numeric',
                      month: 'long',
                    })
                  : tab === 1
                    ? 'Biblioteca de modelos'
                    : 'Transcrição rápida'}
              </span>
            </div>
            <Status w={w} open={() => set('sync')} />
            <button className="btn primary add" onClick={() => (tab === 0 ? create() : toggle(true))}>
              <Plus />
              {header.create}
            </button>
          </header>
          {w.quota && (
            <p role="alert" className="error mb-3">
              Sem espaço local. Mantenha esta aba aberta até sincronizar.
            </p>
          )}
          {w.conflict ? (
            <button className="alert" onClick={() => set('sync')}>
              Há duas versões. Toque aqui para comparar.
              <ChevronRight />
            </button>
          ) : (
            !user.demo &&
            (w.error || !w.online) && (
              <button className="alert" onClick={() => set('sync')}>
                <WifiOff />
                Alterações pendentes ficam neste aparelho. Mantenha a aba aberta até sincronizar.
                <ChevronRight />
              </button>
            )
          )}
          {tab !== 0 && active && (
            <button className="back" onClick={() => away('now')}>
              <ArrowLeft />
              {active.label} <span>· {active.specialty}</span>
            </button>
          )}
          {tab === 0 ? (
            <Agora
              w={w}
              active={active}
              select={select}
              create={create}
              remove={remove}
              models={() => set('models')}
              use={useModel}
              exams={() => go(2)}
            />
          ) : tab === 1 ? (
            <Models w={w} use={useModel} onNew={creating} clearNew={() => toggle(false)} />
          ) : (
            <Exams
              key={active?.id || 'empty'}
              w={w}
              active={active}
              attach={attach}
              go={() => away('now')}
              dirty={setUnsent}
              onNew={creating}
              clearNew={() => toggle(false)}
            />
          )}
        </div>
      </main>
      <div className="mobileNav">
        {menu}
        <button className="mobileHelp" aria-label="Ajuda" onClick={() => set('help')}>
          <BookOpen />
        </button>
      </div>
      {panel === 'account' && (
        <Account
          w={w}
          close={close}
          user={user}
          logout={() => {
            close()
            away('exit')
          }}
        />
      )}
      {leave && (
        <Modal title="Exames ainda não anexados" close={() => setLeave(undefined)}>
          <p>
            Os valores da prévia serão descartados ao sair. Volte para revisar e anexar ao rascunho.
          </p>
          <div className="actions wrap">
            <button className="btn" onClick={() => away(leave, true)}>
              Sair sem anexar
            </button>
            <button className="btn primary" onClick={() => setLeave(undefined)}>
              Revisar exames
            </button>
          </div>
        </Modal>
      )}
      {(panel === 'help' || panel === 'keys') && <Help keys={panel === 'keys'} close={close} />}
      {panel === 'models' && (
        <Modal title="Inserir modelo" wide close={close}>
          <Models w={w} use={useModel} compact />
        </Modal>
      )}
      {pendingModel && (
        <Modal title="Onde usar o modelo?" close={() => setPendingModel(undefined)}>
          <p>
            “{pendingModel.model.title}” pode abrir em um novo caso. Para juntar textos em um mesmo
            caso, use o editor livre e revise os títulos em branco.
          </p>
          <div className="form mt-4 guideChoice">
            <button
              className="btn primary"
              onClick={() => {
                insert(pendingModel.model)
                setPendingModel(undefined)
              }}
            >
              <Plus />
              Abrir em novo rascunho
            </button>
            {active?.id === pendingModel.target && active.revision === pendingModel.revision ? (
              <button
                className="btn"
                onClick={() => {
                  insert(pendingModel.model, active)
                  setPendingModel(undefined)
                }}
              >
                Acrescentar em {active.label} como texto
              </button>
            ) : (
              <p className="error">O rascunho mudou ou expirou. Reabra para revisar.</p>
            )}
            <button className="link" onClick={() => setPendingModel(undefined)}>
              Cancelar
            </button>
          </div>
        </Modal>
      )}
      {panel === 'sync' && <SyncDetails w={w} close={close} />}
      {panel === 'logout' && (
        <Modal title="Há alterações pendentes" close={close}>
          <p>
            Sair agora remove as mudanças locais ainda não enviadas. Exclusões pendentes podem
            permanecer no servidor até a expiração.
          </p>
          <div className="actions wrap">
            <button className="btn" onClick={close}>
              Voltar
            </button>
            <button
              className="btn destructive"
              onClick={() => {
                w.end()
                user.logout()
              }}
            >
              Descartar e sair
            </button>
          </div>
        </Modal>
      )}
      <div className="toasts" aria-live="polite">
        {toast && (
          <div className="toast">
            <Check size={17} />
            {toast.text}
            <button aria-label="Fechar aviso" onClick={() => tell(undefined)}>
              <X size={16} />
            </button>
          </div>
        )}
        {undo && (
          <div className="toast">
            <Check size={17} />
            {undo.text}
            <button onClick={undo.undo}>Desfazer</button>
          </div>
        )}
      </div>
    </div>
  )
}
