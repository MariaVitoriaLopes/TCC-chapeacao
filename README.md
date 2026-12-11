# Checklist interno de chapecação

Web app responsivo (React + Vite + Tailwind CSS) com API Node/Express e SQLite para controle interno de clientes, veículos e checklists de chapecação.

## Funcionalidades

- **Login** com e-mail/usuário e senha (JWT em cookie httpOnly, senha com bcrypt).
- **Início / Clientes**: saudação, botão `+ Novo Checklist / Cliente`, busca unificada (nome, contato, placa ou veículo), alternância entre Clientes e Veículos, lista com status e **ordenação** (recentes, antigos, A-Z, Z-A, placa e status). O card do cliente **expande** e lista todos os veículos vinculados, com acesso ao detalhe e ao checklist de cada um. Clientes sem veículo continuam podendo abrir ou criar seu rascunho.
- **Painel (Dashboard)**: visão geral com métricas, contadores por status (clicáveis), veículos na oficina, veículos já finalizados, últimos atendimentos e rascunhos sem veículo.
- **Veículos**: busca por placa, modelo ou cliente, filtros por status, **ordenação** combinada com os filtros e tela de detalhes com `Editar` e `Continuar Checklist`.
- **Checklist em 3 etapas** com salvamento parcial:
  1. Recebimento — nome do cliente, contato, observação/reclamação.
  2. Informações do veículo — placa, marca, modelo, km, nível de combustível.
  3. Finalização — fotos dos 4 cantos (tirar com a câmera ou anexar da galeria), fotos extras recolhíveis e assinatura do cliente e do responsável. A assinatura do cliente já vem com o nome informado na etapa 1.
- Status: `Desmontagem`, `Chapeação`, `Preparação`, `Pintura`, `Mecânica`, `Montagem`, `Lavagem`, `Em espera`, `Finalizado` — selecionáveis a qualquer momento no checklist e usados nos filtros/contadores. `Finalizado` marca o serviço concluído e preenche a data de conclusão.
- **Salvamento real**: `Próximo`, `Voltar`, `Salvar`, `Salvar e sair`, clique nas etapas e autosave gravam no banco via API. É possível saltar entre as 3 etapas e continuar depois, mesmo com só nome/telefone/observação e sem veículo cadastrado; ao reabrir, o rascunho volta exatamente como foi deixado.
- **Máscaras e placeholders**: telefone `(49) 99999-0000`, placa Mercosul/antiga e KM com separador de milhar, todos com exemplos claros.
- **Notificações reais** no sino do cabeçalho: eventos de checklist, nova senha e seed; marcação individual/total como lida e feedback visual.
- **Redefinição de senha por e-mail**: `Esqueceu sua senha?` envia código/link válido por 30 minutos; em Configurações há troca de senha por e-mail.
- **Alteração de e-mail verificada**: o código é enviado para o novo endereço e a troca só é aplicada após confirmação (token válido por 30 minutos).
- **Envio de e-mail diagnosticável**: Configurações mostra se há provedor configurado (`real` ou `dev`) e tem botão **Enviar e-mail de teste**. Em desenvolvimento, sem `EMAIL_API_URL`, os códigos aparecem na tela e no console da API. Em produção, o código nunca é exposto nem gravado nos logs: se o envio falhar, a troca é recusada com a mensagem do servidor. Depois de redefinir/trocar a senha ou confirmar um novo e-mail, o app também envia avisos de confirmação para os endereços envolvidos; se o aviso falhar, a alteração é mantida e o app mostra um alerta.
- **Configurações**: conta, troca de senha, alteração de e-mail, envio de e-mail, notificações, PWA/instalação e logout, organizadas em seções.

A interface foi ajustada para o layout de referência: fundo grafite, cards claros, destaques em laranja `#F06000`, logo TCC Chapeação, banner/miniaturas de carro em SVG inspiradas na referência, stepper de 3 etapas e navegação com Início, Painel, Veículos, Checklist e Configurações. O layout é mobile-first e se expande em colunas no desktop. O **modo claro/escuro** pode ser alternado pelo botão do cabeçalho ou em Configurações → Aparência; a preferência fica salva no dispositivo (`localStorage`). Os cards continuam claros nos dois temas e os heros escuros são mantidos como acento visual.

## Como rodar

Requisitos: Node.js 22+ e npm.

```bash
npm install
npm run dev
```

- Frontend: http://localhost:5173
- API: http://localhost:3001 (`/api/health` para conferir)
- A conta de administrador é criada automaticamente no primeiro start, quando o banco está vazio (credenciais definidas em `server/db/seed.ts`).

O banco SQLite é criado automaticamente em `data/chapeacao.db`. Na primeira execução ele cria apenas a conta de administrador — nenhum cliente, veículo ou checklist de exemplo é inserido.

