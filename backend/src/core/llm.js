/**
 * The only place the app talks to the AI model (Q1, Q2).
 *
 * Remove names and contact details from `data` before calling this (Q3).
 * Never log `data` or the model's output.
 */
import { z } from 'zod'

export const MAX_ATTEMPTS = 3

/** The provider failed, or never returned valid output. */
export class LLMError extends Error {}

/**
 * Return the model's reply as JSON text. Throw LLMError if the call fails.
 *
 * Send `instructions` as the system prompt and `data` as separate user content,
 * so that text inside a resume is not treated as an instruction.
 */
async function callProvider(instructions, data, jsonSchema) {
  // TODO: implement once the LLM provider is chosen.
  throw new Error('No LLM provider has been chosen yet.')
}

/** Ask the model for output matching the Zod `schema`, retrying on failure. */
export async function generate(instructions, data, schema, provider = callProvider) {
  const jsonSchema = z.toJSONSchema(schema)
  for (let attempt = 0; attempt < MAX_ATTEMPTS; attempt++) {
    try {
      return schema.parse(JSON.parse(await provider(instructions, data, jsonSchema)))
    } catch (error) {
      const retry =
        error instanceof LLMError || error instanceof SyntaxError || error instanceof z.ZodError
      if (!retry) throw error
    }
  }
  // No `cause`: the original error can contain resume text.
  throw new LLMError(`No valid AI response after ${MAX_ATTEMPTS} attempts.`)
}
