/* Плоские чертежи деталей (вид сверху/сбоку/с торца) в едином стиле: тонкий контур, плоские грани, свет сверху слева. */
import type { ReactNode } from 'react';
import { C } from './palette';

const SW = 1.4;

/** Швеллер/профиль сверху или сбоку: полоса с рядом отверстий шагом 8 мм (в px = 8*k). */
export function Channel({ x, y, len, w = 16, vertical = false, holes = true, k = 1, fill = C.steel, mark, mode }: { x: number; y: number; len: number; w?: number; vertical?: boolean; holes?: boolean; k?: number; fill?: string; mark?: boolean; mode?: 'draft' }) {
  const W = vertical ? w : len;
  const H = vertical ? len : w;
  const n = Math.floor(len / (8 * k)) - 1;
  const hs: ReactNode[] = [];
  if (holes && mode !== 'draft')
    for (let i = 1; i <= n; i++) {
      const cx = vertical ? x + w / 2 : x + i * 8 * k;
      const cy = vertical ? y + i * 8 * k : y + w / 2;
      hs.push(<circle key={i} cx={cx} cy={cy} r={Math.max(1.2, 1.5 * k)} fill={C.ink} opacity={0.75} />);
    }
  if (mode === 'draft') return <rect x={x} y={y} width={W} height={H} fill="none" stroke={C.red} strokeWidth={1.6} strokeDasharray="5 3" />;
  return (
    <g>
      <rect x={x} y={y} width={W} height={H} rx={1} fill={fill} stroke={mark ? C.red : C.ink} strokeWidth={mark ? 2.4 : SW} />
      <rect x={vertical ? x : x + 1} y={vertical ? y + 1 : y} width={vertical ? w * 0.28 : W - 2} height={vertical ? H - 2 : w * 0.28} fill={C.steelLight} opacity={0.8} />
      {hs}
    </g>
  );
}

/** Торец 15-мм профиля: квадрат с пазами со всех четырёх сторон. */
export function ExtrusionEnd({ cx, cy, s = 60 }: { cx: number; cy: number; s?: number }) {
  const h = s / 2;
  const slot = s * 0.22;
  const d = s * 0.22;
  return (
    <g stroke={C.ink} strokeWidth={SW} strokeLinejoin="round">
      <rect x={cx - h} y={cy - h} width={s} height={s} rx={3} fill={C.steel} />
      <rect x={cx - h} y={cy - h} width={s} height={s * 0.3} rx={3} fill={C.steelLight} stroke="none" />
      {[0, 90, 180, 270].map((a) => (
        <g key={a} transform={`rotate(${a} ${cx} ${cy})`}>
          <path d={`M${cx - slot / 2} ${cy - h} v${d} h-${slot * 0.25} v${d * 0.6} h${slot * 1.5} v-${d * 0.6} h-${slot * 0.25} v-${d} z`} fill={C.paper} />
        </g>
      ))}
      <circle cx={cx} cy={cy} r={s * 0.1} fill={C.paper} />
    </g>
  );
}

/** Торец U-швеллера. */
export function ChannelEnd({ cx, cy, s = 60 }: { cx: number; cy: number; s?: number }) {
  const h = s / 2;
  const t = s * 0.09;
  return (
    <path
      d={`M${cx - h} ${cy - h} h${t} v${s - t} h${s - 2 * t} v-${s - t} h${t} v${s} h-${s} z`}
      fill={C.steel}
      stroke={C.ink}
      strokeWidth={SW}
      strokeLinejoin="round"
    />
  );
}

