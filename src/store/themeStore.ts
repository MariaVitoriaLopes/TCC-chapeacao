import { create } from 'zustand'

export type ThemeMode = 'light' | 'dark' | 'system'
export type ResolvedTheme = 'light' | 'dark'

const STORAGE_KEY = 'chapeacao-theme'

function systemTheme(): ResolvedTheme {
  if (typeof window === 'undefined') return 'dark'
  return window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light'
}

function resolveTheme(mode: ThemeMode): ResolvedTheme {
  return mode === 'system' ? systemTheme() : mode
}

function readMode(): ThemeMode {
  if (typeof window === 'undefined') return 'dark'
  try {
    const stored = window.localStorage.getItem(STORAGE_KEY)
    if (stored === 'light' || stored === 'dark' || stored === 'system') return stored
  } catch {
    /* preferência indisponível: usa o padrão */
  }
  return 'dark'
}

/** Aplica o tema no <html> e mantém a barra do navegador/PWA coerente. */
export function applyTheme(theme: ResolvedTheme): void {
  if (typeof document === 'undefined') return
  const root = document.documentElement
  root.classList.toggle('dark', theme === 'dark')
  root.dataset.theme = theme
  root.style.colorScheme = theme

  const meta = document.querySelector('meta[name="theme-color"]')
  if (meta) meta.setAttribute('content', theme === 'dark' ? '#141416' : '#f0f0f1')
}

interface ThemeState {
  mode: ThemeMode
  theme: ResolvedTheme
  init: () => void
  setMode: (mode: ThemeMode) => void
  toggle: () => void
}

let mediaQuery: MediaQueryList | null = null
let mediaHandler: (() => void) | null = null

const initialMode = readMode()

export const useThemeStore = create<ThemeState>((set, get) => ({
  mode: initialMode,
  theme: resolveTheme(initialMode),

  init: () => {
    const mode = readMode()
    const theme = resolveTheme(mode)
    applyTheme(theme)
    set({ mode, theme })

    if (mediaQuery && mediaHandler) mediaQuery.removeEventListener('change', mediaHandler)
    mediaQuery = window.matchMedia('(prefers-color-scheme: dark)')
    mediaHandler = () => {
      if (get().mode !== 'system') return
      const next = systemTheme()
      applyTheme(next)
      set({ theme: next })
    }
    mediaQuery.addEventListener('change', mediaHandler)
  },

  setMode: (mode) => {
    try {
      window.localStorage.setItem(STORAGE_KEY, mode)
    } catch {
      /* preferência não persistida */
    }
    const theme = resolveTheme(mode)
    applyTheme(theme)
    set({ mode, theme })
  },

  toggle: () => {
    get().setMode(get().theme === 'dark' ? 'light' : 'dark')
  },
}))
