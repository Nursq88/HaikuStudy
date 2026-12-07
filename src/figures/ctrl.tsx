/* Рисунки разделов 5–8: приводы захвата, подъёмник, устойчивость, электроника, программы. 400×260. */
import type { ReactNode } from 'react';
import { C } from '../art/palette';
import { Arrow, Dim, HubTop, Motor, Sensor, Servo, Callout, WheelSide } from '../art/parts';
import { clawGap, runModel } from '../engine/models';
import type { FigProps } from './types';
import type { L } from '../content/types';
import { useT } from '../i18n';

const label = (x: number, y: number, s: string, anchor: 'start' | 'middle' | 'end' = 'middle', color: string = C.ink, size = 12) => (
  <text x={x} y={y} textAnchor={anchor} fontSize={size} fill={color} stroke={C.paper} strokeWidth={3.5} paintOrder="stroke" fontWeight={600}>
    {s}
  </text>
);

export function ServoFig() {
  return (
    <g>
      <g transform="translate(110 100) scale(2.2)">
        <Servo x={0} y={0} s={1} />
      </g>
    </g>
  );
}

/** Шкала сервопривода: position 0..1 ↔ угол 0..range. */
export function ServoDial({ p }: FigProps) {
  const { num } = useT();
  const range = (p.range as number) ?? 270;
  const pos = (p.pos as number) ?? 0.25;
  const cx = 200;
  const cy = 150;
  const R = 90;
  const start = Math.PI * 0.75; // 0 ° слева снизу
  const ang = (a: number) => start + (a / 270) * Math.PI * 1.5;
  const arc = (a0: number, a1: number) => {
    const p0 = [cx + R * Math.cos(ang(a0)), cy + R * Math.sin(ang(a0))];
    const p1 = [cx + R * Math.cos(ang(a1)), cy + R * Math.sin(ang(a1))];
    const large = (a1 - a0) / 270 > 2 / 3 ? 1 : 0;
    return `M${p0[0]} ${p0[1]} A${R} ${R} 0 ${large} 1 ${p1[0]} ${p1[1]}`;
  };
  const ticks: ReactNode[] = [];
  for (let a = 0; a <= range; a += range / 4) {
    const t = ang((a / range) * 270);
    ticks.push(<line key={a} x1={cx + (R - 8) * Math.cos(t)} y1={cy + (R - 8) * Math.sin(t)} x2={cx + (R + 8) * Math.cos(t)} y2={cy + (R + 8) * Math.sin(t)} stroke={C.ink} strokeWidth={1.4} />);
    ticks.push(<g key={'l' + a}>{label(cx + (R + 24) * Math.cos(t), cy + (R + 24) * Math.sin(t) + 4, num(a / range, 2))}</g>);
  }
  const needle = ang(pos * 270);
  return (
    <g>
      <path d={arc(0, 270)} fill="none" stroke={C.steel} strokeWidth={10} strokeLinecap="round" />
      {ticks}
      <line x1={cx} y1={cy} x2={cx + (R - 14) * Math.cos(needle)} y2={cy + (R - 14) * Math.sin(needle)} stroke={C.red} strokeWidth={4} strokeLinecap="round" />
      <circle cx={cx} cy={cy} r={10} fill={C.ink} />
      {label(cx, cy + 50, `0 … ${range}°`, 'middle', C.ink3)}
    </g>
  );
}