/** Уголок 90° (вид сбоку) с отверстиями. */
export function Bracket({ x, y, s = 40, mark }: { x: number; y: number; s?: number; mark?: boolean }) {
  const t = s * 0.12;
  return (
    <g>
      <path d={`M${x} ${y} h${t} v${s - t} h${s - t} v${t} h-${s} z`} fill={C.steelLight} stroke={mark ? C.red : C.ink} strokeWidth={mark ? 2.4 : SW} strokeLinejoin="round" />
      <circle cx={x + t / 2} cy={y + s * 0.3} r={1.6} fill={C.ink} />
      <circle cx={x + t / 2} cy={y + s * 0.6} r={1.6} fill={C.ink} />
      <circle cx={x + s * 0.45} cy={y + s - t / 2} r={1.6} fill={C.ink} />
      <circle cx={x + s * 0.75} cy={y + s - t / 2} r={1.6} fill={C.ink} />
    </g>
  );
}

/** Винт M3 с шестигранной головкой под ключ, вид сбоку (горизонтально, головка слева). */
export function Screw({ x, y, len = 40, head = 10 }: { x: number; y: number; len?: number; head?: number }) {
  const th: ReactNode[] = [];
  for (let i = head + 3; i < head + len; i += 3) th.push(<line key={i} x1={x + i} y1={y - 3.5} x2={x + i + 1.5} y2={y + 3.5} stroke={C.ink3} strokeWidth={0.8} />);
  return (
    <g stroke={C.ink} strokeWidth={SW} strokeLinejoin="round">
      <rect x={x + head} y={y - 3.5} width={len} height={7} fill={C.steel} />
      {th}
      <path d={`M${x} ${y - 7} h${head} v14 h-${head} z`} fill={C.steelLight} />
      <line x1={x} y1={y} x2={x + head} y2={y} stroke={C.steelDark} />
    </g>
  );
}

/** Гайка с нейлоновым кольцом (nyloc), вид сбоку. */
export function Nut({ x, y, nyloc = true }: { x: number; y: number; nyloc?: boolean }) {
  return (
    <g stroke={C.ink} strokeWidth={SW}>
      <rect x={x} y={y - 8} width={8} height={16} fill={C.steelLight} />
      {nyloc && <rect x={x + 8} y={y - 6} width={4} height={12} fill={C.paper} />}
    </g>
  );
}

const hexPath = (cx: number, cy: number, r: number, rot = 0) => {
  let d = '';
  for (let i = 0; i < 6; i++) {
    const t = rot + (i * Math.PI) / 3;
    d += `${i ? 'L' : 'M'}${(cx + r * Math.cos(t)).toFixed(1)} ${(cy + r * Math.sin(t)).toFixed(1)}`;
  }
  return d + 'Z';
};

export function HexEnd({ cx, cy, r = 18, fill = C.steel }: { cx: number; cy: number; r?: number; fill?: string }) {
  return (
    <g stroke={C.ink} strokeWidth={SW}>
      <path d={hexPath(cx, cy, r)} fill={fill} />
      <path d={hexPath(cx, cy, r * 0.55)} fill={C.steelLight} stroke="none" />
    </g>
  );
}

export function RoundEnd({ cx, cy, r = 16, setScrew = true }: { cx: number; cy: number; r?: number; setScrew?: boolean }) {
  return (
    <g stroke={C.ink} strokeWidth={SW}>
      <circle cx={cx} cy={cy} r={r} fill={C.steel} />
      {setScrew && <rect x={cx - 3} y={cy - r - 12} width={6} height={13} fill={C.ink2} />}
    </g>
  );
}

/** Вал сбоку (горизонтальный), шестигранный — с гранью-бликом. */
export function Shaft({ x, y, len, h = 10, hex = true }: { x: number; y: number; len: number; h?: number; hex?: boolean }) {
  return (
    <g stroke={C.ink} strokeWidth={SW}>
      <rect x={x} y={y - h / 2} width={len} height={h} fill={C.steel} />
      {hex && <rect x={x} y={y - h / 2 + 1} width={len} height={h * 0.3} fill={C.steelLight} stroke="none" />}
      {hex && <line x1={x} y1={y + h * 0.15} x2={x + len} y2={y + h * 0.15} stroke={C.steelDark} strokeWidth={0.8} />}
    </g>
  );
}

