/* Штамп пройденной миссии: квадратная печать с двойной рамкой, силуэтом ласточки Haiku и номером. */
import { C } from './palette';
import { SWALLOW, SWALLOW_W } from './swallowPaths';

export function Stamp({ n, size = 56, label, faded = false, className }: { n?: number | string; size?: number; label?: string; faded?: boolean; className?: string }) {
  const k = 0.36;
  return (
    <svg viewBox="0 0 64 64" width={size} height={size} className={['stamp', className].filter(Boolean).join(' ')} role={label ? 'img' : undefined} aria-label={label} aria-hidden={label ? undefined : true}>
      <defs>
        <filter id="stamp-grain" x="0" y="0" width="1" height="1">
          <feTurbulence type="fractalNoise" baseFrequency="0.9" numOctaves="2" seed="7" result="n" />
          <feColorMatrix in="n" type="matrix" values="0 0 0 0 0  0 0 0 0 0  0 0 0 0 0  0 0 0 -0.9 1.2" result="m" />
          <feComposite in="SourceGraphic" in2="m" operator="in" />
        </filter>
      </defs>
      <g transform="rotate(-6 32 32)" opacity={faded ? 0.28 : 1} filter="url(#stamp-grain)">
        <rect x="6" y="6" width="52" height="52" rx="5" fill="none" stroke={C.stamp} strokeWidth="4" />
        <rect x="12.5" y="12.5" width="39" height="39" rx="2" fill="none" stroke={C.stamp} strokeWidth="1.6" />
        <path d={SWALLOW.sil} fill={C.stamp} transform={`translate(${32 - (SWALLOW_W * k) / 2} 14) scale(${k})`} />
        {n !== undefined && (
          <text x="45" y="49" textAnchor="middle" fontSize="11" fontWeight="800" fill={C.stamp} fontFamily="Geologica Variable, sans-serif">
            {n}
          </text>
        )}
      </g>
    </svg>
  );
}
