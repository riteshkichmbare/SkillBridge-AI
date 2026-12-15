import { useEffect, useLayoutEffect, useRef } from 'react';
import { ACCENTS, builderModel, hasText, points } from '../../models/builderModel';

// A4 at 96 dots an inch.
const PAGE = { width: 794, height: 1123 };
// The empty strips at the top and bottom of every page: 14mm each.
const MARGINS = 106;

/** Sets how roomy the paper is: 0 is normal, 1 the largest text and gaps, -1 the smallest. */
function setRoom(paper, room) {
  const grow = room > 0;
  paper.style.setProperty('--fs', 1 + room * (grow ? 0.2 : 0.08));
  paper.style.setProperty('--gap', 1 + room * (grow ? 2 : 0.4));
  paper.style.setProperty('--lh', 1.45 + room * (grow ? 0.25 : 0.1));
}

/**
 * Makes the resume fill one page: a short one gets larger text and gaps, and one that is a little too long
 * gets smaller ones. A resume that is still too long keeps the normal size. Returns the number of pages.
 */
function fitPage(paper) {
  // Without its smallest height, the paper is as tall as its text. A few dots are kept free for the printer.
  const tall = room => {
    setRoom(paper, room);
    return paper.offsetHeight;
  };
  const limit = PAGE.height - 6;
  paper.classList.add('measuring');
  let pages = 1;
  if (tall(1) > limit) {
    if (tall(-1) > limit) {
      pages = Math.max(2, Math.ceil((tall(0) - MARGINS) / (PAGE.height - MARGINS)));
    } else {
      let [fits, over] = [-1, 1];
      for (let i = 0; i < 7; i++) {
        const middle = (fits + over) / 2;
        if (tall(middle) > limit) over = middle;
        else fits = middle;
      }
      setRoom(paper, fits);
    }
  }
  paper.classList.remove('measuring');
  paper.style.setProperty('--pages', pages);
  return pages;
}

