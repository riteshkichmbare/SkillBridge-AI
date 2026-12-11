/** The skills to work on, most important first: required before preferred, then missing before weak. */
export function rankGaps(details) {
  return details
    .filter(({ value }) => value < 1)
    .sort((a, b) => b.weight - a.weight || a.value - b.value)
    .map(({ skill, importance, value, verified }, i) => ({
      rank: i + 1,
      skill,
      status: value ? 'weak' : 'missing',
      importance,
      reason: verified
        ? 'You passed the test, but it is not on your resume yet. Add it with a project that uses it.'
        : value
          ? 'Listed, but no project or job shows it.'
          : 'Not found in the resume.',
    }))
}
