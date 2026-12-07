/* Сэн — бумажный журавль из киноварного листа с тёмным шестигранным шарниром на сгибе крыла.
 * Оригинальный персонаж HaikuStudy (не официальный логотип команды). */
import { memo } from 'react';
import { C } from './palette';

export type Pose = 'watch' | 'point' | 'think' | 'stamp' | 'fly' | 'tilt';

type Pt = [number, number];
interface PoseDef {
  tail: Pt;
  neck: Pt;
  head: [Pt, Pt, Pt];
  wing: Pt;
  wing2?: Pt;
  tilt?: number;
  stamp?: boolean;
}

const POSES: Record<Pose, PoseDef> = {
  watch: { tail: [14, 50], neck: [94, 36], head: [[91, 38], [96, 33], [106, 42]], wing: [28, 58] },
  point: { tail: [12, 54], neck: [112, 58], head: [[109, 55], [114, 56], [119, 66]], wing: [40, 30] },
  think: { tail: [16, 48], neck: [88, 30], head: [[86, 33], [91, 28], [80, 40]], wing: [30, 56], tilt: -4 },
  stamp: { tail: [14, 44], neck: [104, 96], head: [[100, 94], [106, 92], [108, 102]], wing: [46, 14], stamp: true },
  fly: { tail: [6, 62], neck: [110, 46], head: [[107, 44], [112, 43], [118, 52]], wing: [30, 10], wing2: [62, 4], tilt: -6 },
  tilt: { tail: [14, 46], neck: [104, 62], head: [[101, 60], [106, 59], [104, 72]], wing: [28, 56], tilt: 5 },
};

const s = (p: Pt[]) => p.map((q) => q.join(',')).join(' ');

function hexagon(cx: number, cy: number, r: number) {
  const out: Pt[] = [];
  for (let i = 0; i < 6; i++) {
    const t = Math.PI / 6 + (i * Math.PI) / 3;
    out.push([+(cx + r * Math.cos(t)).toFixed(2), +(cy + r * Math.sin(t)).toFixed(2)]);
  }
  return out;
}

export const Sen = memo(function Sen({ pose = 'watch', size = 96, title, className }: { pose?: Pose; size?: number; title?: string; className?: string }) {
  const d = POSES[pose];
  const B1: Pt = [38, 78];
  const B2: Pt = [60, 66];
  const B3: Pt = [82, 78];
  const B4: Pt = [60, 88];
  const wr1: Pt = [50, 70];
  const wr2: Pt = [70, 70];
  const midWing: Pt = [(wr1[0] + wr2[0]) / 2 + 2, 70];
  return (
    <svg
      viewBox="0 0 124 116"
      width={size}
      height={(size * 116) / 124}
      className={['sen', `sen-${pose}`, className].filter(Boolean).join(' ')}
      role={title ? 'img' : 'presentation'}
      aria-label={title}
      aria-hidden={title ? undefined : true}
    >
      {title && <title>{title}</title>}
      <g transform={`rotate(${d.tilt ?? 0} 60 80)`} stroke={C.ink} strokeWidth={1.3} strokeLinejoin="round">
        {d.wing2 && (
          <g>
            <polygon points={s([wr1, wr2, d.wing2])} fill={C.red2} />
          </g>
        )}
        {/* хвост */}
        <polygon points={s([B1, [50, 71], d.tail])} fill={C.red} />
        <line x1={44} y1={75} x2={d.tail[0]} y2={d.tail[1]} stroke={C.red2} strokeWidth={1} />
        {/* тело: верхняя грань светлее, нижняя — в тени */}
        <polygon points={s([B1, B2, B3])} fill={C.red} />
        <polygon points={s([B1, B4, B3])} fill={C.red2} />
        {/* шея и голова с загибом клюва */}
        <polygon points={s([[70, 71], B3, d.neck])} fill={C.red} />
        <line x1={76} y1={74.5} x2={d.neck[0]} y2={d.neck[1]} stroke={C.red2} strokeWidth={1} />
        <polygon points={s(d.head)} fill={C.red} />
        {/* крыло: лицевая сторона киноварь, изнанка светлая бумага, сгиб тёмный */}
        <polygon points={s([wr1, wr2, d.wing])} fill={C.red} />
        <polygon points={s([wr1, midWing, d.wing])} fill={C.underside} />
        <line x1={midWing[0]} y1={midWing[1]} x2={d.wing[0]} y2={d.wing[1]} stroke={C.ink} strokeWidth={1.1} />
        <polygon points={s(hexagon(midWing[0], 69.5, 3.6))} fill={C.ink} stroke="none" />
        <circle cx={midWing[0]} cy={69.5} r={1.1} fill={C.steel} stroke="none" />
        {d.stamp && (
          <g className="sen-stampblock">
            <rect x={100} y={100} width={14} height={10} rx={1.2} fill={C.ink2} />
            <rect x={100} y={108} width={14} height={3} fill={C.red} stroke="none" />
          </g>
        )}
      </g>
    </svg>
  );
});

/** Сэн в 24 px: упрощённый силуэт для иконки и favicon. */
export function SenMark({ size = 24, className }: { size?: number; className?: string }) {
  return (
    <svg viewBox="0 0 32 32" width={size} height={size} className={className} aria-hidden="true">
      <polygon points="4,10 13,21 9,22" fill={C.red} />
      <polygon points="9,22 16,18 23,22 16,26" fill={C.red} />
      <polygon points="16,26 23,22 9,22" fill={C.red2} />
      <polygon points="20,21 23,22 27,7" fill={C.red} />
      <polygon points="26,8 27.5,6 30,10.5" fill={C.red} />
      <polygon points="13,20 19,20 10,4" fill={C.red} />
      <polygon points="13,20 16,20 10,4" fill={C.underside} />
      <polygon points={hexagon(16, 20, 1.8).map((p) => p.join(',')).join(' ')} fill={C.ink} />
    </svg>
  );
}
