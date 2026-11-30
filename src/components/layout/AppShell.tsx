import { useEffect, useState } from 'react'
import { NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom'
import { ArrowLeft, Bell, CarFront, ClipboardList, Home, LayoutDashboard, Settings } from 'lucide-react'
import { BrandLogo } from './BrandLogo'
import { NotificationsPanel } from './NotificationsPanel'
import { cn } from '../../lib/cn'
import { useNotificationStore } from '../../store/notificationStore'

const navItems = [
  { to: '/app/clientes', label: 'Início', icon: Home },
  { to: '/app/dashboard', label: 'Painel', icon: LayoutDashboard },
  { to: '/app/veiculos', label: 'Veículos', icon: CarFront },
  { to: '/app/checklist', label: 'Checklist', icon: ClipboardList },
  { to: '/app/configuracoes', label: 'Configurações', icon: Settings },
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
      isActive ? 'bg-brand-500/15 text-brand-500' : 'text-zinc-400 hover:bg-white/5 hover:text-white',
    )

  const bellButton = (label: string) => (
    <button
      type="button"
      onClick={() => setShowNotifications((value) => !value)}
      className="relative rounded-xl p-2 text-zinc-300 transition hover:bg-white/10 hover:text-white"
      aria-label={label}
      aria-expanded={showNotifications}
    >
      <Bell className="h-5 w-5" />
      {unreadCount > 0 && (
        <span className="absolute -right-0.5 -top-0.5 flex h-4 min-w-4 items-center justify-center rounded-full bg-brand-500 px-1 text-[9px] font-extrabold text-white ring-2 ring-graphite-900">
          {unreadCount > 9 ? '9+' : unreadCount}
        </span>
      )}
    </button>
  )

  return (
    <div className="min-h-screen bg-graphite-950 text-white">
      <header className="sticky top-0 z-30 border-b border-white/5 bg-graphite-900/95 backdrop-blur">
        <div className="mx-auto hidden h-16 w-full max-w-7xl items-center gap-8 px-6 lg:flex">
          <BrandLogo />
          <nav className="flex flex-1 items-center gap-1">
            {navItems.map(({ to, label, icon: Icon }) => (
              <NavLink key={to} to={to} className={linkClass}>
                <Icon className="h-4 w-4" />
                {label}
              </NavLink>
            ))}
          </nav>
          {bellButton('Notificações')}
        </div>

        <div className="mx-auto flex h-14 w-full max-w-lg items-center gap-3 px-4 lg:hidden">
          {pathname === '/app/clientes' || pathname === '/app/dashboard' ? (
            <>
              <BrandLogo />
              <div className="ml-auto">{bellButton('Notificações')}</div>
            </>
          ) : (
            <>
              <button
                type="button"
                onClick={() => navigate(-1)}
                className="-ml-2 rounded-xl p-2 text-zinc-300 transition hover:bg-white/10 hover:text-white"
                aria-label="Voltar"
              >
                <ArrowLeft className="h-5 w-5" />
              </button>
              <h1 className="min-w-0 flex-1 truncate text-base font-bold tracking-tight text-white">{title}</h1>
              {bellButton('Notificações')}
            </>
          )}
        </div>
      </header>

      <main className="mx-auto w-full max-w-7xl px-4 pb-28 pt-6 sm:px-6 lg:px-8 lg:pb-12">
        <Outlet />
      </main>

      <nav className="fixed inset-x-0 bottom-0 z-30 border-t border-white/5 bg-graphite-900 pb-[env(safe-area-inset-bottom)] shadow-[0_-8px_24px_rgba(0,0,0,0.35)] lg:hidden">
        <div className="mx-auto flex max-w-lg items-center justify-around px-2 py-2">
          {navItems.map(({ to, label, icon: Icon }) => (
            <NavLink
              key={to}
              to={to}
              className={({ isActive }) =>
                cn(
                  'flex min-w-16 flex-col items-center gap-1 rounded-xl px-2 py-2 text-[10px] font-semibold transition',
                  isActive ? 'text-brand-500' : 'text-zinc-500 hover:text-zinc-200',
                )
              }
            >
              <Icon className="h-5 w-5" />
              {label}
            </NavLink>
          ))}
        </div>
      </nav>

      <NotificationsPanel open={showNotifications} onClose={() => setShowNotifications(false)} />
    </div>
  )
}
