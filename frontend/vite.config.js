import react from '@vitejs/plugin-react'
import { defineConfig } from 'vitest/config'

// Browser protections for the pages. The API adds its own with helmet.
// The microphone is for the support chat and the voice interview, and the browser still asks the user first.
// Payments open Razorpay's checkout, which may use the browser's payment sheet.
const headers = {
  'X-Content-Type-Options': 'nosniff',
  'X-Frame-Options': 'DENY',
  'Referrer-Policy': 'strict-origin-when-cross-origin',
  'Permissions-Policy': 'camera=(), microphone=(self), geolocation=(), payment=(self "https://checkout.razorpay.com" "https://api.razorpay.com")',
}

export default defineConfig({
  plugins: [react()],
  server: {
    headers,
    // xfwd tells the API each visitor's address, for its limits on wrong passwords.
    proxy: { '/api': { target: process.env.API_URL || 'http://127.0.0.1:8000', xfwd: true } },
  },
  preview: { headers },
  // React in a file of its own: it changes rarely, so browsers keep it after an update of the app.
  build: { rolldownOptions: { output: { codeSplitting: { groups: [{ name: 'react', test: /node_modules[\\/](react|react-dom|scheduler)[\\/]/ }] } } } },
  test: { environment: 'jsdom' },
})
