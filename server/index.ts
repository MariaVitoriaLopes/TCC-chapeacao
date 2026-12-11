import fs from 'node:fs'
import path from 'node:path'
import { createHash } from 'node:crypto'
import { app } from './app'
import { migrate } from './db/migrate'
import { clearOperationalData, ensureAccounts } from './db/reset'
import { seedIfEmpty } from './db/seed'
import { diagnoseMail, mailConfig } from './utils/email'

/**
 * Limpeza única dos dados operacionais via variável de ambiente.
 * Útil em produção quando não há acesso ao console: defina
 * CLEAR_DATA_ONCE=<qualquer-texto> e faça um deploy. O marcador no volume
 * impede que a limpeza se repita em reinícios com a mesma variável.
 * Usuários e senhas NUNCA são apagados.
 */
function clearDataOnce(): void {
  const token = process.env.CLEAR_DATA_ONCE?.trim()
  if (!token) return

  const marker = path.resolve(
    process.cwd(),
    'data',
    `.data-cleared-${createHash('sha256').update(token).digest('hex').slice(0, 12)}`,
  )
  if (fs.existsSync(marker)) {
    console.log('[DADOS] Limpeza já aplicada para este token; nada a fazer.')
    return
  }

  clearOperationalData()
  fs.writeFileSync(marker, new Date().toISOString())
  console.warn(
    '[DADOS] Dados operacionais apagados. Usuários e senhas foram mantidos. ' +
      'Remova CLEAR_DATA_ONCE das variáveis do servidor.',
  )
}

migrate()
clearDataOnce()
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
    // Em desenvolvimento também ajuda ver o estado real quando há chave local.
    if (mailConfig().configured) void checkMailSetup()
  }
})
