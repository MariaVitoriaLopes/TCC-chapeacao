import { useEffect, useMemo } from 'react'
import { useNavigate } from 'react-router-dom'
import { ArrowUpRight, CarFront, CheckCircle2, ClipboardList, Users, Wrench } from 'lucide-react'
import { CHECKLIST_STATUSES, type ChecklistStatus, type Vehicle } from '../../shared/types'
import { useAuthStore } from '../store/authStore'
import { useDataStore } from '../store/dataStore'
import { cn } from '../lib/cn'
import { formatDate } from '../lib/format'
import { formatPlate } from '../lib/masks'
import { statusDotClass, statusLabel } from '../lib/status'
import { Badge, Button, Card, EmptyState, Loading, PageTitle, SectionTitle } from '../components/ui'

export function DashboardPage() {
  const navigate = useNavigate()
  const user = useAuthStore((state) => state.user)
  const { clients, vehicles, checklists, loading, loadAll } = useDataStore()

  useEffect(() => {
    void loadAll()
  }, [loadAll])

  const counts = useMemo(() => {
    const result = Object.fromEntries(CHECKLIST_STATUSES.map((status) => [status, 0])) as Record<ChecklistStatus, number>
    for (const vehicle of vehicles) {
      if (vehicle.status) result[vehicle.status] += 1
    }
    return result
  }, [vehicles])

  const activeVehicles = useMemo(
    () =>
      vehicles
        .filter((vehicle) => vehicle.status && vehicle.status !== 'FINALIZADO')
        .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt))
        .slice(0, 5),
    [vehicles],
  )

  const finishedVehicles = useMemo(
    () =>
      vehicles
        .filter((vehicle) => vehicle.status === 'FINALIZADO')
        .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt))
        .slice(0, 5),
    [vehicles],
  )

  const draftsWithoutVehicle = useMemo(
    () => clients.filter((client) => !client.vehiclesCount && client.lastChecklistId).slice(0, 4),
    [clients],
  )

  if (loading) return <Loading label="Carregando painel..." />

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
          <p className="text-xs font-semibold uppercase tracking-wider text-brand-600 dark:text-brand-500">Visão geral</p>
          <h1 className="mt-1 text-2xl font-extrabold tracking-tight text-graphite-900 dark:text-white sm:text-3xl">
            Olá, {user?.name.split(' ')[0]}!
          </h1>
          <p className="mt-1 text-sm text-zinc-600 dark:text-zinc-300">
            {activeVehicles.length} {activeVehicles.length === 1 ? 'veículo na oficina' : 'veículos na oficina'} agora · {counts.FINALIZADO} finalizados.
          </p>
        </div>
      </section>

      <PageTitle title="Painel" subtitle="Acompanhe o andamento dos atendimentos e os veículos que já passaram pela oficina." />

      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        <Metric icon={Users} label="Clientes" value={clients.length} />
        <Metric icon={CarFront} label="Veículos" value={vehicles.length} />
        <Metric icon={Wrench} label="Na oficina" value={vehicles.length - counts.FINALIZADO} tone="brand" />
        <Metric icon={CheckCircle2} label="Finalizados" value={counts.FINALIZADO} tone="success" />
      </div>

      <Card className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-zinc-100 pb-3">
          <SectionTitle icon={ClipboardList} title="Status dos atendimentos" />
          <p className="text-xs text-zinc-500">Clique em um status para ver os veículos</p>
        </div>
        <div className="grid gap-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-5">
          {CHECKLIST_STATUSES.map((status) => (
            <button
              key={status}
              type="button"
              onClick={() => navigate(`/app/veiculos?status=${status}`)}
              className="flex w-full items-center gap-3 rounded-xl px-3 py-2 text-left transition hover:bg-zinc-50"
            >
              <span className={cn('h-2.5 w-2.5 shrink-0 rounded-full', statusDotClass[status])} />
              <span className="flex-1 text-sm font-medium text-graphite-900">{statusLabel[status]}</span>
              <span className="text-sm font-extrabold text-graphite-900">{counts[status]}</span>
            </button>
          ))}
        </div>
      </Card>

      <div className="grid min-w-0 grid-cols-1 gap-5 lg:grid-cols-2">
        <Card className="space-y-3">
          <SectionTitle icon={Wrench} title="Na oficina agora" />
          {activeVehicles.length === 0 ? (
            <p className="py-4 text-sm text-zinc-500">Nenhum veículo em atendimento no momento.</p>
          ) : (
            <VehicleList vehicles={activeVehicles} />
          )}
        </Card>

        <Card className="space-y-3">
          <SectionTitle icon={CheckCircle2} title="Já finalizados" />
          {finishedVehicles.length === 0 ? (
            <p className="py-4 text-sm text-zinc-500">Nenhum veículo finalizado ainda.</p>
          ) : (
            <VehicleList vehicles={finishedVehicles} />
          )}
        </Card>
      </div>

      <div className="grid min-w-0 grid-cols-1 gap-5 lg:grid-cols-2">
        <Card className="space-y-3">
          <SectionTitle icon={ClipboardList} title="Últimos atendimentos" />
          {checklists.length === 0 ? (
            <EmptyState title="Nenhum checklist" description="Crie um checklist para começar." />
          ) : (
            <ul className="divide-y divide-zinc-100">
              {checklists.slice(0, 5).map((item) => (
                <li key={item.id}>
                  <button
                    type="button"
                    onClick={() => navigate(`/app/checklist/${item.id}`)}
                    className="flex w-full items-center gap-3 py-3 text-left"
                  >
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-sm font-bold text-graphite-900">{item.clientName || 'Cliente sem nome'}</span>
                      <span className="block truncate text-xs text-zinc-500">
                        {item.plate || 'Sem placa'} · Etapa {item.currentStep} de 3 · {formatDate(item.updatedAt)}
                      </span>
                    </span>
                    <Badge status={item.status} />
                    <ArrowUpRight className="h-4 w-4 shrink-0 text-zinc-400" />
                  </button>
                </li>
              ))}
            </ul>
          )}
        </Card>

        <Card className="space-y-3">
          <SectionTitle icon={Users} title="Rascunhos sem veículo" />
          {draftsWithoutVehicle.length === 0 ? (
            <p className="py-4 text-sm text-zinc-500">Todos os clientes com checklist já têm veículo vinculado.</p>
          ) : (
            <>
              <p className="text-xs text-zinc-500">Clientes salvos só com nome/contato — continue de onde parou.</p>
              <ul className="divide-y divide-zinc-100">
                {draftsWithoutVehicle.map((client) => (
                  <li key={client.id}>
                    <button
                      type="button"
                      onClick={() => navigate(`/app/checklist/${client.lastChecklistId}`)}
                      className="flex w-full items-center gap-3 py-3 text-left"
                    >
                      <span className="min-w-0 flex-1">
                        <span className="block truncate text-sm font-bold text-graphite-900">{client.name}</span>
                        <span className="block truncate text-xs text-zinc-500">{client.phone || client.contact || 'Sem contato'}</span>
                      </span>
                      <ArrowUpRight className="h-4 w-4 shrink-0 text-zinc-400" />
                    </button>
                  </li>
                ))}
              </ul>
            </>
          )}
          <Button variant="outline" className="w-full" onClick={() => navigate('/app/checklist')}>
            <ClipboardList className="h-4 w-4" /> Novo checklist
          </Button>
        </Card>
      </div>
    </div>
  )
}

