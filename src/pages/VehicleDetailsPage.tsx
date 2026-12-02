import { useCallback, useEffect, useState } from 'react'
import { Controller, useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { CarFront, ChevronRight, ClipboardList, Pencil, Play, UserRound } from 'lucide-react'
import { vehicleSchema, type VehicleFormInput } from '../../shared/schemas'
import type { Checklist, ChecklistStatus, FuelLevel, Vehicle } from '../../shared/types'
import { api } from '../lib/api'
import { fuelLabel } from '../lib/status'
import { formatDate } from '../lib/format'
import { formatKm, formatPhone, formatPlate, parseNumber } from '../lib/masks'
import { Badge, Button, Card, Field, Input, Loading, MaskedInput, Modal, SectionTitle, Select } from '../components/ui'
import { useDataStore } from '../store/dataStore'
import { useNotificationStore } from '../store/notificationStore'

interface HistoryItem {
  id: string
  status: ChecklistStatus
  currentStep: number
  createdAt: string
  updatedAt: string
}

interface DetailsResponse {
  vehicle: Vehicle
  checklists: HistoryItem[]
}

export function VehicleDetailsPage() {
  const { id = '' } = useParams()
  const navigate = useNavigate()
  const { clients, loadAll, updateVehicle } = useDataStore()
  const [details, setDetails] = useState<DetailsResponse | null>(null)
  const [vehiclePhoto, setVehiclePhoto] = useState<string | null>(null)
  const [observation, setObservation] = useState('')
  const [editing, setEditing] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)

  const {
    register,
    control,
    handleSubmit,
    reset,
    formState: { errors },
  } = useForm<VehicleFormInput>({
    resolver: zodResolver(vehicleSchema),
    defaultValues: { clientId: '', plate: '', brand: '', model: '', km: 0, fuelLevel: 'CHEIO', color: '' },
  })

  const load = useCallback(async () => {
    try {
      setError(null)
      const response = await api<DetailsResponse>(`/vehicles/${id}`)
      setDetails(response)
      reset({
        clientId: response.vehicle.clientId,
        plate: response.vehicle.plate,
        brand: response.vehicle.brand,
        model: response.vehicle.model,
        km: response.vehicle.km,
        fuelLevel: response.vehicle.fuelLevel,
        color: response.vehicle.color ?? '',
      })

      const latest = response.checklists[0]
      if (latest) {
        try {
          const { checklist } = await api<{ checklist: Checklist }>(`/checklists/${latest.id}`)
          setObservation(checklist.recebimento.observation ?? '')
          const first = checklist.finalizacao.photos[0]
          setVehiclePhoto(first ? first.dataUrl : null)
        } catch {
          setObservation('')
          setVehiclePhoto(null)
        }
      } else {
        setObservation('')
        setVehiclePhoto(null)
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Não foi possível carregar o veículo.')
    }
  }, [id, reset])

  useEffect(() => {
    void load()
    void loadAll(false)
  }, [load, loadAll])

  const save = handleSubmit(async (data) => {
    setBusy(true)
    try {
      await updateVehicle(id, data)
      await load()
      setEditing(false)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Não foi possível salvar.')
    } finally {
      setBusy(false)
    }
  })

  const continueChecklist = async () => {
    if (!details) return
    const active = details.checklists.find((item) => item.status !== 'FINALIZADO')
    setBusy(true)
    try {
      if (active) {
        navigate(`/app/checklist/${active.id}`)
        return
      }
      const { checklist } = await api<{ checklist: Checklist }>('/checklists', {
        method: 'POST',
        body: JSON.stringify({ clientId: details.vehicle.clientId, vehicleId: details.vehicle.id }),
      })
      navigate(`/app/checklist/${checklist.id}`)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Não foi possível iniciar o checklist.')
    } finally {
      setBusy(false)
    }
  }

  if (!details) {
    return <div>{error ? <Card className="text-sm text-red-600">{error}</Card> : <Loading label="Carregando veículo..." />}</div>
  }

  const { vehicle, checklists } = details
  const client = clients.find((item) => item.id === vehicle.clientId)
  const contact = [client?.contact, client?.phone]
    .filter((value): value is string => Boolean(value))
    .filter((value, index, all) => all.indexOf(value) === index)
    .map((value) => (/\d{8,}/.test(value) ? formatPhone(value) : value))

  return (
    <div className="space-y-5">
      <div className="relative overflow-hidden rounded-2xl bg-white p-5 shadow-xl shadow-black/10 ring-1 ring-black/5 dark:bg-graphite-900 dark:shadow-black/30 dark:ring-white/5 sm:p-7">
        {vehiclePhoto ? (
          <img
            src={vehiclePhoto}
            alt=""
            className="absolute inset-y-0 right-0 hidden h-full w-3/5 object-cover object-center opacity-90 dark:block"
          />
        ) : (
          <img
            src="/car-detail.svg"
            alt=""
            className="absolute inset-y-0 right-0 hidden h-full w-3/5 object-cover object-center opacity-80 dark:block"
          />
        )}
        <div className="absolute inset-0 bg-gradient-to-r from-white via-white/90 to-transparent dark:from-graphite-900 dark:via-graphite-900/85" />
        <div className="relative flex items-start justify-between gap-3">
          <div>
            <p className="font-mono text-2xl font-extrabold tracking-wider text-graphite-900 dark:text-white sm:text-3xl">{vehicle.plate}</p>
            <p className="mt-1 text-sm text-zinc-600 dark:text-zinc-300">{vehicle.brand} {vehicle.model}</p>
          </div>
          {vehicle.status && <Badge status={vehicle.status} />}
        </div>
      </div>

      {error && (
        <p className="rounded-xl bg-red-50 px-4 py-3 text-sm font-medium text-red-700 ring-1 ring-red-200 dark:bg-red-500/10 dark:text-red-300 dark:ring-red-500/20">
          {error}
        </p>
      )}

      <div className="grid gap-5 lg:grid-cols-2">
        <Card className="space-y-3">
          <SectionTitle icon={UserRound} title="Cliente" />
          <div className="flex items-center justify-between gap-3">
            <div>
              <p className="font-bold text-graphite-900">{vehicle.clientName}</p>
              <p className="mt-0.5 text-xs text-zinc-500">{contact.length ? contact.join(' · ') : 'Contato não informado'}</p>
            </div>
            <ChevronLink to={`/app/clientes`} />
          </div>
        </Card>

        <Card className="space-y-3">
          <SectionTitle icon={CarFront} title="Informações do Veículo" />
          <dl className="space-y-2 text-sm">
            <div className="flex justify-between gap-4"><dt className="text-zinc-500">Marca/modelo</dt><dd className="text-right font-semibold text-graphite-900">{vehicle.brand} {vehicle.model}</dd></div>
            <div className="flex justify-between gap-4"><dt className="text-zinc-500">KM</dt><dd className="font-semibold text-graphite-900">{vehicle.km} km</dd></div>
            <div className="flex justify-between gap-4"><dt className="text-zinc-500">Combustível</dt><dd className="font-semibold text-graphite-900">{fuelLabel[vehicle.fuelLevel]}</dd></div>
            <div className="flex justify-between gap-4"><dt className="text-zinc-500">Cor</dt><dd className="font-semibold text-graphite-900">{vehicle.color || '—'}</dd></div>
          </dl>
        </Card>

        <Card className="space-y-3 lg:col-span-2">
          <SectionTitle icon={ClipboardList} title="Observações" />
          <p className="text-sm text-zinc-600">{observation || 'Nenhuma observação registrada.'}</p>
        </Card>
      </div>

      <div className="grid gap-3 min-[420px]:grid-cols-2">
        <Button variant="outline" onClick={() => setEditing(true)}>
          <Pencil className="h-4 w-4" /> Editar
        </Button>
        <Button onClick={() => void continueChecklist()} disabled={busy}>
          <Play className="h-4 w-4" /> Continuar Checklist
        </Button>
      </div>

      <Card className="space-y-3">
        <SectionTitle icon={ClipboardList} title="Histórico de checklists" />
        {checklists.length === 0 ? (
          <p className="text-sm text-zinc-500">Nenhum checklist registrado para este veículo.</p>
        ) : (
          <ul className="divide-y divide-zinc-100">
            {checklists.map((item) => (
              <li key={item.id} className="flex items-center justify-between gap-3 py-3">
                <div>
                  <Link to={`/app/checklist/${item.id}`} className="text-sm font-semibold text-graphite-900 hover:text-brand-600">
                    Checklist #{item.id.slice(0, 8)}
                  </Link>
                  <p className="text-xs text-zinc-500">Etapa {item.currentStep} de 3 · {formatDate(item.updatedAt)}</p>
                </div>
                <Badge status={item.status} />
              </li>
            ))}
          </ul>
        )}
      </Card>

      <Modal open={editing} onClose={() => setEditing(false)} title="Editar veículo">
        <form onSubmit={save} className="space-y-4">
          <input type="hidden" {...register('clientId')} />
          <Field label="Placa" error={errors.plate?.message}>
            <Controller
              control={control}
              name="plate"
              render={({ field }) => (
                <MaskedInput
                  {...field}
                  value={field.value ?? ''}
                  onChange={(value) => field.onChange(formatPlate(value))}
                  placeholder="ABC1D23"
                  className="font-mono uppercase"
                  autoCapitalize="characters"
                />
              )}
            />
          </Field>
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Marca" error={errors.brand?.message}>
              <Input {...register('brand')} placeholder="Honda" />
            </Field>
            <Field label="Modelo" error={errors.model?.message}>
              <Input {...register('model')} placeholder="Civic" />
            </Field>
          </div>
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="KM" error={errors.km?.message}>
              <Controller
                control={control}
                name="km"
                render={({ field }) => (
                  <MaskedInput
                    {...field}
                    value={field.value ? formatKm(String(field.value)) : ''}
                    onChange={(value) => field.onChange(parseNumber(value))}
                    placeholder="45.000"
                    inputMode="numeric"
                  />
                )}
              />
            </Field>
            <Field label="Nível de combustível" error={errors.fuelLevel?.message}>
              <Select {...register('fuelLevel')}>
                {(Object.keys(fuelLabel) as FuelLevel[]).map((level) => (
                  <option key={level} value={level}>{fuelLabel[level]}</option>
                ))}
              </Select>
            </Field>
          </div>
          <Field label="Cor" error={errors.color?.message}>
            <Input {...register('color')} placeholder="Opcional" />
          </Field>
          <div className="flex justify-end gap-2 pt-2">
            <Button type="button" variant="secondary" onClick={() => setEditing(false)}>Cancelar</Button>
            <Button type="submit" disabled={busy}>{busy ? 'Salvando...' : 'Salvar alterações'}</Button>
          </div>
        </form>
      </Modal>
    </div>
  )
}

function ChevronLink({ to }: { to: string }) {
  const navigate = useNavigate()
  return (
    <button type="button" onClick={() => navigate(to)} className="rounded-lg p-2 text-zinc-400 hover:bg-zinc-100 hover:text-brand-500" aria-label="Ver cliente">
      <ChevronRight className="h-4 w-4" />
    </button>
  )
}
