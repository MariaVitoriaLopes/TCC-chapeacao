import { app } from './app'
import { migrate } from './db/migrate'
import { ensureAccounts } from './db/reset'
import { seedIfEmpty } from './db/seed'
import { mailConfig } from './utils/email'

migrate()
seedIfEmpty()

const createdAccounts = ensureAccounts()
if (createdAccounts.length > 0) {
  console.log(`[CONTAS] Criadas: ${createdAccounts.join(', ')}`)
}

const port = Number(process.env.PORT || 3001)
app.listen(port, () => {
  console.log(`API Chapeação rodando em http://localhost:${port}`)

  if (process.env.NODE_ENV === 'production') {
    const mail = mailConfig()
    if (mail.configured) {
      console.log(`[EMAIL] Envio real ativo via ${mail.provider}.`)
    } else {
      console.error(
        '[EMAIL] Provedor não configurado em produção. Recuperação/troca de senha e troca de e-mail NÃO funcionarão. Configure EMAIL_API_URL, EMAIL_API_KEY e EMAIL_FROM.',
      )
    }
    if (!process.env.PUBLIC_APP_URL?.trim()) {
      console.warn('[EMAIL] PUBLIC_APP_URL não configurada; o link de redefinição usará a origem da requisição.')
    }
  } else {
    console.log('Login demo: admin@chapeacao.com / 123456')
  }
})
