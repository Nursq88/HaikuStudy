/* Штамп пройденной миссии: квадратная печать киноварью с двойной рамкой, силуэтом журавля и номером. */
import { C } from './palette';

export function Stamp({ n, size = 56, label, faded = false, className }: { n?: number | string; size?: number; label?: string; faded?: boolean; className?: string }) {
  return (
    <svg viewBox="0 0 64 64" width={size} height={size} className={['stamp', className].filter(Boolean).join(' ')} role={label ? 'img' : undefined} aria-label={label} aria-hidden={label ? undefined : true}>
      <defs>
        <filter id="stamp-grain" x="0" y="0" width="1" height="1">
          <feTurbulence type="fractalNoise" baseFrequency="0.9" numOctaves="2" seed="7" result="n" />
          <feColorMatrix in="n" type="matrix" values="0 0 0 0 0  0 0 0 0 0  0 0 0 0 0  0 0 0 -1.6 1.25" result="m" />
          <feComposite in="SourceGraphic" in2="m" operator="in" />
        </filter>
      </defs>
      <g transform="rotate(-6 32 32)" opacity={faded ? 0.28 : 1} filter="url(#stamp-grain)">
        <rect x="6" y="6" width="52" height="52" rx="5" fill="none" stroke={C.red} strokeWidth="4" />
        <rect x="12.5" y="12.5" width="39" height="39" rx="2" fill="none" stroke={C.red} strokeWidth="1.6" />
        <polygon points="17,26 26,36 23,37" fill={C.red} />
        <polygon points="23,37 30,33 37,37 30,41" fill={C.red} />
        <polygon points="34,36 37,37 42,22" fill={C.red} />
        <polygon points="41,23 43,21 45,26" fill={C.red} />
        <polygon points="27,35 33,35 24,19" fill={C.red} />
        {n !== undefined && (
          <text x="45" y="49" textAnchor="middle" fontSize="11" fontWeight="800" fill={C.red} fontFamily="Geologica Variable, sans-serif">
            {n}
          </text>
        )}
      </g>
    </svg>
  );
}