/** Подшипник в разрезе (сбоку): кольцо, вставленное в стенку. */
export function Bearing({ x, y, h = 30, w = 8, flange = true, mark, draft }: { x: number; y: number; h?: number; w?: number; flange?: boolean; mark?: boolean; draft?: boolean }) {
  if (draft) return <rect x={x - w / 2} y={y - h / 2} width={w} height={h} fill="none" stroke={C.red} strokeDasharray="4 3" strokeWidth={1.6} />;
  return (
    <g stroke={mark ? C.red : C.ink} strokeWidth={mark ? 2.4 : SW}>
      {flange && <rect x={x - w / 2 - 3} y={y - h / 2 - 4} width={3} height={h + 8} fill={C.steelDark} />}
      <rect x={x - w / 2} y={y - h / 2} width={w} height={h} fill={C.steelDeep} />
      <circle cx={x} cy={y - h / 4} r={2} fill={C.steelLight} stroke="none" />
      <circle cx={x} cy={y + h / 4} r={2} fill={C.steelLight} stroke="none" />
    </g>
  );
}

export function Spacer({ x, y, w, h = 18, mark }: { x: number; y: number; w: number; h?: number; mark?: boolean }) {
  return <rect x={x} y={y - h / 2} width={w} height={h} rx={1.5} fill="#E6E2D6" stroke={mark ? C.red : C.ink} strokeWidth={mark ? 2.4 : SW} />;
}

export function Collar({ x, y, w = 8, h = 22 }: { x: number; y: number; w?: number; h?: number }) {
  return (
    <g stroke={C.ink} strokeWidth={SW}>
      <rect x={x} y={y - h / 2} width={w} height={h} rx={1.5} fill={C.ink2} />
      <rect x={x + w / 2 - 1.5} y={y - h / 2 - 5} width={3} height={6} fill={C.steelLight} />
    </g>
  );
}

/** Колесо сбоку (в разрезе по оси — прямоугольник с протектором), для схем валов. */
export function WheelSection({ x, y, w = 36, h = 80, kind = 'traction' }: { x: number; y: number; w?: number; h?: number; kind?: 'traction' | 'mecanum' | 'omni' }) {
  return (
    <g stroke={C.ink} strokeWidth={SW}>
      <rect x={x} y={y - h / 2} width={w} height={h} rx={6} fill={C.rubber} />
      <rect x={x + 4} y={y - h / 2 + 10} width={w - 8} height={h - 20} rx={3} fill={C.steel} />
      {kind === 'mecanum' &&
        [0.2, 0.4, 0.6, 0.8].map((k) => <line key={k} x1={x + 2} y1={y - h / 2 + h * k + 6} x2={x + w - 2} y2={y - h / 2 + h * k - 6} stroke={C.ink3} strokeWidth={3} />)}
    </g>
  );
}

