import { useId } from 'react';

/** Code-native SVG: the same character at every size, with CSS-only motion. */
export type MascotMood = 'happy' | 'thinking' | 'wink' | 'oops';
export function Mascot({ size = 42, className = '', mood = 'happy' }: { size?: number; className?: string; mood?: MascotMood }) {
  const id = useId().replace(/:/g, '');
  return <svg width={size} height={size} viewBox="0 0 100 100" fill="none" aria-hidden="true" data-expression={mood} className={`move-mascot mascot-${mood} ${className}`}>
    <defs>
      <linearGradient id={`shell${id}`} x1="20" y1="15" x2="85" y2="90" gradientUnits="userSpaceOnUse"><stop stopColor="#cdb4ff"/><stop offset=".48" stopColor="#a16af1"/><stop offset="1" stopColor="#7542d1"/></linearGradient>
      <linearGradient id={`face${id}`} x1="31" y1="34" x2="74" y2="71" gradientUnits="userSpaceOnUse"><stop stopColor="#342153"/><stop offset="1" stopColor="#211632"/></linearGradient>
    </defs>
    <ellipse cx="50" cy="92" rx="24" ry="4" fill="#8255c8" opacity=".12" className="mascot-shadow"/>
    <g className="mascot-body">
      <path d="M50 22V15" stroke="#ad83f1" strokeWidth="4" strokeLinecap="round"/><circle cx="50" cy="11" r="5" fill="#dfb8ff"/>
      <rect x="9" y="42" width="12" height="24" rx="6" fill="#a576e6"/><rect x="79" y="42" width="12" height="24" rx="6" fill="#a576e6"/>
      <rect x="17" y="24" width="66" height="58" rx="23" fill={`url(#shell${id})`} stroke="#d8baff" strokeWidth="1.5"/>
      <rect x="25" y="34" width="50" height="37" rx="15" fill={`url(#face${id})`}/>
      <g className="mascot-eyes">
        {mood === 'thinking' ? <g className="mascot-looking"><circle cx="39" cy="49" r="3.3" fill="#f2deff"/><circle cx="60" cy="49" r="3.3" fill="#f2deff"/><path d="m56 41 8-2" stroke="#d5b4ff" strokeWidth="2" strokeLinecap="round"/></g>
          : mood === 'oops' ? <><path d="m34 45 9 3m14 0 9-3" stroke="#f2deff" strokeWidth="2.5" strokeLinecap="round"/><circle cx="39" cy="51" r="2.5" fill="#f2deff"/><circle cx="61" cy="51" r="2.5" fill="#f2deff"/></>
          : mood === 'wink' ? <><path d="M35 49q4-6 8 0M57 48l8 2-8 2" stroke="#f2deff" strokeWidth="3.5" strokeLinecap="round" strokeLinejoin="round"/></>
          : <path d="M35 49q4-6 8 0M57 49q4-6 8 0" stroke="#f2deff" strokeWidth="3.5" strokeLinecap="round"/>}
      </g>
      {mood === 'thinking' ? <ellipse cx="51" cy="61" rx="3.2" ry="3.7" stroke="#dfb8ff" strokeWidth="2"/>
        : mood === 'oops' ? <path d="M45 62q5-4 10 0" stroke="#dfb8ff" strokeWidth="2.5" strokeLinecap="round"/>
        : <path className="mascot-smile" d="M43 58q7 9 14 0" stroke="#dfb8ff" strokeWidth="2.5" strokeLinecap="round"/>}
      <ellipse cx="32" cy="57" rx="4" ry="2" fill="#d08cf0" opacity=".45"/><ellipse cx="68" cy="57" rx="4" ry="2" fill="#d08cf0" opacity=".45"/>
      <path d="M37 82v4M63 82v4" stroke="#b38aee" strokeWidth="8" strokeLinecap="round"/>
      {mood === 'wink' && <g className="mascot-wave"><path d="m82 70 10-13" stroke="#c2a0fa" strokeWidth="7" strokeLinecap="round"/><path d="m91 58-1-6m2 5 4-4" stroke="#ddc6ff" strokeWidth="3.5" strokeLinecap="round"/></g>}
      {mood === 'thinking' && <g className="mascot-thought"><circle cx="85" cy="28" r="3" fill="#d8baff"/><circle cx="92" cy="17" r="5" fill="#e9d5ff" opacity=".8"/></g>}
      {mood === 'oops' && <path d="M78 30q-5 6 0 8 5-2 0-8" fill="#d9c1ff" className="mascot-teardrop"/>}
      <path d="m82 22 2-5 2 5 5 2-5 2-2 5-2-5-5-2Z" fill="#d3a0fb" className="mascot-spark"/>
    </g>
  </svg>;
}
