import { useEffect, useState } from 'react'
import { createRoot } from 'react-dom/client'
import type { Session } from '@supabase/supabase-js'
import {
  authKey,
  clearDevice,
  currentStorage,
  db,
  googleReturn,
  personal,
  prefix,
  standalone,
} from './lib/client'
import { Login } from './pages/Login'
import { Brand } from './components/UI'
import App from './App'
import { prune, type Store } from './lib/sync'
import './style.css'

// Limpa também no primeiro carregamento depois de uma suspensão longa,
// antes mesmo de exibir o formulário de entrada.
if (!standalone)
  for (const storage of [localStorage, sessionStorage]) {
    for (const key of Object.keys(storage).filter((k) => k.startsWith(prefix + 'notes:'))) {
      try {
        const state = JSON.parse(storage.getItem(key)!) as Store
        if (prune(state)) storage.setItem(key, JSON.stringify(state))
      } catch {
        storage.removeItem(key)
      }
    }
  }

const recovery = location.hash.includes('type=recovery')
const problem =
  googleReturn || /error(_code)?=/.test(location.search + location.hash)
    ? 'A entrada não foi concluída. Tente de novo na mesma aba e no mesmo navegador ou peça um novo link de e-mail.'
    : ''
function Root() {
  const [session, set] = useState<Session | null>()
  const [demo, example] = useState(standalone)
  const [reset, recover] = useState(recovery)
  const [held, lock] = useState<boolean | null>(null)
  const [leaving, exit] = useState(false)
  const uid = session?.user.id
  useEffect(() => {
    if (!db) return
    const { data } = db.auth.onAuthStateChange((event, s) => {
      if (event === 'PASSWORD_RECOVERY') recover(true)
      if (event === 'SIGNED_OUT') {
        if (currentStorage().getItem(authKey)) return
        clearDevice()
        recover(false)
        set(null)
        return
      }
      if (s) {
        // Ignore notificações de login de outra aba em um computador compartilhado.
        const saved = JSON.parse(currentStorage().getItem(authKey) || 'null')
        if (saved?.user?.id !== s.user.id) return
      }
      set(s)
      if (location.hash || problem) history.replaceState(null, '', location.pathname)
    })
    return () => data.subscription.unsubscribe()
  }, [])
  useEffect(() => {
    if (!uid || !personal() || !navigator.locks) return
    let done = false,
      release = () => {}
    navigator.locks.request(authKey + ':editor:' + uid, { ifAvailable: true }, async (grant) => {
      if (done) return
      lock(!!grant)
      if (grant)
        await new Promise<void>((r) => {
          release = r
        })
    })
    return () => {
      done = true
      release()
      lock(null)
    }
  }, [uid])
  useEffect(() => {
    if (!uid || !personal()) return
    const check = (e: StorageEvent) => {
      if (e.key !== authKey) return
      const saved = JSON.parse(e.newValue || 'null')
      if (saved?.user?.id !== uid) location.replace(location.pathname)
    }
    window.addEventListener('storage', check)
    return () => window.removeEventListener('storage', check)
  }, [uid])
  const logout = async () => {
    if (demo) {
      example(false)
      return
    }
    exit(true)
    try {
      if (navigator.onLine)
        await Promise.race([
          db!.auth.signOut({ scope: 'local' }),
          new Promise((r) => setTimeout(r, 3200)),
        ])
    } finally {
      clearDevice()
      location.replace(location.pathname)
    }
  }
  if (leaving)
    return (
      <main className="loading">
        <Brand />
        Encerrando sessão…
      </main>
    )
  if (demo) return <App id="demo" email="" demo logout={logout} />
  if (session === undefined)
    return (
      <main className="loading">
        <Brand />
        Abrindo o Evolui…
      </main>
    )
  if (!session || reset)
    return (
      <Login
        key={String(reset)}
        demo={() => example(true)}
        recover={!!session && reset}
        problem={session ? '' : problem}
        done={() => recover(false)}
      />
    )
  if (personal() && navigator.locks && held !== true)
    return (
      <main className="loading">
        <Brand />
        {held === false && (
          <>
            <p>O Evolui já está aberto neste navegador. Feche a outra aba para continuar aqui.</p>
            <button className="btn" onClick={() => location.reload()}>
              Tentar novamente
            </button>
          </>
        )}
      </main>
    )
  return (
    <App
      key={session.user.id}
      id={session.user.id}
      email={session.user.email || ''}
      demo={false}
      logout={logout}
    />
  )
}
createRoot(document.getElementById('root')!).render(<Root />)
