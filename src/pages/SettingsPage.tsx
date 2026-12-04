import { useEffect, useState, type FormEvent } from 'react'
import { useNavigate } from 'react-router-dom'
import {
  AlertTriangle,
  Bell,
  Check,
  CheckCheck,
  Download,
  Info,
  KeyRound,
  LogOut,
  Mail,
  Monitor,
  Moon,
  Send,
  ShieldCheck,
  Sun,
  UserRound,
  Wifi,
} from 'lucide-react'
import type { Notification } from '../../shared/types'
import { useAuthStore, type MailDiagnosis, type MailStatus } from '../store/authStore'
import { useNotificationStore } from '../store/notificationStore'
import { useThemeStore, type ThemeMode } from '../store/themeStore'
import { cn } from '../lib/cn'
import { formatDateTime } from '../lib/format'
import { Button, Card, Field, Input, PageTitle, SectionTitle } from '../components/ui'

interface InstallPromptEvent extends Event {
  prompt: () => Promise<void>
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>
}

type Feedback = { kind: 'success' | 'error' | 'info'; text: string }

const themeOptions: Array<{ value: ThemeMode; label: string; hint: string; icon: typeof Sun }> = [
  { value: 'light', label: 'Claro', hint: 'Fundo claro', icon: Sun },
  { value: 'dark', label: 'Escuro', hint: 'Fundo grafite', icon: Moon },
  { value: 'system', label: 'Sistema', hint: 'Segue o aparelho', icon: Monitor },
]

function notificationIcon(type: Notification['type']) {
  if (type === 'SUCCESS') return <Check className="h-4 w-4 text-emerald-600" />
  if (type === 'WARNING') return <AlertTriangle className="h-4 w-4 text-amber-600" />
  return <Info className="h-4 w-4 text-sky-600" />
}

