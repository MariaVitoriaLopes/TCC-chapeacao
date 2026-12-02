import { useEffect, useMemo, useRef, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { CarFront, ChevronDown, ChevronRight, ClipboardList, Plus, UserRound } from 'lucide-react'
import type { SortOption, Vehicle } from '../../shared/types'
import { useAuthStore } from '../store/authStore'
import { useDataStore } from '../store/dataStore'
import { cn } from '../lib/cn'
import { api } from '../lib/api'
import { formatPhone, formatPlate } from '../lib/masks'
import { sortItems } from '../lib/sort'
import type { Checklist } from '../../shared/types'
import { Badge, Button, Card, EmptyState, Loading, SearchInput, SortSelect, Tabs } from '../components/ui'

type Tab = 'CLIENTES' | 'VEICULOS'

export function HomePage() {
  const navigate = useNavigate()
  const user = useAuthStore((state) => state.user)
  const { clients, vehicles, loading, loadAll } = useDataStore()
  const [tab, setTab] = useState<Tab>('CLIENTES')
  const [search, setSearch] = useState('')
  const [sort, setSort] = useState<SortOption>('RECENTES')
  const [expandedClientId, setExpandedClientId] = useState<string | null>(null)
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
      // Permite tentar novamente em uma próxima abertura.
      requestedPhotos.current.delete(vehicleId)
    }
  }

  const query = search.trim().toLowerCase()

  const vehiclesByClient = useMemo(() => {
    const map = new Map<string, Vehicle[]>()
    for (const vehicle of vehicles) {
      const current = map.get(vehicle.clientId) ?? []
      current.push(vehicle)
      map.set(vehicle.clientId, current)
    }
    return map
  }, [vehicles])

  useEffect(() => {
    if (!expandedClientId) return
    const client = clients.find((c) => c.id === expandedClientId)
    if (!client) return
    const clientVehicles = vehiclesByClient.get(client.id) ?? []
    for (const vehicle of clientVehicles) {
      if (vehicle.checklistId) {
        void loadVehiclePhoto(vehicle.id, vehicle.checklistId)
      }
    }
  }, [expandedClientId, clients, vehiclesByClient, vehiclePhotos])

  const filteredClients = clients.filter((client) =>
    [
      client.name,
      client.contact,
      client.phone,
      ...(vehiclesByClient.get(client.id) ?? []).flatMap((vehicle) => [vehicle.plate, vehicle.brand, vehicle.model]),
    ]
      .filter(Boolean)
      .join(' ')
      .toLowerCase()
      .includes(query),
  )

  const filteredVehicles = vehicles.filter((vehicle) =>
    [vehicle.plate, vehicle.brand, vehicle.model, vehicle.clientName].join(' ').toLowerCase().includes(query),
  )

  const sortedClients = useMemo(
    () =>
      sortItems(
        filteredClients,
        sort,
        (item) => item.name,
        (item) => item.updatedAt,
        (item) => vehiclesByClient.get(item.id)?.[0]?.plate,
        (item) => item.lastStatus,
      ),
    [filteredClients, sort, vehiclesByClient],
  )

  const sortedVehicles = useMemo(
    () =>
      sortItems(
        filteredVehicles,
        sort,
        (item) => item.clientName,
        (item) => item.updatedAt,
        (item) => item.plate,
        (item) => item.status,
      ),
    [filteredVehicles, sort],
  )

  return (
    <div className="space-y-5 lg:space-y-7">
      <section className="relative overflow-hidden rounded-2xl bg-white p-5 shadow-xl shadow-black/10 ring-1 ring-black/5 dark:bg-graphite-900 dark:shadow-black/25 dark:ring-white/5 sm:p-7">
        <img
          src="/car-banner.svg"
          alt=""
          className="absolute inset-y-0 right-0 hidden h-full w-2/3 object-cover object-right opacity-75 dark:block"
        />
        <div className="absolute inset-0 bg-gradient-to-r from-white via-white/85 to-transparent dark:from-graphite-900 dark:via-graphite-900/85" />
        <div className="relative max-w-md">
          <p className="text-xs font-semibold uppercase tracking-wider text-brand-600 dark:text-brand-500">Início</p>
          <h1 className="mt-1 text-2xl font-extrabold tracking-tight text-graphite-900 dark:text-white sm:text-3xl">
            Olá, {user?.name.split(' ')[0]}!
          </h1>
          <p className="mt-1 text-sm text-zinc-600 dark:text-zinc-300">Confira os clientes e atendimentos da oficina.</p>
        </div>
      </section>

      <Button className="w-full sm:max-w-xs" onClick={() => navigate('/app/checklist')}>
        <Plus className="h-4 w-4" strokeWidth={2.5} />
        Novo Checklist / Cliente
      </Button>

      <div className="grid gap-3 sm:grid-cols-[minmax(0,1fr)_210px] lg:grid-cols-[minmax(0,1fr)_210px_240px] sm:items-center">
        <SearchInput value={search} onChange={setSearch} placeholder="Buscar por nome, telefone, placa…" />
        <Tabs
          items={[
            { value: 'CLIENTES' as Tab, label: 'Clientes' },
            { value: 'VEICULOS' as Tab, label: 'Veículos' },
          ]}
          value={tab}
          onChange={setTab}
        />
        <SortSelect value={sort} onChange={setSort} />
      </div>

      {loading ? (
        <Loading />
      ) : tab === 'CLIENTES' ? (
        <>
          <p className="text-xs font-semibold uppercase tracking-wider text-zinc-500">
            {sortedClients.length} {sortedClients.length === 1 ? 'cliente' : 'clientes'}
          </p>
          {sortedClients.length === 0 ? (
            <EmptyState title="Nenhum cliente encontrado" description="Tente outro termo ou crie um novo checklist." />
          ) : (
            <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
              {sortedClients.map((client) => {
                const clientVehicles = vehiclesByClient.get(client.id) ?? []
                const firstVehicle = clientVehicles[0]
                const expanded = expandedClientId === client.id
                return (
                  <section
                    key={client.id}
                    className="self-start overflow-hidden rounded-2xl bg-card shadow-xl shadow-black/20 ring-1 ring-black/5 transition hover:shadow-lg"
                  >
                    <button
                      type="button"
                      onClick={() => setExpandedClientId(expanded ? null : client.id)}
                      aria-expanded={expanded}
                      className="flex w-full items-center gap-4 p-4 text-left transition hover:bg-zinc-50/70 sm:p-5"
                    >
                      <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full bg-zinc-100">
                        <UserRound className="h-5 w-5 text-zinc-500" />
                      </span>
                      <div className="min-w-0 flex-1">
                        <h2 className="truncate text-sm font-extrabold text-graphite-900">{client.name}</h2>
                        <p className="mt-0.5 truncate text-xs text-zinc-500">
                          {formatPhone(client.phone || client.contact)}
                        </p>
                        <div className="mt-2 flex items-center gap-2">
                          <div className="leading-tight">
                            <p className="text-[9px] font-semibold uppercase tracking-wider text-zinc-400">
                              {clientVehicles.length > 1 ? 'Veículos' : firstVehicle ? 'Placa' : 'Checklist'}
                            </p>
                            {clientVehicles.length > 1 ? (
                              <p className="text-xs font-bold text-graphite-900">
                                {clientVehicles.length} veículos
                              </p>
                            ) : firstVehicle ? (
                              <p className="font-mono text-xs font-bold text-graphite-900">
                                {formatPlate(firstVehicle.plate)}
                              </p>
                            ) : (
                              <p className="text-xs font-bold text-brand-700">
                                {client.lastChecklistId ? 'Continuar rascunho' : 'Iniciar atendimento'}
                              </p>
                            )}
                          </div>
                        </div>
                      </div>
                      <div className="flex shrink-0 flex-col items-end gap-2">
                        {client.lastStatus && <Badge status={client.lastStatus} />}
                        <ChevronDown
                          className={cn(
                            'h-4 w-4 text-zinc-400 transition-transform duration-200',
                            expanded && 'rotate-180 text-brand-500',
                          )}
                        />
                      </div>
                    </button>

                    {expanded && (
                      <div className="border-t border-zinc-100 bg-zinc-50/70 p-4 sm:p-5">
                        <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
                          <p className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-zinc-500">
                            <CarFront className="h-4 w-4 text-brand-500" />
                            {clientVehicles.length} {clientVehicles.length === 1 ? 'veículo' : 'veículos'}
                          </p>
                          <Button
                            size="sm"
                            variant="outline"
                            className="bg-white"
                            onClick={() => navigate(`/app/checklist?clientId=${client.id}`)}
                          >
                            <Plus className="h-3.5 w-3.5" /> Novo checklist
                          </Button>
                        </div>

                        {clientVehicles.length === 0 ? (
                          <div className="rounded-xl bg-white p-4 ring-1 ring-zinc-100">
                            <p className="text-sm text-zinc-500">
                              Este cliente ainda não tem veículo vinculado.
                            </p>
                            {client.lastChecklistId && (
                              <div className="mt-3">
                                <Button
                                  size="sm"
                                  onClick={() => navigate(`/app/checklist/${client.lastChecklistId}`)}
                                >
                                  <ClipboardList className="h-3.5 w-3.5" /> Continuar rascunho
                                </Button>
                              </div>
                            )}
                          </div>
                        ) : (
                          <ul className="space-y-2">
                            {clientVehicles.map((vehicle) => (
                              <li
                                key={vehicle.id}
                                className="flex items-center gap-2 rounded-xl bg-white p-2.5 ring-1 ring-zinc-100 sm:gap-3"
                              >
                                <button
                                  type="button"
                                  onClick={() => navigate(`/app/veiculos/${vehicle.id}`)}
                                  className="flex min-w-0 flex-1 items-center gap-2.5 rounded-lg text-left outline-none hover:opacity-80 focus-visible:ring-2 focus-visible:ring-brand-500 sm:gap-3"
                                  aria-label={`Abrir veículo ${formatPlate(vehicle.plate)}`}
                                >
                                  {vehiclePhotos[vehicle.id] ? (
                                    <img
                                      src={vehiclePhotos[vehicle.id]}
                                      alt=""
                                      className="h-10 w-12 shrink-0 rounded-lg object-cover sm:h-11 sm:w-14"
                                    />
                                  ) : (
                                    <img
                                      src="/car-thumb.svg"
                                      alt=""
                                      className="h-10 w-12 shrink-0 rounded-lg object-cover sm:h-11 sm:w-14"
                                    />
                                  )}
                                  <span className="min-w-0 flex-1">
                                    <span className="block truncate font-mono text-sm font-bold tracking-wider text-graphite-900">
                                      {formatPlate(vehicle.plate)}
                                    </span>
                                    <span className="mt-0.5 block truncate text-xs text-zinc-500">
                                      {vehicle.brand} {vehicle.model}
                                    </span>
                                    {vehicle.status && (
                                      <span className="mt-1 flex">
                                        <Badge status={vehicle.status} />
                                      </span>
                                    )}
                                  </span>
                                </button>

                                {vehicle.checklistId ? (
                                  <Button
                                    type="button"
                                    size="sm"
                                    variant="secondary"
                                    className="shrink-0 px-2.5"
                                    onClick={() => navigate(`/app/checklist/${vehicle.checklistId}`)}
                                    aria-label={`Abrir checklist de ${formatPlate(vehicle.plate)}`}
                                  >
                                    <ClipboardList className="h-4 w-4" />
                                    <span className="hidden sm:inline">Checklist</span>
                                  </Button>
                                ) : (
                                  <Button
                                    type="button"
                                    size="sm"
                                    variant="secondary"
                                    className="shrink-0 px-2.5"
                                    onClick={() => navigate(`/app/veiculos/${vehicle.id}`)}
                                    aria-label={`Ver detalhes do veículo ${formatPlate(vehicle.plate)}`}
                                  >
                                    <ChevronRight className="h-4 w-4" />
                                  </Button>
                                )}
                              </li>
                            ))}
                          </ul>
                        )}

                        <p className="mt-3 text-[11px] text-zinc-400">
                          Cada veículo pertence a este cliente. Para vincular outro veículo, use o checklist novo.
                        </p>
                      </div>
                    )}
                  </section>
                )
              })}
            </div>
          )}
        </>
      ) : (
        <>
          <p className="text-xs font-semibold uppercase tracking-wider text-zinc-500">
            {sortedVehicles.length} {sortedVehicles.length === 1 ? 'veículo' : 'veículos'}
          </p>
          {sortedVehicles.length === 0 ? (
            <EmptyState title="Nenhum veículo encontrado" description="Busque pela placa, modelo ou nome do cliente." />
          ) : (
            <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
              {sortedVehicles.map((vehicle) => {
                if (vehicle.checklistId && !vehiclePhotos[vehicle.id]) {
                  void loadVehiclePhoto(vehicle.id, vehicle.checklistId)
                }
                return (
                  <button
                    key={vehicle.id}
                    type="button"
                    onClick={() => navigate(`/app/veiculos/${vehicle.id}`)}
                    className="block w-full text-left"
                  >
                    <Card className="flex h-full items-center gap-3 p-4 transition hover:-translate-y-0.5 hover:shadow-lg sm:gap-4 sm:p-5">
                      <img
                        src={vehiclePhotos[vehicle.id] ?? '/car-thumb.svg'}
                        alt=""
                        className="h-12 w-14 shrink-0 rounded-xl object-cover sm:h-14 sm:w-16"
                      />
                      <div className="min-w-0 flex-1">
                        <p className="font-mono text-base font-bold tracking-wider text-graphite-900">
                          {formatPlate(vehicle.plate)}
                        </p>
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
