import { expect, test } from 'vitest'
import { config } from '../src/core/config.js'
import { models } from '../src/core/llm.js'

test('tests never see the real database, uploads or AI keys', () => {
  expect(config.databaseUrl).toBe('mysql://tests:none@127.0.0.1:1/no_database')
  expect(config.uploadDir).toBe('/no-upload-folder-in-tests')
  expect(models).toEqual([])
})
