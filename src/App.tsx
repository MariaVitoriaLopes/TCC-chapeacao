import { useEffect } from 'react'
import { AppRouter } from './app/router'
import { useAuthStore } from './store/authStore'

export function App() {
  const checking = useAuthStore((state) => state.checking)
  const check = useAuthStore((state) => state.check)

  useEffect(() => {
    void check()
  }, [check])

  if (checking) {
    return (
      <div className="flex min-h-dvh items-center justify-center bg-surface dark:bg-graphite-900">
        <div className="flex flex-col items-center gap-3 text-graphite-900 dark:text-white">
          <span className="h-9 w-9 animate-spin rounded-full border-2 border-zinc-300 border-t-brand-500 dark:border-white/20 dark:border-t-brand-500" />
          <p className="text-sm text-zinc-600 dark:text-zinc-400">Carregando...</p>
        </div>
      </div>
    )
  }

  return <AppRouter />
}