/** Захват сверху: два пальца на серво, элемент шириной width. Живой рисунок для модели 'servo'. */
export function ClawFig({ vals, p }: FigProps) {
  const { num, tx, unit: u } = useT();
  const v = { range: 270, finger: 60, stop: 60, width: 70, pOpen: 0.1, pClose: 0.05, ...(p as Record<string, number>), ...vals };
  const which = (p.show as string) ?? 'both';
  const k = 1.5;
  const draw = (pp: number, cy: number, key: string, title: string) => {
    const g = clawGap(pp, v.range, v.finger, v.stop);
    const th = Math.min(g.angle, v.stop);
    const half = (g.gap / 2) * k;
    const L = v.finger * k;
    const w = v.width * k;
    const fx = 150;
    const tipY = (s: number) => cy + s * half;
    const baseDy = Math.cos((th * Math.PI) / 180) * L;
    const squeeze = g.gap < v.width;
    return (
      <g key={key}>
        <rect x={60} y={cy - 18} width={50} height={36} rx={4} fill={C.ink} stroke={C.ink} />
        {/* элемент */}
        <rect x={fx + baseDy - 30} y={cy - w / 2} width={40} height={w} rx={6} fill={squeeze ? C.tealLight : C.paper3} stroke={C.ink} strokeWidth={1.2} />
        {[-1, 1].map((s) => (
          <line key={s} x1={fx - 30} y1={cy} x2={fx - 30 + baseDy + 30} y2={tipY(s)} stroke={C.red} strokeWidth={8} strokeLinecap="round" />
        ))}
        <circle cx={fx - 30} cy={cy} r={6} fill={C.steel} stroke={C.ink} />
        {/* упоры */}
        {[-1, 1].map((s) => {
          const ts = (v.stop * Math.PI) / 180;
          const sx = fx - 30 + Math.cos(ts) * L * 0.55;
          const sy = cy + s * Math.sin(ts) * L * 0.55;
          return <rect key={'st' + s} x={sx - 3} y={sy - 3 + s * 8} width={6} height={6} fill={g.hitsStop ? C.red : C.ink3} />;
        })}
        {label(300, cy - 6, title, 'start', C.ink3, 11)}
        {label(300, cy + 10, `${num(g.gap, 0)} ${u('mm')}`, 'start', g.hitsStop ? C.red : C.ink, 13)}
      </g>
    );
  };
  return (
    <g>
      {(which === 'both' || which === 'open') && draw(v.pOpen, which === 'both' ? 70 : 130, 'o', `${tx({ ru: 'открыто', kk: 'ашық', en: 'open' })} ${num(v.pOpen, 2)}`)}
      {(which === 'both' || which === 'close') && draw(v.pClose, which === 'both' ? 190 : 130, 'c', `${tx({ ru: 'закрыто', kk: 'жабық', en: 'closed' })} ${num(v.pClose, 2)}`)}
      {label(20, 250, `${tx({ ru: 'элемент', kk: 'элемент', en: 'element' })} ${v.width} ${u('mm')}`, 'start', C.ink3, 11)}
    </g>
  );
}

/** Высокий элемент с тремя точками захвата. */
export function GripTall() {
  const { tx } = useT();
  return (
    <g>
      <rect x={170} y={30} width={60} height={200} rx={10} fill={C.paper3} stroke={C.ink} strokeWidth={1.4} />
      <rect x={176} y={150} width={48} height={74} rx={6} fill={C.steelDark} opacity={0.5} />
      <circle cx={200} cy={150} r={6} fill={C.red} />
      <line x1={190} y1={150} x2={210} y2={150} stroke={C.paper} strokeWidth={1.5} />
      <line x1={200} y1={140} x2={200} y2={160} stroke={C.paper} strokeWidth={1.5} />
      {label(250, 154, tx({ ru: 'ц.м.', kk: 'м.ц.', en: 'CoM' }), 'start', C.red, 11)}
    </g>
  );
}

/**
 * Каскадный подъёмник сбоку. Живой рисунок для модели 'lift'.
 * Неподвижная колонна + n ступеней; каретка едет на последней ступени.
 * Масштаб подбирается так, чтобы полный ход и полка всегда помещались в рисунок.
 */
