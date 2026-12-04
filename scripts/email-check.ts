/**
 * Diagnóstico de envio de e-mail.
 *
 *   npm run email:check
 *   npm run email:check -- --to seu@email.com
 *
 * Sem --to apenas valida a configuração e o remetente no provedor.
 * Com --to envia um e-mail de teste de verdade.
 *
 * Variáveis necessárias: EMAIL_PROVIDER, EMAIL_API_KEY e EMAIL_FROM.
 * (o script carrega o arquivo .env, se existir)
 */
import { diagnoseMail, mailConfig, maskEmail, sendMail } from '../server/utils/email'

const args = process.argv.slice(2)

function argValue(name: string): string | undefined {
  const index = args.indexOf(name)
  if (index < 0) return undefined
  return args[index + 1]?.trim() || undefined
}

const to = argValue('--to')

const config = mailConfig()
console.log('Configuração de e-mail')
console.log('  provedor :', config.provider)
console.log('  remetente:', config.from)
console.log('  chave    :', config.keyPresent ? 'presente' : 'AUSENTE')
console.log('  endpoint :', config.endpoint || '(não definido)')
console.log('  status   :', config.configured ? 'configurado' : 'NÃO configurado')
console.log('')

const diagnosis = await diagnoseMail()
console.log('Diagnóstico do provedor')
console.log(
  '  remetente verificado:',
  diagnosis.senderVerified === null ? 'não verificado' : diagnosis.senderVerified ? 'SIM' : 'NÃO',
)
if (diagnosis.error) console.log('  erro :', diagnosis.error)
if (diagnosis.hint) console.log('  dica :', diagnosis.hint)
if (diagnosis.domains?.length) {
  console.log('  domínios:', diagnosis.domains.map((item) => `${item.name} (${item.status})`).join(', '))
}

if (!to) {
  console.log('')
  console.log('Para enviar um teste real: npm run email:check -- --to seu@email.com')
  process.exitCode = diagnosis.configured && !diagnosis.error ? 0 : 1
} else {
  console.log('')
  console.log(`Enviando e-mail de teste para ${maskEmail(to)}...`)
  const result = await sendMail({
    to,
    subject: 'Teste de e-mail — TCC Chapeação',
    text: 'Se você recebeu esta mensagem, o envio de e-mail da TCC Chapeação está funcionando.',
  })
  if (result.delivered) {
    console.log('Resultado: e-mail ENVIADO com sucesso.')
  } else {
    console.log(`Resultado: FALHOU — ${result.error ?? result.hint ?? 'erro desconhecido'}`)
    if (result.hint) console.log('Dica:', result.hint)
  }
  process.exitCode = result.delivered ? 0 : 1
}
