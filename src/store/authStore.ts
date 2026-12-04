import { create } from 'zustand'
import type { User } from '../../shared/types'
import { api } from '../lib/api'

interface PasswordRequestResult {
  message: string
  devCode?: string
  devLink?: string
}

interface EmailChangeResult {
  message: string
  devCode?: string
}

interface AccountChangeResult {
  message: string
  warning?: string
}

export interface MailStatus {
  configured: boolean
  provider: 'resend' | 'sendgrid' | 'custom'
  from: string
  keyPresent?: boolean
  fromDomain?: string
  mode: 'real' | 'dev'
}

export interface MailDiagnosis {
  configured: boolean
  provider: 'resend' | 'sendgrid' | 'custom' | 'none'
  from: string
  fromDomain: string
  keyPresent: boolean
  senderVerified: boolean | null
  domains: Array<{ name: string; status: string }> | null
  hint: string | null
  error: string | null
}

interface TestEmailResult {
  mode: 'real' | 'dev'
  message: string
}

interface AuthState {
  user: User | null
  checking: boolean
  loading: boolean
  error: string | null
  check: () => Promise<void>
  login: (email: string, password: string) => Promise<void>
  logout: () => Promise<void>
  clearError: () => void
  forgotPassword: (email: string) => Promise<PasswordRequestResult>
  resetPassword: (token: string, password: string) => Promise<AccountChangeResult>
  requestPasswordChange: () => Promise<PasswordRequestResult>
  confirmPasswordChange: (code: string, password: string) => Promise<AccountChangeResult>
  requestEmailChange: (email: string) => Promise<EmailChangeResult>
  verifyEmailChangeToken: (code: string) => Promise<string>
  confirmEmailChange: (code: string, email: string) => Promise<AccountChangeResult>
  getMailStatus: () => Promise<MailStatus>
  diagnoseMail: () => Promise<MailDiagnosis>
  sendTestEmail: () => Promise<TestEmailResult>
}

export const useAuthStore = create<AuthState>((set) => ({
  user: null,
  checking: true,
  loading: false,
  error: null,

  check: async () => {
    try {
      const { user } = await api<{ user: User }>('/auth/me')
      set({ user })
    } catch {
      set({ user: null })
    } finally {
      set({ checking: false })
    }
  },

  login: async (email, password) => {
    set({ loading: true, error: null })
    try {
      const { user } = await api<{ user: User }>('/auth/login', {
        method: 'POST',
        body: JSON.stringify({ email, password }),
      })
      set({ user })
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Falha ao entrar.'
      set({ error: message })
      throw error
    } finally {
      set({ loading: false })
    }
  },

  logout: async () => {
    set({ loading: true })
    try {
      await api('/auth/logout', { method: 'POST' })
    } catch {
      /* mesmo sem resposta, a sessão local é encerrada */
    } finally {
      set({ user: null, loading: false, error: null })
    }
  },

  clearError: () => set({ error: null }),

  forgotPassword: async (email) => {
    const data = await api<PasswordRequestResult & { ok?: boolean }>('/auth/forgot-password', {
      method: 'POST',
      body: JSON.stringify({ email }),
    })
    return {
      message: data.message || 'Se o e-mail estiver cadastrado, enviámos as instruções.',
      devCode: data.devCode,
      devLink: data.devLink,
    }
  },

  resetPassword: async (token, password) => {
    const data = await api<{ message?: string; warning?: string }>('/auth/reset-password', {
      method: 'POST',
      body: JSON.stringify({ token, password }),
    })
    return {
      message: data.message || 'Senha redefinida com sucesso.',
      warning: data.warning,
    }
  },

  requestPasswordChange: async () => {
    const data = await api<PasswordRequestResult & { ok?: boolean }>('/auth/request-password-change', {
      method: 'POST',
    })
    return { message: data.message || 'Código enviado para o seu e-mail.', devCode: data.devCode }
  },

  confirmPasswordChange: async (code, password) => {
    const data = await api<{ message?: string; warning?: string }>('/auth/confirm-password-change', {
      method: 'POST',
      body: JSON.stringify({ code, password }),
    })
    return {
      message: data.message || 'Senha trocada com sucesso.',
      warning: data.warning,
    }
  },

  requestEmailChange: async (email) => {
    const data = await api<EmailChangeResult & { ok?: boolean }>('/auth/request-email-change', {
      method: 'POST',
      body: JSON.stringify({ email }),
    })
    return { message: data.message || 'Código enviado para o novo e-mail.', devCode: data.devCode }
  },

  verifyEmailChangeToken: async (code) => {
    const data = await api<{ email?: string }>('/auth/verify-email-change-token', {
      method: 'POST',
      body: JSON.stringify({ code }),
    })
    return data.email || ''
  },

  confirmEmailChange: async (code, email) => {
    const data = await api<{ message?: string; user?: User; warning?: string }>('/auth/confirm-email-change', {
      method: 'POST',
      body: JSON.stringify({ code, email }),
    })
    if (data.user) set({ user: data.user })
    return {
      message: data.message || 'E-mail alterado com sucesso.',
      warning: data.warning,
    }
  },

  getMailStatus: async () => {
    return api<MailStatus>('/auth/mail-status')
  },

  diagnoseMail: async () => {
    return api<MailDiagnosis>('/auth/mail-diagnose')
  },

  sendTestEmail: async () => {
    const data = await api<TestEmailResult>('/auth/test-email', { method: 'POST' })
    return {
      mode: data.mode || 'dev',
      message: data.message || 'Tentativa de envio concluída.',
    }
  },
}))