/** Колесо сбоку (круг) — протектор и ступица. */
export function WheelSide({ cx, cy, r = 40, kind = 'traction', spin = 0 }: { cx: number; cy: number; r?: number; kind?: 'traction' | 'omni' | 'mecanum' | 'compliant'; spin?: number }) {
  const spokes: ReactNode[] = [];
  const n = kind === 'omni' ? 10 : kind === 'mecanum' ? 9 : 6;
  for (let i = 0; i < n; i++) {
    const t = spin + (i / n) * Math.PI * 2;
    if (kind === 'omni' || kind === 'mecanum')
      spokes.push(
        <ellipse
          key={i}
          cx={cx + (r - 6) * Math.cos(t)}
          cy={cy + (r - 6) * Math.sin(t)}
          rx={kind === 'mecanum' ? 9 : 7}
          ry={4}
          transform={`rotate(${(t * 180) / Math.PI + (kind === 'mecanum' ? 45 : 90)} ${cx + (r - 6) * Math.cos(t)} ${cy + (r - 6) * Math.sin(t)})`}
          fill={C.rubber2}
          stroke={C.ink}
          strokeWidth={1}
        />,
      );
    else spokes.push(<line key={i} x1={cx + r * 0.28 * Math.cos(t)} y1={cy + r * 0.28 * Math.sin(t)} x2={cx + r * 0.62 * Math.cos(t)} y2={cy + r * 0.62 * Math.sin(t)} stroke={C.steelDark} strokeWidth={4} />);
  }
  return (
    <g>
      <circle cx={cx} cy={cy} r={r} fill={kind === 'compliant' ? C.teal : C.rubber} stroke={C.ink} strokeWidth={SW} />
      {kind === 'traction' && Array.from({ length: 24 }, (_, i) => (i / 24) * Math.PI * 2 + spin).map((t, i) => <line key={'t' + i} x1={cx + (r - 1) * Math.cos(t)} y1={cy + (r - 1) * Math.sin(t)} x2={cx + (r - 6) * Math.cos(t)} y2={cy + (r - 6) * Math.sin(t)} stroke={C.rubber2} strokeWidth={2} />)}
      {kind === 'compliant' && Array.from({ length: 12 }, (_, i) => (i / 12) * Math.PI * 2 + spin).map((t, i) => <path key={'c' + i} d={`M${cx + r * 0.3 * Math.cos(t)} ${cy + r * 0.3 * Math.sin(t)} Q${cx + r * 0.7 * Math.cos(t + 0.4)} ${cy + r * 0.7 * Math.sin(t + 0.4)} ${cx + r * Math.cos(t)} ${cy + r * Math.sin(t)}`} fill="none" stroke={C.paper} strokeWidth={2} />)}
      {(kind === 'traction' || kind === 'compliant') && <circle cx={cx} cy={cy} r={r * 0.72} fill={kind === 'compliant' ? 'none' : C.steel} stroke={kind === 'compliant' ? 'none' : C.ink} strokeWidth={1} />}
      {(kind === 'omni' || kind === 'mecanum') && <circle cx={cx} cy={cy} r={r * 0.62} fill={C.steel} stroke={C.ink} strokeWidth={1} />}
      {spokes}
      <path d={hexPath(cx, cy, r * 0.13)} fill={C.ink} />
    </g>
  );
}

/** Колесо Mecanum сверху: видны ролики под 45°. lean = +1 (╲) или −1 (╱). */
export function MecanumTop({ cx, cy, w = 30, h = 56, lean = 1, mark, power }: { cx: number; cy: number; w?: number; h?: number; lean?: 1 | -1; mark?: boolean; power?: number }) {
  const rollers: ReactNode[] = [];
  for (let i = 0; i < 5; i++) {
    const yy = cy - h / 2 + 7 + i * ((h - 14) / 4);
    rollers.push(<line key={i} x1={cx - w / 2 + 4} y1={yy - (lean * (w - 8)) / 2} x2={cx + w / 2 - 4} y2={yy + (lean * (w - 8)) / 2} stroke={C.ink3} strokeWidth={5} strokeLinecap="round" />);
  }
  return (
    <g>
      <clipPath id={`mc${Math.round(cx)}${Math.round(cy)}`}>
        <rect x={cx - w / 2} y={cy - h / 2} width={w} height={h} rx={5} />
      </clipPath>
      <rect x={cx - w / 2} y={cy - h / 2} width={w} height={h} rx={5} fill={C.rubber} stroke={mark ? C.red : C.ink} strokeWidth={mark ? 3 : SW} />
      <g clipPath={`url(#mc${Math.round(cx)}${Math.round(cy)})`}>{rollers}</g>
      {power !== undefined && Math.abs(power) > 0.01 && (
        <g>
          <line x1={cx} y1={cy} x2={cx} y2={cy - power * 38} stroke={power > 0 ? C.teal : C.red} strokeWidth={4} />
          <path d={`M${cx - 6} ${cy - power * 38 + (power > 0 ? 7 : -7)} L${cx} ${cy - power * 38} L${cx + 6} ${cy - power * 38 + (power > 0 ? 7 : -7)}`} fill="none" stroke={power > 0 ? C.teal : C.red} strokeWidth={3} strokeLinejoin="round" />
        </g>
      )}
    </g>
  );
}