export function LiftFig({ vals, p }: FigProps) {
  const { num, tx, unit: u } = useT();
  const v = { stages: 2, turns: 1, spool: 30, travel: 160, shelf: 0, ...(p as Record<string, number>), ...vals };
  const out = runModel('lift', v);
  const n = Math.max(1, Math.round(v.stages));
  const maxH = out.max ?? n * v.travel;
  const h = out.height ?? 0;
  const base = 230;
  const frameTop = base - 30;
  const k = Math.min(0.42, 150 / Math.max(maxH, v.shelf, 1));
  const colH = v.travel * k + 22;
  const per = h / n;
  const x0 = 176;
  const xs = (i: number) => x0 + i * 8;
  const ws = (i: number) => 22 - i * 3;
  const rails: ReactNode[] = [];
  // i = 0 — неподвижная колонна; 1..n-1 — выдвижные ступени
  for (let i = 0; i < n; i++) {
    const y = frameTop - colH - per * k * i;
    rails.push(<rect key={i} x={xs(i)} y={y} width={ws(i)} height={colH} fill={i === 0 ? C.steel : C.steelLight} stroke={C.ink} strokeWidth={1.2} />);
  }
  const topY = frameTop - colH - per * k * (n - 1);
  const last = n - 1;
  const carY = frameTop - 14 - h * k;
  const carX = xs(last) + ws(last);
  const shelfY = v.shelf ? frameTop - 14 - v.shelf * k + 4 : 0;
  return (
    <g>
      <line x1={30} y1={base} x2={390} y2={base} stroke={C.ink} strokeWidth={1.4} />
      <rect x={60} y={frameTop} width={180} height={20} rx={3} fill={C.steel} stroke={C.ink} />
      {rails}
      {/* катушка и шнур к верху последней ступени */}
      <circle cx={130} cy={base - 46} r={12} fill={C.steelDark} stroke={C.ink} />
      <line x1={130} y1={base - 58} x2={xs(last) + ws(last) / 2} y2={topY + 4} stroke={C.red} strokeWidth={1.4} />
      <Motor x={66} y={base - 46} len={58} d={20} />
      {/* каретка с захватом */}
      <rect x={xs(last) - 2} y={carY - 8} width={ws(last) + 4} height={16} rx={2} fill={C.ink2} stroke={C.ink} />
      <rect x={carX} y={carY - 7} width={56} height={14} rx={3} fill={C.red} stroke={C.ink} strokeWidth={1.2} />
      <rect x={carX + 50} y={carY - 20} width={14} height={22} rx={3} fill={C.paper3} stroke={C.ink} />
      {v.shelf > 0 && (
        <g>
          <rect x={286} y={shelfY} width={90} height={10} fill={C.paper3} stroke={C.ink} strokeWidth={1.2} />
          <rect x={366} y={shelfY + 10} width={8} height={base - shelfY - 10} fill={C.paper3} stroke={C.ink} />
          {label(330, shelfY - 8, `${tx({ ru: 'полка', kk: 'сөре', en: 'shelf' })} ${v.shelf} ${u('mm')}`, 'middle', C.teal, 11)}
        </g>
      )}
      {label(24, 30, `${tx({ ru: 'высота', kk: 'биіктік', en: 'height' })} ${num(h, 0)} ${u('mm')}`, 'start', out.over ? C.red : C.ink, 13)}
      {label(24, 48, `${tx({ ru: 'предел хода', kk: 'жүріс шегі', en: 'travel limit' })} ${num(maxH, 0)} ${u('mm')}`, 'start', C.ink3, 11)}
      {out.over ? label(24, 66, tx({ ru: 'катушка тянет дальше предела', kk: 'катушка шектен ары тартады', en: 'spool pulls past the limit' }), 'start', C.red, 11) : null}
    </g>
  );
}

/** Опрокидывание: робот сбоку с поднятым грузом. Живой рисунок для 'tipping'. */
export function TipFig({ vals, p }: FigProps) {
  const { num, tx, unit: u } = useT();
  const v = { h: 90, half: 18, a: 0.6, robot: 9, load: 3, com: 8, ...(p as Record<string, number>), ...vals };
  const out = runModel('tipping', v);
  const k = 1.6;
  const margin = out.margin ?? 0;
  const tilt = margin < 0 ? Math.min(14, -margin * 2) : 0;
  const gx = 200;
  const gy = 220;
  return (
    <g>
      <line x1={30} y1={gy} x2={380} y2={gy} stroke={C.ink} strokeWidth={1.4} />
      <g transform={`rotate(${-tilt} ${gx + v.half * k} ${gy})`}>
        <rect x={gx - v.half * k} y={gy - 30} width={v.half * 2 * k} height={22} rx={3} fill={C.steel} stroke={C.ink} />
        <circle cx={gx - v.half * k + 12} cy={gy - 8} r={8} fill={C.rubber} />
        <circle cx={gx + v.half * k - 12} cy={gy - 8} r={8} fill={C.rubber} />
        <rect x={gx + 10} y={gy - 30 - v.h * k * 0.9} width={12} height={v.h * k * 0.9} fill={C.steelLight} stroke={C.ink} />
        <rect x={gx + 4} y={gy - 40 - v.h * k * 0.9} width={30} height={14} rx={3} fill={C.red} stroke={C.ink} />
        <circle cx={gx} cy={gy - (out.com ?? 0) * k * 0.9} r={7} fill={C.paper} stroke={C.red} strokeWidth={2} />
        <line x1={gx - 7} y1={gy - (out.com ?? 0) * k * 0.9} x2={gx + 7} y2={gy - (out.com ?? 0) * k * 0.9} stroke={C.red} />
      </g>
      <Arrow x1={gx - 70} y1={60} x2={gx - 20} y2={60} color={C.ink} />
      {label(gx - 74, 54, `a = ${num(v.a, 2)} g`, 'end', C.ink, 12)}
      {label(30, 30, `${tx({ ru: 'запас', kk: 'қор', en: 'margin' })} ${num(margin, 1)} ${u('cm')}`, 'start', margin < 1 ? C.red : C.teal, 13)}
    </g>
  );
}