## Scripts

| Comando | Descrição |
| --- | --- |
| `npm run dev` | API + frontend em modo desenvolvimento |
| `npm run dev:api` | Somente API (watch) |
| `npm run dev:web` | Somente frontend |
| `npm run build` | Checagem TypeScript + build de produção em `dist/` |
| `npm start` | Sobe a API e serve `dist/` (após o build) |
| `npm run seed` | Aplica migrações e cria só o administrador se o banco estiver vazio |
| `npm run db:clean` | Apaga clientes, veículos, checklists, fotos, assinaturas, notificações e códigos de recuperação, mantendo todas as contas |
| `npm run db:reset` | Limpa os dados operacionais e restaura as contas oficiais com a senha padrão (`Chapeacao123@`) |
| `npm run db:accounts` | Cria/atualiza somente as contas oficiais, sem apagar dados |

## Estrutura

```txt
shared/   tipos e schemas zod compartilhados entre API e frontend
server/   API Express, SQLite, autenticação e módulos (auth, clients, vehicles, checklists)
src/      interface React (app, components, pages, store, lib, styles)
data/     banco SQLite gerado em runtime (ignorado pelo git)
```

## Endpoints principais

- `POST /api/auth/login` · `POST /api/auth/logout` · `GET /api/auth/me`
- `POST /api/auth/forgot-password` · `POST /api/auth/verify-reset-token` · `POST /api/auth/reset-password`
- `POST /api/auth/request-password-change` · `POST /api/auth/confirm-password-change`
- `POST /api/auth/request-email-change` · `POST /api/auth/verify-email-change-token` · `POST /api/auth/confirm-email-change`
- `GET /api/auth/mail-status` · `POST /api/auth/test-email`
- `GET/POST /api/clients` · `GET /api/clients/:id` · `PUT /api/clients/:id`
- `GET/POST /api/vehicles` · `GET/PUT /api/vehicles/:id`
- `GET/POST /api/checklists` · `GET/PATCH /api/checklists/:id`
- `POST /api/checklists/:id/photos` · `DELETE /api/checklists/:id/photos/:photoId`
- `POST /api/checklists/:id/signatures`
- `GET /api/notifications` · `POST /api/notifications/:id/read` · `POST /api/notifications/read-all`

## PWA (aplicativo no celular)

O app é uma PWA instalável: abra a URL publicada no celular e use **Adicionar à tela inicial** (Chrome) ou **Compartilhar → Adicionar à Tela de Início** (Safari). O manifesto, os ícones e o service worker estão em `public/`. A sincronização é sempre online — os dados são gravados diretamente na API remota.

Para regenerar os ícones: `npm run icons`.

## Deploy remoto

O `Dockerfile` gera o front (`dist/`) e roda a API na mesma imagem, servindo tudo em uma única porta. O banco fica em `/app/data/chapeacao.db`, então monte um volume persistente nesse caminho.

**Render** (use o `render.yaml` como blueprint): crie um *Web Service* a partir do repositório; o disco `chapeacao-data` é montado em `/app/data`. Gere o `JWT_SECRET` no painel e informe `EMAIL_API_KEY` (chave da Resend) e `PUBLIC_APP_URL` (domínio do app) para que os códigos cheguem por e-mail.

**Railway** (use o `railway.json`): `New Project → Deploy from repo`, depois adicione um volume montado em `/app/data` e defina `JWT_SECRET`, `EMAIL_PROVIDER`, `EMAIL_API_URL`, `EMAIL_API_KEY`, `EMAIL_FROM` e `PUBLIC_APP_URL` nas variáveis de ambiente.

A saúde do serviço pode ser conferida em `GET /api/health`.

### Variáveis de ambiente

