import { forwardRef, useEffect, type ButtonHTMLAttributes, type InputHTMLAttributes, type ReactNode, type SelectHTMLAttributes, type TextareaHTMLAttributes } from 'react'
import { ArrowDownUp, Check, Search, X } from 'lucide-react'
import type { ChecklistStatus, SortOption } from '../../../shared/types'
import { cn } from '../../lib/cn'
import { SORT_LABELS, SORT_OPTIONS } from '../../lib/sort'
import { statusBadgeClass, statusDarkClass, statusLabel } from '../../lib/status'

type Tone = 'light' | 'dark'

type ButtonProps = ButtonHTMLAttributes<HTMLButtonElement> & {
  variant?: 'primary' | 'outline' | 'dark' | 'secondary' | 'ghost' | 'danger'
  size?: 'sm' | 'md'
}

export function Button({ variant = 'primary', size = 'md', className, ...props }: ButtonProps) {
  const variants = {
    primary: 'bg-brand-600 text-white hover:bg-brand-700 shadow-lg shadow-brand-600/25',
    outline: 'border-2 border-brand-500 bg-white text-brand-700 hover:bg-brand-100/60',
    dark: 'bg-graphite-900 text-white hover:bg-graphite-800',
    secondary: 'bg-white text-graphite-900 ring-1 ring-black/10 hover:bg-zinc-50',
    // Ghost é usado dentro de cards claros, então mantém contraste nos dois temas.
    ghost: 'text-zinc-600 hover:bg-zinc-100 hover:text-graphite-900',
    danger: 'bg-red-600 text-white hover:bg-red-700',
  }
  const sizes = { sm: 'h-9 px-3 text-xs', md: 'h-12 px-4 text-sm' }

  return (
    <button
      className={cn(
        'inline-flex items-center justify-center gap-2 rounded-xl font-semibold transition-colors disabled:cursor-not-allowed disabled:opacity-50',
        variants[variant],
        sizes[size],
        className,
      )}
      {...props}
    />
  )
}

export function Field({
  label,
  error,
  hint,
  tone = 'light',
  children,
}: {
  label: string
  error?: string
  hint?: string
  tone?: Tone
  children: ReactNode
}) {
  return (
    <label className="block space-y-1.5">
      <span className={cn('block text-sm font-medium', tone === 'dark' ? 'text-zinc-800 dark:text-zinc-200' : 'text-zinc-700')}>
        {label}
      </span>
      {children}
      {hint && !error && <span className="block text-xs text-zinc-500">{hint}</span>}
      {error && (
        <span className={cn('block text-xs font-medium', tone === 'dark' ? 'text-red-600 dark:text-red-300' : 'text-red-600')}>
          {error}
        </span>
      )}
    </label>
  )
}

function controlClass(tone: Tone) {
  return cn(
    'w-full rounded-xl border px-3.5 py-3 text-sm outline-none transition',
    tone === 'dark'
      ? 'border-white/10 bg-white/10 text-white placeholder:text-zinc-500 focus:border-brand-500 focus:ring-2 focus:ring-brand-500/25'
      : 'border-zinc-200 bg-white text-graphite-900 placeholder:text-zinc-400 focus:border-brand-500 focus:ring-2 focus:ring-brand-500/20',
  )
}

export function Input({ tone = 'light', className, ...props }: InputHTMLAttributes<HTMLInputElement> & { tone?: Tone }) {
  return <input className={cn(controlClass(tone), className)} {...props} />
}

type MaskedInputProps = Omit<InputHTMLAttributes<HTMLInputElement>, 'value' | 'onChange'> & {
  tone?: Tone
  value: string
  onChange: (value: string) => void
}

/** Input controlado para máscaras leves (telefone, placa, KM). */
export const MaskedInput = forwardRef<HTMLInputElement, MaskedInputProps>(function MaskedInput(
  { tone = 'light', value, onChange, className, ...props },
  ref,
) {
  return (
    <input
      ref={ref}
      {...props}
      value={value}
      onChange={(event) => onChange(event.target.value)}
      className={cn(controlClass(tone), className)}
    />
  )
})

