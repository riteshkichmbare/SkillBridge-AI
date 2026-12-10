import { createApp } from './app.js'
import { config } from './core/config.js'
import { checkSmtpLogin } from './core/email.js'
import { startChecks } from './modules/notifications/checks.js'

createApp().listen(config.port, config.host, (error) => {
  if (error) throw error
  console.log(`Backend running at http://${config.host}:${config.port}`)
  checkSmtpLogin()
  startChecks()
})
