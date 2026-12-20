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
  groqApiKey: process.env.GROQ_API_KEY || '',
  geminiApiKey: process.env.GEMINI_API_KEY || '',
  cloudflareAccountId: process.env.CLOUDFLARE_ACCOUNT_ID || '',
  cloudflareApiToken: process.env.CLOUDFLARE_API_TOKEN || '',
  openRouterApiKey: process.env.OPENROUTER_API_KEY || '',
  himalayasApiKey: process.env.HIMALAYAS_API_KEY || '',
  // Optional: thumbnails of video lectures on the roadmap. Without it, the app links to a YouTube search.
  youtubeApiKey: process.env.YOUTUBE_API_KEY || '',
  // Signs login cookies and encrypts 2FA secrets. Keep it the same, or 2FA stops working.
  authSecret: process.env.BETTER_AUTH_SECRET || '',
  googleClientId: process.env.GOOGLE_CLIENT_ID || '',
  googleClientSecret: process.env.GOOGLE_CLIENT_SECRET || '',
  // Real emails (confirm your email, reset password). Empty SMTP_HOST: printed in the terminal.
  smtpHost: process.env.SMTP_HOST || '',
  smtpPort: Number(process.env.SMTP_PORT) || 587,
  smtpUser: process.env.SMTP_USER || '',
  smtpPass: process.env.SMTP_PASS || '',
  emailFrom: process.env.EMAIL_FROM || process.env.SMTP_USER || '',
  uploadDir: process.env.UPLOAD_DIR || fileURLToPath(new URL('../../uploads', import.meta.url)),
  host: process.env.HOST || '127.0.0.1',
  port: Number(process.env.PORT) || 8000,
  // The servers in front of this one, whose word on the visitor's address is believed. Never use "true".
  trustProxy: process.env.TRUST_PROXY || 'loopback',
  // Razorpay (test mode keys work). Empty: the payment page says that payments are not set up.
  razorpayKeyId: process.env.RAZORPAY_KEY_ID || '',
  razorpayKeySecret: process.env.RAZORPAY_KEY_SECRET || '',
  // Emails that may open the Admin panel, separated by commas. They log in like anyone else.
  adminEmails: (process.env.ADMIN_EMAILS || '').split(',').map((email) => email.trim().toLowerCase()).filter(Boolean),
  production: process.env.NODE_ENV === 'production',
}
