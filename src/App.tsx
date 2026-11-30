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
      <div className="flex min-h-screen items-center justify-center bg-graphite-900">
        <div className="flex flex-col items-center gap-3 text-white">
          <span className="h-9 w-9 animate-spin rounded-full border-2 border-white/20 border-t-brand-500" />
          <p className="text-sm text-zinc-400">Carregando...</p>
        </div>
      </div>
    )
  }

  return <AppRouter />
}
