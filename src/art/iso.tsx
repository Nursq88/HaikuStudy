/* Проекция в три четверти (изометрия 30°). Свет сверху слева: верх светлый, левая (+y) грань средняя, правая (+x) тёмная. */
import type { ReactNode } from 'react';
import { C } from './palette';

export const COS = Math.cos(Math.PI / 6);
export type V3 = [number, number, number];
export type Pt = [number, number];

export const P = (x: number, y: number, z: number): Pt => [(x - y) * COS, (x + y) * 0.5 - z];
export const pts = (a: Pt[]) => a.map((p) => `${p[0].toFixed(1)},${p[1].toFixed(1)}`).join(' ');

export interface Shade {
  top: string;
  left: string;
  right: string;
  line?: string;
}

export const SH = {
  steel: { top: C.steelLight, left: C.steel, right: C.steelDark, line: C.ink } as Shade,
  dark: { top: C.ink2, left: C.ink, right: '#0F1A1C', line: C.ink } as Shade,
  red: { top: '#DE5A45', left: C.red, right: C.red2, line: C.ink } as Shade,
  paper: { top: C.paper, left: C.paper2, right: C.paper3, line: C.ink } as Shade,
  teal: { top: '#2A8578', left: C.teal, right: '#0E4C44', line: C.ink } as Shade,
  rubber: { top: C.rubber2, left: C.rubber, right: '#161E1D', line: C.ink } as Shade,
  delrin: { top: '#F2F0E8', left: '#DCD8CB', right: '#C3BEAE', line: C.ink } as Shade,
};

export type Mode = 'solid' | 'draft';

const draftProps = { fill: 'none', stroke: C.red, strokeWidth: 1.6, strokeDasharray: '5 3', strokeLinejoin: 'round' as const };

/** Прямоугольный брусок: x0,y0,z0 — минимальный угол. */
export function Box({ at, size, sh = SH.steel, mode = 'solid', sw = 1.1 }: { at: V3; size: V3; sh?: Shade; mode?: Mode; sw?: number }) {
  const [x, y, z] = at;
  const [dx, dy, dz] = size;
  const top = [P(x, y, z + dz), P(x + dx, y, z + dz), P(x + dx, y + dy, z + dz), P(x, y + dy, z + dz)];
  const left = [P(x, y + dy, z), P(x + dx, y + dy, z), P(x + dx, y + dy, z + dz), P(x, y + dy, z + dz)];
  const right = [P(x + dx, y, z), P(x + dx, y + dy, z), P(x + dx, y + dy, z + dz), P(x + dx, y, z + dz)];
  if (mode === 'draft')
    return (
      <g>
        <polygon points={pts(top)} {...draftProps} />
        <polygon points={pts(left)} {...draftProps} />
        <polygon points={pts(right)} {...draftProps} />
      </g>
    );
  const line = sh.line ?? C.ink;
  return (
    <g strokeLinejoin="round" stroke={line} strokeWidth={sw}>
      <polygon points={pts(left)} fill={sh.left} />
      <polygon points={pts(right)} fill={sh.right} />
      <polygon points={pts(top)} fill={sh.top} />
    </g>
  );
}

/** Точки окружности в плоскости XZ (ось вдоль Y). r(θ) позволяет рисовать зубья. */
export function ringY(cx: number, y: number, cz: number, r: (t: number) => number, n = 48, phase = 0): Pt[] {
  const out: Pt[] = [];
  for (let i = 0; i < n; i++) {
    const t = phase + (i / n) * Math.PI * 2;
    const rr = r(t);
    out.push(P(cx + rr * Math.cos(t), y, cz + rr * Math.sin(t)));
  }
  return out;
}

/** Точки окружности в плоскости XY (ось вдоль Z) — горизонтальные диски. */
export function ringZ(cx: number, cy: number, z: number, r: number, n = 40): Pt[] {
  const out: Pt[] = [];
  for (let i = 0; i < n; i++) {
    const t = (i / n) * Math.PI * 2;
    out.push(P(cx + r * Math.cos(t), cy + r * Math.sin(t), z));
  }
  return out;
}

