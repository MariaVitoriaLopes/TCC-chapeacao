import { useRef, useState, type ChangeEvent } from 'react'
import { Camera, LoaderCircle, Paperclip, Trash2 } from 'lucide-react'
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
  const cameraRef = useRef<HTMLInputElement>(null)
  const attachRef = useRef<HTMLInputElement>(null)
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

  // Botão de ação compacto: ícone e texto na horizontal, sem quebrar linha.
  const actionClass =
    'flex w-full min-w-0 items-center justify-center gap-1 overflow-hidden rounded-lg px-1 py-2 text-[10px] font-bold leading-tight whitespace-nowrap transition disabled:opacity-60 sm:text-[11px]'

  return (
    <div className="space-y-2">
      <p className="truncate text-[10px] font-semibold text-zinc-600 sm:text-xs">{cornerLabels[corner]}</p>

      {/* Um input abre a câmera do celular; o outro abre a galeria/arquivos. */}
      <input
        ref={cameraRef}
        type="file"
        accept="image/*"
        capture="environment"
        className="hidden"
        onChange={(event) => void handleFile(event)}
      />
      <input
        ref={attachRef}
        type="file"
        accept="image/*"
        className="hidden"
        onChange={(event) => void handleFile(event)}
      />

      <div
        className={cn(
          'relative flex aspect-[4/5] flex-col overflow-hidden rounded-xl border-2 border-dashed bg-zinc-50',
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
            <div className="absolute inset-x-1.5 bottom-1.5 grid grid-cols-2 gap-1">
              <button
                type="button"
                onClick={() => cameraRef.current?.click()}
                disabled={busy}
                className={cn(actionClass, 'bg-black/65 text-white hover:bg-black/80')}
                aria-label={`Tirar nova foto ${cornerLabels[corner]}`}
              >
                <Camera className="h-4 w-4 shrink-0" />
                <span className="truncate">Tirar</span>
              </button>
              <button
                type="button"
                onClick={() => attachRef.current?.click()}
                disabled={busy}
                className={cn(actionClass, 'bg-black/65 text-white hover:bg-black/80')}
                aria-label={`Anexar nova foto ${cornerLabels[corner]}`}
              >
                <Paperclip className="h-4 w-4 shrink-0" />
                <span className="truncate">Anexar</span>
              </button>
            </div>
          </>
        ) : (
          <>
            {placeholderSrc && (
              <img src={placeholderSrc} alt="" className="absolute inset-0 h-full w-full object-cover opacity-20" />
            )}
            <div className="relative flex flex-1 flex-col items-center justify-center gap-1 px-2 text-center text-zinc-500">
              <Camera className="h-6 w-6 text-brand-500" strokeWidth={1.8} />
              <span className="text-[10px] font-semibold">Sem foto</span>
            </div>
            <div className="relative grid w-full grid-cols-2 gap-1.5 p-2">
              <button
                type="button"
                onClick={() => cameraRef.current?.click()}
                disabled={busy}
                className={cn(actionClass, 'bg-brand-600 text-white hover:bg-brand-700')}
              >
                <Camera className="h-4 w-4 shrink-0" />
                <span className="truncate">Câmera</span>
              </button>
              <button
                type="button"
                onClick={() => attachRef.current?.click()}
                disabled={busy}
                className={cn(actionClass, 'bg-white text-zinc-700 ring-1 ring-zinc-200 hover:bg-zinc-100')}
              >
                <Paperclip className="h-4 w-4 shrink-0" />
                <span className="truncate">Anexar</span>
              </button>
            </div>
          </>
        )}

        {busy && (
          <div className="absolute inset-0 flex flex-col items-center justify-center gap-1 bg-black/55 text-white">
            <LoaderCircle className="h-5 w-5 animate-spin" />
            <span className="text-[10px] font-semibold">Enviando...</span>
          </div>
        )}
      </div>
      {error && <p className="text-xs text-red-600">{error}</p>}
    </div>
  )
}
