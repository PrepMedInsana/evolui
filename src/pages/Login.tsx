import { useEffect, useState, type FormEvent } from 'react'
import {
  ArrowRight,
  ChevronLeft,
  Eye,
  EyeOff,
  LockKeyhole,
  Mail,
  ShieldCheck,
  Stethoscope,
  FileText,
  Check,
  FlaskConical,
} from 'lucide-react'
import { baseURL, continueWithGoogle, db, remember } from '../lib/client'
import { Brand } from '../components/UI'

type Mode = 'in' | 'up' | 'forgot' | 'reset'
const headings = {
  in: 'Entrar',
  up: 'Criar conta',
  forgot: 'Recuperar senha',
  reset: 'Definir nova senha',
}
const captions = {
  in: 'Acesse seus rascunhos, modelos e exames.',
  up: 'Use seu próprio e-mail. Cada interno tem uma conta individual.',
  forgot: 'Enviaremos um link para você escolher uma nova senha.',
  reset: 'Escolha uma senha nova para sua conta.',
}
function Artwork() {
  return (
    <div className="artwork" aria-hidden>
      <div className="orbit ring1"></div>
      <div className="orbit ring2"></div>
      <div className="docBack"></div>
      <div className="paper">
        <div className="clip"></div>
        <div className="docTop">
          <Stethoscope />
          <b></b>
        </div>
        <i />
        <i />
        <i />
        <div className="trace">
          <svg viewBox="0 0 200 60" fill="none">
            <path
              d="M0 32H42L56 21L73 45L92 5L108 55L124 20L138 32H200"
              stroke="currentColor"
              strokeWidth="4.2"
              strokeLinejoin="round"
            />
          </svg>
        </div>
        <i />
        <i />
      </div>
      <div className="docFloat">
        <FileText />
      </div>
      <div className="docCheck">
        <Check strokeWidth={3} />
      </div>
    </div>
  )
}
export function Login({
  demo,
  recover,
  problem,
  done,
}: {
  demo: () => void
  recover: boolean
  problem: string
  done: () => void
}) {
  const [mode, setMode] = useState<Mode>(recover ? 'reset' : 'in')
  const [email, setEmail] = useState('')
  const [pwd, setPwd] = useState('')
  const [visible, show] = useState(false)
  const [keep, setKeep] = useState(false)
  const [busy, working] = useState(false)
  const [msg, tell] = useState(problem)
  const [ok, success] = useState(false)
  useEffect(() => {
    const back = () => working(false)
    window.addEventListener('pageshow', back)
    return () => window.removeEventListener('pageshow', back)
  }, [])
  const go = (next: Mode) => {
    setMode(next)
    setPwd('')
    show(false)
    tell('')
    success(false)
  }
  const submit = async (e: FormEvent) => {
    e.preventDefault()
    if (busy || !db) return
    working(true)
    tell('')
    success(false)
    try {
      if (mode === 'in') {
        remember(keep)
        const { error } = await db.auth.signInWithPassword({ email: email.trim(), password: pwd })
        if (error) throw error
      } else if (mode === 'up') {
        remember(false)
        const { error, data } = await db.auth.signUp({
          email: email.trim(),
          password: pwd,
          options: { emailRedirectTo: baseURL },
        })
        if (error) throw error
        if (!data.session) {
          go('in')
          success(true)
          tell('Confira seu e-mail e confirme a conta antes de entrar.')
        }
      } else if (mode === 'forgot') {
        const { error } = await db.auth.resetPasswordForEmail(email.trim(), { redirectTo: baseURL })
        if (error) throw error
        go('in')
        success(true)
        tell('Se a conta existir, verifique o link enviado e a pasta de spam.')
      } else {
        const { error } = await db.auth.updateUser({ password: pwd })
        if (error) throw error
        done()
      }
    } catch (err) {
      const code = (err as { code?: string }).code
      if (mode === 'in') remember(false)
      tell(
        code === 'email_not_confirmed'
          ? 'Confirme o e-mail antes de entrar.'
          : code === 'invalid_credentials'
            ? 'E-mail ou senha incorretos.'
            : code === 'weak_password'
              ? 'Escolha uma senha mais forte.'
              : code === 'over_email_send_rate_limit'
                ? 'Aguarde alguns minutos para pedir outro e-mail.'
                : code === 'email_address_not_authorized'
                  ? 'Envio indisponível para este endereço. Avise quem administra o app para configurar o SMTP.'
                  : navigator.onLine
                    ? 'Não foi possível concluir. Confira os dados e o envio de e-mails no Supabase.'
                    : 'Conecte-se à internet para entrar.',
      )
    } finally {
      working(false)
    }
  }
  return (
    <main className="auth">
      <section className="authAside">
        <Brand />
        <div className="artBlock">
          <Artwork />
          <h2>
            Do atendimento
            <br />
            ao prontuário.
          </h2>
          <p>Comece no celular e continue no computador. Seus rascunhos expiram em 24 horas.</p>
        </div>
        <span className="safe">
          <ShieldCheck size={18} />
          Rascunhos individuais e temporários
        </span>
      </section>
      <section className="authMain">
        <div className="authBox">
          <div className="phoneBrand">
            <Brand />
          </div>
          <h1>{headings[mode]}</h1>
          <p className="sub">{captions[mode]}</p>
          {(mode === 'in' || mode === 'up') && (
            <>
              <button
                type="button"
                disabled={busy}
                className="btn large googleLogin"
                onClick={async () => {
                  working(true)
                  success(false)
                  tell('')
                  const error = await continueWithGoogle(mode === 'in' && keep)
                  if (error) {
                    tell(error)
                    working(false)
                  }
                }}
              >
                <svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true">
                  <path
                    fill="#4285f4"
                    d="M22.6 12.25q0-1.18-.2-2.25H12v4.26h5.94a5.1 5.1 0 0 1-2.21 3.35v2.76h3.56c2.09-1.93 3.31-4.77 3.31-8.12Z"
                  />
                  <path
                    fill="#34a853"
                    d="M12 23c2.97 0 5.46-.98 7.29-2.63l-3.56-2.76c-.99.66-2.25 1.05-3.73 1.05a6.65 6.65 0 0 1-6.25-4.59H2.08v2.85A11 11 0 0 0 12 23Z"
                  />
                  <path
                    fill="#fbbc05"
                    d="M5.75 14.07a6.65 6.65 0 0 1 0-4.14V7.08H2.08a11 11 0 0 0 0 9.84Z"
                  />
                  <path
                    fill="#ea4335"
                    d="M12 5.34a5.96 5.96 0 0 1 4.21 1.64l3.16-3.16A10.59 10.59 0 0 0 12 1a11 11 0 0 0-9.92 6.08l3.67 2.85A6.65 6.65 0 0 1 12 5.34Z"
                  />
                </svg>
                Continuar com o Google
              </button>
              {msg && !ok && (
                <p className="error mt-2" role="status">
                  {msg}
                </p>
              )}
              <div className="loginOr">ou use seu e-mail</div>
            </>
          )}
          <form onSubmit={submit} className="form">
            {mode !== 'reset' && (
              <label>
                E-mail
                <div className="inputIcon">
                  <Mail />
                  <input
                    type="email"
                    autoComplete="email"
                    placeholder="seu@email.com"
                    required
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                  />
                </div>
              </label>
            )}
            {mode !== 'forgot' && (
              <label>
                <span className="flex justify-between items-center">
                  {mode === 'reset' ? 'Nova senha' : 'Senha'}
                  {mode === 'in' && (
                    <button
                      type="button"
                      className="link"
                      aria-label="Esqueci minha senha"
                      onClick={() => go('forgot')}
                    >
                      Esqueci minha senha
                    </button>
                  )}
                </span>
                <div className="inputIcon">
                  <LockKeyhole />
                  <input
                    type={visible ? 'text' : 'password'}
                    placeholder={mode === 'in' ? 'Sua senha' : 'Pelo menos 8 caracteres'}
                    minLength={mode === 'in' ? 1 : 8}
                    autoComplete={mode === 'in' ? 'current-password' : 'new-password'}
                    required
                    value={pwd}
                    onChange={(e) => setPwd(e.target.value)}
                  />
                  <button
                    type="button"
                    className="icon"
                    aria-label={visible ? 'Ocultar senha' : 'Mostrar senha'}
                    onClick={() => show(!visible)}
                  >
                    {visible ? <EyeOff /> : <Eye />}
                  </button>
                </div>
              </label>
            )}
            {mode === 'in' && (
              <label className="check">
                <input type="checkbox" checked={keep} onChange={(e) => setKeep(e.target.checked)} />
                <span>
                  Manter conectado neste aparelho
                  <small>No PC compartilhado, use uma janela privativa e saia ao terminar.</small>
                </span>
              </label>
            )}
            {msg && (ok || (mode !== 'in' && mode !== 'up')) && (
              <p className={ok ? 'good' : 'error'} role="status">
                {msg}
              </p>
            )}
            <button disabled={busy} className="btn primary large">
              {busy ? 'Aguarde…' : mode === 'forgot' ? 'Enviar link' : headings[mode]}
              <ArrowRight />
            </button>
          </form>
          {mode === 'in' ? (
            <>
              <div className="authSwitch">
                Ainda não tem uma conta?{' '}
                <button className="link" onClick={() => go('up')}>
                  Criar conta
                </button>
              </div>
              <button className="demoLink" onClick={demo}>
                <FlaskConical size={16} />
                Explorar demonstração
              </button>
            </>
          ) : (
            <button
              className="demoLink"
              onClick={() =>
                mode === 'reset'
                  ? void db?.auth.signOut({ scope: 'local' }).then(() => location.reload())
                  : go('in')
              }
            >
              <ChevronLeft size={17} />
              Voltar para o login
            </button>
          )}
        </div>
      </section>
    </main>
  )
}
