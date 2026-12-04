import { app } from './app'
import { migrate } from './db/migrate'
import { ensureAccounts } from './db/reset'
import { seedIfEmpty } from './db/seed'
import { diagnoseMail, mailConfig } from './utils/email'

migrate()
seedIfEmpty()

const createdAccounts = ensureAccounts()
if (createdAccounts.length > 0) {
  console.log(`[CONTAS] Criadas: ${createdAccounts.join(', ')}`)
}

/** Diagnóstico de e-mail no start: valida chave e remetente sem bloquear o servidor. */
async function checkMailSetup(): Promise<void> {
  const mail = mailConfig()

  if (!mail.configured) {
    console.error(
      '[EMAIL] Envio não configurado. Recuperação/troca de senha e troca de e-mail NÃO funcionarão. ' +
        'Defina EMAIL_PROVIDER=resend, EMAIL_API_KEY e EMAIL_FROM nas variáveis do servidor.',
    )
    return
  }

  console.log(`[EMAIL] Provedor ${mail.provider} configurado. Remetente: ${mail.from}`)

  const diagnosis = await diagnoseMail()
  if (diagnosis.error) console.error(`[EMAIL] Diagnóstico: ${diagnosis.error}`)
  if (diagnosis.hint) console.warn(`[EMAIL] ${diagnosis.hint}`)
  if (diagnosis.senderVerified) console.log('[EMAIL] Remetente verificado: envio pronto.')
}

const port = Number(process.env.PORT || 3001)
app.listen(port, () => {
  console.log(`API Chapeação rodando em http://localhost:${port}`)

  if (process.env.NODE_ENV === 'production') {
    void checkMailSetup()
    if (!process.env.PUBLIC_APP_URL?.trim()) {
      console.warn('[EMAIL] PUBLIC_APP_URL não configurada; o link de redefinição usará a origem da requisição.')
    }
  } else {
    console.log('Login demo: admin@chapeacao.com / 123456')
    // Em desenvolvimento também ajuda ver o estado real quando há chave local.
    if (mailConfig().configured) void checkMailSetup()
  }
})
