import { useEffect, useRef, useState, type PointerEvent } from 'react'
import {
  Camera,
  Sparkles,
  FileUp,
  RotateCw,
  Crop,
  ChevronLeft,
  ChevronRight,
  ScanText,
  Check,
  ZoomIn,
  ZoomOut,
  ShieldCheck,
} from 'lucide-react'
import { Review } from './Review'
import type { Workspace } from '../lib/useWorkspace'
import { redact } from '../lib/privacy'
import { Modal } from '../components/UI'
import {
  bounds,
  checkFiles,
  cleanText,
  fullPage,
  isPdf,
  possibleId,
  type Region,
} from '../lib/transcription'
import { cut, openPage, readImage, rotate, type Sheet } from '../lib/reader'

type ScannerProps = { w: Workspace; add: (text: string) => void; target: string }
export function Scanner({ w, add, target }: ScannerProps) {
  const [paste, open] = useState(false)
  const [files, pick] = useState<File[]>([])
  const [error, warn] = useState('')
  const added = useRef(false)
  const finish = () => {
    pick([])
    if (added.current) {
      added.current = false
      requestAnimationFrame(() =>
        document.querySelector('.previewCard')?.scrollIntoView({ block: 'nearest' }),
      )
    }
  }
  const camera = useRef<HTMLInputElement>(null)
  const upload = useRef<HTMLInputElement>(null)
  function select(input: HTMLInputElement) {
    const chosen = Array.from(input.files || [])
    input.value = ''
    const message = checkFiles(chosen)
    warn(message)
    if (!message) pick(chosen)
  }
  return (
    <>
      <section className="readerBar" aria-label="Transcrição de exames">
        <div className="readerLabel">
          <ScanText aria-hidden />
          <div>
            <h2>Transcrever exame ou laudo</h2>
            <p>Leitura local. O Evolui não envia o arquivo.</p>
          </div>
        </div>
        <div className="readerPick">
          <button className="btn" onClick={() => camera.current?.click()}>
            <Camera />
            Fotografar
          </button>
          <button className="btn" onClick={() => upload.current?.click()}>
            <FileUp />
            Imagem ou PDF
          </button>
          <button className="btn localPaste" onClick={() => open(true)}>
            <Sparkles />
            Colar e revisar
          </button>
        </div>
        <input
          ref={camera}
          hidden
          type="file"
          accept="image/*"
          capture="environment"
          aria-label="Fotografar exame"
          onChange={(e) => select(e.currentTarget)}
        />
        <input
          ref={upload}
          hidden
          type="file"
          multiple
          accept="image/*,application/pdf,.pdf"
          aria-label="Selecionar imagens ou PDFs"
          onChange={(e) => select(e.currentTarget)}
        />
        {error && (
          <p className="error" role="alert">
            {error}
          </p>
        )}
      </section>
      {paste && (
        <Review
          w={w}
          items={[{ text: '', title: 'Exames', exam: true }]}
          close={() => open(false)}
          action="Incluir na prévia"
          apply={(_, value) => {
            add(value)
            open(false)
            added.current = true
            finish()
          }}
        />
      )}
      {files.length > 0 && (
        <Reading
          w={w}
          files={files}
          add={(s) => {
            added.current = true
            add(s)
          }}
          close={finish}
          target={target}
        />
      )}
    </>
  )
}
type ReadingProps = ScannerProps & { files: File[]; close: () => void }
function Reading({ w, files, close, add, target }: ReadingProps) {
  const [reviewing, show] = useState(false)
  const [filtered, reportFiltered] = useState(false)
  const [index, setIndex] = useState(0)
  const [page, setPage] = useState(1)
  const [sheet, setSheet] = useState<Sheet>()
  const [box, setBox] = useState<Region>(fullPage)
  const [zoom, enlarge] = useState(false)
  const [text, edit] = useState('')
  const [checked, check] = useState(false)
  const [compact, setCompact] = useState(false)
  const [mode, setMode] = useState<'PDF' | 'OCR'>()
  const [busy, report] = useState('Abrindo arquivo…')
  const [error, warn] = useState('')
  const [confirming, confirm] = useState(false)
  const [saved, countSaved] = useState(0)
  const controller = useRef<AbortController | null>(null)
  const review = useRef<HTMLTextAreaElement>(null)
  const file = files[index]
  const clipped = box !== fullPage
  const total = sheet?.count || 1
  const more = page < total || index < files.length - 1
  const output = cleanText(compact ? text.trim().replace(/\s*\n+\s*/g, ' | ') : text)
  const risk = possibleId(output)
  const valid = !!output && !risk && checked && !busy && output.length <= 30000
  const problem = 'Não foi possível abrir. Tente uma foto nítida em JPG ou PNG, ou um PDF sem senha.'
  useEffect(() => {
    const ctrl = new AbortController()
    setSheet(undefined)
    setBox(fullPage)
    check(false)
    edit('')
    setMode(undefined)
    warn('')
    report('Abrindo arquivo…')
    enlarge(false)
    openPage(file, page, ctrl.signal)
      .then((s) => {
        if (!ctrl.signal.aborted) {
          setSheet(s)
          report('')
        }
      })
      .catch((e) => {
        if (!ctrl.signal.aborted) {
          warn(
            e?.name === 'PasswordException'
              ? 'PDF protegido. Selecione um documento sem senha.'
              : problem,
          )
          report('')
        }
      })
    return () => {
      ctrl.abort()
      controller.current?.abort()
    }
  }, [file, page, index])
  useEffect(() => {
    const before = (e: BeforeUnloadEvent) => {
      e.preventDefault()
      e.returnValue = true
    }
    window.addEventListener('beforeunload', before)
    return () => window.removeEventListener('beforeunload', before)
  }, [])
  useEffect(() => {
    if (mode) review.current?.scrollIntoView({ block: 'nearest' })
  }, [mode])
  function changeFile(i: number) {
    setIndex(i)
    setPage(1)
  }
  function next() {
    if (page < total) setPage(page + 1)
    else if (index < files.length - 1) changeFile(index + 1)
    else close()
  }
  function reset() {
    setMode(undefined)
    edit('')
    check(false)
    warn('')
    enlarge(false)
  }
  function requestClose() {
    if (confirming) confirm(false)
    else if (text.trim()) confirm(true)
    else close()
  }
  function cancel() {
    controller.current?.abort()
    report('')
  }
  async function transcribe(force = false) {
    if (!sheet || busy) return
    const ctrl = new AbortController()
    controller.current = ctrl
    reset()
    report('Lendo no aparelho…')
    const timer = setTimeout(() => {
      ctrl.abort()
      report('')
      warn('A leitura demorou demais. Recorte uma região menor e tente novamente.')
    }, 120000)
    try {
      let result = '',
        method: 'PDF' | 'OCR' = 'PDF'
      // When cropped, use only the selected pixels, never the hidden PDF text layer.
      if (sheet.native && !clipped && !force) {
        try {
          result = await sheet.native()
        } catch {
          result = ''
        }
      }
      if (!result.trim() || result.includes('\ufffd')) {
        method = 'OCR'
        ctrl.signal.throwIfAborted()
        report('Preparando a leitura em português…')
        result = await readImage(cut(sheet.image, box), ctrl.signal, (p) =>
          report('Transcrevendo · ' + p + '%'),
        )
      }
      if (ctrl.signal.aborted) return
      if (!result.trim()) warn('Nenhum texto legível. Confira a orientação, a luz e o recorte.')
      else {
        const { clean, removed } = redact(result)
        reportFiltered(removed > 0)
        edit(clean)
        setMode(method)
      }
    } catch {
      if (!ctrl.signal.aborted)
        warn(
          navigator.onLine
            ? 'Não foi possível transcrever. Confira o recorte ou tente outra imagem.'
            : 'O leitor ainda não está disponível offline. Abra o app com internet e tente novamente.',
        )
    } finally {
      clearTimeout(timer)
      if (!ctrl.signal.aborted) report('')
    }
  }
  const disabled = !!mode || !!busy
  return (
    <>
      <Modal wide title={mode ? 'Conferir transcrição' : 'Transcrever exame'} close={requestClose}>
        {confirming ? (
          <div className="readerStack">
            <p>Descartar o texto desta página? As leituras já incluídas na prévia serão mantidas.</p>
            <button className="btn primary" onClick={() => confirm(false)}>
              Continuar revisão
            </button>
            <button className="btn" onClick={close}>
              Descartar leitura
            </button>
          </div>
        ) : (
          <div className="readerStack">
            <div className="readerHead">
              {files.length > 1 ? (
                <select
                  disabled={disabled}
                  aria-label="Arquivo selecionado"
                  value={index}
                  onChange={(e) => changeFile(+e.target.value)}
                >
                  {files.map((f, i) => (
                    <option key={i} value={i}>
                      {isPdf(f) ? 'PDF' : 'Imagem'} {i + 1} de {files.length}
                    </option>
                  ))}
                </select>
              ) : (
                <strong>{isPdf(file) ? 'PDF' : 'Imagem'}</strong>
              )}
              {total > 1 && (
                <div className="pageNav">
                  <button
                    className="icon"
                    disabled={disabled || page === 1}
                    aria-label="Página anterior"
                    onClick={() => setPage(page - 1)}
                  >
                    <ChevronLeft />
                  </button>
                  <select
                    aria-label="Página do PDF"
                    disabled={disabled}
                    value={page}
                    onChange={(e) => setPage(+e.target.value)}
                  >
                    {Array.from({ length: total }, (_, i) => (
                      <option key={i} value={i + 1}>
                        Pág. {i + 1} de {total}
                      </option>
                    ))}
                  </select>
                  <button
                    className="icon"
                    disabled={disabled || page === total}
                    aria-label="Próxima página"
                    onClick={() => setPage(page + 1)}
                  >
                    <ChevronRight />
                  </button>
                </div>
              )}
              {saved > 0 && <small role="status">{saved} na prévia</small>}
            </div>
            {!mode && (
              <div className="privacy">
                <ShieldCheck size={18} />
                <span>
                  <strong>Exclua os identificadores.</strong> Arraste sobre a página para selecionar
                  apenas os resultados. Use fotos autorizadas e sem dados pessoais.
                </span>
              </div>
            )}
            <div className={'readerCompare' + (mode ? ' review' : '')}>
              {sheet && (
                <div className="readerSource">
                  <PageView
                    image={sheet.image}
                    zoom={zoom}
                    box={box}
                    select={setBox}
                    locked={disabled}
                  />
                  <div className="readerTools">
                    {!disabled && (
                      <>
                        <button
                          className="link"
                          onClick={() => {
                            setSheet({ image: rotate(sheet.image), count: total })
                            setBox(fullPage)
                          }}
                        >
                          <RotateCw />
                          Girar
                        </button>
                        <button className="link" disabled={!clipped} onClick={() => setBox(fullPage)}>
                          <Crop />
                          Página inteira
                        </button>
                      </>
                    )}
                    <button className="link" onClick={() => enlarge(!zoom)}>
                      {zoom ? <ZoomOut /> : <ZoomIn />}
                      {zoom ? 'Ajustar' : 'Ampliar'}
                    </button>
                  </div>
                  {!disabled && (
                    <details className="fineCrop">
                      <summary>Ajustar margens do recorte</summary>
                      {(['Superior', 'Inferior', 'Esquerda', 'Direita'] as const).map((label, i) => {
                        const margins = [box.y, 1 - box.y - box.h, box.x, 1 - box.x - box.w].map(
                          (x) => Math.round(x * 100),
                        )
                        return (
                          <label key={label}>
                            {label}
                            <input
                              type="range"
                              min="0"
                              max={96 - margins[i ^ 1]}
                              value={margins[i]}
                              onChange={(e) => {
                                margins[i] = +e.target.value
                                const [t, b, l, r] = margins.map((v) => v / 100)
                                setBox({ x: l, y: t, w: 1 - r - l, h: 1 - b - t })
                              }}
                            />
                            {margins[i]}%
                          </label>
                        )
                      })}
                    </details>
                  )}
                </div>
              )}
              {mode && (
                <div className="readerStack">
                  {filtered && (
                    <p className="assistantWarn" role="status">
                      Possíveis identificadores retirados. Compare com o original e confira se algum
                      dado pessoal ficou no texto.
                    </p>
                  )}
                  <label className="readText">
                    Texto extraído · {mode}
                    <textarea
                      aria-label="Texto extraído"
                      ref={review}
                      rows={9}
                      value={text}
                      spellCheck={false}
                      autoComplete="off"
                      onChange={(e) => {
                        edit(e.target.value)
                        check(false)
                      }}
                    />
                  </label>
                  <div className="readerTools">
                    <button className="link" disabled={!text.trim()} onClick={() => show(true)}>
                      <Sparkles size={16} />
                      Revisar com IA
                    </button>
                    <button className="link" onClick={reset}>
                      Refazer recorte
                    </button>
                    {mode === 'PDF' && (
                      <button className="link" onClick={() => void transcribe(true)}>
                        Ler como imagem
                      </button>
                    )}
                  </div>
                  <label className="check">
                    <input
                      type="checkbox"
                      checked={compact}
                      onChange={(e) => {
                        setCompact(e.target.checked)
                        check(false)
                      }}
                    />
                    Juntar linhas com “ | ”
                  </label>
                  {compact && <p className="compactResult">{output}</p>}
                  {risk && (
                    <p className="error" role="alert">
                      Possível identificação. Retire nomes, números de registro e cabeçalhos antes de
                      continuar.
                    </p>
                  )}
                  {output.length > 30000 && (
                    <p className="error">
                      O texto excede 30.000 caracteres. Selecione um trecho menor.
                    </p>
                  )}
                  <label className="check reviewCheck">
                    <input
                      type="checkbox"
                      checked={checked}
                      disabled={!output || risk}
                      onChange={(e) => check(e.target.checked)}
                    />
                    <span>
                      Conferi o texto e retirei os identificadores.
                      <small>
                        Verifique vírgulas, sinais, valores, unidades, lados e trechos ausentes. A
                        leitura pode errar.
                      </small>
                    </span>
                  </label>
                </div>
              )}
            </div>
            {busy && (
              <div className="readerHead">
                <span role="status" className="reading">
                  {busy}
                </span>
                {sheet && (
                  <button className="link" onClick={cancel}>
                    Cancelar leitura
                  </button>
                )}
              </div>
            )}
            {error && (
              <p className="error" role="alert">
                {error}
              </p>
            )}
            {!busy && sheet && !mode && (
              <div className="readerActions">
                {saved > 0 && (
                  <button className="btn" onClick={close}>
                    Ver prévia
                  </button>
                )}
                <button
                  className="btn primary"
                  disabled={box.w * sheet.image.width < 17 || box.h * sheet.image.height < 17}
                  onClick={() => void transcribe()}
                >
                  <ScanText />
                  {clipped ? 'Transcrever recorte' : 'Transcrever página'}
                </button>
              </div>
            )}
            {mode && (
              <>
                <p className="hint">
                  Destino · {target}. Somente o texto revisado vai para a prévia. Anexe depois de
                  conferir o conjunto.
                </p>
                <button
                  className="btn primary"
                  disabled={!valid}
                  onClick={() => {
                    if (!valid) return
                    add(output)
                    countSaved((n) => n + 1)
                    next()
                  }}
                >
                  <Check />
                  {more ? 'Incluir e avançar' : 'Incluir na prévia'}
                </button>
                {more && (
                  <button
                    className="link"
                    disabled={!valid}
                    onClick={() => {
                      if (valid) {
                        add(output)
                        close()
                      }
                    }}
                  >
                    Incluir e finalizar
                  </button>
                )}
              </>
            )}
          </div>
        )}
      </Modal>
      {reviewing && (
        <Review
          w={w}
          items={[{ title: 'Transcrição', text, exam: true }]}
          close={() => show(false)}
          apply={(_, value) => {
            edit(value)
            check(false)
            show(false)
          }}
        />
      )}
    </>
  )
}