/** Робот сбоку: варианты места для аккумулятора. */
export function RobotSide() {
  return (
    <g>
      <line x1={30} y1={220} x2={380} y2={220} stroke={C.ink} strokeWidth={1.4} />
      <rect x={110} y={170} width={200} height={26} rx={3} fill={C.steel} stroke={C.ink} />
      <WheelSide cx={140} cy={204} r={16} />
      <WheelSide cx={280} cy={204} r={16} />
      <rect x={280} y={40} width={14} height={130} fill={C.steelLight} stroke={C.ink} />
      <rect x={274} y={60} width={40} height={14} rx={3} fill={C.red} stroke={C.ink} />
      {[
        [210, 156],
        [287, 30],
        [345, 160],
      ].map(([x, y], i) => (
        <rect key={i} x={x! - 22} y={y! - 10} width={44} height={20} rx={3} fill="none" stroke={C.teal} strokeWidth={1.6} strokeDasharray="5 4" />
      ))}
    </g>
  );
}

export function SpoolFig() {
  const { unit: u } = useT();
  return (
    <g>
      <circle cx={140} cy={130} r={45} fill={C.steel} stroke={C.ink} strokeWidth={1.4} />
      <circle cx={140} cy={130} r={10} fill={C.ink} />
      <path d="M140 85 L340 85" stroke={C.red} strokeWidth={2} />
      <Dim x1={95} y1={200} x2={185} y2={200} label={`D 30 ${u('mm')}`} />
      <Arrow x1={260} y1={70} x2={330} y2={70} />
    </g>
  );
}

/** Control Hub сверху с портами. cables — подключённые кабели. */
export function HubFig({ p, marks }: FigProps) {
  const { tx } = useT();
  const cables = (p.cables as { from: [number, number]; label: string; bad?: boolean }[]) ?? [];
  return (
    <g>
      <HubTop x={40} y={40} w={320} h={180} highlight={marks} />
      {cables.map((c, i) => (
        <g key={i}>
          <path d={`M${c.from[0]} ${c.from[1]} q0 -26 ${i % 2 ? -30 : 30} -36`} fill="none" stroke={c.bad ? C.red : C.teal} strokeWidth={3} />
          {label(c.from[0] + (i % 2 ? -34 : 34), c.from[1] - 40, c.label, 'middle', c.bad ? C.red : C.teal, 11)}
        </g>
      ))}
      {label(200, 250, tx({ ru: 'Control Hub · вид сверху (учебная схема)', kk: 'Control Hub · жоғарыдан (оқу сызбасы)', en: 'Control Hub · top view (teaching diagram)' }), 'middle', C.ink3, 11)}
    </g>
  );
}

/** Экран Driver Station с телеметрией. */
export function DsFig({ p }: FigProps) {
  const lines = (p.lines as string[]) ?? [];
  return (
    <g>
      <rect x={60} y={30} width={280} height={200} rx={14} fill={C.ink} stroke={C.ink} />
      <rect x={74} y={44} width={252} height={172} rx={6} fill="#EEF2EF" />
      <rect x={74} y={44} width={252} height={24} rx={6} fill={C.teal} />
      <text x={86} y={61} fontSize={12} fill={C.paper} fontWeight={700}>
        Driver Station · Telemetry
      </text>
      {lines.map((l, i) => (
        <text key={i} x={86} y={92 + i * 22} fontSize={14} fill={C.ink} className="mono">
          {l}
        </text>
      ))}
    </g>
  );
}

/** Робот сверху: возможные места датчика. */
export function SensorMount() {
  const { tx } = useT();
  return (
    <g>
      <rect x={130} y={50} width={140} height={160} rx={6} fill={C.steelLight} stroke={C.ink} strokeWidth={1.4} />
      <polygon points="200,58 188,76 212,76" fill={C.red} />
      {label(200, 40, tx({ ru: 'перед', kk: 'алды', en: 'front' }), 'middle', C.red)}
      <rect x={160} y={110} width={80} height={60} rx={4} fill={C.ink} />
      <g transform="translate(183 44)">
        <Sensor x={0} y={0} s={1} />
      </g>
      <line x1={200} y1={30} x2={200} y2={6} stroke={C.red} strokeDasharray="3 3" />
      <rect x={60} y={20} width={280} height={8} fill={C.paper3} stroke={C.ink} />
      {label(354, 28, tx({ ru: 'стена', kk: 'қабырға', en: 'wall' }), 'start', C.ink3, 11)}
    </g>
  );
}

