import { useEffect, useRef, useState, type PointerEvent } from 'react'
import { Eraser, PenLine } from 'lucide-react'
import type { ChecklistSignature } from '../../../shared/types'
import { Button, Field, Input } from '../ui'

export function SignaturePad({
  title,
  defaultName,
  existing,
  onSave,
}: {
  title: string
  /** Nome já preenchido automaticamente (ex.: cliente da etapa de recebimento). */
  defaultName?: string
  existing?: ChecklistSignature
  onSave: (dataUrl: string, signerName: string) => Promise<void>
}) {
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const drawing = useRef(false)
  const hasStroke = useRef(false)
  const defaultNameRef = useRef(defaultName ?? '')
  const [editing, setEditing] = useState(!existing)
  const [name, setName] = useState(existing?.signerName ?? defaultName ?? '')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)

  // Acompanha o nome digitado no primeiro checklist sem sobrescrever um nome
  // que o usuário tenha alterado manualmente.
  useEffect(() => {
    const nextDefault = defaultName ?? ''
    const previousDefault = defaultNameRef.current
    defaultNameRef.current = nextDefault
    if (existing) return

    setName((current) => {
      const value = current ?? ''
      if (!value.trim() || value === previousDefault) return nextDefault
      return value
    })
  }, [defaultName, existing])

  useEffect(() => {
    if (!editing) return
    const canvas = canvasRef.current
    const context = canvas?.getContext('2d')
    if (!canvas || !context) return
    context.fillStyle = '#ffffff'
    context.fillRect(0, 0, canvas.width, canvas.height)
    context.lineWidth = 2.5
    context.lineCap = 'round'
    context.lineJoin = 'round'
    context.strokeStyle = '#18181b'
  }, [editing])

  const position = (event: PointerEvent<HTMLCanvasElement>) => {
    const canvas = event.currentTarget
    const rect = canvas.getBoundingClientRect()
    return {
      x: (event.clientX - rect.left) * (canvas.width / rect.width),
      y: (event.clientY - rect.top) * (canvas.height / rect.height),
    }
  }

  const start = (event: PointerEvent<HTMLCanvasElement>) => {
    const context = canvasRef.current?.getContext('2d')
    if (!context) return
    event.currentTarget.setPointerCapture(event.pointerId)
    drawing.current = true
    hasStroke.current = true
    const point = position(event)
    context.beginPath()
    context.moveTo(point.x, point.y)
  }

  const move = (event: PointerEvent<HTMLCanvasElement>) => {
    if (!drawing.current) return
    const context = canvasRef.current?.getContext('2d')
    if (!context) return
    const point = position(event)
    context.lineTo(point.x, point.y)
    context.stroke()
  }

  const stop = () => {
    drawing.current = false
  }

  const clear = () => {
    const canvas = canvasRef.current
    const context = canvas?.getContext('2d')
    if (!canvas || !context) return
    context.fillStyle = '#ffffff'
    context.fillRect(0, 0, canvas.width, canvas.height)
    hasStroke.current = false
  }

  const save = async () => {
    if (!hasStroke.current) {
      setError('Desenhe sua assinatura antes de salvar.')
      return
    }
    if (name.trim().length < 2) {
      setError('Informe o nome do assinante.')
      return
    }
    setBusy(true)
    setError(null)
    try {
      await onSave(canvasRef.current!.toDataURL('image/png'), name.trim())
      setEditing(false)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Falha ao salvar a assinatura.')
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="space-y-3 rounded-2xl bg-zinc-50 p-4 ring-1 ring-zinc-200">
      <div className="flex items-center justify-between gap-3">
        <p className="text-sm font-bold text-graphite-900">{title}</p>
        {existing && !editing && (
          <span className="rounded-full bg-emerald-100 px-2.5 py-1 text-[11px] font-semibold text-emerald-700">Assinado</span>
        )}
      </div>

      {existing && !editing ? (
        <div className="space-y-3">
          <img src={existing.dataUrl} alt={`Assinatura de ${existing.signerName}`} className="keep-white h-32 w-full rounded-xl bg-white object-contain p-2" />
          <p className="text-xs text-zinc-500">{existing.signerName}</p>
          <Button type="button" variant="secondary" size="sm" onClick={() => { setEditing(true); setName(existing.signerName) }}>
            <PenLine className="h-3.5 w-3.5" /> Assinar novamente
          </Button>
        </div>
      ) : (
        <>
          <canvas
            ref={canvasRef}
            width={800}
            height={220}
            onPointerDown={start}
            onPointerMove={move}
            onPointerUp={stop}
            onPointerLeave={stop}
            className="keep-white h-36 w-full touch-none rounded-xl border border-dashed border-zinc-300 bg-white"
          />
          <Field
            label="Nome do assinante"
            hint={defaultName ? 'Preenchido automaticamente com o nome do cliente. Ajuste apenas se necessário.' : undefined}
          >
            <Input value={name} onChange={(event) => setName(event.target.value)} placeholder="Nome completo" />
          </Field>
          <div className="flex gap-2">
            <Button type="button" variant="secondary" size="sm" onClick={clear}>
              <Eraser className="h-3.5 w-3.5" /> Limpar
            </Button>
            <Button type="button" size="sm" onClick={() => void save()} disabled={busy}>
              {busy ? 'Salvando...' : 'Salvar assinatura'}
            </Button>
          </div>
          {error && <p className="text-xs text-red-600">{error}</p>}
        </>
      )}
    </div>
  )
}
