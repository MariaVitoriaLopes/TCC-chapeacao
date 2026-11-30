import { create } from 'zustand'
import type { Checklist, ChecklistStatus, ChecklistSummary, Client, PhotoCorner, SignatureKind, Vehicle } from '../../shared/types'
import type { CreateChecklistInput, PatchChecklistInput } from '../../shared/schemas'
import { api } from '../lib/api'
import { useNotificationStore } from './notificationStore'

interface DataState {
  clients: Client[]
  vehicles: Vehicle[]
  checklists: ChecklistSummary[]
  loading: boolean
  error: string | null
  loadAll: (showLoading?: boolean) => Promise<void>
  getClient: (id: string) => Promise<Client & { checklists: Array<{ id: string; status: ChecklistStatus; currentStep: number }> }>
  getChecklist: (id: string) => Promise<Checklist>
  createChecklist: (payload: CreateChecklistInput) => Promise<Checklist>
  updateChecklist: (id: string, patch: PatchChecklistInput) => Promise<Checklist>
  uploadPhoto: (id: string, corner: PhotoCorner | null, dataUrl: string) => Promise<Checklist>
  removePhoto: (id: string, photoId: string) => Promise<Checklist>
  saveSignature: (id: string, kind: SignatureKind, signerName: string, dataUrl: string) => Promise<Checklist>
  updateVehicle: (id: string, payload: Record<string, unknown>) => Promise<void>
}

export const useDataStore = create<DataState>((set) => ({
  clients: [],
  vehicles: [],
  checklists: [],
  loading: false,
  error: null,

  loadAll: async (showLoading = true) => {
    set({ loading: showLoading, error: null })
    try {
      const [clientsRes, vehiclesRes, checklistsRes] = await Promise.all([
        api<{ clients: Client[] }>('/clients'),
        api<{ vehicles: Vehicle[] }>('/vehicles'),
        api<{ checklists: ChecklistSummary[] }>('/checklists'),
      ])
      set({
        clients: clientsRes.clients,
        vehicles: vehiclesRes.vehicles,
        checklists: checklistsRes.checklists,
        loading: false,
      })
    } catch (error) {
      set({
        loading: false,
        error: error instanceof Error ? error.message : 'Não foi possível carregar os dados.',
      })
    }
  },

  getClient: async (id) => {
    const response = await api<{
      client: Client
      checklists: Array<{ id: string; status: ChecklistStatus; currentStep: number }>
    }>(`/clients/${id}`)
    return { ...response.client, checklists: response.checklists }
  },

  getChecklist: async (id) => {
    const { checklist } = await api<{ checklist: Checklist }>(`/checklists/${id}`)
    return checklist
  },

  createChecklist: async (payload) => {
    const { checklist } = await api<{ checklist: Checklist }>('/checklists', {
      method: 'POST',
      body: JSON.stringify(payload),
    })
    await useDataStore.getState().loadAll(false)
    void useNotificationStore.getState().load()
    return checklist
  },

  updateChecklist: async (id, patch) => {
    const { checklist } = await api<{ checklist: Checklist }>(`/checklists/${id}`, {
      method: 'PATCH',
      body: JSON.stringify(patch),
    })
    await useDataStore.getState().loadAll(false)
    void useNotificationStore.getState().load()
    return checklist
  },

  uploadPhoto: async (id, corner, dataUrl) => {
    const { checklist } = await api<{ checklist: Checklist }>(`/checklists/${id}/photos`, {
      method: 'POST',
      body: JSON.stringify({ corner, dataUrl }),
    })
    return checklist
  },

  removePhoto: async (id, photoId) => {
    const { checklist } = await api<{ checklist: Checklist }>(`/checklists/${id}/photos/${photoId}`, {
      method: 'DELETE',
    })
    return checklist
  },

  saveSignature: async (id, kind, signerName, dataUrl) => {
    const { checklist } = await api<{ checklist: Checklist }>(`/checklists/${id}/signatures`, {
      method: 'POST',
      body: JSON.stringify({ kind, signerName, dataUrl }),
    })
    return checklist
  },

  updateVehicle: async (id, payload) => {
    await api(`/vehicles/${id}`, { method: 'PUT', body: JSON.stringify(payload) })
    await useDataStore.getState().loadAll(false)
  },
}))