export function SettingsPage() {
  const navigate = useNavigate()
  const user = useAuthStore((state) => state.user)
  const logout = useAuthStore((state) => state.logout)
  const requestPasswordChange = useAuthStore((state) => state.requestPasswordChange)
  const confirmPasswordChange = useAuthStore((state) => state.confirmPasswordChange)
  const requestEmailChange = useAuthStore((state) => state.requestEmailChange)
  const confirmEmailChange = useAuthStore((state) => state.confirmEmailChange)
  const getMailStatus = useAuthStore((state) => state.getMailStatus)
  const diagnoseMail = useAuthStore((state) => state.diagnoseMail)
  const sendTestEmail = useAuthStore((state) => state.sendTestEmail)
  const { notifications, unreadCount, load, markRead, markAll } = useNotificationStore()
  const themeMode = useThemeStore((state) => state.mode)
  const setThemeMode = useThemeStore((state) => state.setMode)

  const [leaving, setLeaving] = useState(false)
  const [installPrompt, setInstallPrompt] = useState<InstallPromptEvent | null>(null)
  const [codeSent, setCodeSent] = useState(false)
  const [devCode, setDevCode] = useState('')
  const [code, setCode] = useState('')
  const [password, setPassword] = useState('')
  const [confirmPassword, setConfirmPassword] = useState('')
  const [securityBusy, setSecurityBusy] = useState(false)
  const [feedback, setFeedback] = useState<Feedback | null>(null)

  const [emailFeedback, setEmailFeedback] = useState<Feedback | null>(null)
  const [emailSent, setEmailSent] = useState(false)
  const [emailDevCode, setEmailDevCode] = useState('')
  const [emailCode, setEmailCode] = useState('')
  const [newEmail, setNewEmail] = useState('')
  const [emailBusy, setEmailBusy] = useState(false)

  const [mailStatus, setMailStatus] = useState<MailStatus | null>(null)
  const [testBusy, setTestBusy] = useState(false)
  const [testFeedback, setTestFeedback] = useState<Feedback | null>(null)
  const [diagnosis, setDiagnosis] = useState<MailDiagnosis | null>(null)
  const [diagnosisBusy, setDiagnosisBusy] = useState(false)

  useEffect(() => {
    void load()
  }, [load])

  useEffect(() => {
    void getMailStatus().then(setMailStatus).catch(() => setMailStatus(null))
  }, [getMailStatus])

  useEffect(() => {
    const handler = (event: Event) => {
      event.preventDefault()
      setInstallPrompt(event as InstallPromptEvent)
    }
    window.addEventListener('beforeinstallprompt', handler)
    return () => window.removeEventListener('beforeinstallprompt', handler)
  }, [])

  async function signOut() {
    setLeaving(true)
    await logout()
    navigate('/login', { replace: true })
  }

  async function sendCode() {
    setSecurityBusy(true)
    setFeedback(null)
    try {
      const result = await requestPasswordChange()
      setCodeSent(true)
      if (result.devCode) setDevCode(result.devCode)
      setFeedback({ kind: 'success', text: result.message })
    } catch (err) {
      setFeedback({ kind: 'error', text: err instanceof Error ? err.message : 'Não foi possível enviar o código.' })
    } finally {
      setSecurityBusy(false)
    }
  }

  async function submitPasswordChange(event: FormEvent) {
    event.preventDefault()
    if (password !== confirmPassword) {
      setFeedback({ kind: 'error', text: 'As senhas não coincidem.' })
      return
    }
    setSecurityBusy(true)
    setFeedback(null)
    try {
      const result = await confirmPasswordChange(code.trim(), password)
      setFeedback({
        kind: result.warning ? 'info' : 'success',
        text: [result.message, result.warning].filter(Boolean).join(' '),
      })
      setCode('')
      setPassword('')
      setConfirmPassword('')
      setCodeSent(false)
      setDevCode('')
    } catch (err) {
      setFeedback({ kind: 'error', text: err instanceof Error ? err.message : 'Não foi possível trocar a senha.' })
    } finally {
      setSecurityBusy(false)
    }
  }

  async function sendEmailCode() {
    setEmailBusy(true)
    setEmailFeedback(null)
    try {
      const result = await requestEmailChange(newEmail.trim())
      setEmailSent(true)
      if (result.devCode) setEmailDevCode(result.devCode)
      setEmailFeedback({ kind: 'success', text: result.message })
    } catch (err) {
      setEmailFeedback({ kind: 'error', text: err instanceof Error ? err.message : 'Não foi possível enviar o código.' })
    } finally {
      setEmailBusy(false)
    }
  }

  async function submitEmailChange(event: FormEvent) {
    event.preventDefault()
    setEmailBusy(true)
    setEmailFeedback(null)
    try {
      const result = await confirmEmailChange(emailCode.trim(), newEmail.trim())
      setEmailFeedback({
        kind: result.warning ? 'info' : 'success',
        text: [result.message, result.warning].filter(Boolean).join(' '),
      })
      setEmailSent(false)
      setEmailCode('')
      setEmailDevCode('')
      setNewEmail('')
    } catch (err) {
      setEmailFeedback({ kind: 'error', text: err instanceof Error ? err.message : 'Não foi possível alterar o e-mail.' })
    } finally {
      setEmailBusy(false)
    }
  }

  async function sendTest() {
    setTestBusy(true)
    setTestFeedback(null)
    try {
      const result = await sendTestEmail()
      setTestFeedback({ kind: result.mode === 'real' ? 'success' : 'info', text: result.message })
    } catch (err) {
      setTestFeedback({ kind: 'error', text: err instanceof Error ? err.message : 'Não foi possível enviar o e-mail de teste.' })
    } finally {
      setTestBusy(false)
    }
  }

  async function runDiagnosis() {
    setDiagnosisBusy(true)
    try {
      setDiagnosis(await diagnoseMail())
    } catch (err) {
      setTestFeedback({
        kind: 'error',
        text: err instanceof Error ? err.message : 'Não foi possível verificar a configuração de e-mail.',
      })
    } finally {
      setDiagnosisBusy(false)
    }
  }

  async function installApp() {
    if (!installPrompt) return
    await installPrompt.prompt()
    await installPrompt.userChoice
    setInstallPrompt(null)
  }

  return (
    <div className="space-y-5 lg:space-y-7">
      <PageTitle eyebrow="Preferências" title="Configurações" subtitle="Conta, segurança, notificações e instalação do aplicativo." />

      <div className="grid gap-5 lg:grid-cols-2">
        <Card className="space-y-4 lg:col-span-2">
          <SectionTitle icon={Sun} title="Aparência" />
          <p className="text-sm text-zinc-600">
            Escolha entre o modo claro e o escuro. A preferência fica salva neste dispositivo.
          </p>
          <div className="grid grid-cols-3 gap-2">
            {themeOptions.map(({ value, label, hint, icon: Icon }) => {
              const active = themeMode === value
              return (
                <button
                  key={value}
                  type="button"
                  onClick={() => setThemeMode(value)}
                  aria-pressed={active}
                  className={cn(
                    'flex min-w-0 flex-col items-start gap-1.5 rounded-xl border p-3 text-left transition',
                    active
                      ? 'border-brand-500 bg-brand-100/60 text-brand-700 ring-1 ring-brand-500/30'
                      : 'border-zinc-200 bg-white text-zinc-600 hover:border-zinc-300 hover:bg-zinc-50',
                  )}
                >
                  <Icon className={cn('h-4 w-4', active ? 'text-brand-700' : 'text-zinc-400')} />
                  <span className="text-xs font-bold">{label}</span>
                  <span className="text-[10px] leading-tight text-zinc-500">{hint}</span>
                </button>
              )
            })}
          </div>
        </Card>

        <Card className="space-y-4">
          <SectionTitle icon={UserRound} title="Conta" />
          <div className="flex items-center gap-3">
            <span className="flex h-11 w-11 items-center justify-center rounded-full bg-brand-100 text-sm font-extrabold text-brand-700">
              {user?.name.slice(0, 1).toUpperCase() ?? '?'}
            </span>
            <div className="min-w-0">
              <p className="font-bold text-graphite-900">{user?.name}</p>
              <p className="truncate text-xs text-zinc-500">{user?.email}</p>
            </div>
          </div>
          <dl className="space-y-2 border-t border-zinc-100 pt-3 text-sm">
            <div className="flex justify-between gap-4"><dt className="text-zinc-500">Perfil</dt><dd className="font-semibold text-graphite-900">{user?.role === 'ADMIN' ? 'Administrador' : 'Operador'}</dd></div>
            <div className="flex justify-between gap-4"><dt className="text-zinc-500">Sessão</dt><dd className="font-semibold text-emerald-600">Ativa</dd></div>
          </dl>
        </Card>

        <Card className="space-y-4">
          <SectionTitle icon={KeyRound} title="Trocar senha por e-mail" />
          <p className="text-sm text-zinc-600">
            Enviaremos um código de 30 minutos para <strong className="break-all">{user?.email}</strong>. Depois, digite o código e a nova senha.
          </p>

          {feedback && (
            <p
              className={cn(
                'rounded-xl px-4 py-3 text-sm font-medium ring-1',
                feedback.kind === 'success' && 'bg-emerald-50 text-emerald-700 ring-emerald-200',
                feedback.kind === 'error' && 'bg-red-50 text-red-700 ring-red-200',
                feedback.kind === 'info' && 'bg-sky-50 text-sky-700 ring-sky-200',
              )}
            >
              {feedback.text}
            </p>
          )}

          {!codeSent ? (
            <Button variant="outline" className="w-full" onClick={() => void sendCode()} disabled={securityBusy}>
              <Mail className="h-4 w-4" /> {securityBusy ? 'Enviando...' : 'Enviar código para meu e-mail'}
            </Button>
          ) : (
            <>
              {devCode && (
                <div className="rounded-xl bg-amber-50 p-3 text-xs text-amber-800 ring-1 ring-amber-200">
                  Modo desenvolvimento — código: <strong className="font-mono break-all">{devCode}</strong>
                </div>
              )}
              <form onSubmit={submitPasswordChange} className="space-y-3">
                <Field label="Código recebido">
                  <Input
                    value={code}
                    onChange={(event) => setCode(event.target.value)}
                    placeholder="Cole o código do e-mail"
                    className="font-mono text-xs"
                    required
                  />
                </Field>
                <div className="grid gap-3 sm:grid-cols-2">
                  <Field label="Nova senha">
                    <Input type="password" value={password} onChange={(event) => setPassword(event.target.value)} placeholder="Mínimo 6 caracteres" required />
                  </Field>
                  <Field label="Confirmar senha">
                    <Input type="password" value={confirmPassword} onChange={(event) => setConfirmPassword(event.target.value)} placeholder="Repita a senha" required />
                  </Field>
                </div>
                <div className="flex gap-2">
                  <Button type="button" variant="secondary" className="flex-1" onClick={() => void sendCode()} disabled={securityBusy}>
                    Reenviar
                  </Button>
                  <Button type="submit" className="flex-1" disabled={securityBusy}>
                    {securityBusy ? 'Salvando...' : 'Salvar senha'}
                  </Button>
                </div>
              </form>
            </>
          )}
        </Card>

        <Card className="space-y-4 lg:col-span-2">
          <SectionTitle icon={Mail} title="Alterar e-mail" />
          <p className="text-sm text-zinc-600">
            E-mail atual: <strong className="break-all">{user?.email}</strong>. Enviaremos um código de 30 minutos para o novo endereço; a troca só é concluída após a confirmação.
          </p>

          {emailFeedback && (
            <p
              className={cn(
                'rounded-xl px-4 py-3 text-sm font-medium ring-1',
                emailFeedback.kind === 'success' && 'bg-emerald-50 text-emerald-700 ring-emerald-200',
                emailFeedback.kind === 'error' && 'bg-red-50 text-red-700 ring-red-200',
                emailFeedback.kind === 'info' && 'bg-sky-50 text-sky-700 ring-sky-200',
              )}
            >
              {emailFeedback.text}
            </p>
          )}

          {!emailSent ? (
            <form
              onSubmit={(event) => { event.preventDefault(); void sendEmailCode() }}
              className="flex flex-col gap-3 sm:flex-row sm:items-end"
            >
              <div className="flex-1">
                <Field label="Novo e-mail">
                  <Input
                    type="email"
                    value={newEmail}
                    onChange={(event) => setNewEmail(event.target.value)}
                    placeholder="voce@empresa.com"
                    autoComplete="email"
                    required
                  />
                </Field>
              </div>
              <Button type="submit" variant="outline" disabled={emailBusy}>
                <Mail className="h-4 w-4" /> {emailBusy ? 'Enviando...' : 'Enviar código'}
              </Button>
            </form>
          ) : (
            <>
              {emailDevCode && (
                <div className="rounded-xl bg-amber-50 p-3 text-xs text-amber-800 ring-1 ring-amber-200">
                  Modo desenvolvimento — código: <strong className="font-mono break-all">{emailDevCode}</strong>
                </div>
              )}
              <form onSubmit={submitEmailChange} className="space-y-3">
                <p className="text-xs text-zinc-500">Código enviado para <strong>{newEmail}</strong>.</p>
                <Field label="Código recebido">
                  <Input
                    value={emailCode}
                    onChange={(event) => setEmailCode(event.target.value)}
                    placeholder="Cole o código do e-mail"
                    className="font-mono text-xs"
                    required
                  />
                </Field>
                <div className="flex gap-2">
                  <Button type="button" variant="secondary" className="flex-1" onClick={() => void sendEmailCode()} disabled={emailBusy}>
                    Reenviar
                  </Button>
                  <Button type="submit" className="flex-1" disabled={emailBusy}>
                    {emailBusy ? 'Salvando...' : 'Confirmar novo e-mail'}
                  </Button>
                </div>
              </form>
            </>
          )}
        </Card>

        <Card className="space-y-3 lg:col-span-2">
          <SectionTitle icon={Send} title="Envio de e-mail" />
          <p className="text-sm text-zinc-600">
            {mailStatus ? (
              mailStatus.mode === 'real' ? (
                <>Envio real ativo via <strong>{mailStatus.provider}</strong>.</>
              ) : (
                <>Provedor não configurado: em desenvolvimento, os códigos aparecem na tela e no console da API. Em produção, configure o envio antes de publicar.</>
              )
            ) : (
              'Verificando a configuração de e-mail...'
            )}
          </p>
          {mailStatus?.configured && (
            <p className="truncate text-xs text-zinc-500">Remetente: {mailStatus.from}</p>
          )}
          {mailStatus && !mailStatus.keyPresent && (
            <p className="text-xs font-semibold text-amber-700">
              Chave da API não configurada (defina EMAIL_API_KEY no servidor).
            </p>
          )}
          <div className="flex flex-wrap gap-2">
            <Button variant="outline" onClick={() => void sendTest()} disabled={testBusy}>
              <Send className="h-4 w-4" /> {testBusy ? 'Enviando...' : 'Enviar e-mail de teste'}
            </Button>
            <Button variant="ghost" onClick={() => void runDiagnosis()} disabled={diagnosisBusy}>
              <ShieldCheck className="h-4 w-4" /> {diagnosisBusy ? 'Verificando...' : 'Verificar configuração'}
            </Button>
          </div>
          {testFeedback && (
            <p
              className={cn(
                'rounded-xl px-4 py-3 text-sm font-medium ring-1',
                testFeedback.kind === 'success' && 'bg-emerald-50 text-emerald-700 ring-emerald-200',
                testFeedback.kind === 'error' && 'bg-red-50 text-red-700 ring-red-200',
                testFeedback.kind === 'info' && 'bg-sky-50 text-sky-700 ring-sky-200',
              )}
            >
              {testFeedback.text}
            </p>
          )}
          {diagnosis && (
            <div
              className={cn(
                'space-y-1 rounded-xl px-4 py-3 text-sm ring-1',
                diagnosis.senderVerified === true && 'bg-emerald-50 text-emerald-800 ring-emerald-200',
                diagnosis.senderVerified !== true && diagnosis.error && 'bg-amber-50 text-amber-800 ring-amber-200',
                diagnosis.senderVerified !== true && !diagnosis.error && 'bg-sky-50 text-sky-800 ring-sky-200',
              )}
            >
              <p className="font-semibold">
                {diagnosis.senderVerified === true
                  ? 'Remetente verificado — envio pronto.'
                  : diagnosis.error
                    ? 'A configuração de e-mail precisa de atenção.'
                    : 'Não foi possível verificar o remetente automaticamente.'}
              </p>
              {diagnosis.error && <p>{diagnosis.error}</p>}
              {diagnosis.hint && <p>{diagnosis.hint}</p>}
              {diagnosis.domains && diagnosis.domains.length > 0 && (
                <p className="text-xs">
                  Domínios na conta: {diagnosis.domains.map((item) => `${item.name} (${item.status})`).join(', ')}
                </p>
              )}
            </div>
          )}
        </Card>

        <Card className="space-y-4 lg:col-span-2">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-zinc-100 pb-3">
            <div className="flex items-center gap-2">
              <Bell className="h-4 w-4 text-brand-500" />
              <h2 className="text-sm font-bold text-graphite-900">Notificações</h2>
              <span className="rounded-full bg-brand-100 px-2 py-0.5 text-[10px] font-bold text-brand-700">
                {unreadCount} não lidas
              </span>
            </div>
            {unreadCount > 0 && (
              <button
                type="button"
                onClick={() => void markAll()}
                className="flex items-center gap-1 rounded-lg px-2 py-1 text-xs font-semibold text-brand-700 hover:bg-brand-100"
              >
                <CheckCheck className="h-3.5 w-3.5" /> Marcar todas como lidas
              </button>
            )}
          </div>

          {notifications.length === 0 ? (
            <p className="py-6 text-center text-sm text-zinc-500">Nenhuma notificação por enquanto.</p>
          ) : (
            <ul className="max-h-80 divide-y divide-zinc-100 overflow-y-auto pr-1">
              {notifications.map((item) => (
                <li key={item.id}>
                  <button
                    type="button"
                    onClick={() => {
                      if (!item.read) void markRead(item.id)
                      if (item.href) navigate(item.href)
                    }}
                    className={cn(
                      'flex w-full items-start gap-3 rounded-xl px-2 py-3 text-left transition hover:bg-zinc-50',
                      !item.read && 'bg-brand-100/40',
                    )}
                  >
                    <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-zinc-100">
                      {notificationIcon(item.type)}
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="flex items-center gap-2">
                        <span className="truncate text-xs font-bold text-graphite-900">{item.title}</span>
                        {!item.read && <span className="h-2 w-2 shrink-0 rounded-full bg-brand-500" />}
                      </span>
                      <span className="mt-0.5 block text-xs text-zinc-600">{item.body}</span>
                      <span className="mt-1 block text-[10px] text-zinc-400">{formatDateTime(item.createdAt)}</span>
                    </span>
                  </button>
                </li>
              ))}
            </ul>
          )}
        </Card>

        <Card className="space-y-3">
          <SectionTitle icon={Download} title="Instalar no celular" />
          <p className="text-sm text-zinc-600">
            Instale o app na tela inicial para abrir rapidamente. Ele funciona sempre online e salva tudo no servidor.
          </p>
          {installPrompt ? (
            <Button className="w-full" onClick={() => void installApp()}>
              <Download className="h-4 w-4" /> Instalar aplicativo
            </Button>
          ) : (
            <p className="rounded-xl bg-zinc-50 p-3 text-xs leading-relaxed text-zinc-600 ring-1 ring-zinc-200">
              No Chrome: <strong>Adicionar à tela inicial</strong>. No Safari: <strong>Compartilhar → Adicionar à Tela de Início</strong>.
            </p>
          )}
          <p className="flex items-center gap-2 text-xs text-zinc-500">
            <Wifi className="h-3.5 w-3.5 text-emerald-500" /> Sincronização em tempo real com a API
          </p>
        </Card>

        <Card className="space-y-3">
          <SectionTitle icon={ShieldCheck} title="Acesso" />
          <p className="text-sm text-zinc-600">Ao sair, a sessão é encerrada no servidor e você precisa entrar novamente.</p>
          <Button variant="outline" className="w-full" onClick={() => void signOut()} disabled={leaving}>
            <LogOut className="h-4 w-4" /> {leaving ? 'Saindo...' : 'Sair da conta'}
          </Button>
        </Card>
      </div>
    </div>
  )
}
