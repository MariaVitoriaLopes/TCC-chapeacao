import { create } from 'zustand'
import type { NotificationsResponse } from '../../shared/types'
import { api } from '../lib/api'

interface NotificationState {
  notifications: NotificationsResponse['notifications']
  unreadCount: number
  loading: boolean
  load: () => Promise<void>
  markRead: (id: string) => Promise<void>
  markAll: () => Promise<void>
}

export const useNotificationStore = create<NotificationState>((set) => ({
  notifications: [],
  unreadCount: 0,
  loading: false,

  load: async () => {
    try {
      const data = await api<NotificationsResponse>('/notifications')
      set({ notifications: data.notifications, unreadCount: data.unreadCount })
    } catch {
      set({ notifications: [], unreadCount: 0 })
    }
  },

  markRead: async (id) => {
    try {
      const data = await api<NotificationsResponse>(`/notifications/${id}/read`, { method: 'POST' })
      set({ notifications: data.notifications, unreadCount: data.unreadCount })
    } catch {
      /* mantém o estado atual se falhar */
    }
  },

  markAll: async () => {
    try {
      const data = await api<NotificationsResponse>('/notifications/read-all', { method: 'POST' })
      set({ notifications: data.notifications, unreadCount: data.unreadCount })
    } catch {
      /* mantém o estado atual se falhar */
    }
  },
}))
