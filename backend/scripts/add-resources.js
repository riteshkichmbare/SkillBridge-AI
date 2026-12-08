// Adds the checked learning links to the database: npm run db:resources
// Safe to run again. Open a link yourself before adding it here.
import { db } from '../src/core/db.js'
import { findOrCreateSkillIds } from '../src/modules/skills/service.js'

// Skill, category, title, link.
const RESOURCES = [
  ['JavaScript', 'languages', 'Dynamic scripting with JavaScript (MDN)', 'https://developer.mozilla.org/en-US/docs/Learn_web_development/Core/Scripting'],
  ['TypeScript', 'languages', 'The TypeScript Handbook', 'https://www.typescriptlang.org/docs/handbook/intro.html'],
  ['Python', 'languages', 'The Python Tutorial', 'https://docs.python.org/3/tutorial/'],
  ['Java', 'languages', 'Dev.java tutorials', 'https://dev.java/learn/'],
  ['C', 'languages', 'Learn C', 'https://www.learn-c.org/'],
  ['C++', 'languages', 'Learn C++', 'https://www.learncpp.com/'],
  ['C#', 'languages', 'A tour of C#', 'https://learn.microsoft.com/en-us/dotnet/csharp/tour-of-csharp/'],
  ['Go', 'languages', 'A Tour of Go', 'https://go.dev/tour/'],
  ['PHP', 'languages', 'A simple PHP tutorial', 'https://www.php.net/manual/en/tutorial.php'],
  ['Kotlin', 'languages', 'Get started with Kotlin', 'https://kotlinlang.org/docs/getting-started.html'],
  ['HTML', 'languages', 'Structuring content with HTML (MDN)', 'https://developer.mozilla.org/en-US/docs/Learn_web_development/Core/Structuring_content'],
  ['CSS', 'languages', 'CSS styling basics (MDN)', 'https://developer.mozilla.org/en-US/docs/Learn_web_development/Core/Styling_basics'],
  ['React', 'frameworks', 'React Quick Start', 'https://react.dev/learn'],
  ['React Native', 'frameworks', 'React Native basics', 'https://reactnative.dev/docs/getting-started'],
  ['Node.js', 'frameworks', 'Introduction to Node.js', 'https://nodejs.org/learn/getting-started/introduction-to-nodejs'],
  ['Express', 'frameworks', 'Getting started with Express', 'https://expressjs.com/en/starter/installing/'],
  ['Angular', 'frameworks', 'Angular tutorials', 'https://angular.dev/tutorials'],
  ['Vue.js', 'frameworks', 'Vue.js tutorial', 'https://vuejs.org/tutorial/'],
  ['Next.js', 'frameworks', 'Learn Next.js', 'https://nextjs.org/learn'],
  ['Django', 'frameworks', 'Writing your first Django app', 'https://docs.djangoproject.com/en/stable/intro/tutorial01/'],
  ['Flask', 'frameworks', 'Flask tutorial', 'https://flask.palletsprojects.com/en/stable/tutorial/'],
  ['FastAPI', 'frameworks', 'FastAPI tutorial', 'https://fastapi.tiangolo.com/tutorial/'],
  ['Spring Boot', 'frameworks', 'Building an application with Spring Boot', 'https://spring.io/guides/gs/spring-boot'],
  ['.NET', 'frameworks', 'Introduction to .NET', 'https://learn.microsoft.com/en-us/dotnet/core/introduction'],
  ['Tailwind CSS', 'frameworks', 'Get started with Tailwind CSS', 'https://tailwindcss.com/docs'],
  ['pandas', 'frameworks', 'Getting started with pandas', 'https://pandas.pydata.org/docs/getting_started/index.html'],
  ['NumPy', 'frameworks', 'NumPy: the absolute basics for beginners', 'https://numpy.org/doc/stable/user/absolute_beginners.html'],
  ['scikit-learn', 'frameworks', 'Getting started with scikit-learn', 'https://scikit-learn.org/stable/getting_started.html'],
  ['SQL', 'databases', 'SQLBolt', 'https://sqlbolt.com/'],
  ['MySQL', 'databases', 'MySQL tutorial', 'https://dev.mysql.com/doc/refman/8.4/en/tutorial.html'],
  ['PostgreSQL', 'databases', 'PostgreSQL tutorial', 'https://www.postgresql.org/docs/current/tutorial.html'],
  ['MongoDB', 'databases', 'Getting started with MongoDB', 'https://www.mongodb.com/docs/manual/tutorial/getting-started/'],
  ['Redis', 'databases', 'Redis quick starts', 'https://redis.io/docs/latest/develop/get-started/'],
  ['Git', 'tools', 'Pro Git', 'https://git-scm.com/book/en/v2'],
  ['GitHub', 'tools', 'Hello World on GitHub', 'https://docs.github.com/en/get-started/using-github/hello-world'],
  ['Docker', 'tools', 'Docker Learn', 'https://docs.docker.com/learn/'],
  ['Kubernetes', 'tools', 'Learn Kubernetes Basics', 'https://kubernetes.io/docs/tutorials/kubernetes-basics/'],
  ['AWS', 'tools', 'Getting started with AWS', 'https://aws.amazon.com/getting-started/'],
  ['Azure', 'tools', 'Azure training', 'https://learn.microsoft.com/en-us/training/azure/'],
  ['Google Cloud', 'tools', 'Get started with Google Cloud', 'https://docs.cloud.google.com/docs/get-started'],
  ['Linux', 'tools', 'The Linux command line for beginners', 'https://ubuntu.com/tutorials/command-line-for-beginners'],
  ['Power BI', 'tools', 'Power BI fundamentals', 'https://learn.microsoft.com/en-us/power-bi/fundamentals/'],
  ['CI/CD', 'tools', 'Quickstart for GitHub Actions', 'https://docs.github.com/en/actions/get-started/quickstart'],
  ['REST APIs', 'other', 'REST (MDN)', 'https://developer.mozilla.org/en-US/docs/Glossary/REST'],
  ['Machine Learning', 'other', 'Machine Learning Crash Course', 'https://developers.google.com/machine-learning/crash-course'],
]

try {
  const skillIds = await findOrCreateSkillIds(RESOURCES.map(([name, category]) => ({ name, category })))
  let added = 0
  for (const [i, [, , title, url]] of RESOURCES.entries()) {
    const skillId = skillIds[i]
    if (await db.resource.findFirst({ where: { skillId, url } })) continue
    await db.resource.create({ data: { skillId, title, url } })
    added += 1
  }
  console.log(`Added ${added} links. ${RESOURCES.length - added} were already there.`)
} finally {
  await db.$disconnect()
}
