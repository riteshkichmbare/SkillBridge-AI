import { expect, test } from 'vitest';
import { escapeLatex, toLatex } from './models/latex';

const EMPTY = { name: '', headline: '', email: '', phone: '', city: '', linkedin: '', github: '', portfolio: '', summary: '', education: [], experience: [], projects: [], skills: [], certificates: [], languages: '', achievements: '' };

test('escapes every special character of LaTeX', () => {
  expect(escapeLatex('R&D 100% $5 #1 a_b {x} ~ ^ C:\\new')).toBe(
    'R\\&D 100\\% \\$5 \\#1 a\\_b \\{x\\} \\textasciitilde{} \\textasciicircum{} C:\\textbackslash{}new',
  );
});

test('a full resume becomes one document, and empty sections are left out', () => {
  const tex = toLatex({
    ...EMPTY,
    name: 'Asha Verma', email: 'asha_v@example.com', phone: '+91 98765 43210', github: 'github.com/asha',
    summary: 'Web developer who cut load time by 40%.',
    experience: [{ role: 'Intern', org: 'Acme & Co', start: 'Jan 2025', end: 'Jun 2025', details: '- Built 12 screens in React\n- Wrote tests' }, { role: '', org: '', start: '', end: '', details: '' }],
    skills: ['C#', 'Node.js'],
  });
  expect(tex.startsWith('\\documentclass')).toBe(true);
  expect(tex.trim().endsWith('\\end{document}')).toBe(true);
  expect(tex).toContain('{\\LARGE\\bfseries Asha Verma}');
  expect(tex).toContain('\\href{mailto:asha_v@example.com}{asha\\_v@example.com}');
  expect(tex).toContain('\\href{https://github.com/asha}{github.com/asha}');
  expect(tex).toContain('cut load time by 40\\%.');
  expect(tex).toContain('\\textit{Acme \\& Co}');
  expect(tex).toContain('\\item Built 12 screens in React');
  expect(tex).toContain('C\\#, Node.js');
  for (const empty of ['Education', 'Projects', 'Certificates', 'Achievements', 'Languages']) expect(tex).not.toContain(`\\section*{${empty}}`);
  // Only one "Intern" entry: the empty job is skipped.
  expect(tex.match(/\\textbf\{/g)).toHaveLength(1);
});

test('a link can never run script', () => {
  expect(toLatex({ ...EMPTY, portfolio: 'javascript:alert(1)' })).toContain('\\href{https://javascript:alert(1)}');
});