export function hull(points: Pt[]): Pt[] {
  const p = [...points].sort((a, b) => a[0] - b[0] || a[1] - b[1]);
  if (p.length < 3) return p;
  const cross = (o: Pt, a: Pt, b: Pt) => (a[0] - o[0]) * (b[1] - o[1]) - (a[1] - o[1]) * (b[0] - o[0]);
  const lower: Pt[] = [];
  for (const q of p) {
    while (lower.length >= 2 && cross(lower[lower.length - 2]!, lower[lower.length - 1]!, q) <= 0) lower.pop();
    lower.push(q);
  }
  const upper: Pt[] = [];
  for (let i = p.length - 1; i >= 0; i--) {
    const q = p[i]!;
    while (upper.length >= 2 && cross(upper[upper.length - 2]!, upper[upper.length - 1]!, q) <= 0) upper.pop();
    upper.push(q);
  }
  return [...lower.slice(0, -1), ...upper.slice(0, -1)];
}

/** Цилиндр с осью вдоль Y от y0 до y1 (y1 > y0 — ближняя к зрителю торцевая грань). */
export function CylY({
  cx,
  cz,
  y0,
  y1,
  r,
  band = C.steelDark,
  face = C.steelLight,
  mode = 'solid',
  children,
  rf,
}: {
  cx: number;
  cz: number;
  y0: number;
  y1: number;
  r: number;
  band?: string;
  face?: string;
  mode?: Mode;
  children?: ReactNode;
  rf?: (t: number) => number;
}) {
  const fr = rf ?? (() => r);
  const back = ringY(cx, y0, cz, fr, rf ? 96 : 40);
  const front = ringY(cx, y1, cz, fr, rf ? 96 : 40);
  const h = hull([...back, ...front]);
  if (mode === 'draft')
    return (
      <g>
        <polygon points={pts(h)} {...draftProps} />
        <polygon points={pts(front)} {...draftProps} />
      </g>
    );
  return (
    <g stroke={C.ink} strokeWidth={1.1} strokeLinejoin="round">
      <polygon points={pts(h)} fill={band} />
      <polygon points={pts(front)} fill={face} />
      {children}
    </g>
  );
}

/** Отверстие на вертикальной грани y = const. */
export function HoleY({ x, y, z, r = 2.2 }: { x: number; y: number; z: number; r?: number }) {
  return <polygon points={pts(ringY(x, y, z, () => r, 10))} fill={C.ink} stroke="none" opacity={0.85} />;
}

/** Отверстие на горизонтальной грани z = const. */
export function HoleZ({ x, y, z, r = 2.2 }: { x: number; y: number; z: number; r?: number }) {
  return <polygon points={pts(ringZ(x, y, z, r, 10))} fill={C.ink} stroke="none" opacity={0.85} />;
}

/** Головка винта M3 на вертикальной грани y = const. */
export function ScrewY({ x, y, z }: { x: number; y: number; z: number }) {
  return (
    <g>
      <polygon points={pts(ringY(x, y + 1.5, z, () => 3.6, 6, Math.PI / 6))} fill={C.steelLight} stroke={C.ink} strokeWidth={0.8} />
      <polygon points={pts(ringY(x, y + 1.6, z, () => 1.4, 6))} fill={C.ink} />
    </g>
  );
}
export function ScrewZ({ x, y, z }: { x: number; y: number; z: number }) {
  const ring = (r: number, n: number, zz: number) => {
    const o: Pt[] = [];
    for (let i = 0; i < n; i++) {
      const t = Math.PI / 6 + (i / n) * Math.PI * 2;
      o.push(P(x + r * Math.cos(t), y + r * Math.sin(t), zz));
    }
    return o;
  };
  return (
    <g>
      <polygon points={pts(ring(3.6, 6, z + 1.5))} fill={C.steelLight} stroke={C.ink} strokeWidth={0.8} />
      <polygon points={pts(ring(1.4, 6, z + 1.6))} fill={C.ink} />
    </g>
  );
}
