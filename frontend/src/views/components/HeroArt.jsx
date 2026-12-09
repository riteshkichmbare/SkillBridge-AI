/* The home page picture: a bridge of skills from a student (the cap) to a job (the briefcase). */

// The bridge deck is a curve from the left cliff to the right one.
const START = [168, 292];
const TOP = [280, 214];
const END = [392, 292];
const PLANKS = 9;

function pointAt(t) {
  const at = i => (1 - t) ** 2 * START[i] + 2 * (1 - t) * t * TOP[i] + t ** 2 * END[i];
  const slope = i => 2 * (1 - t) * (TOP[i] - START[i]) + 2 * t * (END[i] - TOP[i]);
  return { x: at(0), y: at(1), angle: (Math.atan2(slope(1), slope(0)) * 180) / Math.PI };
}

const planks = Array.from({ length: PLANKS }, (_, i) => ({ ...pointAt((i + 0.5) / PLANKS), hue: 222 + (i * 44) / (PLANKS - 1) }));

function SkillCard({ x, y, turn, icon }) {
  return (
    <g transform={`translate(${x} ${y}) rotate(${turn})`} filter="url(#sb-shadow)">
      <rect className="ill-card" width="104" height="40" rx="12" />
      <circle cx="22" cy="20" r="11" fill="#22c55e" />
      <path d="M17 20.5l3.5 3.5 6.5-7" fill="none" stroke="#fff" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" />
      <rect className="ill-bar" x="40" y="13" width="40" height="6" rx="3" />
      <rect className="ill-bar soft" x="40" y="24" width="26" height="5" rx="2.5" />
      <text x="92" y="25" textAnchor="middle" fontSize="13" fontWeight="700" fill="#4f46e5">{icon}</text>
    </g>
  );
}

function Sparkle({ x, y, size = 8, className = 'ill-spark' }) {
  const s = size;
  return <path className={className} d={`M${x} ${y - s}Q${x + s * 0.18} ${y - s * 0.18} ${x + s} ${y}Q${x + s * 0.18} ${y + s * 0.18} ${x} ${y + s}Q${x - s * 0.18} ${y + s * 0.18} ${x - s} ${y}Q${x - s * 0.18} ${y - s * 0.18} ${x} ${y - s}Z`} />;
}

