import { defineConfig } from 'vitest/config'

// Tests delete data, so they must never see the real settings in .env. These values are set before
// any code loads, and .env does not replace them. Nothing listens on port 1.
// Tests that need a database start their own (see tests/database.js).
export default defineConfig({
  test: {
    // GitHub's checks share one database, so the files must take turns there.
    fileParallelism: !process.env.TEST_DATABASE_URL,
    env: {
      DATABASE_URL: 'mysql://tests:none@127.0.0.1:1/no_database',
      UPLOAD_DIR: '/no-upload-folder-in-tests',
      GROQ_API_KEY: '',
      GEMINI_API_KEY: '',
      CLOUDFLARE_ACCOUNT_ID: '',
      CLOUDFLARE_API_TOKEN: '',
      OPENROUTER_API_KEY: '',
      HIMALAYAS_API_KEY: '',
    },
  },
})
