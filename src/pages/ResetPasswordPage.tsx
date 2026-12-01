import { useEffect, useState, type FormEvent } from 'react'
import { useNavigate, useSearchParams } from 'react-router-dom'
import { ArrowLeft, ArrowRight, CheckCircle2, KeyRound, LockKeyhole, Mail } from 'lucide-react'
import { AuthLayout } from '../components/layout/AuthLayout'
import { Button, Field, Input } from '../components/ui'
import { api } from '../lib/api'
import { useAuthStore } from '../store/authStore'

export function ResetPasswordPage() {
  const navigate = useNavigate()
  const [params] = useSearchParams()
  const queryToken = params.get('token') ?? ''
  const forgotPassword = useAuthStore((state) => state.forgotPassword)
  const resetPassword = useAuthStore((state) => state.resetPassword)

  const [token, setToken] = useState(queryToken)
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [confirm, setConfirm] = useState('')
  const [account, setAccount] = useState<{ name?: string; email?: string } | null>(null)
  const [requestSent, setRequestSent] = useState(false)
  const [devCode, setDevCode] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)

  useEffect(() => {
    setToken(queryToken)
  }, [queryToken])

  useEffect(() => {
    if (!queryToken) return
    let active = true
    void api<{ email: string; name: string }>('/auth/verify-reset-token', {
      method: 'POST',
      body: JSON.stringify({ token: queryToken }),
    })
      .then((data) => {
        if (active) setAccount({ email: data.email, name: data.name })
      })
      .catch(() => {
        if (active) setError('Este código expirou. Solicite um novo abaixo.')
      })
    return () => {
      active = false
    }
  }, [queryToken])

  async function requestCode(event: FormEvent) {
    event.preventDefault()
    setBusy(true)
    setError(null)
    try {
      const result = await forgotPassword(email)
      setRequestSent(true)
      if (result.devCode) setDevCode(result.devCode)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Não foi possível enviar o código.')
    } finally {
      setBusy(false)
    }
  }

  async function submitNewPassword(event: FormEvent) {
    event.preventDefault()
    if (password !== confirm) {
      setError('As senhas não coincidem.')
      return
    }
    if (password.length < 6) {
      setError('A nova senha precisa ter ao menos 6 caracteres.')
      return
    }
    setBusy(true)
    setError(null)
    try {
      const result = await resetPassword(token.trim(), password)
      navigate('/login', {
        replace: true,
        state: { message: [result.message, result.warning].filter(Boolean).join(' ') },
      })
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Não foi possível redefinir a senha.')
    } finally {
      setBusy(false)
    }
  }

  return (
    <AuthLayout>
      <div className="w-full max-w-md">
        <div className="mb-7">
          <span className="flex h-11 w-11 items-center justify-center rounded-2xl bg-brand-500/15 ring-1 ring-brand-500/30">
            <KeyRound className="h-5 w-5 text-brand-600 dark:text-brand-400" />
          </span>
          <h1 className="mt-4 text-3xl font-extrabold tracking-tight text-graphite-900 dark:text-white">Nova senha</h1>
          <p className="mt-2 text-sm text-zinc-600 dark:text-zinc-400">
            {queryToken
              ? account?.email
                ? `Código válido para ${account.email}. Crie uma nova senha abaixo.`
                : 'Confira o código recebido por e-mail e crie uma nova senha.'
              : 'Solicite um código por e-mail para redefinir sua senha.'}
          </p>
        </div>

        {error && (
          <p className="mb-5 rounded-xl bg-red-50 px-4 py-3 text-sm font-medium text-red-700 ring-1 ring-red-200 dark:bg-red-500/10 dark:text-red-300 dark:ring-red-500/20">{error}</p>
        )}

        {!queryToken && !requestSent && (
          <form onSubmit={requestCode} className="space-y-5">
            <Field label="E-mail da conta" tone="dark" error={undefined}>
              <div className="relative">
                <Mail className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-zinc-500" />
                <Input
                  type="email"
                  value={email}
                  onChange={(event) => setEmail(event.target.value)}
                  placeholder="seu@email.com"
                  autoComplete="email"
                  className="pl-10"
                  required
                />
              </div>
            </Field>
            <Button type="submit" className="w-full" disabled={busy}>
              {busy ? 'Enviando...' : 'Enviar código'} <ArrowRight className="h-4 w-4" />
            </Button>
          </form>
        )}

        {!queryToken && requestSent && (
          <div className="space-y-4">
            <p className="rounded-xl bg-emerald-50 px-4 py-3 text-sm font-medium text-emerald-700 ring-1 ring-emerald-200 dark:bg-emerald-500/10 dark:text-emerald-300 dark:ring-emerald-500/20">
              Se o e-mail estiver cadastrado, as instruções foram enviadas.
            </p>
            {devCode && (
              <div className="rounded-xl bg-amber-50 p-4 ring-1 ring-amber-200 dark:bg-amber-500/10 dark:ring-amber-500/20">
                <p className="text-xs font-semibold uppercase tracking-wider text-amber-700 dark:text-amber-300">Modo desenvolvimento</p>
                <p className="mt-1 text-xs text-amber-800 dark:text-amber-200">
                  Código: <strong className="font-mono break-all">{devCode}</strong>
                </p>
                <button
                  type="button"
                  onClick={() => setToken(devCode)}
                  className="mt-2 text-xs font-semibold text-brand-600 hover:text-brand-500 dark:text-brand-400"
                >
                  Usar este código
                </button>
              </div>
            )}
            <Button className="w-full" onClick={() => setToken(devCode)} disabled={!devCode}>
              Continuar com o código
            </Button>
          </div>
        )}

        {(queryToken || token) && (
          <form onSubmit={submitNewPassword} className="space-y-5">
            <Field label="Código recebido" tone="dark">
              <div className="relative">
                <KeyRound className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-zinc-500" />
                <Input
                  value={token}
                  onChange={(event) => setToken(event.target.value)}
                  placeholder="Cole o código do e-mail"
                  className="pl-10 font-mono text-xs"
                  autoComplete="one-time-code"
                  required
                />
              </div>
            </Field>
            <Field label="Nova senha" tone="dark">
              <div className="relative">
                <LockKeyhole className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-zinc-500" />
                <Input
                  type="password"
                  value={password}
                  onChange={(event) => setPassword(event.target.value)}
                  placeholder="Mínimo 6 caracteres"
                  className="px-10"
                  autoComplete="new-password"
                  required
                />
              </div>
            </Field>
            <Field label="Confirmar nova senha" tone="dark">
              <div className="relative">
                <LockKeyhole className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-zinc-500" />
                <Input
                  type="password"
                  value={confirm}
                  onChange={(event) => setConfirm(event.target.value)}
                  placeholder="Repita a nova senha"
                  className="px-10"
                  autoComplete="new-password"
                  required
                />
              </div>
            </Field>
            <Button type="submit" className="w-full" disabled={busy}>
              {busy ? 'Salvando...' : <><CheckCircle2 className="h-4 w-4" /> Salvar nova senha</>}
            </Button>
          </form>
        )}

        <button
          type="button"
          onClick={() => navigate('/login')}
          className="mt-7 flex items-center gap-2 text-xs font-semibold text-zinc-600 transition hover:text-graphite-900 dark:text-zinc-400 dark:hover:text-white"
        >
          <ArrowLeft className="h-4 w-4" /> Voltar para o login
        </button>
      </div>
    </AuthLayout>
  )
}
