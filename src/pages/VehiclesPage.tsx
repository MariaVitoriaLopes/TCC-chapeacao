import { useEffect, useMemo, useRef, useState } from 'react'
import { useNavigate, useSearchParams } from 'react-router-dom'
import { ChevronRight, Plus } from 'lucide-react'
import { CHECKLIST_STATUSES, type Checklist, type ChecklistStatus, type SortOption } from '../../shared/types'
import { useDataStore } from '../store/dataStore'
import { sortItems } from '../lib/sort'
import { Badge, Button, Card, EmptyState, Loading, PageTitle, SearchInput, SortSelect } from '../components/ui'
import { statusLabel } from '../lib/status'
import { cn } from '../lib/cn'
import { api } from '../lib/api'

type Filter = ChecklistStatus | 'TODOS'

const filterOrder: Filter[] = ['TODOS', ...CHECKLIST_STATUSES]

export function VehiclesPage() {
  const navigate = useNavigate()
  const [searchParams] = useSearchParams()
  const { vehicles, loading, loadAll } = useDataStore()
  const [search, setSearch] = useState('')
  const requestedStatus = searchParams.get('status') as Filter | null
  const [filter, setFilter] = useState<Filter>(
    requestedStatus && filterOrder.includes(requestedStatus) ? requestedStatus : 'TODOS',
  )
  const [sort, setSort] = useState<SortOption>('RECENTES')
  const [vehiclePhotos, setVehiclePhotos] = useState<Record<string, string>>({})
  const requestedPhotos = useRef(new Set<string>())

  useEffect(() => {
    void loadAll()
  }, [loadAll])

  const loadVehiclePhoto = async (vehicleId: string, checklistId: string) => {
    if (vehiclePhotos[vehicleId] || requestedPhotos.current.has(vehicleId)) return
    requestedPhotos.current.add(vehicleId)
    try {
      const { checklist } = await api<{ checklist: Checklist }>(`/checklists/${checklistId}`)
      const first = checklist.finalizacao.photos[0]
      if (first) {
        setVehiclePhotos((prev) => ({ ...prev, [vehicleId]: first.dataUrl }))
      }
    } catch {
      requestedPhotos.current.delete(vehicleId)
    }
  }

  const counters = useMemo(() => {
    const result = { TODOS: vehicles.length } as Record<Filter, number>
    for (const status of CHECKLIST_STATUSES) result[status] = 0
    for (const vehicle of vehicles) {
      if (vehicle.status) result[vehicle.status] += 1
    }
    return result
  }, [vehicles])

  const query = search.trim().toLowerCase()
  const filtered = vehicles.filter((vehicle) => {
    const matchesSearch = [vehicle.plate, vehicle.brand, vehicle.model, vehicle.clientName]
      .join(' ')
      .toLowerCase()
      .includes(query)
    const matchesStatus = filter === 'TODOS' || vehicle.status === filter
    return matchesSearch && matchesStatus
  })

  const sorted = useMemo(
    () =>
      sortItems(
        filtered,
        sort,
        (item) => item.clientName,
        (item) => item.updatedAt,
        (item) => item.plate,
        (item) => item.status,
      ),
    [filtered, sort],
  )

  return (
    <div className="space-y-5 lg:space-y-7">
      <PageTitle eyebrow="Oficina" title="Veículos" subtitle="Gerencie o status dos veículos na oficina." />

      <Button className="w-full sm:max-w-xs" onClick={() => navigate('/app/checklist')}>
        <Plus className="h-4 w-4" strokeWidth={2.5} />
        Novo Checklist / Cliente
      </Button>

      <div className="grid gap-3 sm:grid-cols-[minmax(0,1fr)_240px] sm:items-center">
        <SearchInput value={search} onChange={setSearch} placeholder="Buscar por placa, modelo ou cliente…" />
        <SortSelect value={sort} onChange={setSort} />
      </div>

      <div className="-mx-4 flex gap-2 overflow-x-auto px-4 pb-1 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden sm:mx-0 sm:px-0">
        {filterOrder.map((status) => (
          <button
            key={status}
            type="button"
            onClick={() => setFilter(status)}
            className={cn(
              'shrink-0 rounded-full px-3.5 py-2 text-xs font-semibold transition',
              filter === status
                ? 'bg-brand-500 text-white shadow-md shadow-brand-500/25'
                : 'bg-white text-zinc-600 shadow-sm ring-1 ring-zinc-200 hover:bg-zinc-50 dark:bg-white/10 dark:text-zinc-300 dark:shadow-none dark:ring-white/10 dark:hover:text-white',
            )}
          >
            {status === 'TODOS' ? `Todos (${counters.TODOS})` : statusLabel[status]}
          </button>
        ))}
      </div>

      {loading ? (
        <Loading />
      ) : (
        <>
          <p className="text-xs font-semibold uppercase tracking-wider text-zinc-500">
            {sorted.length} {sorted.length === 1 ? 'veículo encontrado' : 'veículos encontrados'}
          </p>
          {sorted.length === 0 ? (
            <EmptyState title="Nenhum veículo encontrado" description="Ajuste a busca ou selecione outro status." />
          ) : (
            <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
              {sorted.map((vehicle) => {
                if (vehicle.checklistId && !vehiclePhotos[vehicle.id]) {
                  void loadVehiclePhoto(vehicle.id, vehicle.checklistId)
                }
                return (
                  <button key={vehicle.id} type="button" onClick={() => navigate(`/app/veiculos/${vehicle.id}`)} className="block w-full text-left">
                    <Card className="flex h-full items-center gap-3 p-4 transition hover:-translate-y-0.5 hover:shadow-lg sm:gap-4 sm:p-5">
                      <img
                        src={vehiclePhotos[vehicle.id] ?? '/car-thumb.svg'}
                        alt=""
                        className="h-12 w-14 shrink-0 rounded-xl object-cover sm:h-14 sm:w-16"
                      />
                      <div className="min-w-0 flex-1">
                        <p className="font-mono text-base font-bold tracking-wider text-graphite-900">{vehicle.plate}</p>
                        <p className="truncate text-sm text-zinc-600">{vehicle.brand} {vehicle.model}</p>
                        <p className="mt-0.5 truncate text-xs text-zinc-500">{vehicle.clientName}</p>
                      </div>
                      <div className="flex shrink-0 flex-col items-end gap-2">
                        {vehicle.status && <Badge status={vehicle.status} />}
                        <ChevronRight className="h-4 w-4 text-zinc-400" />
                      </div>
                    </Card>
                  </button>
                )
              })}
            </div>
          )}
        </>
      )}
    </div>
  )
}
