import { app } from './app'
import { migrate } from './db/migrate'
import { seedIfEmpty } from './db/seed'

migrate()
seedIfEmpty()

const port = Number(process.env.PORT || 3001)
app.listen(port, () => {
  console.log(`API Chapeação rodando em http://localhost:${port}`)
  console.log('Login demo: admin@chapeacao.com / 123456')
})
