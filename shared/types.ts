export const CHECKLIST_STATUSES = [
  'DESMONTAGEM',
  'CHAPEACAO',
  'PREPARACAO',
  'PINTURA',
  'MECANICA',
  'MONTAGEM',
  'LAVAGEM',
  'EM_ESPERA',
  'FINALIZADO',
] as const

export type ChecklistStatus = (typeof CHECKLIST_STATUSES)[number]

export const STATUS_LABELS: Record<ChecklistStatus, string> = {
  DESMONTAGEM: 'Desmontagem',
  CHAPEACAO: 'Chapeação',
  PREPARACAO: 'Preparação',
  PINTURA: 'Pintura',
  MECANICA: 'Mecânica',
  MONTAGEM: 'Montagem',
  LAVAGEM: 'Lavagem',
  EM_ESPERA: 'Em espera',
  FINALIZADO: 'Finalizado',
}

export type FuelLevel = 'VAZIO' | '1_4' | '1_2' | '3_4' | 'CHEIO'

export const FUEL_LEVELS: FuelLevel[] = ['VAZIO', '1_4', '1_2', '3_4', 'CHEIO']

export type PhotoCorner =
  | 'FRONTAL_ESQUERDA'
  | 'FRONTAL_DIREITA'
  | 'TRASEIRA_ESQUERDA'
  | 'TRASEIRA_DIREITA'

export const PHOTO_CORNERS: PhotoCorner[] = [
  'FRONTAL_ESQUERDA',
  'FRONTAL_DIREITA',
  'TRASEIRA_ESQUERDA',
  'TRASEIRA_DIREITA',
]

export type SignatureKind = 'CLIENTE' | 'RESPONSAVEL'

export interface User {
  id: string
  name: string
  email: string
  role: 'ADMIN' | 'OPERADOR'
}

export interface Client {
  id: string
  name: string
  contact: string
  phone: string
  email?: string | null
  createdAt: string
  updatedAt: string
  vehiclesCount?: number
  lastStatus?: ChecklistStatus | null
  lastChecklistId?: string | null
}

export interface Vehicle {
  id: string
  clientId: string
  clientName: string
  plate: string
  brand: string
  model: string
  km: number
  fuelLevel: FuelLevel
  color?: string | null
  createdAt: string
  updatedAt: string
  status?: ChecklistStatus | null
  checklistId?: string | null
}

export interface ChecklistPhoto {
  id: string
  corner: PhotoCorner | null
  dataUrl: string
  createdAt: string
}

export interface ChecklistSignature {
  id: string
  kind: SignatureKind
  signerName: string
  dataUrl: string
  signedAt: string
}

export interface Checklist {
  id: string
  clientId: string
  vehicleId: string | null
  status: ChecklistStatus
  currentStep: 1 | 2 | 3
  recebimento: {
    clientName: string
    contact: string
    observation: string
  }
  veiculo: {
    plate: string
    brand: string
    model: string
    km: number
    fuelLevel: FuelLevel
  }
  finalizacao: {
    photos: ChecklistPhoto[]
    signatures: ChecklistSignature[]
  }
  clientName: string
  plate: string
  createdAt: string
  updatedAt: string
  completedAt?: string | null
}

export interface ChecklistSummary {
  id: string
  status: ChecklistStatus
  currentStep: 1 | 2 | 3
  clientName: string
  plate: string
  createdAt: string
  updatedAt: string
}

export interface ApiErrorBody {
  message: string
  issues?: Record<string, string>
}

export type NotificationType = 'INFO' | 'SUCCESS' | 'WARNING'

export interface Notification {
  id: string
  title: string
  body: string
  type: NotificationType
  read: boolean
  href: string | null
  createdAt: string
}

export interface NotificationsResponse {
  notifications: Notification[]
  unreadCount: number
}

export type SortOption = 'RECENTES' | 'ANTIGOS' | 'NOME_ASC' | 'NOME_DESC' | 'PLACA_ASC' | 'STATUS'
