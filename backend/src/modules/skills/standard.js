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
  ['PHP', 'languages'],
  ['Kotlin', 'languages'],
  ['Dart', 'languages'],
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
  ['Bootstrap', 'frameworks'],
  ['jQuery', 'frameworks'],
  ['Redux', 'frameworks'],
  ['Django', 'frameworks'],
  ['Flask', 'frameworks'],
  ['Laravel', 'frameworks'],
  ['ASP.NET', 'frameworks', 'ASP.NET Core'],
  ['Flutter', 'frameworks'],
  ['Pandas', 'frameworks'],
  ['NumPy', 'frameworks'],
  ['scikit-learn', 'frameworks', 'sklearn'],
  ['SQL', 'databases', 'Structured Query Language'],
  ['MySQL', 'databases'],
  ['PostgreSQL', 'databases', 'Postgres'],
  ['MongoDB', 'databases', 'Mongo'],
  ['Firebase', 'databases'],
  ['SQLite', 'databases'],
  ['Redis', 'databases'],
  ['SQL Server', 'databases', 'MS SQL', 'Microsoft SQL Server', 'MS SQL Server'],
  ['Git', 'tools', 'Version control', 'Version control systems', 'Git version control'],
  ['GitHub', 'tools'],
  ['Docker', 'tools'],
  ['Kubernetes', 'tools', 'K8s'],
  ['AWS', 'tools', 'Amazon Web Services'],
  ['Azure', 'tools', 'Microsoft Azure'],
  ['Google Cloud', 'tools', 'GCP', 'Google Cloud Platform'],
  ['Excel', 'tools', 'Microsoft Excel', 'MS Excel'],
  ['PowerPoint', 'tools', 'Microsoft PowerPoint', 'MS PowerPoint'],
  ['Tableau', 'tools'],
  ['Linux', 'tools'],
  ['Postman', 'tools'],
  ['Jira', 'tools'],
  ['Selenium', 'tools'],
  ['Figma', 'tools'],
  ['Photoshop', 'tools', 'Adobe Photoshop'],
  ['Canva', 'tools'],
  ['WordPress', 'tools'],
  ['Tally', 'tools', 'Tally ERP', 'TallyPrime'],
  ['Power BI', 'tools', 'Microsoft Power BI'],
  ['CI/CD', 'tools', 'CICD', 'CI CD'],
  ['REST APIs', 'other', 'REST', 'REST API', 'RESTful API', 'RESTful APIs'],
  ['Machine Learning', 'other', 'ML'],
  ['UI/UX Design', 'other', 'UI/UX', 'UI UX', 'UX/UI', 'UX/UI Design'],
  ['SEO', 'other', 'Search Engine Optimization'],
  ['Digital Marketing', 'other'],
  ['Data Analysis', 'other', 'Data Analytics'],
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

/** Every way of writing a skill: all spellings of a common skill, or only the name itself. */
export function spellingsOf(name) {
  const standard = findStandard(name)
  const row = standard && STANDARD.find(([first]) => first === standard.name)
  return row ? [row[0], ...row.slice(2), name] : [name]
}

/**
 * Several skills written as one, like "HTML/CSS/JavaScript", as a list of single names. It only splits when every
 * part is a common skill, so "CI/CD" and "PL/SQL" stay whole.
 */
export function splitSkills(name) {
  if (findStandard(name)) return [name]
  const parts = name.split(/\s*[/,;|]\s*|\s+(?:and|&|\+)\s+/i).filter(Boolean)
  return parts.length > 1 && parts.every(findStandard) ? parts : [name]
}

/** The common skills as `{ name, also }`, for a list to choose from. `also` holds other spellings. */
export const skillOptions = () => STANDARD.map(([name, , ...also]) => ({ name, also }))

/** The names of the common skills. */
export const STANDARD_NAMES = STANDARD.map(([name]) => name)

/** Two names with the same key are the same skill. */
export const skillKey = (name) => simplify(findStandard(name)?.name ?? name)