| Variável | Default | Descrição |
| --- | --- | --- |
| `PORT` | `3001` | Porta da API/servidor estático |
| `JWT_SECRET` | valor de dev | **Obrigatório e forte em produção** (o servidor não inicia sem ele) |
| `NODE_ENV` | — | Em produção, falha de envio real não devolve código ao cliente |
| `COOKIE_SECURE` | `auto` | Em produção/HTTPS o cookie de sessão é `Secure` automaticamente. `COOKIE_SECURE=false` desativa (para testar em HTTP local); `true` força. Também aceita o apelido `COOKIE_SEGURO`. |
| `EMAIL_PROVIDER` | auto | `resend`, `sendgrid` ou `custom` (detectado pela URL se omitido) |
| `EMAIL_API_URL` | derivado | Endpoint HTTP do provedor. Com Resend, informe `https://api.resend.com` (o `/emails` é adicionado automaticamente). Se omitida e `EMAIL_PROVIDER` for `resend`/`sendgrid`, usa o endpoint oficial |
| `EMAIL_API_KEY` | — | Chave enviada como `Authorization: Bearer ...` (ou no cabeçalho definido abaixo). Também aceita `RESEND_API_KEY` e `SENDGRID_API_KEY` |
| `EMAIL_API_KEY_HEADER` | `Authorization` | Nome do cabeçalho da chave em provedores customizados |
| `EMAIL_API_HEADERS` | — | JSON com cabeçalhos extras, ex.: `{"X-Client":"tcc-chapeacao"}` |
| `EMAIL_FROM` | teste/`nao-responder@chapeacao.com` | Remetente. Com Resend e sem essa variável, usa `onboarding@resend.dev` (só entrega no e-mail dono da conta). Com domínio verificado, use `TCC Chapeação <nao-responder@seudominio.com>`; no SendGrid o nome e o e-mail são separados automaticamente |
| `EMAIL_TIMEOUT_MS` | `15000` | Tempo máximo de espera do provedor por envio |
| `PUBLIC_APP_URL` | — | URL pública usada no link de redefinição; se vazia, usa a origem da requisição |

Em desenvolvimento, sem `EMAIL_API_URL`, nenhum e-mail é enviado: os códigos são exibidos na tela e no console da API. **Em produção, configure o envio obrigatoriamente** — sem provedor, recuperação/troca de senha e troca de e-mail retornam erro em vez de expor códigos, e nenhum código é gravado nos logs. Para validar, use **Configurações → Envio de e-mail → Enviar e-mail de teste** ou **Verificar configuração**. Se o envio falhar, a resposta informa o erro retornado pelo provedor (ex.: `HTTP 401 ...`) e o que fazer.

### Envio de e-mail funcionando (passo a passo — Resend)

A Railway bloqueia SMTP nos planos Hobby/Free, por isso o projeto usa a **API HTTPS da Resend** (recomendada pela própria Railway). Plano gratuito: 3.000 e-mails/mês e 100/dia, suficiente para o app.

#### 1. Conta e domínio

1. Crie a conta em <https://resend.com>.
2. Em **Domains → Add Domain**, cadastre um domínio que você possua (ex.: `chapeacao.com.br`).
3. Copie os registros DNS exibidos (TXT de SPF, TXT de DKIM e, se pedido, MX) e cadastre no painel onde o domínio foi registrado — Registro.br, Cloudflare, GoDaddy, Hostinger etc.
4. Volte em **Domains** e aguarde o status **Verified** (de minutos até algumas horas, conforme o DNS).

> **Sem domínio?** Dá para testar agora usando o remetente de teste da Resend:
> `EMAIL_FROM=TCC Chapeação <onboarding@resend.dev>`.
> Nesse modo a Resend **só entrega no e-mail dono da conta Resend** — não serve para os outros usuários. Para enviar a qualquer pessoa é preciso verificar um domínio.

> **Alternativa sem domínio:** o código também suporta SendGrid (`EMAIL_PROVIDER=sendgrid`), que permite **Single Sender Verification**: verifique um endereço (ex.: seu Gmail) por link e envie para qualquer destinatário. Troque o provedor e a chave nas variáveis; o restante do app não muda.

#### 2. Chave de API

1. Em **API Keys → Create API Key**, nome `tcc-chapecao`, permissão **Sending access**.
2. Copie a chave (`re_...`). Ela é exibida uma única vez.

> Com **Sending access** o envio funciona normalmente. O botão **Verificar configuração** precisa consultar a lista de domínios: se mostrar "não foi possível verificar automaticamente", crie uma chave com **Full access** para o diagnóstico completo. O **Enviar e-mail de teste** é o teste definitivo.

#### 3. Variáveis no Railway

Em **Railway → seu serviço → Variables**:

```env
EMAIL_PROVIDER=resend
EMAIL_API_URL=https://api.resend.com
EMAIL_API_KEY=re_sua_chave
EMAIL_FROM=TCC Chapeação <nao-responder@seudominio-verificado.com>
PUBLIC_APP_URL=https://tcc-chapeacao-production-704b9af2.up.railway.app
```

O `EMAIL_FROM` **precisa** usar o domínio verificado (o que vem depois do `@`). `PUBLIC_APP_URL` é usado no link de redefinição de senha.

Depois de salvar, o Railway reinicia o serviço. No log de deploy você deve ver:

```
[EMAIL] Provedor resend configurado. Remetente: TCC Chapeação <nao-responder@seudominio-verificado.com>
[EMAIL] Remetente verificado: envio pronto.
```

#### 4. Testar de verdade

- No app: **Configurações → Envio de e-mail → Enviar e-mail de teste** (envia para o seu próprio e-mail).
- Ou no terminal, com as variáveis carregadas:

