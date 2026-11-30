import type { SortOption } from '../../shared/types'

export const SORT_LABELS: Record<SortOption, string> = {
  RECENTES: 'Mais recentes',
  ANTIGOS: 'Mais antigos',
  NOME_ASC: 'Nome / Cliente A-Z',
  NOME_DESC: 'Nome / Cliente Z-A',
  PLACA_ASC: 'Placa A-Z',
  STATUS: 'Status',
}

export const SORT_OPTIONS = Object.keys(SORT_LABELS) as SortOption[]

const statusOrder: Record<string, number> = {
  EM_ESPERA: 0,
  DESMONTAGEM: 1,
  CHAPEACAO: 2,
  PREPARACAO: 3,
  PINTURA: 4,
  MECANICA: 5,
  MONTAGEM: 6,
  LAVAGEM: 7,
  FINALIZADO: 8,
}

export function sortItems<T>(
  items: T[],
  option: SortOption,
  getName: (item: T) => string,
  getDate: (item: T) => string,
  getPlate?: (item: T) => string | undefined,
  getStatus?: (item: T) => string | null | undefined,
): T[] {
  return [...items].sort((a, b) => {
    switch (option) {
      case 'ANTIGOS':
        return new Date(getDate(a)).getTime() - new Date(getDate(b)).getTime()
      case 'NOME_ASC':
        return getName(a).localeCompare(getName(b), 'pt-BR')
      case 'NOME_DESC':
        return getName(b).localeCompare(getName(a), 'pt-BR')
      case 'PLACA_ASC':
        return (getPlate?.(a) ?? '').localeCompare(getPlate?.(b) ?? '', 'pt-BR')
      case 'STATUS':
        return (statusOrder[getStatus?.(a) ?? ''] ?? 99) - (statusOrder[getStatus?.(b) ?? ''] ?? 99)
      case 'RECENTES':
      default:
        return new Date(getDate(b)).getTime() - new Date(getDate(a)).getTime()
    }
  })
}
