/**
 * The only place the app talks to the AI model (Q1, Q2).
 *
 * Remove names and contact details from `data` before calling this (Q3).
 * Never log `data` or the model's output.
 */
import { z } from 'zod'
import { config } from './config.js'
import { HttpError } from './errors.js'

export const MIN_ATTEMPTS = 3
const TIMEOUT_MS = 30_000

const groq = {
  url: 'https://api.groq.com/openai/v1/chat/completions',
  key: config.groqApiKey,
}
// Development only. The free plans of Gemini and OpenRouter may use what we send for training, and
// Cloudflare's terms have not been checked yet, so real users' data must not go to any of them.
const gemini = {
  url: 'https://generativelanguage.googleapis.com/v1beta/openai/chat/completions',
  key: config.production ? '' : config.geminiApiKey,
}
const cloudflare = {
  url: `https://api.cloudflare.com/client/v4/accounts/${config.cloudflareAccountId}/ai/v1/chat/completions`,
  key: config.production || !config.cloudflareAccountId ? '' : config.cloudflareApiToken,
}
const openRouter = {
  url: 'https://openrouter.ai/api/v1/chat/completions',
  key: config.production ? '' : config.openRouterApiKey,
}

/**
 * Every model has its own free limit, so each big task starts with a different one (see TASKS).
 * Less hidden "thinking" (`reasoning_effort`) saves tokens.
 */
export const models = [
  { ...groq, name: 'gpt-120b', model: 'openai/gpt-oss-120b', options: { reasoning_effort: 'low' } },
  { ...groq, name: 'gpt-20b', model: 'openai/gpt-oss-20b', options: { reasoning_effort: 'low' } },
  {
    ...groq,
    name: 'qwen',
    model: 'qwen/qwen3.8-27b',
    options: { reasoning_effort: 'none' },
    // Without this, about half of its replies do not follow our JSON format.
    formatInPrompt: true,
  },
  { ...gemini, name: 'gemini', model: 'gemini-3.5-flash-lite', options: {} },
  {
    ...cloudflare,
    name: 'cloudflare',
    // Not gpt-oss-20b: on Cloudflare it does not follow our JSON format.
    model: '@cf/openai/gpt-oss-120b',
    options: { reasoning_effort: 'low' },
  },
  {
    ...openRouter,
    name: 'openrouter',
    model: 'nvidia/nemotron-3.5-super-vl:free',
    // Only use hosts that follow our JSON format.
    options: { provider: { require_parameters: true } },
  },
].filter(({ key }) => key)

/** The first choice for each task. If it fails, the other models are tried in the order above. */
export const TASKS = {
  resume: 'gpt-120b',
  job: 'gpt-20b',
  roadmap: 'qwen',
  interview: 'gemini',
  improve: 'cloudflare',
  // The player waits for it: Groq answers in about 2 seconds, the free OpenRouter model took about a minute.
  game: 'gpt-120b',
  // These two share their model with `resume`: their answers are short, and smaller models answered support questions worse.
  support: 'gpt-120b',
  safety: 'gpt-120b',
}

export function modelsFor(task, available = models) {
  if (!Object.hasOwn(TASKS, task)) throw new Error(`Unknown AI task: ${task}`)
  const isFirst = ({ name }) => name === TASKS[task]
  return [...available.filter(isFirst), ...available.filter((model) => !isFirst(model))]
}

/** The AI failed, or never returned valid output. The user sees the message. */
export class LLMError extends HttpError {
  constructor(message) {
    super(503, message)
  }
}

/**
 * Return one model's reply as JSON text. Throw LLMError if the call fails.
 *
 * `instructions` are the system prompt and `data` is separate user content,
 * so that text inside a resume is not treated as an instruction.
 */
export async function callModel(
  { url, key, model, options, formatInPrompt },
  instructions,
  data,
  jsonSchema,
) {
  const system = formatInPrompt
    ? `${instructions}

Reply only with JSON that matches this schema:
${JSON.stringify(jsonSchema)}`
    : instructions
  let response, body
  try {
    response = await fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${key}` },
      body: JSON.stringify({
        model,
        messages: [
          { role: 'system', content: system },
          { role: 'user', content: data },
        ],
        response_format: {
          type: 'json_schema',
          json_schema: { name: 'reply', strict: true, schema: jsonSchema },
        },
        ...options,
      }),
      signal: AbortSignal.timeout(TIMEOUT_MS),
    })
    body = await response.json()
  } catch (error) {
    throw new LLMError(`${model}: ${error.name}`)
  }
  // Only the status is reported: the error body can contain resume text.
  if (!response.ok) throw new LLMError(`${model}: HTTP ${response.status}`)
  const reply = body?.choices?.[0]?.message?.content
  if (!reply) throw new LLMError(`${model}: empty reply`)
  return reply
}

/**
 * Ask the AI for output matching the Zod `schema`. `task` is one of TASKS.
 * Each failure moves on to the next model.
 * Tests pass their own `available` models and `call`, so they never use up tokens.
 */
export async function generate(
  task,
  instructions,
  data,
  schema,
  { available = models, call = callModel } = {},
) {
  const order = modelsFor(task, available)
  if (order.length === 0) throw new LLMError('The AI is not set up. Add GROQ_API_KEY to .env.')
  const { $schema, ...jsonSchema } = z.toJSONSchema(schema)
  for (let attempt = 0; attempt < Math.max(MIN_ATTEMPTS, order.length); attempt++) {
    const model = order[attempt % order.length]
    try {
      return schema.parse(JSON.parse(await call(model, instructions, data, jsonSchema)))
    } catch (error) {
      if (error instanceof LLMError) console.warn('AI call failed.', error.message)
      else if (error instanceof SyntaxError || error instanceof z.ZodError) {
        console.warn(`AI call failed. ${model.model}: reply did not match the format`)
      } else throw error
    }
  }
  // No `cause`: the original error can contain resume text.
  throw new LLMError('The AI is busy or not available. Please try again in a minute.')
}
