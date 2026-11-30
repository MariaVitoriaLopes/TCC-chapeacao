import { useRef, useState, type ChangeEvent } from 'react'
import { ImagePlus, LoaderCircle, Plus, Trash2 } from 'lucide-react'
import type { Checklist, ChecklistPhoto, PhotoCorner } from '../../../shared/types'
import { fileToDataUrl } from '../../lib/image'
import { useDataStore } from '../../store/dataStore'
import { cn } from '../../lib/cn'

const cornerLabels: Record<PhotoCorner, string> = {
  FRONTAL_ESQUERDA: 'Dianteira esquerda',
  FRONTAL_DIREITA: 'Dianteira direita',
  TRASEIRA_ESQUERDA: 'Traseira esquerda',
  TRASEIRA_DIREITA: 'Traseira direita',
}

export function PhotoUpload({
  checklistId,
  corner,
  photo,
  placeholderSrc,
  onUploaded,
}: {
  checklistId: string
  corner: PhotoCorner
  photo?: ChecklistPhoto
  placeholderSrc?: string
  onUploaded: (checklist: Checklist) => void
}) {
  const inputRef = useRef<HTMLInputElement>(null)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const handleFile = async (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0]
    if (!file) return

    setBusy(true)
    setError(null)
    try {
      const dataUrl = await fileToDataUrl(file)
      const updated = await useDataStore.getState().uploadPhoto(checklistId, corner, dataUrl)
      onUploaded(updated)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Falha ao enviar a foto.')
    } finally {
      setBusy(false)
      event.target.value = ''
    }
  }

  const remove = async () => {
    if (!photo) return
    setBusy(true)
    try {
      const updated = await useDataStore.getState().removePhoto(checklistId, photo.id)
      onUploaded(updated)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Falha ao remover a foto.')
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="space-y-2">
      <p className="truncate text-[10px] font-semibold text-zinc-600 sm:text-xs">{cornerLabels[corner]}</p>
      <input
        ref={inputRef}
        type="file"
        accept="image/*"
        capture="environment"
        className="hidden"
        onChange={(event) => void handleFile(event)}
      />
      <div
        className={cn(
          'relative flex aspect-[4/5] items-center justify-center overflow-hidden rounded-xl border-2 border-dashed bg-zinc-50',
          photo ? 'border-brand-500/40' : 'border-zinc-300',
        )}
      >
        {photo ? (
          <>
            <img src={photo.dataUrl} alt={cornerLabels[corner]} className="h-full w-full object-cover" />
            <button
              type="button"
              onClick={() => void remove()}
              disabled={busy}
              className="absolute right-2 top-2 rounded-lg bg-black/60 p-2 text-white transition hover:bg-black/80"
              aria-label={`Remover foto ${cornerLabels[corner]}`}
            >
              <Trash2 className="h-4 w-4" />
            </button>
          </>
        ) : (
          <button
            type="button"
            onClick={() => inputRef.current?.click()}
            disabled={busy}
            className="relative flex h-full w-full flex-col items-center justify-center gap-1 text-zinc-500 transition hover:text-brand-500"
          >
            {placeholderSrc && (
              <img src={placeholderSrc} alt="" className="absolute inset-0 h-full w-full object-cover opacity-25" />
            )}
            <span className="relative">
              {busy ? <LoaderCircle className="h-5 w-5 animate-spin" /> : <ImagePlus className="h-5 w-5" />}
            </span>
            <span className="relative text-[10px] font-semibold">{busy ? 'Enviando...' : 'Adicionar foto'}</span>
            {!busy && (
              <span className="absolute bottom-2 right-2 flex h-6 w-6 items-center justify-center rounded-full bg-brand-500 text-white shadow-md">
                <Plus className="h-3.5 w-3.5" strokeWidth={3} />
              </span>
            )}
          </button>
        )}
      </div>
      {error && <p className="text-xs text-red-600">{error}</p>}
    </div>
  )
}
