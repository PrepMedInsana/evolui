import { useEffect, useRef, useId, type ReactNode } from 'react'
import {
  Check,
  ChevronDown,
  CloudCheck,
  CloudOff,
  FlaskConical,
  RefreshCw,
  ShieldCheck,
  X,
} from 'lucide-react'
import { specialties } from '../lib/domain'
import type { Workspace } from '../lib/useWorkspace'

export function Brand() {
  const gradient = useId()
  return (
    <div className="brand">
      <svg viewBox="0 0 64 64" width="38" height="38" aria-hidden>
        <defs>
          <linearGradient id={gradient} x1="0" y1="1" x2="1" y2="0">
            <stop stopColor="#0065b0" />
            <stop offset=".65" stopColor="#028ad0" />
            <stop offset="1" stopColor="#09bbd1" />
          </linearGradient>
        </defs>
        <rect width="64" height="64" rx="17" fill={'url(#' + gradient + ')'} />
        <path
          d="M10 34h10l7-17 9 30 6-13h12"
          stroke="white"
          fill="none"
          strokeWidth="5.4"
          strokeLinejoin="round"
          strokeLinecap="round"
        />
        <path d="M44 14v11M38.5 19.5h11" stroke="#8bf7fc" strokeWidth="4" strokeLinecap="round" />
      </svg>
      Evolui
    </div>
  )
}
export function Modal({
  title,
  close,
  children,
  wide = false,
}: {
  title: string
  close: () => void
  children: ReactNode
  wide?: boolean
}) {
  const ref = useRef<HTMLDialogElement>(null)
  useEffect(() => {
    const d = ref.current!
    d.showModal()
    return () => d.close()
  }, [])
  return (
    <dialog
      className={wide ? 'wide' : ''}
      ref={ref}
      onCancel={(e) => {
        e.preventDefault()
        close()
      }}
      aria-label={title}
      onClick={(e) => {
        if (e.target === ref.current) close()
      }}
    >
      <div className="modalInner">
        <div className="modalTitle">
          <h2>{title}</h2>
          <button className="icon" aria-label="Fechar" onClick={close}>
            <X />
          </button>
        </div>
        {children}
      </div>
    </dialog>
  )
}
export function Specialty({
  value,
  onChange,
  all = false,
  optional = false,
}: {
  value: string
  onChange: (s: string) => void
  all?: boolean
  optional?: boolean
}) {
  return (
    <div className="selectWrap">
      <select
        aria-label="Especialidade"
        value={value}
        onChange={(e) => onChange(e.target.value)}
        required={!optional}
      >
        {all && <option value="">Todas as especialidades</option>}
        {specialties.map((s) => (
          <option key={s}>{s}</option>
        ))}
        {value && !specialties.includes(value) && <option>{value}</option>}
      </select>
      <ChevronDown size={16} />
    </div>
  )
}
export function Privacy({ full = false }: { full?: boolean }) {
  return (
    <div className="privacy">
      <ShieldCheck size={18} />
      <span>
        <strong>Proteja a privacidade.</strong> Não inclua nome, CPF, RG, data de nascimento exata ou
        número de prontuário.{full && ' Use rótulos como “Caso 1” ou “Leito A”.'}
      </span>
    </div>
  )
}
export async function copyText(text: string) {
  if (!text.trim()) return false
  try {
    await navigator.clipboard.writeText(text)
    return true
  } catch {
    const t = document.createElement('textarea')
    t.value = text
    t.style.cssText = 'position:fixed;top:0;opacity:0;pointer-events:none'
    const parent = document.querySelector('dialog[open]') || document.body
    parent.appendChild(t)
    t.focus()
    t.select()
    try {
      return document.execCommand('copy')
    } catch {
      return false
    } finally {
      t.remove()
    }
  }
}
export function Status({ w, open }: { w: Workspace; open: () => void }) {
  const Icon = w.demo
    ? FlaskConical
    : !w.online || w.error
      ? CloudOff
      : w.busy || w.pending
        ? RefreshCw
        : CloudCheck
  return (
    <button
      title="Estado da sincronização"
      onClick={open}
      className={'status ' + (w.demo ? 'sample' : w.error || !w.online || w.conflict ? 'warning' : '')}
    >
      <Icon size={17} className={w.busy && !w.demo ? 'animate-pulse' : ''} />
      {w.status}
    </button>
  )
}
export function Footer({
  cancel,
  label = 'Salvar',
  disabled = false,
}: {
  cancel: () => void
  label?: string
  disabled?: boolean
}) {
  return (
    <div className="actions">
      <button type="button" className="btn" onClick={cancel}>
        Cancelar
      </button>
      <button className="btn primary" disabled={disabled}>
        <Check />
        {label}
      </button>
    </div>
  )
}
