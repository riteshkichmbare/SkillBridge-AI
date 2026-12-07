import { expect, test } from 'vitest'
import { z } from 'zod'
import { generate, LLMError, MAX_ATTEMPTS } from '../src/core/llm.js'

const Reply = z.object({ skills: z.array(z.string()) })

test('retries until the output is valid', async () => {
  const replies = ['not json', '{"skills": "wrong type"}', '{"skills": ["Python"]}']
  const reply = await generate('Extract skills', 'resume text', Reply, async () => replies.shift())
  expect(reply.skills).toEqual(['Python'])
})

test('reports failure without leaking the output', async () => {
  let calls = 0
  const provider = async () => {
    calls++
    return 'private text'
  }
  const error = await generate('Extract skills', 'resume text', Reply, provider).catch((e) => e)
  expect(error).toBeInstanceOf(LLMError)
  expect(calls).toBe(MAX_ATTEMPTS)
  expect(error.message).not.toContain('private text')
  expect(error.cause).toBeUndefined()
})