```bash
npm run email:check                       # valida chave e remetente
npm run email:check -- --to voce@email.com  # envia um teste real
```

O botão **Verificar configuração** consulta a Resend e mostra o status do domínio e o que corrigir.

#### Erros comuns

| Mensagem | Causa | Correção |
| --- | --- | --- |
| `HTTP 401` / `API key is invalid` | Chave errada, revogada ou sem permissão | Gere outra em **API Keys** com **Sending access** e atualize `EMAIL_API_KEY` |
| `domain is not verified` | `EMAIL_FROM` usa domínio não verificado | Conclua o DNS em **Domains** ou use o remetente de teste |
| `You can only send testing emails to your own email address` | Remetente `onboarding@resend.dev` | Verifique um domínio e troque `EMAIL_FROM` |
| `403` / `validation_error` no remetente | Formato ou domínio recusado | Use `TCC Chapeação <email@dominio-verificado.com>` |
| Nenhum log de `[EMAIL]` | Variáveis não aplicadas | Salve as variáveis e faça **Redeploy** |

#### Variáveis no Railway

Em **Railway → seu serviço → Variables**, use exatamente estes nomes:

```env
NODE_ENV=production
JWT_SECRET=uma-chave-longa-e-aleatoria
PUBLIC_APP_URL=https://seu-app.up.railway.app
EMAIL_PROVIDER=resend
EMAIL_API_URL=https://api.resend.com
EMAIL_API_KEY=re_sua_chave_da_resend
EMAIL_FROM=TCC Chapeação <nao-responder@seudominio-verificado.com>
# opcionais
EMAIL_TIMEOUT_MS=15000
COOKIE_SECURE=true
```

- `EMAIL_API_KEY` é a chave do Resend (`re_...`), enviada como `Authorization: Bearer ...`. O código também aceita o nome `RESEND_API_KEY` (ou `SENDGRID_API_KEY`).
- `EMAIL_API_URL` é a base `https://api.resend.com`; o servidor acrescenta `/emails`. Se você omitir a URL e definir `EMAIL_PROVIDER=resend`, o endpoint oficial é usado automaticamente.
- `EMAIL_FROM` precisa usar um domínio verificado na Resend.
- `PORT` é definido pela Railway; não precisa configurar.

## Limpar os dados operacionais

Para zerar clientes, veículos, checklists, fotos, assinaturas, notificações e códigos de recuperação **sem apagar as contas**:

```bash
npm run db:clean
```

Para também restaurar as contas oficiais (`admin@chapeacao.com`, `fkarvat@gmail.com`, `arthurcrepaldi2017@gmail.com` e `arthosgaletti@hotmail.com`) com a senha padrão:

```bash
npm run db:reset
```

O deploy não limpa o banco de produção, porque o SQLite fica em um volume persistente. Para limpar a produção sem console:

1. Em **Railway → Variables**, adicione `CLEAR_DATA_ONCE=limpeza-1` (qualquer texto único).
2. Faça o deploy/redeploy e confira no log: `[DADOS] Dados operacionais apagados`.
3. Remova `CLEAR_DATA_ONCE` e faça um novo redeploy. O marcador gravado no volume impede que a limpeza se repita.

Também é possível rodar `npm run db:clean` no shell do serviço no Railway, quando disponível.

## Observações para produção

- Defina um `JWT_SECRET` forte e exclusivo: com `NODE_ENV=production` o servidor não inicia sem essa variável.
- Configure `EMAIL_API_URL`, `EMAIL_API_KEY` e `EMAIL_FROM` com um domínio verificado. Sem isso, as trocas de senha/e-mail falham de forma explícita.
- Use HTTPS (a plataforma já fornece). O cookie `Secure` é ativado automaticamente em produção ou via `x-forwarded-proto: https`; `COOKIE_SECURE=true` força e `COOKIE_SECURE=false` desativa (teste local em HTTP).
- A sessão dura **7 dias e é renovada a cada acesso** (`GET /api/auth/me` reemite o cookie): o usuário só precisa logar de novo após 7 dias sem abrir o app.
- Fotos e assinaturas são gravadas como BLOB no SQLite; para volumes maiores, migre para Postgres/armazenamento de objetos.
- Fotos são reduzidas no navegador antes do envio (máximo de 8 MB por imagem na API), mas o banco cresce rapidamente com muitas fotos — planeje backup e espaço em disco.
- Se quiser Postgres gerenciado (Neon/Supabase), a camada de acesso está concentrada em `server/db/` e nos módulos de `server/modules/`.
- Defina `PUBLIC_APP_URL` com o domínio público da aplicação para que o link de redefinição aponte para o frontend correto.