export default function HeroArt() {
  return (
    <svg className="hero-art" viewBox="0 0 560 460" role="img" aria-label="Illustration: a bridge made of skills leads from a student to a job, with a rocket taking off">
      <defs>
        <linearGradient id="sb-cliff" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#818cf8" />
          <stop offset="1" stopColor="#4f46e5" />
        </linearGradient>
        <linearGradient id="sb-brand" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#2563eb" />
          <stop offset="1" stopColor="#7c3aed" />
        </linearGradient>
        <linearGradient id="sb-flame" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#fbbf24" />
          <stop offset="1" stopColor="#f97316" stopOpacity="0" />
        </linearGradient>
        <filter id="sb-shadow" x="-30%" y="-30%" width="160%" height="180%">
          <feDropShadow dx="0" dy="6" stdDeviation="7" floodColor="#1e3a8a" floodOpacity=".16" />
        </filter>
      </defs>

      {/* Sky */}
      <circle className="ill-sky" cx="280" cy="236" r="206" />
      <circle className="ill-sky2" cx="372" cy="150" r="92" />
      <path className="ill-cloud" d="M70 150a22 22 0 0 1 40-12 18 18 0 0 1 30 14h-70z" />
      <path className="ill-cloud" d="M408 236a18 18 0 0 1 33-10 15 15 0 0 1 25 12h-58z" />
      <Sparkle x={120} y={92} size={9} />
      <Sparkle x={500} y={208} size={7} />
      <Sparkle x={236} y={56} size={6} />
      <circle className="ill-dot" cx="84" cy="230" r="3" />
      <circle className="ill-dot" cx="470" cy="300" r="2.5" />
      <circle className="ill-dot" cx="318" cy="40" r="2.5" />

      {/* Water under the bridge */}
      <path className="ill-water" d="M150 392q22-10 44 0t44 0 44 0 44 0 44 0 44 0v40H150z" />
      <path className="ill-water soft" d="M170 414q20-8 40 0t40 0 40 0 40 0 40 0 40 0" fill="none" strokeWidth="3" strokeLinecap="round" />

      {/* Cliffs */}
      <path fill="url(#sb-cliff)" d="M34 440V312q0-22 22-22h92q20 0 24 20l22 130z" />
      <path fill="url(#sb-cliff)" d="M526 440V312q0-22-22-22h-92q-20 0-24 20l-22 130z" />
      <path className="ill-grass" d="M56 290h92q18 0 22 16" fill="none" strokeWidth="6" strokeLinecap="round" />
      <path className="ill-grass" d="M504 290h-92q-18 0-22 16" fill="none" strokeWidth="6" strokeLinecap="round" />

      {/* Bridge: rails, ropes and skill planks */}
      <path d={`M${START[0]} ${START[1] - 40}Q${TOP[0]} ${TOP[1] - 52} ${END[0]} ${END[1] - 40}`} fill="none" stroke="url(#sb-brand)" strokeWidth="4" strokeLinecap="round" />
      {planks.map(({ x, y }, i) => (
        <line key={i} x1={x} y1={y} x2={x} y2={y - 40 + Math.abs(i - (PLANKS - 1) / 2) * 1.2 - 10} className="ill-rope" strokeWidth="2" />
      ))}
      <line x1={START[0]} y1={START[1] + 4} x2={START[0]} y2={START[1] - 46} stroke="#312e81" strokeWidth="6" strokeLinecap="round" />
      <line x1={END[0]} y1={END[1] + 4} x2={END[0]} y2={END[1] - 46} stroke="#312e81" strokeWidth="6" strokeLinecap="round" />
      {planks.map(({ x, y, angle, hue }, i) => (
        <rect key={i} x={x - 12} y={y - 7} width="24" height="15" rx="4" fill={`hsl(${hue} 80% 58%)`} transform={`rotate(${angle} ${x} ${y})`} />
      ))}

      {/* Student's cap on the left */}
      <g transform="translate(98 256)">
        <ellipse className="ill-shadow" cx="0" cy="32" rx="34" ry="6" />
        <path d="M-22 4v14q22 14 44 0V4z" fill="#312e81" />
        <path d="M0-16l42 16-42 16-42-16z" fill="#1e1b4b" />
        <path d="M30 4v18" stroke="#f59e0b" strokeWidth="3" strokeLinecap="round" />
        <circle cx="30" cy="25" r="4.5" fill="#f59e0b" />
      </g>

      {/* Job briefcase on the right */}
      <g transform="translate(462 248)">
        <ellipse className="ill-shadow" cx="0" cy="40" rx="36" ry="6" />
        <path d="M-12-4v-8q0-6 6-6h12q6 0 6 6v8" fill="none" stroke="#312e81" strokeWidth="5" />
        <rect x="-32" y="-4" width="64" height="44" rx="9" fill="url(#sb-brand)" />
        <path d="M-32 12h64" stroke="#fff" strokeOpacity=".35" strokeWidth="3" />
        <rect x="-7" y="6" width="14" height="12" rx="3" fill="#fbbf24" />
      </g>

      {/* Skills that are already learned */}
      <SkillCard x={150} y={128} turn={-6} icon="</>" />
      <SkillCard x={268} y={92} turn={3} icon="{ }" />
      <SkillCard x={196} y={182} turn={2} icon="SQL" />

      {/* Rocket from the logo, taking off */}
      <path className="ill-trail" d="M330 210q70-30 118-118" fill="none" strokeWidth="3" strokeDasharray="2 9" strokeLinecap="round" />
      <g transform="translate(466 76) rotate(45)">
        <path d="M-9 30q9 26 18 0z" fill="url(#sb-flame)" />
        <path d="M-12 14l-12 14 14-4zM12 14l12 14-14-4z" fill="#1e40af" />
        <path d="M0-34q18 18 14 48h-28q-4-30 14-48z" fill="url(#sb-brand)" />
        <circle cx="0" cy="-6" r="6.5" fill="#fff" />
        <circle cx="0" cy="-6" r="3.5" fill="#93c5fd" />
      </g>
    </svg>
  );
}