/** An A4 sheet at its real size, shrunk to fit the space it is in. Tells `onPages` how many pages it fills. */
export function Sheet({ children, onPages, label }) {
  const box = useRef(null);
  const paper = useRef(null);
  const fit = () => {
    const width = box.current?.clientWidth;
    // Not on screen, or a test without a layout.
    if (!width || !paper.current.offsetHeight) return;
    const pages = fitPage(paper.current);
    const scale = Math.min(1, width / PAGE.width);
    box.current.style.setProperty('--scale', scale);
    box.current.style.setProperty('--sheet-height', `${paper.current.offsetHeight * scale}px`);
    onPages?.(pages);
  };
  // After every change to the resume.
  useLayoutEffect(fit);
  useEffect(() => {
    // The text takes other space once its font has arrived.
    document.fonts?.ready.then(fit);
    if (typeof ResizeObserver !== 'function') return undefined;
    const watch = new ResizeObserver(fit);
    watch.observe(box.current);
    return () => watch.disconnect();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  return (
    <div className="rb-sheet" ref={box} {...(label && { role: 'group', 'aria-label': label, tabIndex: 0 })}>
      <div className="rb-scale" ref={paper}>{children}</div>
    </div>
  );
}

/** A link on the paper. `plain` shows its text only. */
function PaperLink({ to, href = builderModel.href(to), plain }) {
  const text = builderModel.shortLink(to);
  return plain ? <span>{text}</span> : <a href={href} target="_blank" rel="noreferrer" tabIndex={-1}>{text}</a>;
}

function Points({ text }) {
  const list = points(text);
  return list.length ? <ul className="rbp-points">{list.map((p, i) => <li key={i}>{p}</li>)}</ul> : null;
}

function Entry({ title, sub, side, children }) {
  return (
    <div className="rbp-entry">
      {[title, sub, side].some(hasText) && (
        <p className="rbp-line">
          <span>{hasText(title) && <b>{title}</b>}{hasText(title) && hasText(sub) && ', '}{sub}</span>
          {hasText(side) && <span className="rbp-side">{side}</span>}
        </p>
      )}
      {children}
    </div>
  );
}

const Section = ({ title, children }) => (
  <section className="rbp-section"><h3>{title}</h3><div>{children}</div></section>
);

/** The resume as it is printed. `plain` leaves out the links, for small pictures of it. */
export default function ResumePaper({ draft, plain = false }) {
  const { template, accent, content: c } = draft;
  const { color } = ACCENTS.find(a => a.id === accent) || ACCENTS[0];
  const contact = [
    hasText(c.email) && <PaperLink to={c.email} href={`mailto:${c.email.trim()}`} plain={plain} />,
    hasText(c.phone) && c.phone,
    hasText(c.city) && c.city,
    ...['linkedin', 'github', 'portfolio'].map(key => hasText(c[key]) && <PaperLink to={c[key]} plain={plain} />),
  ].filter(Boolean);
  const filled = key => c[key].filter(item => !builderModel.isEmptyItem(item));
  const [education, experience, projects, certificates] = ['education', 'experience', 'projects', 'certificates'].map(filled);

  const name = (
    <>
      <h2 className={hasText(c.name) ? '' : 'rbp-hint'}>{hasText(c.name) ? c.name : 'Your name'}</h2>
      {hasText(c.headline) && <p className="rbp-headline">{c.headline}</p>}
    </>
  );
  const contacts = !!contact.length && <ul className="rbp-contact">{contact.map((item, i) => <li key={i}>{item}</li>)}</ul>;

  const parts = {
    summary: hasText(c.summary) && <Section title="Summary"><p>{c.summary}</p></Section>,
    education: !!education.length && (
      <Section title="Education">
        {education.map((e, i) => (
          <Entry key={i} title={e.degree} sub={e.school} side={builderModel.dates(e.start, e.end)}>{hasText(e.note) && <p>{e.note}</p>}</Entry>
        ))}
      </Section>
    ),
    experience: !!experience.length && (
      <Section title="Experience">
        {experience.map((e, i) => (
          <Entry key={i} title={e.role} sub={e.org} side={builderModel.dates(e.start, e.end)}><Points text={e.details} /></Entry>
        ))}
      </Section>
    ),
    projects: !!projects.length && (
      <Section title="Projects">
        {projects.map((p, i) => (
          <Entry key={i} title={p.name} sub={p.tools}>
            <Points text={p.details} />
            {hasText(p.link) && <p className="rbp-link"><PaperLink to={p.link} plain={plain} /></p>}
          </Entry>
        ))}
      </Section>
    ),
    skills: !!c.skills.length && (
      <Section title="Skills">
        {template === 'sidebar' ? <ul className="rbp-list">{c.skills.map(s => <li key={s}>{s}</li>)}</ul> : <p>{c.skills.join(', ')}</p>}
      </Section>
    ),
    certificates: !!certificates.length && (
      <Section title="Certificates">
        {certificates.map((x, i) => <Entry key={i} title={x.name} sub={x.issuer} side={x.year} />)}
      </Section>
    ),
    achievements: !!points(c.achievements).length && <Section title="Achievements"><Points text={c.achievements} /></Section>,
    languages: hasText(c.languages) && <Section title="Languages"><p>{c.languages}</p></Section>,
  };

  return (
    <article className={`rb-paper t-${template}`} style={{ '--accent': color }}>
      {template === 'sidebar' ? (
        <>
          {/* First in the file, so a program that reads the PDF starts with the name. */}
          <div className="rbp-main">
            <header className="rbp-head">{name}</header>
            {parts.summary}{parts.education}{parts.experience}{parts.projects}{parts.achievements}
          </div>
          <div className="rbp-aside">
            {contacts && <Section title="Contact">{contacts}</Section>}
            {parts.skills}{parts.languages}{parts.certificates}
          </div>
        </>
      ) : (
        <>
          <header className="rbp-head">{name}{contacts}</header>
          {parts.summary}{parts.education}{parts.experience}{parts.projects}{parts.skills}{parts.certificates}{parts.achievements}{parts.languages}
        </>
      )}
    </article>
  );
}
