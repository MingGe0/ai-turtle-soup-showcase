import { createApp } from './app'
import { loadServerEnvFiles, readServerEnv } from './config/env'

loadServerEnvFiles()
const env = readServerEnv()
const app = createApp()

app.listen(env.port, () => {
  console.log(`AI Turtle Soup server running at http://localhost:${env.port}`)
})
