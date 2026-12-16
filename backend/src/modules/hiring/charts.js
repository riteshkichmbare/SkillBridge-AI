/** The numbers behind the charts on the recruiter's dashboard. Owner: Shreya. */
import { db } from '../../core/db.js'

const STEPS = ['applied', 'shortlisted', 'interview', 'selected']
const SHOWN = 6

/**
 * `reached` counts how many applicants got at least to each stage, also if they were rejected later. `jobs` are the jobs
 * with the most applicants. `gaps` are the skills that applicants lack most, out of everyone whose job asked for them.
 */
export async function hiringCharts(companyId) {
  const applications = await db.application.findMany({
    where: { post: { companyId } },
    select: { postId: true, reached: true, skillDetails: true, post: { select: { title: true } } },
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
  }
}
