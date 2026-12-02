import { useRef, useState, type ChangeEvent } from 'react'
import { Camera, ChevronDown, Images, LoaderCircle, Paperclip, Trash2 } from 'lucide-react'
import type { Checklist, ChecklistPhoto } from '../../../shared/types'
import { fileToDataUrl } from '../../lib/image'
import { useDataStore } from '../../store/dataStore'
import { cn } from '../../lib/cn'
import { Button, Card } from '../ui'

/**
 * Fotos adicionais (além das 4 fotos dos cantos).
 * A grade fica recolhida: na tela aparece apenas o botão de adicionar e a
 * contagem. Isso evita repetir as fotos já exibidas nos cantos e mantém a
 * finalização limpa mesmo quando existem muitas fotos.
 */
export function ExtraPhotos({
  checklistId,
  photos,
  onUploaded,
}: {
  checklistId: string
  photos: ChecklistPhoto[]
  onUploaded: (checklist: Checklist) => void
}) {
  const cameraRef = useRef<HTMLInputElement>(null)
  const attachRef = useRef<HTMLInputElement>(null)
  const [expanded, setExpanded] = useState(false)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const extras = photos.filter((photo) => !photo.corner)

  const handleFiles = async (event: ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(event.target.files ?? [])
    if (files.length === 0) return

    setBusy(true)
    setError(null)
    try {
      for (const file of files) {
        const dataUrl = await fileToDataUrl(file)
        const updated = await useDataStore.getState().uploadPhoto(checklistId, null, dataUrl)
        onUploaded(updated)
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Falha ao enviar as fotos.')
    } finally {
      setBusy(false)
      event.target.value = ''
    }
  }

  const remove = async (photoId: string) => {
    setBusy(true)
    setError(null)
    try {
      const updated = await useDataStore.getState().removePhoto(checklistId, photoId)
      onUploaded(updated)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Falha ao remover a foto.')
    } finally {
      setBusy(false)
    }
  }

  return (
    <Card className="space-y-4">
      <div className="flex items-start gap-3">
        <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-brand-100 text-brand-700">
          <Images className="h-4 w-4" />
        </span>
        <div className="min-w-0 flex-1">
          <div className="flex items-center gap-2">
            <h2 className="text-sm font-bold text-graphite-900">Fotos extras</h2>
            <span className="rounded-full bg-zinc-100 px-2 py-0.5 text-[10px] font-bold text-zinc-600">
              {extras.length}
            </span>
          </div>
          <p className="mt-0.5 text-xs leading-relaxed text-zinc-500">
            Registre detalhes adicionais do veículo. As fotos extras ficam guardadas e não ocupam espaço na tela.
          </p>
        </div>
      </div>

      <input
        ref={cameraRef}
        type="file"
        accept="image/*"
        capture="environment"
        className="hidden"
        onChange={(event) => void handleFiles(event)}
      />
      <input
        ref={attachRef}
        type="file"
        accept="image/*"
        multiple
        className="hidden"
        onChange={(event) => void handleFiles(event)}
      />

      <div className="grid gap-2 sm:grid-cols-2">
        <Button
          type="button"
          variant="outline"
          size="sm"
          className="w-full"
          disabled={busy}
          onClick={() => cameraRef.current?.click()}
        >
          {busy ? <LoaderCircle className="h-4 w-4 animate-spin" /> : <Camera className="h-4 w-4" />}
          Tirar foto
        </Button>
        <Button
          type="button"
          variant="secondary"
          size="sm"
          className="w-full"
          disabled={busy}
          onClick={() => attachRef.current?.click()}
        >
          <Paperclip className="h-4 w-4" /> Anexar fotos
        </Button>
      </div>

      {extras.length > 0 && (
        <div className="rounded-xl bg-zinc-50 p-2 ring-1 ring-zinc-200">
          <button
            type="button"
            onClick={() => setExpanded((value) => !value)}
            aria-expanded={expanded}
            className="flex w-full items-center gap-2 rounded-lg px-2 py-1.5 text-left transition hover:bg-zinc-100"
          >
            <Images className="h-4 w-4 shrink-0 text-brand-600 dark:text-brand-500" />
            <span className="min-w-0 flex-1 truncate text-xs font-semibold text-graphite-900">
              {expanded ? 'Ocultar fotos extras' : `Ver fotos extras (${extras.length})`}
            </span>
            <ChevronDown
              className={cn('h-4 w-4 shrink-0 text-zinc-400 transition-transform', expanded && 'rotate-180')}
            />
          </button>

          {expanded && (
            <div className="mt-2 grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-4">
              {extras.map((photo) => (
                <div
                  key={photo.id}
                  className="relative aspect-[4/5] overflow-hidden rounded-xl border border-zinc-200 bg-white"
                >
                  <img src={photo.dataUrl} alt="" className="h-full w-full object-cover" />
                  <button
                    type="button"
                    onClick={() => void remove(photo.id)}
                    disabled={busy}
                    className="absolute right-1.5 top-1.5 rounded-lg bg-black/60 p-1.5 text-white transition hover:bg-black/80 disabled:opacity-60"
                    aria-label="Remover foto extra"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {error && <p className="text-xs font-medium text-red-600">{error}</p>}
    </Card>
  )
}
