import { AuthClient, createClient } from '@supabase/supabase-js'
import { type Data, type Row } from './domain'
import { type Change } from './sync'
import { masks, models } from './starter'

const url = import.meta.env.VITE_SUPABASE_URL as string
const key = import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY as string
export const standalone = import.meta.env.MODE === 'standalone'
export const baseURL = new URL(import.meta.env.BASE_URL, location.href).href
export const prefix = 'evolui-v1:' + url.split('.')[0] + ':'
const flag = prefix + 'remember'
// Fixe a escolha por aba. Uma opção marcada em outra janela não muda o destino
// das gravações de quem já está usando este computador.
let retained = !standalone && localStorage.getItem(flag) === 'yes'
export const personal = () => retained
export function remember(yes: boolean) {
  retained = yes
  if (yes) localStorage.setItem(flag, 'yes')
  else localStorage.removeItem(flag)
}
export const currentStorage = () => (personal() ? localStorage : sessionStorage)
export const authKey = prefix + 'auth'
export const clearDevice = () => {
  const storage = currentStorage()
  for (const k of Object.keys(storage)) if (k.startsWith(prefix)) storage.removeItem(k)
}
// O SDK usa o nome da chave como canal entre abas. Nomes independentes
// mantêm o modo compartilhado restrito à sua aba, inclusive durante o login.
const sdkKey = authKey + ':' + crypto.randomUUID()
const googleKey = authKey + ':google:' + crypto.randomUUID()
const persisted = (name: string) => name.replace(sdkKey, authKey).replace(googleKey, authKey)
const where = (name: string) => (name.endsWith('-code-verifier') ? sessionStorage : currentStorage())
export const googleReturn = new URLSearchParams(location.search).has('code')

const storage = {
  getItem: (k: string) => where(k).getItem(persisted(k)),
  setItem: (k: string, v: string) => {
    // O Evolui só usa a sessão Supabase. Não guardar credenciais do Google.
    if (persisted(k) === authKey) {
      const session = JSON.parse(v)
      delete session.provider_token
      delete session.provider_refresh_token
      v = JSON.stringify(session)
    }
    where(k).setItem(persisted(k), v)
  },
  removeItem: (k: string) => where(k).removeItem(persisted(k)),
}
export const db = standalone
  ? null
  : createClient(url, key, {
      auth: {
        storage,
        storageKey: sdkKey,
        detectSessionInUrl: true,
        // Preserva os links de confirmação e recuperação de senha por e-mail.
        flowType: googleReturn ? 'pkce' : 'implicit',
        autoRefreshToken: true,
      },
      global: {
        fetch: (input, init = {}) => {
          const ctrl = new AbortController()
          const cancel = () => ctrl.abort()
          const timer = setTimeout(cancel, 15000)
          if (init.signal?.aborted) cancel()
          init.signal?.addEventListener('abort', cancel, { once: true })
          return fetch(input, {
            ...init,
            signal: ctrl.signal,
            cache: 'no-store',
            referrerPolicy: 'no-referrer',
          }).finally(() => {
            clearTimeout(timer)
            init.signal?.removeEventListener('abort', cancel)
          })
        },
      },
    })
// O cliente auxiliar só inicia o redirecionamento PKCE. O cliente principal
// troca o código, guarda a sessão na opção escolhida e inicializa a conta.
let redirector: InstanceType<typeof AuthClient> | undefined
export async function continueWithGoogle(keep: boolean) {
  if (!db || !navigator.onLine) return 'Conecte-se à internet para entrar com o Google.'
  try {
    const response = await fetch(url + '/auth/v1/settings', {
      headers: { apikey: key },
      cache: 'no-store',
      referrerPolicy: 'no-referrer',
      signal: AbortSignal.timeout(10000),
    })
    if (!response.ok) throw Error('settings')
    if ((await response.json()).external?.google !== true)
      return 'O login com Google ainda não foi ativado no servidor. Use a demonstração ou uma conta já confirmada.'
    redirector ??= new AuthClient({
      url: url + '/auth/v1',
      headers: { apikey: key },
      storageKey: googleKey,
      storage,
      skipAutoInitialize: true,
      detectSessionInUrl: false,
      flowType: 'pkce',
      autoRefreshToken: false,
    })
    remember(keep)
    const { error } = await redirector.signInWithOAuth({
      provider: 'google',
      options: { redirectTo: baseURL, queryParams: { prompt: 'select_account' } },
    })
    if (error) throw error
    return ''
  } catch {
    remember(false)
    return 'Não foi possível abrir o Google. Confira a conexão e tente novamente.'
  }
}
export async function start() {
  const { error } = await db!.rpc('evolui_start', { models, masks })
  if (error) throw error
}
export async function snapshot(uid: string): Promise<Data & { now: string }> {
  const { error, data } = await db!.rpc('evolui_snapshot')
  if (error) throw error
  if (!data || data.profiles?.[0]?.id !== uid) throw Error('SESSION')
  for (const collection of [data.templates, data.draft_evolutions, data.exam_snippets]) {
    if (collection.some((r: { user_id: string }) => r.user_id !== uid)) throw Error('SESSION')
  }
  return data
}
export async function push(uid: string, op: Change, row?: Row): Promise<Row | undefined | null> {
  const query = db!.from(op.table)
  const owner = op.table === 'profiles' ? 'id' : 'user_id'
  if (op.remove) {
    const { error, data } = await query
      .delete()
      .eq('id', op.key)
      .eq(owner, uid)
      .eq('revision', op.base!)
      .select('id')
      .maybeSingle()
    if (error) throw error
    return data ? undefined : null
  }
  if (!row) throw Error('Falta o registro local')
  const fields: Record<string, unknown> = { ...row }
  delete fields.updated_at
  delete fields.created_at
  delete fields.changed_at
  const patch = { ...fields }
  delete patch.id
  delete patch.user_id
  delete patch.expires_at
  const mutation = op.base
    ? query.update(patch).eq('id', op.key).eq(owner, uid).eq('revision', op.base)
    : query.insert(fields)
  const { data, error } = await mutation.select().maybeSingle()
  if (error?.code === '23505') return null
  if (error) throw error
  return data as Row | null
}