function PageView({
  image,
  box,
  select,
  locked,
  zoom,
}: {
  image: HTMLCanvasElement
  box: Region
  select: (r: Region) => void
  locked: boolean
  zoom: boolean
}) {
  const holder = useRef<HTMLDivElement>(null)
  const drag = useRef<{ x: number; y: number; id: number } | null>(null)
  const pos = (e: PointerEvent<HTMLDivElement>) => {
    const r = e.currentTarget.getBoundingClientRect()
    return { x: (e.clientX - r.left) / r.width, y: (e.clientY - r.top) / r.height }
  }
  useEffect(() => {
    const surface =
      locked && box !== fullPage && box.w * image.width > 16 && box.h * image.height > 16
        ? cut(image, box)
        : image
    holder.current?.replaceChildren(surface)
    return () => {
      surface.remove()
    }
  }, [image, locked, box])
  return (
    <div className={'readerPreview' + (zoom ? ' enlarged' : '')}>
      <div
        className={'readerCanvas' + (locked || zoom ? ' locked' : '')}
        role="img"
        aria-label={locked ? 'Área transcrita' : 'Original para recorte'}
        onPointerDown={(e) => {
          if (locked || zoom || !e.isPrimary || e.button !== 0) return
          drag.current = { ...pos(e), id: e.pointerId }
          e.currentTarget.setPointerCapture(e.pointerId)
        }}
        onPointerMove={(e) => {
          const p = drag.current
          if (!p || p.id !== e.pointerId) return
          const to = pos(e)
          select(bounds(p.x, p.y, to.x, to.y))
        }}
        onLostPointerCapture={() => {
          drag.current = null
        }}
        onPointerUp={(e) => {
          const p = drag.current
          if (p && p.id === e.pointerId) {
            const to = pos(e)
            const next = bounds(p.x, p.y, to.x, to.y)
            if (next.w > 0.015 && next.h > 0.015) select(next)
            else if (box.w < 0.015 || box.h < 0.015) select(fullPage)
          }
          drag.current = null
        }}
      >
        <div ref={holder} />
        {!locked && box !== fullPage && (
          <span
            style={{
              left: box.x * 100 + '%',
              top: box.y * 100 + '%',
              width: box.w * 100 + '%',
              height: box.h * 100 + '%',
            }}
          />
        )}
      </div>
    </div>
  )
}