/** Таблица конфигурации против фактической проводки. */
export function ConfigFig({ p }: FigProps) {
  const { tx } = useT();
  const rows = (p.rows as [string, string, string | L][]) ?? [];
  // колонки: № строки (сюда же цели отметок) · имя · порт · кабель
  return (
    <g>
      <rect x={16} y={30} width={368} height={200} rx={6} fill={C.paper} stroke={C.ink} strokeWidth={1.3} />
      <text x={60} y={56} fontSize={11} fontWeight={700} fill={C.ink3}>
        {tx({ ru: 'имя в конфигурации', kk: 'конфигурациядағы атау', en: 'configured name' })}
      </text>
      <text x={178} y={56} fontSize={11} fontWeight={700} fill={C.ink3}>
        {tx({ ru: 'порт', kk: 'порт', en: 'port' })}
      </text>
      <text x={226} y={56} fontSize={11} fontWeight={700} fill={C.ink3}>
        {tx({ ru: 'кабель на деле', kk: 'шын кабель', en: 'actual cable' })}
      </text>
      {rows.map((r, i) => (
        <g key={i}>
          <line x1={24} y1={68 + i * 36} x2={376} y2={68 + i * 36} stroke={C.paper3} />
          <circle cx={38} cy={87 + i * 36} r={10} fill="none" stroke={C.ink3} />
          <text x={38} y={91 + i * 36} fontSize={11} textAnchor="middle" fill={C.ink3}>
            {i + 1}
          </text>
          <text x={60} y={92 + i * 36} fontSize={14} className="mono" fill={C.ink}>
            {r[0]}
          </text>
          <text x={180} y={92 + i * 36} fontSize={14} className="mono" fill={C.ink}>
            {r[1]}
          </text>
          <text x={226} y={92 + i * 36} fontSize={12.5} fill={C.ink}>
            {typeof r[2] === 'string' ? r[2] : tx(r[2])}
          </text>
        </g>
      ))}
    </g>
  );
}

export function GamepadFig() {
  return (
    <g>
      <path d="M90 90 Q120 60 200 64 Q280 60 310 90 L350 190 Q352 222 320 220 L270 176 L130 176 L80 220 Q48 222 50 190 Z" fill={C.ink2} stroke={C.ink} strokeWidth={1.4} />
      <circle cx={150} cy={140} r={26} fill={C.ink} stroke={C.steel} strokeWidth={2} />
      <circle cx={150} cy={140} r={12} fill={C.steelDark} />
      <circle cx={250} cy={140} r={26} fill={C.ink} stroke={C.steel} strokeWidth={2} />
      <circle cx={250} cy={140} r={12} fill={C.steelDark} />
      <circle cx={300} cy={98} r={9} fill={C.teal} />
      <text x={300} y={102} textAnchor="middle" fontSize={10} fill={C.paper} fontWeight={700}>
        A
      </text>
      <Callout x={110} y={40} n="L" tx={150} ty={114} />
      <Callout x={290} y={40} n="R" tx={250} ty={114} />
    </g>
  );
}

/** Листинг Java (код не переводится). */
export function CodeFig({ p, marks }: FigProps) {
  const lines = (p.lines as string[]) ?? [];
  return (
    <g>
      <rect x={20} y={20} width={360} height={220} rx={8} fill="#1E2B2E" />
      {lines.map((l, i) => (
        <g key={i}>
          {marks?.includes(`l${i + 1}`) && <rect x={24} y={34 + i * 26} width={352} height={24} rx={3} fill={C.red} opacity={0.35} />}
          <text x={32} y={51 + i * 26} fontSize={11} fill={C.ink3} className="mono">
            {i + 1}
          </text>
          <text x={52} y={51 + i * 26} fontSize={12.5} fill="#E8EFEA" className="mono">
            {l}
          </text>
        </g>
      ))}
    </g>
  );
}

/** Мини-план поля (для заданий на чтение траектории). */
export function FieldPlan({ p }: FigProps) {
  const path = (p.path as [number, number][]) ?? [];
  return (
    <g>
      <rect x={40} y={20} width={320} height={220} fill={C.paper2} stroke={C.ink} />
      <polyline points={path.map(([x, y]) => `${40 + x * 1.33},${240 - y * 1.22}`).join(' ')} fill="none" stroke={C.red} strokeWidth={2} strokeDasharray="6 4" />
    </g>
  );
}
