/**
 * The agreed handover format between the two halves of the app (R19).
 *
 * Changing this affects the roadmap and interview modules, so agree on it first.
 */
import { z } from 'zod'

export const Gap = z.object({
  rank: z.int(),
  skill: z.string(),
  status: z.enum(['weak', 'missing']),
  importance: z.enum(['required', 'preferred']),
  reason: z.string(),
})

export const GapsResponse = z.object({
  match_id: z.int(),
  job_id: z.int(),
  score: z.number(),
  gaps: z.array(Gap),
})

export const SAMPLE_GAPS = {
  match_id: 31,
  job_id: 12,
  score: 60,
  gaps: [
    {
      rank: 1,
      skill: 'SQL',
      status: 'weak',
      importance: 'required',
      reason: 'Listed, but no project shows it.',
    },
    {
      rank: 2,
      skill: 'Docker',
      status: 'missing',
      importance: 'preferred',
      reason: 'Not found in the resume.',
    },
  ],
}