export function SortSelect({ value, onChange }: { value: SortOption; onChange: (value: SortOption) => void }) {
  return (
    <label className="flex min-w-0 items-center gap-2 rounded-xl bg-white px-3 py-2 text-xs font-semibold text-zinc-600 ring-1 ring-zinc-200 dark:bg-white/10 dark:text-zinc-300 dark:ring-white/10">
      <ArrowDownUp className="h-4 w-4 shrink-0 text-brand-600 dark:text-brand-500" />
      <span className="sr-only sm:not-sr-only">Ordenar</span>
      <select
        value={value}
        onChange={(event) => onChange(event.target.value as SortOption)}
        aria-label="Ordenar lista"
        className="min-w-0 flex-1 cursor-pointer bg-transparent text-xs font-semibold text-graphite-900 outline-none [&>option]:bg-white dark:text-white dark:[&>option]:bg-graphite-900"
      >
        {SORT_OPTIONS.map((option) => (
          <option key={option} value={option}>{SORT_LABELS[option]}</option>
        ))}
      </select>
    </label>
  )
}

export function Textarea({ tone = 'light', className, ...props }: TextareaHTMLAttributes<HTMLTextAreaElement> & { tone?: Tone }) {
  return <textarea className={cn(controlClass(tone), 'min-h-24 resize-y', className)} {...props} />
}

export function Select({ tone = 'light', className, ...props }: SelectHTMLAttributes<HTMLSelectElement> & { tone?: Tone }) {
  return <select className={cn(controlClass(tone), className)} {...props} />
}

export function Card({ className, children }: { className?: string; children: ReactNode }) {
  return (
    <section
      className={cn(
        // `min-w-0` impede que um card dentro de grid force a coluna a crescer
        // além da tela (grid items usam min-width:auto por padrão).
        'min-w-0 rounded-2xl bg-card p-5 shadow-lg shadow-black/5 ring-1 ring-black/5 dark:shadow-xl dark:shadow-black/20 dark:ring-white/10',
        className,
      )}
    >
      {children}
    </section>
  )
}

export function Badge({ status }: { status: ChecklistStatus }) {
  return (
    <span
      className={cn(
        'inline-flex shrink-0 items-center rounded-full px-2.5 py-1 text-[11px] font-semibold ring-1 ring-inset',
        statusBadgeClass[status],
        statusDarkClass[status],
      )}
    >
      {statusLabel[status]}
    </span>
  )
}

export function SearchInput({
  value,
  onChange,
  placeholder = 'Buscar...',
}: {
  value: string
  onChange: (value: string) => void
  placeholder?: string
}) {
  return (
    <div className="relative">
      <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-zinc-400 dark:text-zinc-500" />
      <input
        value={value}
        onChange={(event) => onChange(event.target.value)}
        placeholder={placeholder}
        aria-label={placeholder}
        className="w-full rounded-xl bg-white py-3 pl-10 pr-4 text-sm text-graphite-900 outline-none ring-1 ring-zinc-200 transition placeholder:text-zinc-400 focus:ring-brand-500 dark:bg-white/10 dark:text-white dark:ring-white/10 dark:placeholder:text-zinc-500"
      />
    </div>
  )
}

export function Tabs<T extends string>({
  items,
  value,
  onChange,
}: {
  items: Array<{ value: T; label: string }>
  value: T
  onChange: (value: T) => void
}) {
  return (
    <div className="flex rounded-xl bg-zinc-100 p-1 dark:bg-white/10" role="tablist">
      {items.map((item) => (
        <button
          key={item.value}
          type="button"
          role="tab"
          aria-selected={value === item.value}
          onClick={() => onChange(item.value)}
          className={cn(
            'flex-1 rounded-lg px-3 py-2 text-sm font-semibold transition',
            value === item.value
              ? 'bg-brand-600 text-white shadow-md'
              : 'text-zinc-500 hover:text-graphite-900 dark:text-zinc-400 dark:hover:text-white',
          )}
        >
          {item.label}
        </button>
      ))}
    </div>
  )
}

