import { cn } from '../../lib/cn'
import logo from '../../app/images/logo.png'

export function BrandLogo({ className }: { className?: string }) {
  return (
    <img
      src={logo}
      alt="TCC Chapeação"
      className={cn('w-auto shrink-0 object-contain', className ?? 'h-9 lg:h-10')}
    />
  )
}
