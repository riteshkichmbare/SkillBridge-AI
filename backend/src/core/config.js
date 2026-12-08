import { existsSync } from 'node:fs'
import { fileURLToPath } from 'node:url'

// Settings come from the .env file in the project's top folder. Real environment variables win.
const envFile = fileURLToPath(new URL('../../../.env', import.meta.url))
if (existsSync(envFile)) process.loadEnvFile(envFile)

export const config = {
  databaseUrl:
    process.env.DATABASE_URL || 'mysql://skillbridge:skillbridge@localhost:3306/skillbridge',
  // Where the frontend is open, for links in emails.
  appUrl: process.env.APP_URL || 'http://localhost:5173',
  llmApiKey: process.env.LLM_API_KEY || '',
  host: process.env.HOST || '127.0.0.1',
  port: Number(process.env.PORT) || 8000,
  production: process.env.NODE_ENV === 'production',
}
