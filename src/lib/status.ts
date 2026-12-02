import { STATUS_LABELS, type ChecklistStatus } from '../../shared/types'

export const statusLabel = STATUS_LABELS

export const statusBadgeClass: Record<ChecklistStatus, string> = {
  DESMONTAGEM: 'bg-orange-100 text-orange-700 ring-orange-200',
  CHAPEACAO: 'bg-amber-100 text-amber-700 ring-amber-200',
  PREPARACAO: 'bg-yellow-100 text-yellow-700 ring-yellow-200',
  PINTURA: 'bg-violet-100 text-violet-700 ring-violet-200',
  MECANICA: 'bg-sky-100 text-sky-700 ring-sky-200',
  MONTAGEM: 'bg-indigo-100 text-indigo-700 ring-indigo-200',
  LAVAGEM: 'bg-teal-100 text-teal-700 ring-teal-200',
  EM_ESPERA: 'bg-zinc-100 text-zinc-600 ring-zinc-200',
  FINALIZADO: 'bg-emerald-100 text-emerald-700 ring-emerald-200',
}

export const statusDarkClass: Record<ChecklistStatus, string> = {
  DESMONTAGEM: 'dark:bg-orange-500/15 dark:text-orange-300 dark:ring-orange-500/30',
  CHAPEACAO: 'dark:bg-amber-500/15 dark:text-amber-300 dark:ring-amber-500/30',
  PREPARACAO: 'dark:bg-yellow-500/15 dark:text-yellow-300 dark:ring-yellow-500/30',
  PINTURA: 'dark:bg-violet-500/15 dark:text-violet-300 dark:ring-violet-500/30',
  MECANICA: 'dark:bg-sky-500/15 dark:text-sky-300 dark:ring-sky-500/30',
  MONTAGEM: 'dark:bg-indigo-500/15 dark:text-indigo-300 dark:ring-indigo-500/30',
  LAVAGEM: 'dark:bg-teal-500/15 dark:text-teal-300 dark:ring-teal-500/30',
  EM_ESPERA: 'dark:bg-zinc-700 dark:text-zinc-200 dark:ring-zinc-500/30',
  FINALIZADO: 'dark:bg-emerald-500/15 dark:text-emerald-300 dark:ring-emerald-500/30',
}

export const statusDotClass: Record<ChecklistStatus, string> = {
  DESMONTAGEM: 'bg-orange-500',
  CHAPEACAO: 'bg-amber-500',
  PREPARACAO: 'bg-yellow-500',
  PINTURA: 'bg-violet-500',
  MECANICA: 'bg-sky-500',
  MONTAGEM: 'bg-indigo-500',
  LAVAGEM: 'bg-teal-500',
  EM_ESPERA: 'bg-zinc-400',
  FINALIZADO: 'bg-emerald-500',
}

export const fuelLabel = {
  VAZIO: 'Vazio',
  '1_4': '1/4 do tanque',
  '1_2': 'Meio tanque',
  '3_4': '3/4 do tanque',
  CHEIO: 'Tanque cheio',
} as const
