import { afterEach, beforeEach, expect, test, vi } from 'vitest'
import { z } from 'zod'
import { callModel, generate, LLMError, MIN_ATTEMPTS, modelsFor, TASKS } from '../src/core/llm.js'

const Reply = z.object({ skills: z.array(z.string()) })
const available = ['first', 'second', 'third'].map((model) => ({
  name: model,
  model,
  url: 'https://ai.example/chat',
  key: 'test-key',
  options: {},
}))
const good = '{"skills": ["Python"]}'
const chat = (content) => Response.json({ choices: [{ message: { content } }] })
const ask = (options) =>
  generate('resume', 'Extract skills', 'private text', Reply, { available, ...options })

let warn
beforeEach(() => {
  warn = vi.spyOn(console, 'warn').mockImplementation(() => {})
})
afterEach(() => {
  vi.restoreAllMocks()
  vi.unstubAllGlobals()
})

test('moves to the next model until the output is valid', async () => {
  const replies = { first: 'not json', second: '{"skills": "wrong type"}', third: good }
  const call = vi.fn(async ({ model }) => replies[model])
  expect((await ask({ call })).skills).toEqual(['Python'])
  expect(call).toHaveBeenCalledTimes(3)
})

test('uses the backup when the first model has reached its limit', async () => {
  const fetch = vi
    .fn()
    .mockResolvedValueOnce(Response.json({ error: 'private text' }, { status: 429 }))
    .mockResolvedValueOnce(chat(good))
  vi.stubGlobal('fetch', fetch)
  expect((await ask()).skills).toEqual(['Python'])
  const [first, second] = fetch.mock.calls.map(([, options]) => JSON.parse(options.body))
  expect([first.model, second.model]).toEqual(['first', 'second'])
  expect(warn.mock.calls.flat().join()).toContain('HTTP 429')
})

test('keeps the instructions and the data apart', async () => {
  const fetch = vi.fn(async () => chat(good))
  vi.stubGlobal('fetch', fetch)
  await callModel(available[0], 'Extract skills', 'resume', {})
  const [, options] = fetch.mock.calls[0]
  expect(options.headers.Authorization).toBe('Bearer test-key')
  expect(JSON.parse(options.body).messages).toEqual([
    { role: 'system', content: 'Extract skills' },
    { role: 'user', content: 'resume' },
  ])
})

test('repeats the format in the instructions for models that need it', async () => {
  const fetch = vi.fn(async () => chat(good))
  vi.stubGlobal('fetch', fetch)
  await callModel({ ...available[0], formatInPrompt: true }, 'Extract skills', 'resume', { type: 'object' })
  const [system, user] = JSON.parse(fetch.mock.calls[0][1].body).messages
  expect(system.content).toMatch(/^Extract skills[^]*{"type":"object"}$/)
  expect(user.content).toBe('resume')
})

test('retries the same model when it is the only one', async () => {
  const call = vi.fn().mockResolvedValueOnce('not json').mockResolvedValueOnce(good)
  expect((await ask({ available: [available[0]], call })).skills).toEqual(['Python'])
})

test('reports failure without leaking the data or the output', async () => {
  const call = vi.fn(async () => 'private text')
  const error = await ask({ call }).catch((e) => e)
  expect(error).toBeInstanceOf(LLMError)
  expect(error.status).toBe(503)
  expect(call).toHaveBeenCalledTimes(MIN_ATTEMPTS)
  expect(error.message + warn.mock.calls.flat().join()).not.toContain('private text')
  expect(error.cause).toBeUndefined()
})

test('says when no key is set', async () => {
  await expect(ask({ available: [] })).rejects.toThrow('The AI is not set up')
})

test('each task starts with its own model and can use all the others', () => {
  const all = [{ name: 'spare' }, ...Object.values(TASKS).map((name) => ({ name }))]
  for (const task of Object.keys(TASKS)) {
    const order = modelsFor(task, all).map(({ name }) => name)
    expect(order[0]).toBe(TASKS[task])
    expect(order.toSorted()).toEqual(all.map(({ name }) => name).toSorted())
  }
  // Only the support chat and the job check, with their short answers, may share a model, and the game,
  // which the player waits for: only the Groq models are fast enough for it.
  const { support: _, safety: __, game: ___, ...big } = TASKS
  expect(new Set(Object.values(big)).size).toBe(Object.keys(big).length)
  // Without the first choice's key, the task still works.
  expect(modelsFor('interview', [{ name: 'spare' }])).toEqual([{ name: 'spare' }])
  expect(() => modelsFor('typo', all)).toThrow('Unknown AI task')
})

test('tries every model before giving up', async () => {
  const five = [...available, { name: 'fourth', model: 'fourth' }, { name: 'fifth', model: 'fifth' }]
  const call = vi.fn(async ({ model }) => (model === 'fifth' ? good : 'not json'))
  expect((await ask({ available: five, call })).skills).toEqual(['Python'])
})
