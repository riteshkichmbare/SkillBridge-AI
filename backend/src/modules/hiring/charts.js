/** The numbers behind the charts on the recruiter's dashboard. Owner: Shreya. */
import { db } from '../../core/db.js'

const STEPS = ['applied', 'shortlisted', 'interview', 'selected']
const SHOWN = 6
const DAYS = 14
// The same bands as the colours of a score: a strong fit from 70, getting close from 40.
const BANDS = [['good', 70, 101], ['warn', 40, 70], ['bad', 0, 40]]

/** The last 14 days as "2026-12-17", oldest first (UTC, like the applied dates). */
const lastDays = (now = new Date()) =>
  Array.from({ length: DAYS }, (_, i) => new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate() - DAYS + 1 + i)).toISOString().slice(0, 10))

/**
 * `reached` counts how many applicants got at least to each stage, also if they were rejected later. `jobs` are the jobs
 * with the most applicants. `gaps` are the skills that applicants lack most, out of everyone whose job asked for them.
 * `days` counts the applications of each of the last 14 days, and `scores` how many applicants fall in each score band.
 */
export async function hiringCharts(companyId) {
  const applications = await db.application.findMany({
    where: { post: { companyId } },
    select: { postId: true, reached: true, score: true, createdAt: true, skillDetails: true, post: { select: { title: true } } },
  })
  const jobs = new Map()
  const gaps = new Map()
  for (const { postId, post, skillDetails } of applications) {
    const job = jobs.get(postId) ?? { id: postId, title: post.title, applicants: 0 }
    job.applicants += 1
    jobs.set(postId, job)
    for (const { skill, value } of skillDetails) {
      const gap = gaps.get(skill) ?? { skill, missing: 0, asked: 0 }
      gap.asked += 1
      if (!value) gap.missing += 1
      gaps.set(skill, gap)
    }
  }
  return {
    reached: STEPS.map((stage, i) => ({ stage, count: applications.filter(({ reached }) => STEPS.indexOf(reached) >= i).length })),
    jobs: [...jobs.values()].sort((a, b) => b.applicants - a.applicants).slice(0, SHOWN),
    gaps: [...gaps.values()].filter(({ missing }) => missing).sort((a, b) => b.missing - a.missing).slice(0, SHOWN),
    days: lastDays().map((day) => ({ day, count: applications.filter(({ createdAt }) => createdAt.toISOString().slice(0, 10) === day).length })),
    scores: BANDS.map(([band, from, to]) => ({ band, count: applications.filter(({ score }) => score >= from && score < to).length })),
  }
}
