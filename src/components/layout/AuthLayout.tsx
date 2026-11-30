import type { ReactNode } from 'react'
import { CarFront } from 'lucide-react'
import { BrandLogo } from './BrandLogo'

export function AuthLayout({ children }: { children: ReactNode }) {
  return (
    <div className="relative min-h-screen overflow-hidden bg-graphite-950">
      <img
        src="/login-bg.svg"
        alt=""
        className="absolute inset-y-0 right-0 h-full w-full object-cover object-right opacity-70 lg:w-3/5"
        aria-hidden="true"
      />
      <div className="absolute inset-0 bg-gradient-to-b from-graphite-950/80 via-graphite-950/75 to-graphite-950/95" aria-hidden="true" />
      <div className="absolute -bottom-20 -right-24 h-36 w-[150%] -rotate-[22deg] bg-brand-500/20" aria-hidden="true" />
      <div className="absolute -bottom-28 -right-24 h-20 w-[150%] -rotate-[22deg] bg-brand-500/40" aria-hidden="true" />

      <div className="relative mx-auto flex min-h-screen w-full max-w-md flex-col justify-center px-5 py-10 lg:max-w-7xl lg:grid lg:grid-cols-2 lg:items-center lg:gap-16 lg:px-8">
        <div className="mb-8 lg:hidden">
          <BrandLogo />
        </div>

        <div className="hidden flex-col items-start lg:flex">
          <CarFront className="h-14 w-14 text-brand-500" strokeWidth={1.3} />
          <p className="mt-3 text-5xl font-extrabold tracking-wide text-white">TCC</p>
          <p className="mt-1 text-lg font-semibold uppercase tracking-[0.32em] text-brand-500">Chapeação</p>
          <h2 className="mt-10 max-w-md text-3xl font-extrabold leading-tight text-white">
            Checklist de chapecação, direto na palma da mão.
          </h2>
          <p className="mt-4 max-w-md text-sm leading-relaxed text-zinc-400">
            Registre clientes, veículos, fotos e assinaturas em poucos passos — com tudo salvo no servidor.
          </p>
        </div>

        <div className="w-full max-w-md lg:justify-self-end">{children}</div>
      </div>
    </div>
  )
}
