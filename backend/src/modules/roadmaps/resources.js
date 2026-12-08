import { skillKey } from '../skills/standard.js'

/** Checked learning links (S8). The AI never supplies links, because it can make them up. */
const LINKS = {
  JavaScript: 'https://developer.mozilla.org/en-US/docs/Learn_web_development/Core/Scripting',
  TypeScript: 'https://www.typescriptlang.org/docs/handbook/intro.html',
  Python: 'https://docs.python.org/3/tutorial/',
  Java: 'https://dev.java/learn/',
  C: 'https://www.learn-c.org/',
  'C++': 'https://www.learncpp.com/',
  'C#': 'https://learn.microsoft.com/en-us/dotnet/csharp/',
  Go: 'https://go.dev/tour/',
  HTML: 'https://developer.mozilla.org/en-US/docs/Learn_web_development/Core/Structuring_content',
  CSS: 'https://developer.mozilla.org/en-US/docs/Learn_web_development/Core/Styling_basics',
  React: 'https://react.dev/learn',
  'React Native': 'https://reactnative.dev/docs/getting-started',
  Angular: 'https://angular.dev/tutorials',
  Vue: 'https://vuejs.org/tutorial/',
  'Next.js': 'https://nextjs.org/learn',
  'Node.js': 'https://nodejs.org/en/learn/getting-started/introduction-to-nodejs',
  Express: 'https://expressjs.com/en/starter/installing.html',
  'Spring Boot': 'https://spring.io/guides/gs/spring-boot',
  '.NET': 'https://learn.microsoft.com/en-us/dotnet/core/introduction',
  Django: 'https://docs.djangoproject.com/en/stable/intro/tutorial01/',
  Flask: 'https://flask.palletsprojects.com/en/stable/tutorial/',
  FastAPI: 'https://fastapi.tiangolo.com/tutorial/',
  'Tailwind CSS': 'https://tailwindcss.com/docs',
  pandas: 'https://pandas.pydata.org/docs/getting_started/index.html',
  NumPy: 'https://numpy.org/doc/stable/user/absolute_beginners.html',
  'scikit-learn': 'https://scikit-learn.org/stable/getting_started.html',
  SQL: 'https://sqlbolt.com/',
  MySQL: 'https://dev.mysql.com/doc/refman/8.4/en/tutorial.html',
  PostgreSQL: 'https://www.postgresql.org/docs/current/tutorial.html',
  MongoDB: 'https://www.mongodb.com/docs/manual/tutorial/getting-started/',
  Git: 'https://git-scm.com/book/en/v2',
  GitHub: 'https://docs.github.com/en/get-started/start-your-journey/hello-world',
  Docker: 'https://docs.docker.com/get-started/',
  Kubernetes: 'https://kubernetes.io/docs/tutorials/kubernetes-basics/',
  AWS: 'https://aws.amazon.com/getting-started/',
  Azure: 'https://learn.microsoft.com/en-us/training/azure/',
  'Google Cloud': 'https://cloud.google.com/docs/get-started',
  Linux: 'https://ubuntu.com/tutorials/command-line-for-beginners',
  'Power BI': 'https://learn.microsoft.com/en-us/power-bi/fundamentals/',
  'CI/CD': 'https://docs.github.com/en/actions/get-started/quickstart',
  'REST APIs': 'https://developer.mozilla.org/en-US/docs/Glossary/REST',
  'Machine Learning': 'https://developers.google.com/machine-learning/crash-course',
}

const byKey = new Map(Object.entries(LINKS).map(([name, url]) => [skillKey(name), url]))

/** A link for learning this skill, or null. */
export const findResource = (skill) => byKey.get(skillKey(skill)) ?? null
