import { useState, type FormEvent } from 'react'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { Navigate, useLocation, useNavigate } from 'react-router-dom'
import { ArrowRight, Eye, EyeOff, KeyRound, LockKeyhole, Mail, UserRound } from 'lucide-react'
import { loginSchema, type LoginInput } from '../../shared/schemas'
import { AuthLayout } from '../components/layout/AuthLayout'
import { Button, Field, Input, Modal } from '../components/ui'
import { useAuthStore } from '../store/authStore'

interface FlashState {
  message?: string
}

export function LoginPage() {
  const navigate = useNavigate()
  const location = useLocation()
  const user = useAuthStore((state) => state.user)
  const login = useAuthStore((state) => state.login)
  const forgotPassword = useAuthStore((state) => state.forgotPassword)
  const error = useAuthStore((state) => state.error)
  const clearError = useAuthStore((state) => state.clearError)
  const [showPassword, setShowPassword] = useState(false)
  const [showDemo, setShowDemo] = useState(false)
  const [forgotOpen, setForgotOpen] = useState(false)
  const [forgotEmail, setForgotEmail] = useState('')
  const [forgotSending, setForgotSending] = useState(false)
  const [forgotResult, setForgotResult] = useState<{ message: string; devCode?: string } | null>(null)
  const [forgotError, setForgotError] = useState<string | null>(null)

  const flash = (location.state as FlashState | null)?.message

  const {
    register,
    handleSubmit,
    setValue,
    formState: { errors },
  } = useForm<LoginInput>({
    resolver: zodResolver(loginSchema),
    defaultValues: { email: '', password: '' },
  })

  if (user) return <Navigate to="/app" replace />

  const onSubmit = handleSubmit(async (data) => {
    try {
      await login(data.email, data.password)
      navigate('/app', { replace: true })
    } catch {
      /* erro exibido pelo store */
    }
  })

  async function submitForgot(event: FormEvent) {
    event.preventDefault()
    setForgotSending(true)
    setForgotError(null)
    try {
      const result = await forgotPassword(forgotEmail)
      setForgotResult(result)
    } catch (err) {
      setForgotError(err instanceof Error ? err.message : 'Não foi possível enviar as instruções.')
    } finally {
      setForgotSending(false)
    }
  }

  return (
    <AuthLayout>
      <div className="w-full max-w-md">
        <div className="mb-8">
          <h1 className="text-3xl font-extrabold tracking-tight text-graphite-900 dark:text-white">Bem-vindo!</h1>
          <p className="mt-2 text-sm text-zinc-600 dark:text-zinc-400">Acesse sua conta para continuar</p>
        </div>

        {flash && (
          <p className="mb-5 rounded-xl bg-emerald-50 px-4 py-3 text-sm font-medium text-emerald-700 ring-1 ring-emerald-200 dark:bg-emerald-500/10 dark:text-emerald-300 dark:ring-emerald-500/20">
            {flash}
          </p>
        )}

        <form onSubmit={onSubmit} className="space-y-5" noValidate>
          <Field label="E-mail ou usuário" tone="dark" error={errors.email?.message}>
            <div className="relative">
              <Mail className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-zinc-500" />
              <Input
                {...register('email')}
                tone="light"
                placeholder="seu@email.com"
                autoComplete="username"
                className="pl-10"
              />
            </div>
          </Field>

          <Field label="Senha" tone="dark" error={errors.password?.message}>
            <div className="relative">
              <LockKeyhole className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-zinc-500" />
              <Input
                {...register('password')}
                tone="light"
                type={showPassword ? 'text' : 'password'}
                placeholder="••••••••"
                autoComplete="current-password"
                className="px-10"
              />
              <button
                type="button"
                onClick={() => setShowPassword((value) => !value)}
                className="absolute right-3 top-1/2 -translate-y-1/2 rounded-lg p-1 text-zinc-500 transition hover:text-graphite-900 dark:hover:text-white"
                aria-label={showPassword ? 'Ocultar senha' : 'Mostrar senha'}
              >
                {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
              </button>
            </div>
          </Field>

          <div className="text-right">
            <button
              type="button"
              onClick={() => {
                clearError()
                setForgotResult(null)
                setForgotEmail('')
                setForgotError(null)
                setForgotOpen(true)
              }}
              className="text-xs font-medium text-brand-600 hover:text-brand-500 dark:text-brand-400 dark:hover:text-brand-500"
            >
              Esqueceu sua senha?
            </button>
          </div>

          {error && (
            <p className="rounded-xl bg-red-50 px-4 py-3 text-sm font-medium text-red-700 ring-1 ring-red-200 dark:bg-red-500/10 dark:text-red-300 dark:ring-red-500/20">{error}</p>
          )}

          <Button type="submit" className="w-full">
            Entrar
            <ArrowRight className="h-4 w-4" />
          </Button>
        </form>

        <div className="mt-8 rounded-2xl bg-white p-4 text-sm shadow-sm ring-1 ring-zinc-200 dark:bg-white/5 dark:shadow-none dark:ring-white/10">
          <button
            type="button"
            onClick={() => setShowDemo((value) => !value)}
            className="flex w-full items-center gap-2 font-semibold text-brand-600 hover:text-brand-500 dark:text-brand-400 dark:hover:text-brand-500"
          >
            <UserRound className="h-4 w-4" />
            {showDemo ? 'Ocultar' : 'Ver'} credenciais de demonstração
          </button>
          {showDemo && (
            <div className="mt-3 space-y-1 text-zinc-600 dark:text-zinc-400">
              <p><span className="font-medium text-zinc-800 dark:text-zinc-300">Usuário:</span> admin@chapeacao.com</p>
              <p><span className="font-medium text-zinc-800 dark:text-zinc-300">Senha:</span> 123456</p>
              <button
                type="button"
                className="mt-3 text-xs font-semibold text-brand-600 hover:text-brand-500 dark:text-brand-400 dark:hover:text-brand-500"
                onClick={() => {
                  setValue('email', 'admin@chapeacao.com')
                  setValue('password', '123456')
                  setShowDemo(false)
                }}
              >
                Preencher automaticamente
              </button>
            </div>
          )}
        </div>
      </div>

      <Modal open={forgotOpen} onClose={() => setForgotOpen(false)} title="Redefinir senha">
        {forgotResult ? (
          <div className="space-y-4">
            <p className="rounded-xl bg-emerald-50 px-4 py-3 text-sm font-medium text-emerald-700">
              {forgotResult.message}
            </p>
            {forgotResult.devCode ? (
              <>
                <div className="rounded-xl bg-amber-50 p-4 ring-1 ring-amber-200">
                  <p className="text-xs font-semibold uppercase tracking-wider text-amber-700">Modo desenvolvimento</p>
                  <p className="mt-1 text-xs text-amber-800">Código gerado: <strong className="font-mono break-all">{forgotResult.devCode}</strong></p>
                </div>
                <Button
                  className="w-full"
                  onClick={() => {
                    setForgotOpen(false)
                    navigate(`/redefinir-senha?token=${encodeURIComponent(forgotResult.devCode!)}`)
                  }}
                >
                  <KeyRound className="h-4 w-4" /> Definir nova senha
                </Button>
              </>
            ) : (
              <p className="text-sm text-zinc-600">
                Abra o link enviado para o seu e-mail. Ele expira em 30 minutos.
              </p>
            )}
            <Button variant="secondary" className="w-full" onClick={() => setForgotOpen(false)}>
              Fechar
            </Button>
          </div>
        ) : (
          <form onSubmit={submitForgot} className="space-y-4">
            <p className="text-sm text-zinc-600">
              Informe o e-mail da sua conta. Enviaremos um código e um link para criar uma nova senha.
            </p>
            <Field label="E-mail" error={forgotError ?? undefined}>
              <Input
                type="email"
                value={forgotEmail}
                onChange={(event) => setForgotEmail(event.target.value)}
                placeholder="seu@email.com"
                autoComplete="email"
                required
              />
            </Field>
            <Button type="submit" className="w-full" disabled={forgotSending}>
              {forgotSending ? 'Enviando...' : 'Enviar código'}
            </Button>
          </form>
        )}
      </Modal>
    </AuthLayout>
  )
}
