import { useEffect, useMemo, useState, useRef } from 'react'
import { currentStorage, db, prefix, push, snapshot, start } from './client'
import { type Table, type Tables } from './domain'
import { permitted, type Alias } from './review'
import { possibleId } from './privacy'
import { example } from './starter'
import {
  accept,
  acknowledge,
  blank,
  change,
  clock,
  find,
  prune,
  reconcile,
  type Change,
  type Store,
} from './sync'

export type Notice = (message: string) => void
export function useWorkspace(uid: string, demo: boolean, notice: Notice) {
  const model = useRef<File | undefined>(undefined)
  const personalKey = prefix + 'dictionary:' + uid
  const [aliases, setAliases] = useState<Alias[]>(() => {
    if (demo) return []
    try {
      const list = JSON.parse(currentStorage().getItem(personalKey) || '[]')
      return Array.isArray(list) ? list.slice(0, 100).filter(permitted) : []
    } catch {
      return []
    }
  })
  const dictionary = (entries: Alias[]) => {
    const allowed = entries
      .filter(permitted)
      .slice(0, 100)
      .map(({ from, to }) => ({ from, to }))
    setAliases(allowed)
    if (!demo)
      try {
        currentStorage().setItem(personalKey, JSON.stringify(allowed))
      } catch {
        notice('Dicionário disponível apenas nesta sessão.')
      }
  }
  const key = prefix + 'notes:' + uid
  const s = useMemo(() => {
    if (demo) return { ...blank(), data: example(uid), ready: true }
    let state = blank()
    try {
      const stored = JSON.parse(currentStorage().getItem(key) || 'null') as Store | null
      if (stored?.data?.profiles[0]?.id === uid) state = stored
      prune(state)
    } catch {
      /* uma cópia inválida é substituída pela consulta autenticada */
    }
    return state
  }, [demo, key, uid])
  const [, render] = useState(0)
  const [online, setOnline] = useState(navigator.onLine)
  const [error, setError] = useState('')
  const [quota, setQuota] = useState(false)
  const [last, setLast] = useState(0)
  const [busy, setBusy] = useState(false)
  const ctrl = useMemo(
    () => ({ closed: false, run: (_ms = 0, _pull = true) => {}, end: () => {} }),
    [s],
  )
  const refresh = () => {
    if (ctrl.closed) return
    render((n) => n + 1)
    if (demo) return
    try {
      currentStorage().setItem(key, JSON.stringify(s))
      setQuota(false)
    } catch {
      setQuota(true)
    }
  }
  useEffect(() => {
    ctrl.closed = false
    let timer = 0,
      running = false,
      again = false,
      needsPull = true,
      initialized = s.ready
    let retry = 1000
    const schedule = (ms = 0, pull = true) => {
      if (ctrl.closed || demo) return
      needsPull ||= pull
      clearTimeout(timer)
      timer = window.setTimeout(sync, ms)
    }
    async function fetchState() {
      const time = Date.now()
      const { now, ...remote } = await snapshot(uid)
      if (ctrl.closed) return
      const delta = Date.parse(now) - (time + Date.now()) / 2
      if (Number.isFinite(delta)) s.offset = delta
      if (reconcile(s, remote))
        notice('Um registro apagado ou vencido em outro aparelho foi retirado.')
      refresh()
    }
    async function sync() {
      if (ctrl.closed || demo || !navigator.onLine) return
      if (running) {
        again = true
        return
      }
      running = true
      setBusy(true)
      try {
        if (!initialized) {
          await start()
          initialized = true
        }
        if (ctrl.closed) return
        if (needsPull) {
          needsPull = false
          await fetchState()
        }
        if (ctrl.closed) return
        if (prune(s)) refresh()
        for (const op of Object.values(s.queue)) {
          if (ctrl.closed || op !== s.queue[op.key] || op.conflict) continue
          if (op.until && Date.parse(op.until) <= clock(s)) {
            prune(s)
            refresh()
            continue
          }
          op.sent = op.ref
          const copy = { ...op }
          refresh()
          const row = await push(uid, copy, find(s.data, copy))
          if (ctrl.closed) return
          if (row === null) {
            const inserting = !copy.base
            await fetchState()
            // Um recibo sem a nota indica INSERT já excluído em outro dispositivo.
            if (inserting && s.queue[op.key] && !s.queue[op.key].base && !s.queue[op.key].conflict) {
              delete s.queue[op.key]
              s.data.draft_evolutions = s.data.draft_evolutions.filter((d) => d.id !== op.key)
              refresh()
              notice('A nota já foi excluída em outro dispositivo.')
            }
          } else {
            acknowledge(s, copy, row)
            refresh()
          }
        }
        if (!ctrl.closed) {
          setLast(Date.now())
          setError('')
          retry = 1000
        }
      } catch (e) {
        if (ctrl.closed) return
        needsPull = true
        const code = (e as { code?: string })?.code
        setError(
          code === '42501' || (e as Error).message === 'SESSION'
            ? 'Verifique sua sessão e as permissões do banco.'
            : 'Sem resposta do servidor. Nova tentativa automática.',
        )
        schedule(retry)
        retry = Math.min(30000, retry * 2)
      } finally {
        running = false
        if (!ctrl.closed) {
          setBusy(false)
          if (again) {
            again = false
            schedule(200, false)
          }
        }
      }
    }
    ctrl.run = schedule
    const resume = () => {
      setOnline(navigator.onLine)
      if (prune(s)) refresh()
      if (!document.hidden) schedule()
      else if (Object.keys(s.queue).length) void sync()
    }
    const interval = window.setInterval(() => {
      if (prune(s)) refresh()
      else render((n) => n + 1)
    }, 1000)
    const poll = window.setInterval(() => {
      if (!document.hidden) schedule()
    }, 25000)
    window.addEventListener('online', resume)
    window.addEventListener('offline', resume)
    window.addEventListener('pageshow', resume)
    document.addEventListener('visibilitychange', resume)
    const channel = demo
      ? null
      : db!
          .channel('evolui:' + uid)
          .on(
            'postgres_changes',
            { event: 'UPDATE', schema: 'public', table: 'profiles', filter: 'id=eq.' + uid },
            () => schedule(180),
          )
          .on('postgres_changes', { event: '*', schema: 'public', table: 'shared_templates' }, () =>
            schedule(240),
          )
          .subscribe((status) => {
            if (status === 'SUBSCRIBED') schedule(80)
          })
    schedule()
    const end = () => {
      if (ctrl.closed) return
      ctrl.closed = true
      clearTimeout(timer)
      clearInterval(interval)
      clearInterval(poll)
      window.removeEventListener('online', resume)
      window.removeEventListener('offline', resume)
      window.removeEventListener('pageshow', resume)
      document.removeEventListener('visibilitychange', resume)
      if (channel) void db!.removeChannel(channel)
    }
    ctrl.end = end
    return end
  }, [s, ctrl, demo, uid])
  function save<K extends Table>(table: K, row: Tables[K], remove = false) {
    if (ctrl.closed) return
    if ('expires_at' in row && Date.parse(row.expires_at) <= clock(s)) {
      prune(s)
      refresh()
      notice('Este rascunho expirou.')
      return
    }
    if (
      !remove &&
      'expires_at' in row &&
      [row.label, row.content, row.exams_notes].some(possibleId)
    ) {
      notice('Possível identificação. Use Revisar com IA antes de salvar.')
      return false
    }
    change(s, table, row, remove, demo)
    refresh()
    ctrl.run(remove ? 0 : 520, false)
  }
  const resolve = (op: Change, local: boolean) => {
    accept(s, op, local)
    refresh()
    ctrl.run()
  }
  const ops = Object.values(s.queue)
  const conflict = ops.find((op) => op.conflict)
  const status = demo
    ? 'Demonstração'
    : conflict
      ? 'Revisar versões'
      : !online
        ? 'Offline'
        : error
          ? 'Pendente'
          : ops.length
            ? 'Salvando…'
            : !last
              ? 'Conectando…'
              : 'Sincronizado'
  return {
    uid,
    demo,
    model,
    aliases,
    dictionary,
    save,
    data: s.data,
    now: clock(s),
    ready: s.ready,
    online,
    quota,
    error,
    pending: ops.length,
    conflict,
    resolve,
    status,
    last,
    busy,
    retry: () => ctrl.run(),
    end: () => ctrl.end(),
    notice,
  }
}
export type Workspace = ReturnType<typeof useWorkspace>
