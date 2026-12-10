import react from '@vitejs/plugin-react'
import { defineConfig } from 'vitest/config'

// Browser protections for the pages. The API adds its own with helmet.
const headers = {
  'X-Content-Type-Options': 'nosniff',
  'X-Frame-Options': 'DENY',
  'Referrer-Policy': 'strict-origin-when-cross-origin',
  'Permissions-Policy': 'camera=(), microphone=(), geolocation=(), payment=()',
}

export default defineConfig({
  plugins: [react()],
  server: {
    headers,
    proxy: { '/api': process.env.API_URL || 'http://127.0.0.1:8000' },
  },
  preview: { headers },
  test: { environment: 'jsdom' },
})
