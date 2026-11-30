import { Link } from 'react-router-dom'
import { Button } from '../components/ui'

export function NotFoundPage() {
  return (
    <div className="flex min-h-screen flex-col items-center justify-center gap-4 bg-graphite-950 px-6 text-center">
      <p className="text-5xl font-extrabold text-brand-500">404</p>
      <p className="text-lg font-semibold text-white">Página não encontrada</p>
      <Link to="/app">
        <Button>Voltar ao início</Button>
      </Link>
    </div>
  )
}
