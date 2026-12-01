import { Link } from 'react-router-dom'
import { Button } from '../components/ui'

export function NotFoundPage() {
  return (
    <div className="flex min-h-dvh flex-col items-center justify-center gap-4 bg-surface px-6 text-center dark:bg-graphite-950">
      <p className="text-5xl font-extrabold text-brand-500">404</p>
      <p className="text-lg font-semibold text-graphite-900 dark:text-white">Página não encontrada</p>
      <Link to="/app">
        <Button>Voltar ao início</Button>
      </Link>
    </div>
  )
}
