import { useEffect, useState } from 'react'
import { NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom'
import { ArrowLeft, Bell, CarFront, ClipboardList, Home, LayoutDashboard, Settings } from 'lucide-react'
import { BrandLogo } from './BrandLogo'
import { NotificationsPanel } from './NotificationsPanel'
import { ThemeToggle } from './ThemeToggle'
import { cn } from '../../lib/cn'
import { useNotificationStore } from '../../store/notificationStore'

const navItems = [
  { to: '/app/clientes', label: 'Início', shortLabel: 'Início', icon: Home },
  { to: '/app/dashboard', label: 'Painel', shortLabel: 'Painel', icon: LayoutDashboard },
  { to: '/app/veiculos', label: 'Veículos', shortLabel: 'Veículos', icon: CarFront },
  { to: '/app/checklist', label: 'Checklist', shortLabel: 'Checklist', icon: ClipboardList },
  { to: '/app/configuracoes', label: 'Configurações', shortLabel: 'Ajustes', icon: Settings },
]

export function AppShell() {
  const navigate = useNavigate()
  const location = useLocation()
  const pathname = location.pathname
  const [showNotifications, setShowNotifications] = useState(false)
  const unreadCount = useNotificationStore((state) => state.unreadCount)
  const loadNotifications = useNotificationStore((state) => state.load)

  useEffect(() => {
    void loadNotifications()
  }, [loadNotifications, pathname])

  const title = pathname.startsWith('/app/veiculos/')
    ? 'Detalhes do Veículo'
    : pathname === '/app/dashboard'
      ? 'Painel'
      : pathname === '/app/veiculos'
        ? 'Veículos'
        : pathname.startsWith('/app/checklist/')
          ? 'Checklist'
          : pathname === '/app/checklist'
            ? 'Novo Checklist'
            : 'Configurações'

  const linkClass = ({ isActive }: { isActive: boolean }) =>
    cn(
      'flex items-center gap-2 rounded-xl px-3 py-2 text-sm font-semibold transition',
      isActive
        ? 'bg-brand-500/15 text-brand-700 dark:text-brand-400'
        : 'text-zinc-500 hover:bg-zinc-100 hover:text-graphite-900 dark:text-zinc-400 dark:hover:bg-white/5 dark:hover:text-white',
    )

  const bellButton = (label: string) => (
    <button
      type="button"
      onClick={() => setShowNotifications((value) => !value)}
      className="relative rounded-xl p-2 text-zinc-600 transition hover:bg-zinc-100 hover:text-graphite-900 dark:text-zinc-300 dark:hover:bg-white/10 dark:hover:text-white"
      aria-label={label}
      aria-expanded={showNotifications}
    >
      <Bell className="h-5 w-5" />
      {unreadCount > 0 && (
        <span className="absolute -right-0.5 -top-0.5 flex h-4 min-w-4 items-center justify-center rounded-full bg-brand-500 px-1 text-[9px] font-extrabold text-white ring-2 ring-white dark:ring-graphite-900">
          {unreadCount > 9 ? '9+' : unreadCount}
        </span>
      )}
    </button>
  )

  return (
    <div className="min-h-dvh bg-surface text-graphite-900 dark:bg-graphite-950 dark:text-white">
      <header className="sticky top-0 z-30 border-b border-zinc-200 bg-white/95 backdrop-blur dark:border-white/5 dark:bg-graphite-900/95">
        <div className="mx-auto hidden h-16 w-full max-w-7xl items-center gap-4 px-4 lg:flex xl:gap-8 xl:px-8">
          <BrandLogo />
          <nav className="flex flex-1 items-center gap-1">
            {navItems.map(({ to, label, icon: Icon }) => (
              <NavLink key={to} to={to} className={linkClass}>
                <Icon className="h-4 w-4" />
                {label}
              </NavLink>
            ))}
          </nav>
          <div className="flex items-center gap-1">
            <ThemeToggle />
            {bellButton('Notificações')}
          </div>
        </div>

        <div className="mx-auto flex h-14 w-full max-w-lg items-center gap-2 px-4 lg:hidden">
          {pathname === '/app/clientes' || pathname === '/app/dashboard' ? (
            <>
              <BrandLogo />
              <div className="ml-auto flex items-center gap-1">
                <ThemeToggle />
                {bellButton('Notificações')}
              </div>
            </>
          ) : (
            <>
              <button
                type="button"
                onClick={() => navigate(-1)}
                className="-ml-2 shrink-0 rounded-xl p-2 text-zinc-600 transition hover:bg-zinc-100 hover:text-graphite-900 dark:text-zinc-300 dark:hover:bg-white/10 dark:hover:text-white"
                aria-label="Voltar"
              >
                <ArrowLeft className="h-5 w-5" />
              </button>
              <h1 className="min-w-0 flex-1 truncate text-base font-bold tracking-tight text-graphite-900 dark:text-white">
                {title}
              </h1>
              <div className="flex shrink-0 items-center gap-1">
                <ThemeToggle />
                {bellButton('Notificações')}
              </div>
            </>
          )}
        </div>
      </header>

      <main className="mx-auto w-full max-w-7xl px-4 pb-28 pt-6 sm:px-6 lg:px-8 lg:pb-12">
        <Outlet />
      </main>

      <nav className="fixed inset-x-0 bottom-0 z-30 border-t border-zinc-200 bg-white pb-[env(safe-area-inset-bottom)] shadow-[0_-8px_24px_rgba(0,0,0,0.08)] dark:border-white/5 dark:bg-graphite-900 dark:shadow-[0_-8px_24px_rgba(0,0,0,0.35)] lg:hidden">
        <div className="mx-auto flex w-full max-w-lg items-stretch justify-around px-1 py-1.5">
          {navItems.map(({ to, shortLabel, label, icon: Icon }) => (
            <NavLink
              key={to}
              to={to}
              aria-label={label}
              className={({ isActive }) =>
                cn(
                  'flex min-w-0 flex-1 flex-col items-center gap-1 rounded-xl px-1 py-1.5 text-[9px] font-semibold transition',
                  isActive
                    ? 'text-brand-700 dark:text-brand-400'
                    : 'text-zinc-500 hover:text-graphite-900 dark:text-zinc-500 dark:hover:text-zinc-200',
                )
              }
            >
              <Icon className="h-5 w-5 shrink-0" />
              <span className="w-full truncate text-center">{shortLabel}</span>
            </NavLink>
          ))}
        </div>
      </nav>

      <NotificationsPanel open={showNotifications} onClose={() => setShowNotifications(false)} />
    </div>
  )
}
