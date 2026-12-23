import { empty, id, stamp, type Data, type Row, type Table, type Tables } from './domain.ts'

export type Change = {
  table: Table
  key: string
  base: string | null
  sent?: string
  remove?: boolean
  until?: string
  conflict?: Row
  ref: string
}
export type Store = { data: Data; queue: Record<string, Change>; offset: number; ready: boolean }
export const blank = (): Store => ({ data: empty(), queue: {}, offset: 0, ready: false })
export const clock = (s: Store) => Date.now() + s.offset
export const find = (data: Data, c: Pick<Change, 'key' | 'table'>): Row | undefined =>
  data[c.table].find((x) => x.id === c.key)
export function place(data: Data, table: Table, key: string, row?: Row) {
  const list: Row[] = data[table]
  const i = list.findIndex((x) => x.id === key)
  if (i >= 0) list.splice(i, 1, ...(row ? [row] : []))
  else if (row) list.unshift(row)
}
export function change<T extends Table>(
  s: Store,
  table: T,
  edited: Tables[T],
  remove = false,
  demo = false,
) {
  const key = edited.id
  const prev = s.queue[key]
  const before = find(s.data, { table, key })
  const next = { ...edited, revision: id(), updated_at: stamp(clock(s)) }
  place(s.data, table, key, remove ? undefined : next)
  if (!demo) {
    s.queue[key] = {
      ...prev,
      table,
      key,
      base: prev ? prev.base : (before?.revision ?? null),
      remove,
      until: 'expires_at' in edited ? edited.expires_at : undefined,
      ref: next.revision,
    }
    // Uma inserção que ainda não saiu do dispositivo pode ser cancelada sem rede.
    if (remove && !s.queue[key].base && !prev?.sent) delete s.queue[key]
  }
}
export function prune(s: Store, now = clock(s)) {
  const n = s.data.draft_evolutions.length
  s.data.draft_evolutions = s.data.draft_evolutions.filter((d) => Date.parse(d.expires_at) > now)
  let changed = n !== s.data.draft_evolutions.length
  for (const op of Object.values(s.queue))
    if (op.until && Date.parse(op.until) <= now) {
      delete s.queue[op.key]
      changed = true
    }
  return changed
}
// Nunca se usa UPSERT para uma edição. Se o registro remoto sumir, ele continua apagado.
export function reconcile(s: Store, remote: Data) {
  let dropped = false
  for (const op of Object.values(s.queue)) {
    const other = find(remote, op),
      local = find(s.data, op)
    if (!other) {
      if (op.base || op.remove) {
        delete s.queue[op.key]
        dropped ||= !op.remove
        continue
      }
    } else {
      if (other.revision === op.ref && !op.remove) {
        delete s.queue[op.key]
        continue
      }
      if (other.revision === op.sent) {
        op.base = other.revision
        delete op.sent
      }
      if (op.base !== other.revision) op.conflict = other
      else delete op.conflict
    }
    place(remote, op.table, op.key, op.remove ? undefined : local)
  }
  s.data = remote
  s.ready = true
  prune(s)
  return dropped
}
export function accept(s: Store, op: Change, keepLocal: boolean) {
  if (!op.conflict) return
  if (keepLocal) {
    op.base = op.conflict.revision
    delete op.sent
    delete op.conflict
  } else {
    place(s.data, op.table, op.key, op.conflict)
    delete s.queue[op.key]
  }
}
export function acknowledge(s: Store, op: Change, server?: Row) {
  const live = s.queue[op.key]
  if (!live) return
  if (live.ref === op.ref) {
    delete s.queue[op.key]
    place(s.data, op.table, op.key, server)
  } else if (server) {
    live.base = server.revision
    delete live.sent
    const row = find(s.data, live)
    if (row && 'expires_at' in row && 'expires_at' in server)
      live.until = row.expires_at = server.expires_at
  }
}