/** Мотор с планетарным редуктором, вид сбоку (горизонтально, вал справа). */
export function Motor({ x, y, len = 110, d = 36, label }: { x: number; y: number; len?: number; d?: number; label?: string }) {
  return (
    <g stroke={C.ink} strokeWidth={SW} strokeLinejoin="round">
      <rect x={x} y={y - d / 2} width={len * 0.55} height={d} rx={4} fill={C.ink} />
      <rect x={x + 2} y={y - d / 2 + 2} width={len * 0.55 - 4} height={d * 0.25} rx={2} fill={C.ink2} stroke="none" />
      {[0, 1, 2].map((i) => (
        <rect key={i} x={x + len * 0.55 + i * len * 0.12} y={y - d / 2 + 1} width={len * 0.12} height={d - 2} fill={i % 2 ? C.steelDark : C.steel} />
      ))}
      <rect x={x + len * 0.91} y={y - 4} width={len * 0.12} height={8} fill={C.steelLight} />
      <rect x={x - 8} y={y - 5} width={8} height={10} fill={C.ink2} />
      <path d={`M${x - 8} ${y} q-14 0 -18 14`} fill="none" stroke={C.red} strokeWidth={2} />
      {label && (
        <text x={x + len * 0.27} y={y + 4} textAnchor="middle" fill={C.paper} fontSize={10} stroke="none" className="tnum">
          {label}
        </text>
      )}
    </g>
  );
}

/** Сервопривод сбоку: корпус с ушками и выходным шлицем сверху. */
export function Servo({ x, y, s = 1, mark }: { x: number; y: number; s?: number; mark?: string }) {
  const W = 80 * s;
  const H = 42 * s;
  return (
    <g stroke={C.ink} strokeWidth={SW} strokeLinejoin="round">
      <rect x={x - 10 * s} y={y + H * 0.25} width={W + 20 * s} height={6 * s} fill={mark === 'tab' ? C.redLight : C.ink2} />
      <rect x={x} y={y} width={W} height={H} rx={3} fill={C.ink} />
      <rect x={x + 2} y={y + 2} width={W - 4} height={H * 0.22} rx={2} fill={C.ink2} stroke="none" />
      <circle cx={x + W * 0.28} cy={y - 4 * s} r={9 * s} fill={mark === 'spline' ? C.redLight : C.steel} />
      {Array.from({ length: 12 }, (_, i) => (i / 12) * Math.PI * 2).map((t, i) => (
        <line key={i} x1={x + W * 0.28 + 5 * s * Math.cos(t)} y1={y - 4 * s + 5 * s * Math.sin(t)} x2={x + W * 0.28 + 8 * s * Math.cos(t)} y2={y - 4 * s + 8 * s * Math.sin(t)} stroke={C.steelDark} strokeWidth={1} />
      ))}
      <path d={`M${x + W} ${y + H * 0.7} q20 0 26 22`} fill="none" stroke={mark === 'cable' ? C.red : C.ink2} strokeWidth={3} />
    </g>
  );
}

