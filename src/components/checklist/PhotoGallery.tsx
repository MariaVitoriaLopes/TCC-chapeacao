import { useState } from 'react'
import { ArrowRight, ChevronDown, ImagePlus, Trash2 } from 'lucide-react'
import type { Checklist, ChecklistPhoto, PhotoCorner } from '../../../shared/types'
import { fileToDataUrl } from '../../lib/image'
import { useDataStore } from '../../store/dataStore'
import { cn } from '../../lib/cn'
import { Button } from '../ui'

const cornerLabels: Record<PhotoCorner, string> = {
  FRONTAL_ESQUERDA: 'Dianteira esquerda',
  FRONTAL_DIREITA: 'Dianteira direita',
  TRASEIRA_ESQUERDA: 'Traseira esquerda',
  TRASEIRA_DIREITA: 'Traseira direita',
}

export function PhotoGallery({
  checklistId,
  photos,
  onUploaded,
}: {
  checklistId: string
  photos: ChecklistPhoto[]
  onUploaded: (checklist: Checklist) => void
}) {
  const [expanded, setExpanded] = useState(false)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const cornerPhotos = photos.filter((p) => p.corner)
  const extraPhotos = photos.filter((p) => !p.corner)
  const firstPhoto = photos[0]

  const handleFile = async (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0]
    if (!file) return

    setBusy(true)
    setError(null)
    try {
      const dataUrl = await fileToDataUrl(file)
      const updated = await useDataStore.getState().uploadPhoto(checklistId, null, dataUrl)
      onUploaded(updated)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Falha ao enviar a foto.')
    } finally {
      setBusy(false)
      ;(event.target as HTMLInputElement).value = ''
    }
  }

  const remove = async (photoId: string) => {
    setBusy(true)
    try {
      const updated = await useDataStore.getState().removePhoto(checklistId, photoId)
      onUploaded(updated)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Falha ao remover a foto.')
    } finally {
      setBusy(false)
    }
  }

  if (photos.length === 0) {
    return null
  }

  return (
    <Card className="space-y-3" asChild={false}>
      <button
        type="button"
        onClick={() => setExpanded((v) => !v)}
        className="flex w-full items-center gap-2 rounded-xl bg-zinc-50 p-3 text-left transition hover:bg-zinc-100"
      >
        <ImagePlus className="h-4 w-4 shrink-0 text-brand-500" />
        <span className="text-sm font-semibold text-graphite-900">
          Fotos do atendimento ({photos.length})
        </span>
        <ChevronDown
          className={cn('h-4 w-4 shrink-0 text-zinc-400 transition-transform', expanded && 'rotate-180')}
        />
      </button>

      {expanded && (
        <div className="space-y-3">
          {/* Fotos dos cantos */}
          {cornerPhotos.length > 0 && (
            <section className="space-y-2">
              <p className="text-[10px] font-bold uppercase tracking-wider text-zinc-500">
                Fotos dos cantos
              </p>
              <div className="grid grid-cols-4 gap-2 sm:gap-3">
                {['FRONTAL_ESQUERDA', 'FRONTAL_DIREITA', 'TRASEIRA_ESQUERDA', 'TRASEIRA_DIREITA'].map((corner) => {
                  const photo = cornerPhotos.find((p) => p.corner === corner)
                  return (
                    <div
                      key={corner}
                      className="relative aspect-[4/5] rounded-xl overflow-hidden border border-zinc-200 bg-zinc-50"
                    >
                      {photo ? (
                        <>
                          <img src={photo.dataUrl} alt="" className="h-full w-full object-cover" />
                          <button
                            type="button"
                            onClick={() => void remove(photo.id)}
                            className="absolute right-1 top-1 rounded-lg bg-black/60 p-1 text-white hover:bg-black/80"
                            aria-label={`Remover ${cornerLabels[corner as PhotoCorner]}`}
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        </>
                      ) : (
                        <div className="h-full w-full flex items-center justify-center">
                          <ImagePlus className="h-4 w-4 text-zinc-400" />
                        </div>
                      )}
                    </div>
                  )
                })}
              </div>
            </section>
          )}

          {/* Fotos extras */}
          {extraPhotos.length > 0 && (
            <section className="space-y-2">
              <p className="text-[10px] font-bold uppercase tracking-wider text-zinc-500">
                Mais fotos
              </p>
              <div className="grid gap-2 sm:grid-cols-3 lg:grid-cols-4">
                {extraPhotos.map((photo) => (
                  <div key={photo.id} className="relative aspect-[4/5] rounded-xl overflow-hidden border border-zinc-200 bg-zinc-50">
                    <img src={photo.dataUrl} alt="" className="h-full w-full object-cover" />
                    <button
                      type="button"
                      onClick={() => void remove(photo.id)}
                      className="absolute right-1 top-1 rounded-lg bg-black/60 p-1 text-white hover:bg-black/80"
                      aria-label="Remover foto extra"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                ))}
              </div>
            </section>
          )}

          <div className="pt-1">
            <input
              type="file"
              accept="image/*"
              capture="environment"
              className="hidden"
              onChange={handleFile}
            />
            <Button
              type="button"
              variant="outline"
              size="sm"
              className="w-full"
              disabled={busy}
              onClick={() => {
                const input = document.querySelector('input[type=file]') as HTMLInputElement | null
                input?.click()
              }}
            >
              <ImagePlus className="h-3.5 w-3.5" /> {busy ? 'Enviando...' : 'Adicionar mais fotos'}
            </Button>
          </div>
          {error && <p className="text-xs text-red-600">{error}</p>}
        </div>
      )}

      {/* Primeira foto como miniatura fora do card expansível, quando não expandido */}
      {!expanded && firstPhoto && (
        <div className="relative aspect-video rounded-xl overflow-hidden border border-zinc-200 bg-zinc-50">
          <img src={firstPhoto.dataUrl} alt="" className="h-full w-full object-cover" />
          <span className="absolute bottom-1 right-1 flex h-5 items-center gap-1 rounded-full bg-black/60 px-2 text-[10px] text-white">
            {photos.length} foto{photos.length > 1 ? 's' : ''}
          </span>
        </div>
      )}
    </Card>
  )
}

function Card({ className, children, asChild }: { className?: string; children: React.ReactNode; asChild?: boolean }) {
  const Base = ({ className: cnClass, children: ch }: { className?: string; children: React.ReactNode }) => (
    <section className={cn('rounded-2xl bg-white p-4 shadow-sm shadow-black/5 ring-1 ring-zinc-100', cnClass)}>
      {ch}
    </section>
  )
  return asChild ? <Base className={className}>{children}</Base> : <Base className={className}>{children}</Base>
}
