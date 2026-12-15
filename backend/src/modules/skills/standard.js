/** Common skills with their category and other spellings (R6). Add to this list freely. */
const STANDARD = [
  ['JavaScript', 'languages', 'JS', 'ES6', 'ECMAScript'],
  ['TypeScript', 'languages', 'TS'],
  ['Python', 'languages', 'Python 3', 'Python3'],
  ['Java', 'languages', 'Core Java'],
  ['C', 'languages', 'C language', 'C programming'],
  ['C++', 'languages', 'CPP'],
  ['C#', 'languages', 'C Sharp', 'CSharp'],
  ['Go', 'languages', 'Golang'],
  ['HTML', 'languages', 'HTML5'],
  ['CSS', 'languages', 'CSS3'],
  ['React', 'frameworks', 'React JS'],
  ['React Native', 'frameworks'],
  ['Angular', 'frameworks', 'Angular JS'],
  ['Vue', 'frameworks', 'Vue JS'],
  ['Next.js', 'frameworks', 'Next'],
  ['Node.js', 'frameworks', 'Node'],
  ['Express', 'frameworks', 'Express JS'],
  ['Spring Boot', 'frameworks'],
  ['.NET', 'frameworks', 'dotnet', '.NET Core'],
  ['Tailwind CSS', 'frameworks', 'Tailwind'],
  ['scikit-learn', 'frameworks', 'sklearn'],
  ['SQL', 'databases', 'Structured Query Language'],
  ['MySQL', 'databases'],
  ['PostgreSQL', 'databases', 'Postgres'],
  ['MongoDB', 'databases', 'Mongo'],
  ['SQL Server', 'databases', 'MS SQL', 'Microsoft SQL Server', 'MS SQL Server'],
  ['Git', 'tools', 'Version control', 'Version control systems', 'Git version control'],
  ['GitHub', 'tools'],
  ['Docker', 'tools'],
  ['Kubernetes', 'tools', 'K8s'],
  ['AWS', 'tools', 'Amazon Web Services'],
  ['Azure', 'tools', 'Microsoft Azure'],
  ['Google Cloud', 'tools', 'GCP', 'Google Cloud Platform'],
  ['Excel', 'tools', 'Microsoft Excel', 'MS Excel'],
  ['Power BI', 'tools', 'Microsoft Power BI'],
  ['CI/CD', 'tools', 'CICD', 'CI CD'],
  ['REST APIs', 'other', 'REST', 'REST API', 'RESTful API', 'RESTful APIs'],
  ['Machine Learning', 'other', 'ML'],
  ['Object-Oriented Programming', 'other', 'OOP', 'OOPs'],
  ['Data Structures and Algorithms', 'other', 'DSA', 'Data Structures & Algorithms'],
]

// "React.js", "React JS" and "ReactJS" are the same. "C", "C++" and "C#" are not.
const simplify = (name) => name.toLowerCase().replace(/[\s._-]+/g, '') || name.toLowerCase()

const bySpelling = new Map(
  STANDARD.flatMap(([name, category, ...others]) =>
    [name, ...others].map((spelling) => [simplify(spelling), { name, category }]),
  ),
)

/** The standard `{ name, category }` for any spelling of a common skill, or undefined. */
export const findStandard = (name) => bySpelling.get(simplify(name))

/** The names of the common skills. */
export const STANDARD_NAMES = STANDARD.map(([name]) => name)

/** Two names with the same key are the same skill. */
export const skillKey = (name) => simplify(findStandard(name)?.name ?? name)
