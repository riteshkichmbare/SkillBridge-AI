import { db } from '../../core/db.js'
import { HttpError } from '../../core/errors.js'
import { toId } from '../../core/requests.js'

/** A saved match. It contains the agreed gap format (gaps/schemas.js) and what the page shows. */
export const matchToJson = ({ id, resumeId, jobId, job, score, skillDetails, gaps, createdAt }) => ({
  match_id: id,
  resume_id: resumeId,
  job_id: jobId,
  title: job.title,
  date: createdAt.toISOString().slice(0, 10),
  score,
  details: skillDetails,
  gaps,
  strong: skillDetails.filter(({ value }) => value === 1).map(({ skill }) => skill),
})

/** The match with this id, if it belongs to this user. The roadmap and interview can use this too. */
export async function findOwnMatch(userId, matchId) {
  const match = await db.matchResult.findFirst({ where: { id: toId(matchId), job: { userId } }, include: { job: true } })
  if (!match) throw new HttpError(404, 'Match not found.')
  return match
}