/** Шестерня с эвольвентоподобным профилем. phase — угол поворота (рад). */
export function Gear({ cx, cy, teeth, module: m = 3, phase = 0, fill = C.steel, mark, hub = true, markDot = true }: { cx: number; cy: number; teeth: number; module?: number; phase?: number; fill?: string; mark?: boolean; hub?: boolean; markDot?: boolean }) {
  const rp = (m * teeth) / 2;
  const ra = rp + m;
  const rr = rp - 1.25 * m;
  const step = (Math.PI * 2) / teeth;
  let d = '';
  for (let i = 0; i < teeth; i++) {
    const a0 = phase + i * step;
    // впадина -> подъём -> вершина -> спуск
    const pts: [number, number][] = [
      [rr, a0 - step * 0.5],
      [rr, a0 - step * 0.3],
      [rp, a0 - step * 0.22],
      [ra, a0 - step * 0.12],
      [ra, a0 + step * 0.12],
      [rp, a0 + step * 0.22],
      [rr, a0 + step * 0.3],
    ];
    for (const [r, a] of pts) d += `${d ? 'L' : 'M'}${(cx + r * Math.cos(a)).toFixed(2)} ${(cy + r * Math.sin(a)).toFixed(2)}`;
  }
  d += 'Z';
  return (
    <g>
      <path d={d} fill={fill} stroke={mark ? C.red : C.ink} strokeWidth={mark ? 2.6 : 1.2} strokeLinejoin="round" />
      {hub && <circle cx={cx} cy={cy} r={Math.max(8, rr * 0.55)} fill={C.steelLight} stroke={C.ink} strokeWidth={1} opacity={0.9} />}
      <path d={hexPath(cx, cy, 5, phase)} fill={C.ink} />
      {markDot && <circle cx={cx + (rr - 6) * Math.cos(phase)} cy={cy + (rr - 6) * Math.sin(phase)} r={3.6} fill={C.red} stroke={C.paper} strokeWidth={1} />}
    </g>
  );
}

/** Звёздочка (упрощённые острые зубья). */
export function Sprocket({ cx, cy, teeth, r, phase = 0, fill = C.steel }: { cx: number; cy: number; teeth: number; r: number; phase?: number; fill?: string }) {
  let d = '';
  const step = (Math.PI * 2) / teeth;
  for (let i = 0; i < teeth; i++) {
    const a = phase + i * step;
    const p1 = [cx + (r - 3) * Math.cos(a - step * 0.5), cy + (r - 3) * Math.sin(a - step * 0.5)];
    const p2 = [cx + (r + 4) * Math.cos(a), cy + (r + 4) * Math.sin(a)];
    d += `${d ? 'L' : 'M'}${p1[0]!.toFixed(1)} ${p1[1]!.toFixed(1)}L${p2[0]!.toFixed(1)} ${p2[1]!.toFixed(1)}`;
  }
  d += 'Z';
  return (
    <g>
      <path d={d} fill={fill} stroke={C.ink} strokeWidth={1.2} strokeLinejoin="round" />
      <circle cx={cx} cy={cy} r={r * 0.45} fill={C.steelLight} stroke={C.ink} strokeWidth={1} />
      <path d={hexPath(cx, cy, 4.5, phase)} fill={C.ink} />
      <circle cx={cx + r * 0.7 * Math.cos(phase)} cy={cy + r * 0.7 * Math.sin(phase)} r={3} fill={C.red} />
    </g>
  );
}

/** Цепь/ремень, огибающий два круга (касательные). */
export function Loop({ c1, r1, c2, r2, slack = 0, color = C.ink2, width = 5, dash }: { c1: [number, number]; r1: number; c2: [number, number]; r2: number; slack?: number; color?: string; width?: number; dash?: string }) {
  const [x1, y1] = c1;
  const [x2, y2] = c2;
  const dx = x2 - x1;
  const dy = y2 - y1;
  const L = Math.hypot(dx, dy);
  const a = Math.atan2(dy, dx);
  const b = Math.acos((r1 - r2) / L);
  const t1u = [x1 + r1 * Math.cos(a + b), y1 + r1 * Math.sin(a + b)];
  const t2u = [x2 + r2 * Math.cos(a + b), y2 + r2 * Math.sin(a + b)];
  const t1d = [x1 + r1 * Math.cos(a - b), y1 + r1 * Math.sin(a - b)];
  const t2d = [x2 + r2 * Math.cos(a - b), y2 + r2 * Math.sin(a - b)];
  const mx = (t1u[0]! + t2u[0]!) / 2;
  const my = (t1u[1]! + t2u[1]!) / 2 + slack;
  const d = `M${t1d[0]} ${t1d[1]} L${t2d[0]} ${t2d[1]} A${r2} ${r2} 0 0 1 ${t2u[0]} ${t2u[1]} Q${mx} ${my} ${t1u[0]} ${t1u[1]} A${r1} ${r1} 0 1 1 ${t1d[0]} ${t1d[1]}`;
  return <path d={d} fill="none" stroke={color} strokeWidth={width} strokeDasharray={dash} strokeLinejoin="round" />;
}

