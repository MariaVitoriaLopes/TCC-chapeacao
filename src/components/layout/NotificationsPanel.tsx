import { useEffect } from 'react'
import { useNavigate } from 'react-router-dom'
import { AlertTriangle, Bell, Check, CheckCheck, ClipboardList, Info, X } from 'lucide-react'
import type { Notification } from '../../../shared/types'
import { formatDate } from '../../lib/format'
import { cn } from '../../lib/cn'
import { useNotificationStore } from '../../store/notificationStore'
import { Button } from '../ui'

function relativeTime(iso: string): string {
  const minutes = Math.max(0, Math.floor((Date.now() - new Date(iso).getTime()) / 60000))
  if (minutes < 1) return 'agora'
  if (minutes < 60) return `há ${minutes} min`
  const hours = Math.floor(minutes / 60)
  if (hours < 24) return `há ${hours} h`
  return formatDate(iso)
}

function typeIcon(type: Notification['type']) {
  if (type === 'SUCCESS') return <Check className="h-4 w-4 text-emerald-600" />
  if (type === 'WARNING') return <AlertTriangle className="h-4 w-4 text-amber-600" />
  return <Info className="h-4 w-4 text-sky-600" />
}

export function NotificationsPanel({ open, onClose }: { open: boolean; onClose: () => void }) {
  const navigate = useNavigate()
  const { notifications, unreadCount, load, markRead, markAll } = useNotificationStore()

  useEffect(() => {
    if (open) void load()
  }, [open, load])

  if (!open) return null

  return (
    <>
      <div className="fixed inset-0 z-40" onClick={onClose} aria-hidden="true" />
      <section
        className="fixed right-2 top-[4.25rem] z-50 w-[min(24rem,calc(100vw-1rem))] overflow-hidden rounded-2xl bg-white shadow-2xl ring-1 ring-black/10 lg:right-6 lg:top-[4.75rem]"
        role="dialog"
        aria-label="Notificações"
      >
        <div className="flex items-center gap-3 border-b border-zinc-100 px-4 py-3">
          <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-brand-100 text-brand-700">
            <Bell className="h-4 w-4" />
          </span>
          <div className="min-w-0 flex-1">
            <h2 className="text-sm font-extrabold text-graphite-900">Notificações</h2>
            <p className="text-[11px] text-zinc-500">{unreadCount} não lidas</p>
          </div>
          {unreadCount > 0 && (
            <button
              type="button"
              onClick={() => void markAll()}
              className="flex items-center gap-1 rounded-lg px-2 py-1 text-[11px] font-semibold text-brand-700 hover:bg-brand-100"
            >
              <CheckCheck className="h-3.5 w-3.5" /> Marcar todas
            </button>
          )}
          <button type="button" onClick={onClose} className="rounded-lg p-1.5 text-zinc-500 hover:bg-zinc-100" aria-label="Fechar">
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="max-h-[min(26rem,60vh)] overflow-y-auto">
          {notifications.length === 0 ? (
            <div className="flex flex-col items-center gap-2 px-6 py-10 text-center">
              <ClipboardList className="h-8 w-8 text-zinc-300" />
              <p className="text-sm font-semibold text-graphite-900">Nada por aqui</p>
              <p className="text-xs text-zinc-500">As novidades do sistema aparecem neste espaço.</p>
            </div>
          ) : (
            <ul className="divide-y divide-zinc-100">
              {notifications.map((item) => (
                <li key={item.id}>
                  <button
                    type="button"
                    onClick={() => {
                      if (!item.read) void markRead(item.id)
                      if (item.href) navigate(item.href)
                      onClose()
                    }}
                    className={cn(
                      'flex w-full items-start gap-3 px-4 py-3 text-left transition hover:bg-zinc-50',
                      !item.read && 'bg-brand-100/40',
                    )}
                  >
                    <span className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-zinc-100">
                      {typeIcon(item.type)}
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="flex items-center gap-2">
                        <span className="truncate text-xs font-bold text-graphite-900">{item.title}</span>
                        {!item.read && <span className="h-2 w-2 shrink-0 rounded-full bg-brand-500" />}
                      </span>
                      <span className="mt-0.5 block text-xs leading-snug text-zinc-600">{item.body}</span>
                      <span className="mt-1 block text-[10px] font-medium text-zinc-400">{relativeTime(item.createdAt)}</span>
                    </span>
                  </button>
                </li>
              ))}
            </ul>
          )}
        </div>

        <div className="border-t border-zinc-100 px-4 py-3">
          <Button variant="outline" size="sm" className="w-full" onClick={() => { navigate('/app/configuracoes'); onClose() }}>
            Ver configurações e notificações
          </Button>
        </div>
      </section>
    </>
  )
}
