import { useId } from 'react';
import { C } from '../../art/palette';
import type { Element, Scenario } from '../../engine/sim';
import { ROBOT, clawPoint } from '../../engine/sim';
import { useT } from '../../i18n';

export interface Pose {
  x: number;
  y: number;
  th: number;
  lift: number;
  claw: 'open' | 'closed';
}

export function FieldView({ sc, pose, els, trail, wheels, label, ghostTrail, stop }: { sc: Scenario; pose: Pose; els: Element[]; trail?: { x: number; y: number }[]; wheels?: { fl: number; fr: number; bl: number; br: number }; label?: string; ghostTrail?: { x: number; y: number }[]; stop?: { x: number; y: number } }) {
  const { t, num } = useT();
  const pid = useId().replace(/:/g, '');
  const H = sc.field.h;
  const Y = (y: number) => H - y;
  const z = sc.zone;
  const half = ROBOT / 2;
  const fingers = pose.claw === 'open' ? 9 : 4.5;
  const wheelColor = (v?: number) => (v === undefined || Math.abs(v) < 0.02 ? C.rubber : v > 0 ? C.teal : C.red);
  const cp = clawPoint(pose);
  return (
    <svg className="field-svg" viewBox={`-4 -4 ${sc.field.w + 8} ${sc.field.h + 8}`} role="img" aria-label={label}>
      <defs>
        <pattern id={'hatch' + pid} width="6" height="6" patternUnits="userSpaceOnUse" patternTransform="rotate(45)">
          <rect width="6" height="6" fill={C.red} opacity={0.08} />
          <line x1="0" y1="0" x2="0" y2="6" stroke={C.red} strokeWidth="1.4" opacity={0.5} />
        </pattern>
        <pattern id={'dots' + pid} width="10" height="10" patternUnits="userSpaceOnUse">
          <circle cx="5" cy="5" r="0.6" fill={C.ink} opacity={0.25} />
        </pattern>
      </defs>
      <rect x={0} y={0} width={sc.field.w} height={sc.field.h} fill={C.paper2} stroke={C.ink} strokeWidth={1.2} />
      <rect x={0} y={0} width={sc.field.w} height={sc.field.h} fill={`url(#dots${pid})`} />
      {z && (
        <g>
          <rect x={z.x} y={Y(z.y + z.h)} width={z.w} height={z.h} fill={z.shelf ? C.paper3 : `url(#hatch${pid})`} stroke={C.red} strokeWidth={1.2} strokeDasharray={z.shelf ? undefined : '4 3'} />
          {z.shelf ? <rect x={z.x + 2} y={Y(z.y + z.h) + 2} width={z.w - 4} height={z.h - 4} fill={`url(#hatch${pid})`} /> : null}
          {/* подпись над зоной; у верхнего края поля — внутри зоны, чтобы не обрезалась */}
          <text x={Math.min(z.x + z.w / 2, sc.field.w - 24)} y={Y(z.y + z.h) < 10 ? Y(z.y + z.h) + z.h + 8 : Y(z.y + z.h) - 3} textAnchor="middle" fontSize={7} fill={C.red} fontWeight={700} paintOrder="stroke" stroke={C.paper2} strokeWidth={2}>
            {z.shelf ? t('shelfLabel', { h: z.shelf }) : t('zone')}
          </text>
        </g>
      )}
      {sc.walls
        .filter((w) => !(z && z.shelf && w.x === z.x && w.y === z.y))
        .map((w, i) => (
          <rect key={i} x={w.x} y={Y(w.y + w.h)} width={w.w} height={w.h} fill={C.ink2} stroke={C.ink} />
        ))}
      {sc.gate && (
        <g stroke={C.red} strokeWidth={1.4}>
          <line x1={sc.gate.rect.x + sc.gate.rect.w / 2} y1={Y(sc.gate.rect.y) + 2} x2={sc.gate.rect.x + sc.gate.rect.w / 2} y2={Y(sc.gate.rect.y) - 4} />
          <line x1={sc.gate.rect.x + sc.gate.rect.w / 2} y1={Y(sc.gate.rect.y + sc.gate.rect.h) - 2} x2={sc.gate.rect.x + sc.gate.rect.w / 2} y2={Y(sc.gate.rect.y + sc.gate.rect.h) + 4} />
        </g>
      )}
      <g opacity={0.5}>
        <rect x={sc.start.x - half} y={Y(sc.start.y) - half} width={ROBOT} height={ROBOT} fill="none" stroke={C.ink3} strokeDasharray="2 2" />
        <text x={sc.start.x} y={Y(sc.start.y) + 3} textAnchor="middle" fontSize={6} fill={C.ink3}>
          {t('start')}
        </text>
      </g>
      {ghostTrail && ghostTrail.length > 1 && <polyline points={ghostTrail.map((p) => `${p.x},${Y(p.y)}`).join(' ')} fill="none" stroke={C.ink3} strokeWidth={1} strokeDasharray="2 3" />}
      {trail && trail.length > 1 && <polyline points={trail.map((p) => `${p.x},${Y(p.y)}`).join(' ')} fill="none" stroke={C.red} strokeWidth={1.4} strokeDasharray="3 2" opacity={0.85} />}
      {els
        .filter((e) => e.z === 0)
        .map((e) => (
          <rect key={e.id} x={e.x - 5} y={Y(e.y) - 5} width={10} height={10} rx={2} fill={C.gold} stroke={C.ink} strokeWidth={0.9} />
        ))}
      <g transform={`translate(${pose.x} ${Y(pose.y)}) rotate(${pose.th})`}>
        {/* колёса Mecanum: X-конфигурация, видна команда */}
        {(
          [
            ['fl', -half + 4, -half + 6, 1],
            ['fr', half - 4, -half + 6, -1],
            ['bl', -half + 4, half - 6, -1],
            ['br', half - 4, half - 6, 1],
          ] as const
        ).map(([k, x, y, lean]) => (
          <g key={k}>
            <rect x={x - 3.5} y={y - 6} width={7} height={12} rx={1.5} fill={wheelColor(wheels?.[k])} stroke={C.ink} strokeWidth={0.6} />
            <line x1={x - 2.5} y1={y - 2.5 * lean} x2={x + 2.5} y2={y + 2.5 * lean} stroke={C.paper} strokeWidth={0.6} />
            {/* живое направление вращения колеса */}
            {wheels && Math.abs(wheels[k]) > 0.05 && (
              <path
                className="wheel-arrow"
                d={wheels[k] > 0 ? `M${x + (x < 0 ? -7 : 7)} ${y + 5} v-10 m-2.5 3 l2.5 -3 l2.5 3` : `M${x + (x < 0 ? -7 : 7)} ${y - 5} v10 m-2.5 -3 l2.5 3 l2.5 -3`}
                fill="none"
                stroke={wheels[k] > 0 ? C.teal : C.red}
                strokeWidth={1.2}
                strokeLinecap="round"
                strokeLinejoin="round"
              />
            )}
          </g>
        ))}
        <rect x={-half + 7} y={-half} width={ROBOT - 14} height={ROBOT} rx={2} fill={C.steelLight} stroke={C.ink} strokeWidth={1} />
        <rect x={-8} y={-4} width={16} height={12} rx={1} fill={C.ink} />
        <polygon points={`0,${-half + 2} -5,${-half + 10} 5,${-half + 10}`} fill={C.red} />
        {wheels && (
          <text x={0} y={-half - 13} textAnchor="middle" fontSize={5} fontWeight={700} fill={C.red}>
            {t('front')}
          </text>
        )}
        {/* захват */}
        <rect x={-fingers - 1.5} y={-half - 10} width={3} height={11} fill={C.red} stroke={C.ink} strokeWidth={0.5} />
        <rect x={fingers - 1.5} y={-half - 10} width={3} height={11} fill={C.red} stroke={C.ink} strokeWidth={0.5} />
        {pose.lift > 0.5 && <rect x={-6} y={-half + 12} width={12} height={4} fill={C.red} opacity={0.4 + Math.min(0.6, pose.lift / 45)} />}
      </g>
      {els
        .filter((e) => e.z > 0)
        .map((e) => (
          <g key={e.id}>
            <rect x={e.x - 5 + 1.5} y={Y(e.y) - 5 + 1.5} width={10} height={10} rx={2} fill={C.ink} opacity={0.18} />
            <rect x={e.x - 5} y={Y(e.y) - 5} width={10} height={10} rx={2} fill={C.gold} stroke={C.ink} strokeWidth={0.9} />
            <text x={e.x} y={Y(e.y) - 8} textAnchor="middle" fontSize={6} fill={C.ink} fontWeight={700}>
              {num(e.z, 0)} {t('cm')}
            </text>
          </g>
        ))}
      <circle cx={cp.x} cy={Y(cp.y)} r={1.2} fill={C.red} opacity={0.7} />
      {stop && (
        <g className="stop-mark" aria-hidden="true">
          <circle cx={stop.x} cy={Y(stop.y)} r={26} fill="none" stroke={C.red} strokeWidth={1.4} strokeDasharray="4 3" />
        </g>
      )}
    </svg>
  );
}