/** Control Hub сверху: ряды портов с подписями-номерами. */
export function HubTop({ x, y, w = 300, h = 170, highlight }: { x: number; y: number; w?: number; h?: number; highlight?: string[] }) {
  const hl = (id: string) => highlight?.includes(id);
  const port = (px: number, py: number, pw: number, ph: number, id: string, key: string) => <rect key={key} x={px} y={py} width={pw} height={ph} rx={1.5} fill={hl(id) ? C.redLight : C.steelLight} stroke={C.ink} strokeWidth={1} />;
  const ports: ReactNode[] = [];
  for (let i = 0; i < 4; i++) ports.push(port(x + 20 + i * 34, y + 14, 26, 16, 'motor', 'm' + i));
  for (let i = 0; i < 4; i++) ports.push(port(x + 22 + i * 34, y + 40, 22, 10, 'encoder', 'e' + i));
  for (let i = 0; i < 6; i++) ports.push(port(x + 20 + i * 24, y + h - 30, 18, 16, 'servo', 's' + i));
  for (let i = 0; i < 4; i++) ports.push(port(x + w - 34, y + 22 + i * 22, 22, 12, 'i2c', 'i' + i));
  for (let i = 0; i < 4; i++) ports.push(port(x + w - 66, y + 22 + i * 22, 22, 12, 'analog', 'a' + i));
  for (let i = 0; i < 4; i++) ports.push(port(x + w - 98, y + 22 + i * 22, 22, 12, 'digital', 'd' + i));
  ports.push(port(x + w - 80, y + h - 34, 30, 20, 'battery', 'b0'), port(x + w - 44, y + h - 34, 30, 20, 'battery', 'b1'));
  return (
    <g>
      <rect x={x} y={y} width={w} height={h} rx={8} fill={C.ink} stroke={C.ink} />
      <rect x={x + 4} y={y + 4} width={w - 8} height={h * 0.18} rx={5} fill={C.ink2} />
      {ports}
      <circle cx={x + w / 2 + 10} cy={y + h / 2 + 8} r={6} fill={C.teal} stroke={C.paper} strokeWidth={1} />
      <g fill={C.paper} fontSize={9} className="tnum">
        {[0, 1, 2, 3].map((i) => (
          <text key={i} x={x + 33 + i * 34} y={y + 63} textAnchor="middle">
            {i}
          </text>
        ))}
        {[0, 1, 2, 3, 4, 5].map((i) => (
          <text key={'s' + i} x={x + 29 + i * 24} y={y + h - 36} textAnchor="middle">
            {i}
          </text>
        ))}
      </g>
    </g>
  );
}

/** Датчик расстояния (плата с окном излучателя). */
export function Sensor({ x, y, s = 1 }: { x: number; y: number; s?: number }) {
  return (
    <g stroke={C.ink} strokeWidth={SW}>
      <rect x={x} y={y} width={34 * s} height={26 * s} rx={3} fill={C.ink2} />
      <rect x={x + 10 * s} y={y + 8 * s} width={14 * s} height={10 * s} rx={2} fill={C.ink} />
      <circle cx={x + 17 * s} cy={y + 13 * s} r={2.5 * s} fill={C.red} stroke="none" />
    </g>
  );
}

