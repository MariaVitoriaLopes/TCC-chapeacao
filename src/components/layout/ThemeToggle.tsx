import { Moon, Sun } from 'lucide-react'
import { cn } from '../../lib/cn'
import { useThemeStore } from '../../store/themeStore'

export function ThemeToggle({ className }: { className?: string }) {
  const theme = useThemeStore((state) => state.theme)
  const toggle = useThemeStore((state) => state.toggle)
  const next = theme === 'dark' ? 'claro' : 'escuro'

  return (
    <button
      type="button"
      onClick={toggle}
      className={cn(
        'relative rounded-xl p-2 text-zinc-600 transition hover:bg-zinc-100 hover:text-graphite-900 dark:text-zinc-300 dark:hover:bg-white/10 dark:hover:text-white',
        className,
      )}
      aria-label={`Ativar modo ${next}`}
      title={`Ativar modo ${next}`}
    >
      {theme === 'dark' ? <Sun className="h-5 w-5" /> : <Moon className="h-5 w-5" />}
    </button>
  )
}
