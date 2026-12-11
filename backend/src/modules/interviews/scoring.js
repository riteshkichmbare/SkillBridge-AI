/** Turns the chosen options into a score and a report with plain arithmetic (S14). */

/** A job test is named after its job, a skill test after its skill. */
export const testTitle = ({ skill, job }) => (skill ? `${skill} skill test` : job.title)

const isCorrect = (row) => row.chosenOption === row.correctOption

/** A question without an answer counts as wrong. */
export function scoreTest(rows) {
  const correct = rows.filter(isCorrect).length
  return {
    correct,
    total: rows.length,
    percent: rows.length ? Math.round((correct / rows.length) * 100) : 0,
  }
}

/** A skill is a strength if more than half of its questions were answered correctly. */
export function createReport(rows) {
  const bySkill = new Map()
  for (const row of rows) bySkill.set(row.skill, [...(bySkill.get(row.skill) ?? []), isCorrect(row)])
  const skills = [...bySkill].map(([skill, results]) => ({
    skill,
    strong: results.filter(Boolean).length > results.length / 2,
  }))
  return {
    ...scoreTest(rows),
    items: rows.map((row) => ({
      skill: row.skill,
      question: row.question,
      options: row.options,
      chosen: row.chosenOption,
      correct: row.correctOption,
      isCorrect: isCorrect(row),
      explanation: row.explanation,
    })),
    strengths: skills.filter(({ strong }) => strong).map(({ skill }) => skill),
    weak: skills.filter(({ strong }) => !strong).map(({ skill }) => skill),
  }
}