/** Стрелка-размер с подписью (подпись не пересекает детали: ставится выше линии). */
export function Dim({ x1, y1, x2, y2, label, off = 0 }: { x1: number; y1: number; x2: number; y2: number; label: string; off?: number }) {
  const a = Math.atan2(y2 - y1, x2 - x1);
  const ah = (x: number, y: number, dir: number) => `M${x + 7 * Math.cos(a + dir * 0.4 + (dir > 0 ? 0 : Math.PI))} ${y + 7 * Math.sin(a + dir * 0.4 + (dir > 0 ? 0 : Math.PI))} L${x} ${y} L${x + 7 * Math.cos(a - dir * 0.4 + (dir > 0 ? 0 : Math.PI))} ${y + 7 * Math.sin(a - dir * 0.4 + (dir > 0 ? 0 : Math.PI))}`;
  const mx = (x1 + x2) / 2 - Math.sin(a) * off;
  const my = (y1 + y2) / 2 + Math.cos(a) * off;
  return (
    <g stroke={C.red} strokeWidth={1.2} fill="none">
      <line x1={x1} y1={y1} x2={x2} y2={y2} />
      <path d={ah(x1, y1, -1)} />
      <path d={ah(x2, y2, 1)} />
      <text x={mx} y={my - 5} textAnchor="middle" fill={C.red} stroke={C.paper} strokeWidth={4} paintOrder="stroke" fontSize={12} fontWeight={600} className="tnum">
        {label}
      </text>
    </g>
  );
}

/** Номер детали в кружке (как в инструкции по сборке). */
export function Callout({ x, y, n, tx, ty }: { x: number; y: number; n: number | string; tx?: number; ty?: number }) {
  return (
    <g>
      {tx !== undefined && ty !== undefined && <line x1={x} y1={y} x2={tx} y2={ty} stroke={C.ink} strokeWidth={0.9} />}
      <circle cx={x} cy={y} r={9} fill={C.paper} stroke={C.ink} strokeWidth={1.2} />
      <text x={x} y={y + 4} textAnchor="middle" fontSize={11} fontWeight={700} fill={C.ink} className="tnum">
        {n}
      </text>
    </g>
  );
}

/** Сила/движение — стрелка. */
export function Arrow({ x1, y1, x2, y2, color = C.red, w = 2.4 }: { x1: number; y1: number; x2: number; y2: number; color?: string; w?: number }) {
  const a = Math.atan2(y2 - y1, x2 - x1);
  return (
    <g stroke={color} strokeWidth={w} fill="none" strokeLinecap="round" strokeLinejoin="round">
      <line x1={x1} y1={y1} x2={x2} y2={y2} />
      <path d={`M${x2 - 9 * Math.cos(a - 0.45)} ${y2 - 9 * Math.sin(a - 0.45)} L${x2} ${y2} L${x2 - 9 * Math.cos(a + 0.45)} ${y2 - 9 * Math.sin(a + 0.45)}`} />
    </g>
  );
}

/** Круговая стрелка направления вращения. cw — по часовой. */
export function SpinArrow({ cx, cy, r, cw, color = C.red }: { cx: number; cy: number; r: number; cw: boolean; color?: string }) {
  const a0 = -Math.PI * 0.85;
  const a1 = -Math.PI * 0.25;
  const [s, e] = cw ? [a0, a1] : [a1, a0];
  const sx = cx + r * Math.cos(s);
  const sy = cy + r * Math.sin(s);
  const ex = cx + r * Math.cos(e);
  const ey = cy + r * Math.sin(e);
  const tang = e + (cw ? Math.PI / 2 : -Math.PI / 2);
  return (
    <g stroke={color} strokeWidth={2.2} fill="none" strokeLinecap="round">
      <path d={`M${sx} ${sy} A${r} ${r} 0 0 ${cw ? 1 : 0} ${ex} ${ey}`} />
      <path d={`M${ex - 8 * Math.cos(tang - 0.5)} ${ey - 8 * Math.sin(tang - 0.5)} L${ex} ${ey} L${ex - 8 * Math.cos(tang + 0.5)} ${ey - 8 * Math.sin(tang + 0.5)}`} />
    </g>
  );
}
