// A resume from the resume builder as one LaTeX file, for Overleaf or any LaTeX setup. Standard packages only.

const SPECIAL = { '\\': '\\textbackslash{}', '&': '\\&', '%': '\\%', $: '\\$', '#': '\\#', _: '\\_', '{': '\\{', '}': '\\}', '~': '\\textasciitilde{}', '^': '\\textasciicircum{}' };

/** Text that LaTeX prints as it is: every special character escaped. */
export const escapeLatex = text => String(text ?? '').trim().replace(/[\\&%$#_{}~^]/g, ch => SPECIAL[ch]);

const filled = value => String(value ?? '').trim() !== '';
const points = details => String(details || '').split('\n').map(l => l.replace(/^\s*[-•*]\s*/, '').trim()).filter(Boolean);
const dates = (start, end) => [start, end].filter(filled).map(escapeLatex).join(' -- ');
const isEmpty = item => !Object.values(item).some(filled);

/** A link: always http or https. The address needs %, # and \ escaped, the text everything. */
function link(address, label = address) {
  const url = /^https?:\/\//i.test(address.trim()) ? address.trim() : `https://${address.trim()}`;
  const shown = label.trim().replace(/^https?:\/\/(www\.)?/i, '').replace(/\/$/, '');
  return `\\href{${url.replace(/[\\%#{}]/g, ch => `\\${ch}`)}}{${escapeLatex(shown)}}`;
}

const list = lines => (lines.length ? `\\begin{itemize}\n${lines.map(l => `  \\item ${escapeLatex(l)}`).join('\n')}\n\\end{itemize}\n` : '');

/** One entry: bold title on the left, dates on the right, a line under it, then points. */
const entry = (title, right, under, lines) =>
  `\\textbf{${title}}${right ? ` \\hfill ${right}` : ''}\\\\\n${under ? `${under}\n` : ''}${list(lines)}\\smallskip\n`;

const section = (title, body) => (body.trim() ? `\\section*{${title}}\n${body}\n` : '');

export function toLatex(c) {
  const contact = [
    c.email && `\\href{mailto:${c.email.trim().replace(/[\\%#{}]/g, ch => `\\${ch}`)}}{${escapeLatex(c.email)}}`,
    filled(c.phone) && escapeLatex(c.phone),
    filled(c.city) && escapeLatex(c.city),
    ...['linkedin', 'github', 'portfolio'].filter(key => filled(c[key])).map(key => link(c[key])),
  ].filter(Boolean);

  const education = (c.education || []).filter(e => !isEmpty(e))
    .map(e => entry(escapeLatex(e.degree), dates(e.start, e.end), [e.school, e.note].filter(filled).map(escapeLatex).join(', '), [])).join('');
  const experience = (c.experience || []).filter(e => !isEmpty(e))
    .map(e => entry(escapeLatex(e.role), dates(e.start, e.end), filled(e.org) ? `\\textit{${escapeLatex(e.org)}}` : '', points(e.details))).join('');
  const projects = (c.projects || []).filter(p => !isEmpty(p))
    .map(p => entry(escapeLatex(p.name), filled(p.link) ? link(p.link) : '', filled(p.tools) ? `\\textit{${escapeLatex(p.tools)}}` : '', points(p.details))).join('');
  const certificates = (c.certificates || []).filter(x => !isEmpty(x))
    .map(x => [x.name, x.issuer, x.year].filter(filled).map(escapeLatex).join(', '));

  return `\\documentclass[11pt,a4paper]{article}
\\usepackage[margin=1.8cm]{geometry}
\\usepackage[T1]{fontenc}
\\usepackage[utf8]{inputenc}
\\usepackage{enumitem}
\\usepackage{titlesec}
\\usepackage[hidelinks]{hyperref}
\\setlist[itemize]{leftmargin=1.2em, itemsep=1pt, topsep=2pt}
\\titleformat{\\section}{\\large\\bfseries}{}{0pt}{}[\\titlerule]
\\titlespacing*{\\section}{0pt}{10pt}{5pt}
\\pagestyle{empty}
\\setlength{\\parindent}{0pt}

\\begin{document}

\\begin{center}
{\\LARGE\\bfseries ${escapeLatex(c.name) || 'Your Name'}}\\\\
${filled(c.headline) ? `${escapeLatex(c.headline)}\\\\\n` : ''}${contact.join(' \\textbar{} ')}
\\end{center}

${section('Summary', filled(c.summary) ? `${escapeLatex(c.summary)}\n` : '')}${section('Education', education)}${section('Experience', experience)}${section('Projects', projects)}${section('Skills', (c.skills || []).length ? `${c.skills.map(escapeLatex).join(', ')}\n` : '')}${section('Certificates', list(certificates))}${section('Achievements', list(points(c.achievements)))}${section('Languages', filled(c.languages) ? `${escapeLatex(c.languages)}\n` : '')}\\end{document}
`;
}
