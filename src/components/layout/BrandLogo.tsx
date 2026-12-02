import { CarFront } from 'lucide-react'

export function BrandLogo() {
  return (
    <div className="flex flex-col items-start leading-none">
      <CarFront className="h-5 w-5 text-brand-500 lg:h-6 lg:w-6" strokeWidth={1.8} />
      <p className="mt-1 text-sm font-extrabold tracking-wide text-graphite-900 lg:text-base dark:text-white">TCC</p>
      <p className="mt-0.5 text-[8px] font-semibold uppercase tracking-[0.2em] text-brand-700 lg:text-[9px] dark:text-brand-400">
        Chapeação
      </p>
    </div>
  )
}