export function Stepper({ current, onStepClick }: { current: number; onStepClick?: (step: number) => void }) {
  const steps = ['Recebimento', 'Veículo', 'Finalização']

  return (
    <div className="relative flex items-start justify-between">
      <div className="absolute left-[16%] right-[16%] top-3 h-0.5 bg-zinc-200 dark:bg-white/15" />
      <div
        className="absolute left-[16%] top-3 h-0.5 bg-emerald-500 transition-all"
        style={{ width: `${((current - 1) / 2) * 68}%` }}
      />
      {steps.map((label, index) => {
        const n = index + 1
        const done = n < current
        const active = n === current
        return (
          <button
            key={label}
            type="button"
            onClick={() => onStepClick?.(n)}
            aria-current={active ? 'step' : undefined}
            aria-label={`Ir para etapa ${n}: ${label}`}
            className={cn(
              'relative z-10 flex flex-1 flex-col items-center gap-1.5 rounded-lg py-1 transition',
              onStepClick && 'cursor-pointer hover:bg-zinc-100 dark:hover:bg-white/5',
            )}
          >
            <span
              className={cn(
                'flex h-6 w-6 items-center justify-center rounded-full text-[10px] font-bold',
                done
                  ? 'bg-emerald-500 text-white'
                  : active
                    ? 'bg-brand-600 text-white'
                    : 'bg-zinc-200 text-zinc-600 dark:bg-zinc-700 dark:text-zinc-300',
              )}
            >
              {done ? <Check className="h-3.5 w-3.5" strokeWidth={3} /> : n}
            </span>
            <span
              className={cn(
                'text-[10px] font-medium',
                active
                  ? 'font-semibold text-graphite-900 dark:text-white'
                  : done
                    ? 'text-emerald-600 dark:text-emerald-400'
                    : 'text-zinc-500 dark:text-zinc-400',
              )}
            >
              {label}
            </span>
          </button>
        )
      })}
    </div>
  )
}

export function Modal({
  open,
  onClose,
  title,
  children,
}: {
  open: boolean
  onClose: () => void
  title: string
  children: ReactNode
}) {
  useEffect(() => {
    if (!open) return
    const handler = (event: KeyboardEvent) => {
      if (event.key === 'Escape') onClose()
    }
    window.addEventListener('keydown', handler)
    return () => window.removeEventListener('keydown', handler)
  }, [open, onClose])

  if (!open) return null

  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/70 sm:items-center sm:p-4" role="dialog" aria-modal="true">
      <div className="max-h-[92vh] w-full max-w-lg overflow-y-auto rounded-t-3xl bg-white p-6 text-graphite-900 shadow-2xl sm:rounded-2xl">
        <div className="mb-5 flex items-center justify-between gap-4">
          <h2 className="text-lg font-bold">{title}</h2>
          <button type="button" onClick={onClose} className="rounded-lg p-2 text-zinc-500 hover:bg-zinc-100" aria-label="Fechar">
            <X className="h-5 w-5" />
          </button>
        </div>
        {children}
      </div>
    </div>
  )
}

export function Loading({ label = 'Carregando...' }: { label?: string }) {
  return (
    <div className="flex min-h-40 flex-col items-center justify-center gap-3 text-sm text-zinc-600 dark:text-zinc-400">
      <span className="h-8 w-8 animate-spin rounded-full border-2 border-zinc-300 border-t-brand-500 dark:border-white/20 dark:border-t-brand-500" />
      {label}
    </div>
  )
}

export function EmptyState({ title, description }: { title: string; description: string }) {
  return (
    <Card className="text-center">
      <p className="font-semibold text-graphite-900">{title}</p>
      <p className="mt-1 text-sm text-zinc-500">{description}</p>
    </Card>
  )
}

export function SectionTitle({ icon: Icon, title }: { icon: React.ComponentType<{ className?: string }>; title: string }) {
  return (
    <div className="flex items-center gap-2 border-b border-zinc-100 pb-3">
      <Icon className="h-4 w-4 text-brand-600 dark:text-brand-500" />
      <h2 className="text-sm font-bold text-graphite-900">{title}</h2>
    </div>
  )
}

export function PageTitle({ eyebrow, title, subtitle }: { eyebrow?: string; title: string; subtitle?: string }) {
  return (
    <div>
      {eyebrow && <p className="text-xs font-semibold uppercase tracking-wider text-brand-700 dark:text-brand-400">{eyebrow}</p>}
      <h1 className="mt-1 text-2xl font-extrabold tracking-tight text-graphite-900 sm:text-3xl dark:text-white">{title}</h1>
      {subtitle && <p className="mt-1 text-sm text-zinc-600 dark:text-zinc-400">{subtitle}</p>}
    </div>
  )
}