function Metric({
  icon: Icon,
  label,
  value,
  tone = 'default',
}: {
  icon: typeof Users
  label: string
  value: number
  tone?: 'default' | 'brand' | 'success'
}) {
  return (
    <Card className="flex items-center gap-4 p-4 sm:p-5">
      <span
        className={cn(
          'flex h-11 w-11 shrink-0 items-center justify-center rounded-xl',
          tone === 'brand' && 'bg-brand-100 text-brand-700',
          tone === 'success' && 'bg-emerald-100 text-emerald-600',
          tone === 'default' && 'bg-zinc-100 text-zinc-500',
        )}
      >
        <Icon className="h-5 w-5" />
      </span>
      <div>
        <p className="text-xs font-semibold uppercase tracking-wider text-zinc-500">{label}</p>
        <p className="text-2xl font-extrabold text-graphite-900">{value}</p>
      </div>
    </Card>
  )
}

function VehicleList({ vehicles }: { vehicles: Vehicle[] }) {
  const navigate = useNavigate()
  return (
    <ul className="divide-y divide-zinc-100">
      {vehicles.map((vehicle) => (
        <li key={vehicle.id}>
          <button
            type="button"
            onClick={() =>
              navigate(vehicle.checklistId ? `/app/checklist/${vehicle.checklistId}` : `/app/veiculos/${vehicle.id}`)
            }
            className="flex w-full items-center gap-3 py-3 text-left"
          >
            <img src="/car-thumb.svg" alt="" className="h-11 w-14 shrink-0 rounded-lg object-cover" />
            <span className="min-w-0 flex-1">
              <span className="block font-mono text-sm font-bold tracking-wider text-graphite-900">
                {vehicle.plate ? formatPlate(vehicle.plate) : 'Sem placa'}
              </span>
              <span className="block truncate text-xs text-zinc-500">
                {vehicle.clientName} · {formatDate(vehicle.updatedAt)}
              </span>
            </span>
            {vehicle.status && <Badge status={vehicle.status} />}
            <ArrowUpRight className="h-4 w-4 shrink-0 text-zinc-400" />
          </button>
        </li>
      ))}
    </ul>
  )
}
