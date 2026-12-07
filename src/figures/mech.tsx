/* Рисунки разделов 1–4: рама, валы, передачи, ходовая. Система координат 400×260. */
import { Fragment, type ReactNode } from 'react';
import { C } from '../art/palette';
import {
  Arrow,
  Bearing,
  Bracket,
  Callout,
  Channel,
  ChannelEnd,
  Collar,
  Dim,
  ExtrusionEnd,
  Gear,
  HexEnd,
  Loop,
  MecanumTop,
  Motor,
  Nut,
  RoundEnd,
  Screw,
  Shaft,
  Spacer,
  SpinArrow,
  Sprocket,
  WheelSection,
  WheelSide,
} from '../art/parts';
import { gearPair, mecanumWheels, runModel } from '../engine/models';
import type { FigProps } from './types';
import { useT } from '../i18n';

const label = (x: number, y: number, s: string, anchor: 'start' | 'middle' | 'end' = 'middle', color: string = C.ink) => (
  <text x={x} y={y} textAnchor={anchor} fontSize={12} fill={color} stroke={C.paper} strokeWidth={3.5} paintOrder="stroke" fontWeight={600}>
    {s}
  </text>
);

/* ---------- Раздел 1 ---------- */

/** Рама сверху. Боковины горизонтальны: дальняя y 56–68, ближняя y 192–204, x 50–350. */
export function FrameTop({ p, placed, marks, state }: FigProps) {
  const { tx, unit: u } = useT();
  const v = (p.v as string) ?? 'loose';
  const parts: ReactNode[] = [];
  const rail = (y: number, dx = 0, key = '') => <Channel key={key || 'r' + y} x={50 + dx} y={y} len={300} w={12} k={1.2} />;
  const cross = (x: number, key: string, mark = false, mode?: 'draft') => <Channel key={key} x={x} y={68} len={124} w={12} vertical k={1.2} mark={mark} mode={mode} />;
  const corner = (x: number, y: number, key: string, screws = 2) => (
    <g key={key}>
      <rect x={x - 9} y={y - 9} width={18} height={18} rx={2} fill={C.steelLight} stroke={C.ink} strokeWidth={1.1} />
      {screws >= 1 && <circle cx={x - 4} cy={y - 4} r={2.4} fill={C.ink} />}
      {screws >= 2 && <circle cx={x + 4} cy={y + 4} r={2.4} fill={C.ink} />}
    </g>
  );
  if (v === 'loose') {
    parts.push(
      <g key="l" className="fig-shake">
        {rail(56)}
      </g>,
      rail(192),
    );
    parts.push(<Arrow key="a1" x1={200} y1={40} x2={240} y2={40} />, <Arrow key="a2" x1={200} y1={40} x2={160} y2={40} />);
    parts.push(<Arrow key="a3" x1={30} y1={110} x2={30} y2={84} />, <Arrow key="a4" x1={30} y1={150} x2={30} y2={176} />);
    parts.push(<Dim key="d" x1={200} y1={68} x2={200} y2={192} label={`324 ${u('mm')}`} off={0} />);
    // слоты
    const slotFill = (id: string) => placed?.[id];
    for (const [id, x] of [
      ['back', 50],
      ['front', 338],
    ] as const) {
      const part = slotFill(id);
      const bad = marks?.includes(id) && state === 'bad';
      if (part === 'crossbeam') parts.push(cross(x, 'c' + id, bad));
      else if (part === 'wheels')
        parts.push(
          <g key={'w' + id}>
            <WheelSide cx={x + 6} cy={92} r={16} />
            <WheelSide cx={x + 6} cy={168} r={16} />
            {bad && (
              <g className="err-mark">
                <rect x={x - 16} y={70} width={44} height={120} rx={6} fill="none" stroke={C.red} strokeWidth={2} strokeDasharray="6 4" />
                {label(x < 200 ? x + 32 : x - 20, x < 200 ? 112 : 158, tx({ ru: 'не связывает', kk: 'байланыстырмайды', en: 'no link' }), x < 200 ? 'start' : 'end', C.red)}
              </g>
            )}
          </g>,
        );
      else if (part === 'spacers')
        parts.push(
          <g key={'s' + id}>
            <Channel x={x} y={68} len={22} w={12} vertical k={1.2} mark={bad} />
            <Channel x={x} y={170} len={22} w={12} vertical k={1.2} mark={bad} />
            {bad && (
              <g className="err-mark">
                <Dim x1={x + 6} y1={92} x2={x + 6} y2={168} label={tx({ ru: 'зазор', kk: 'саңылау', en: 'gap' })} />
              </g>
            )}
          </g>,
        );
      else parts.push(<rect key={'e' + id} x={x - 2} y={70} width={16} height={120} rx={3} fill="none" stroke={C.red} strokeWidth={1.6} strokeDasharray="5 4" />);
    }
    if (state === 'ok') {
      parts.push(corner(56, 62, 'k1'), corner(344, 62, 'k2'), corner(56, 198, 'k3'), corner(344, 198, 'k4'));
    }
    parts.push(label(200, 248, tx({ ru: 'вид сверху · перед справа', kk: 'жоғарыдан көрініс · алды оң жақта', en: 'top view · front on the right' }), 'middle', C.ink3));
    return <g>{parts.map((el, i) => <Fragment key={i}>{el}</Fragment>)}</g>;
  }
  if (v === 'one') {
    parts.push(rail(56), rail(192), cross(338, 'f'), corner(344, 62, 'k2'), corner(344, 198, 'k4'));
    parts.push(<Arrow key="push" x1={30} y1={40} x2={58} y2={58} />, label(36, 30, tx({ ru: 'удар', kk: 'соққы', en: 'impact' }), 'start', C.red));
    parts.push(label(200, 248, tx({ ru: 'поперечина только спереди', kk: 'көлденең бөлік тек алдында', en: 'cross member at the front only' }), 'middle', C.ink3));
    return <g>{parts.map((el, i) => <Fragment key={i}>{el}</Fragment>)}</g>;
  }
  if (v === 'hinge') {
    // параллелограмм: углы на одном винте работают как шарниры
    const sk = 26;
    parts.push(
      <g key="pg" stroke={C.ink} strokeWidth={1.3}>
        <polygon points={`${50 + sk},56 ${350 + sk},56 ${350 + sk},68 ${50 + sk},68`} fill={C.steel} />
        <polygon points={`50,192 350,192 350,204 50,204`} fill={C.steel} />
        <polygon points={`${50 + sk},68 ${62 + sk},68 62,192 50,192`} fill={C.steel} />
        <polygon points={`${338 + sk},68 ${350 + sk},68 350,192 338,192`} fill={C.steel} />
      </g>,
    );
    for (const [x, y] of [
      [56 + sk, 62],
      [344 + sk, 62],
      [56, 198],
      [344, 198],
    ] as const)
      parts.push(<circle key={x + ':' + y} cx={x} cy={y} r={3.2} fill={C.ink} />);
    parts.push(<Arrow key="f" x1={18} y1={62} x2={64} y2={62} />);
    parts.push(<polygon key="ghost" points="50,56 350,56 350,204 50,204" fill="none" stroke={C.ink3} strokeDasharray="4 4" />);
    parts.push(label(200, 248, tx({ ru: 'один винт в каждом углу', kk: 'әр бұрышта бір бұранда', en: 'one screw in each corner' }), 'middle', C.ink3));
    return <g>{parts.map((el, i) => <Fragment key={i}>{el}</Fragment>)}</g>;
  }
  if (v === 'missing' || v === 'base') {
    parts.push(rail(56), rail(192), cross(50, 'b'), cross(338, 'f'));
    parts.push(corner(56, 62, 'k1'), corner(344, 62, 'k2'), corner(56, 198, 'k3', v === 'missing' ? 0 : 2), corner(344, 198, 'k4'));
    parts.push(label(200, 248, tx({ ru: 'вид сверху · уголки в углах', kk: 'жоғарыдан · бұрыштарда бұрыштықтар', en: 'top view · corner brackets' }), 'middle', C.ink3));
    return <g>{parts.map((el, i) => <Fragment key={i}>{el}</Fragment>)}</g>;
  }
  if (v === 'diag') {
    parts.push(rail(56), rail(192), cross(50, 'b'), cross(338, 'f'));
    parts.push(<line key="d1" x1={50} y1={56} x2={350} y2={204} stroke={C.red} strokeDasharray="6 4" strokeWidth={1.3} />, <line key="d2" x1={50} y1={204} x2={350} y2={56} stroke={C.red} strokeDasharray="6 4" strokeWidth={1.3} />);
    parts.push(<Dim key="w" x1={50} y1={226} x2={350} y2={226} label={`420 ${u('mm')}`} />, <Dim key="h" x1={372} y1={56} x2={372} y2={204} label="356" />);
    return <g>{parts.map((el, i) => <Fragment key={i}>{el}</Fragment>)}</g>;
  }
  if (v === 'width') {
    parts.push(rail(56), rail(192), cross(50, 'b'), cross(338, 'f'));
    parts.push(<Dim key="in" x1={200} y1={68} x2={200} y2={192} label={`324 ${u('mm')}`} />);
    parts.push(label(372, 64, '16', 'middle', C.red), label(372, 200, '16', 'middle', C.red));
    parts.push(<Dim key="out" x1={20} y1={56} x2={20} y2={204} label="?" />);
    return <g>{parts.map((el, i) => <Fragment key={i}>{el}</Fragment>)}</g>;
  }
  // 'place4' — миссия: две поперечины и угловые уголки
  parts.push(rail(56), rail(192));
  for (const [id, x] of [
    ['back', 50],
    ['front', 338],
  ] as const) {
    const part = placed?.[id];
    if (part === 'crossbeam') parts.push(cross(x, 'c' + id, marks?.includes(id) && state === 'bad'));
    else if (part) parts.push(<g key={'x' + id}>{label(x + 6, 132, '✕', 'middle', C.red)}</g>);
    else parts.push(<rect key={'e' + id} x={x - 2} y={70} width={16} height={120} rx={3} fill="none" stroke={C.red} strokeWidth={1.6} strokeDasharray="5 4" />);
  }
  for (const [id, x, y] of [
    ['c1', 56, 62],
    ['c4', 344, 198],
  ] as const) {
    const part = placed?.[id];
    if (part === 'bracket') parts.push(corner(x, y, 'b' + id));
    else parts.push(<rect key={'q' + id} x={x - 11} y={y - 11} width={22} height={22} rx={3} fill="none" stroke={part ? C.red : C.red} strokeWidth={1.6} strokeDasharray={part ? undefined : '4 3'} />);
  }
  return <g>{parts.map((el, i) => <Fragment key={i}>{el}</Fragment>)}</g>;
}

/** Деталь-иллюстрация для вариантов ответа. */
export function PartFig({ p }: FigProps) {
  const { unit: u } = useT();
  const k = p.p as string;
  switch (k) {
    case 'crossbeam':
      return (
        <g>
          <Channel x={60} y={90} len={280} w={22} k={2.2} />
          <Channel x={60} y={150} len={280} w={22} k={2.2} />
          <Dim x1={60} y1={210} x2={340} y2={210} label={`324 ${u('mm')}`} />
        </g>
      );
    case 'wheels':
      return (
        <g>
          <WheelSide cx={140} cy={130} r={62} />
          <WheelSide cx={270} cy={130} r={62} />
        </g>
      );
    case 'spacers':
      return (
        <g>
          <Channel x={150} y={110} len={44} w={22} k={2.2} />
          <Channel x={220} y={110} len={44} w={22} k={2.2} />
          <Dim x1={150} y1={170} x2={194} y2={170} label={`10 ${u('mm')}`} />
        </g>
      );
    case 'extrusion':
      return (
        <g>
          <ExtrusionEnd cx={110} cy={130} s={90} />
          <g transform="translate(180 98)">
            <rect width={180} height={64} rx={3} fill={C.steel} stroke={C.ink} strokeWidth={1.4} />
            <rect y={24} width={180} height={16} fill={C.paper} stroke={C.ink} strokeWidth={1.2} />
          </g>
        </g>
      );
    case 'channel':
      return (
        <g>
          <ChannelEnd cx={110} cy={130} s={90} />
          <Channel x={180} y={98} len={180} w={64} k={2.5} />
        </g>
      );
    case 'plate':
      return (
        <g>
          <rect x={80} y={70} width={240} height={120} rx={6} fill={C.steel} stroke={C.ink} strokeWidth={1.4} />
          {Array.from({ length: 10 }, (_, i) =>
            Array.from({ length: 5 }, (_, j) => <circle key={i + ':' + j} cx={100 + i * 22} cy={88 + j * 21} r={3} fill={C.ink} opacity={0.75} />),
          )}
        </g>
      );
    case 'bracket':
      return <Bracket x={130} y={60} s={140} />;
    case 'hexshaft':
      return (
        <g>
          <HexEnd cx={90} cy={130} r={44} />
          <Shaft x={160} y={130} len={200} h={30} />
        </g>
      );
    case 'roundshaft':
      return (
        <g>
          <RoundEnd cx={90} cy={140} r={40} />
          <Shaft x={160} y={140} len={200} h={30} hex={false} />
        </g>
      );
    case 'collar':
      return (
        <g>
          <Shaft x={60} y={130} len={280} h={18} />
          <Collar x={250} y={130} w={26} h={64} />
        </g>
      );
    case 'spacer-stack':
      return (
        <g>
          <Shaft x={60} y={130} len={280} h={18} />
          {[0, 1, 2, 3, 4, 5, 6].map((i) => (
            <Spacer key={i} x={150 + i * 22} y={130} w={20} h={46} />
          ))}
        </g>
      );
    case 'tape':
      return (
        <g>
          <Shaft x={60} y={130} len={280} h={18} />
          <rect x={240} y={112} width={40} height={36} rx={4} fill={C.paper3} stroke={C.ink} strokeWidth={1.2} />
        </g>
      );
    case 'nyloc':
      return (
        <g transform="translate(150 70) scale(5)">
          <Nut x={0} y={12} />
        </g>
      );
    case 'plainnut':
      return (
        <g transform="translate(160 70) scale(5)">
          <Nut x={0} y={12} nyloc={false} />
        </g>
      );
    case 'glue':
      return (
        <g>
          <path d="M150 90 h100 l20 30 v80 h-140 v-80z" fill={C.paper3} stroke={C.ink} strokeWidth={1.4} />
          <rect x={185} y={60} width={30} height={30} fill={C.ink2} stroke={C.ink} />
        </g>
      );
    case 'wheel-traction':
    case 'wheel-omni':
    case 'wheel-mecanum':
    case 'wheel-compliant':
      return <WheelSide cx={200} cy={130} r={95} kind={k.slice(6) as 'traction'} />;
    case 'mec-a':
    case 'mec-b':
      // колесо Mecanum сверху: наклон роликов виден сразу
      return (
        <g transform="translate(200 130) scale(3.4) translate(-200 -130)">
          <MecanumTop cx={200} cy={130} lean={k === 'mec-a' ? 1 : -1} />
        </g>
      );
    case 'motor':
      return <Motor x={90} y={130} len={230} d={80} />;
    case 'pads':
      return (
        <g>
          <rect x={90} y={80} width={220} height={30} rx={4} fill={C.red} stroke={C.ink} strokeWidth={1.4} />
          <rect x={90} y={150} width={220} height={30} rx={4} fill={C.red} stroke={C.ink} strokeWidth={1.4} />
          {[0, 1, 2, 3, 4, 5, 6, 7].map((i) => (
            <rect key={i} x={100 + i * 26} y={110} width={14} height={8} fill={C.rubber} />
          ))}
          {[0, 1, 2, 3, 4, 5, 6, 7].map((i) => (
            <rect key={'b' + i} x={100 + i * 26} y={142} width={14} height={8} fill={C.rubber} />
          ))}
        </g>
      );
    case 'idler':
      return (
        <g>
          <Gear cx={110} cy={130} teeth={14} module={6} />
          <Gear cx={200} cy={130} teeth={12} module={6} fill={C.steelLight} phase={Math.PI / 12} />
          <Gear cx={290} cy={130} teeth={14} module={6} />
        </g>
      );
    case 'chain':
      return (
        <g>
          <Loop c1={[120, 130]} r1={44} c2={[290, 130]} r2={44} />
          <Sprocket cx={120} cy={130} teeth={12} r={44} />
          <Sprocket cx={290} cy={130} teeth={12} r={44} />
        </g>
      );
    case 'bigger-gear':
      return (
        <g>
          <Gear cx={120} cy={130} teeth={12} module={5} />
          <Gear cx={120 + 2.5 * 12 + 2.5 * 36} cy={130} teeth={36} module={5} phase={Math.PI / 36} />
        </g>
      );
    default:
      return label(200, 130, k);
  }
}

/** Боковая стенка швеллера: ряд M3 шагом 8 мм и посадочные гнёзда подшипников каждые 16 мм. */
export function ChannelSide({ marks }: FigProps) {
  const { tx } = useT();
  const holes: ReactNode[] = [];
  for (let i = 0; i < 17; i++) {
    const x = 60 + i * 17.5;
    if (i % 2 === 1) holes.push(<circle key={i} cx={x} cy={130} r={9} fill={C.paper} stroke={C.ink} strokeWidth={1.2} />);
    else holes.push(<circle key={i} cx={x} cy={130} r={3.5} fill={C.ink} />);
  }
  return (
    <g>
      <rect x={40} y={80} width={320} height={100} rx={3} fill={C.steel} stroke={C.ink} strokeWidth={1.4} />
      <rect x={40} y={80} width={320} height={18} fill={C.steelLight} stroke={C.ink} strokeWidth={1} />
      <rect x={40} y={162} width={320} height={18} fill={C.steelDark} stroke={C.ink} strokeWidth={1} />
      <rect x={60} y={86} width={280} height={6} rx={3} fill={C.paper} stroke={C.ink} strokeWidth={0.8} />
      {holes}
      <Dim x1={60} y1={208} x2={77.5} y2={208} label="8" />
      {label(200, 60, tx({ ru: 'боковая стенка швеллера', kk: 'швеллердің бүйір қабырғасы', en: 'channel side wall' }), 'middle', C.ink3)}
      {marks?.length ? null : null}
    </g>
  );
}

/** Ряд отверстий с номерами 1..6 (шаг 8 мм). */
export function Pitch() {
  const { unit: u } = useT();
  return (
    <g>
      <rect x={40} y={100} width={320} height={60} rx={3} fill={C.steel} stroke={C.ink} strokeWidth={1.4} />
      {[0, 1, 2, 3, 4, 5].map((i) => (
        <g key={i}>
          <circle cx={80 + i * 48} cy={130} r={7} fill={C.ink} />
          <Callout x={80 + i * 48} y={78} n={i + 1} tx={80 + i * 48} ty={120} />
        </g>
      ))}
      <Dim x1={80} y1={190} x2={128} y2={190} label={`8 ${u('mm')}`} />
      <Dim x1={80} y1={224} x2={320} y2={224} label="?" />
    </g>
  );
}

/** Уголок поверх швеллера со сдвигом на полшага. */
export function BracketOffset() {
  const { unit: u } = useT();
  return (
    <g>
      <rect x={40} y={120} width={320} height={50} fill={C.steel} stroke={C.ink} strokeWidth={1.4} />
      {Array.from({ length: 10 }, (_, i) => (
        <circle key={i} cx={60 + i * 32} cy={145} r={5} fill={C.ink} />
      ))}
      <rect x={128} y={80} width={110} height={78} rx={4} fill={C.steelLight} stroke={C.ink} strokeWidth={1.4} opacity={0.92} />
      {[0, 1, 2].map((i) => (
        <circle key={i} cx={140 + i * 32} cy={145} r={5} fill={C.paper} stroke={C.red} strokeWidth={1.6} />
      ))}
      <Dim x1={124} y1={196} x2={140} y2={196} label={`4 ${u('mm')}`} />
      <Callout x={300} y={70} n={1} tx={230} ty={95} />
      <Callout x={60} y={210} n={2} tx={60} ty={150} />
    </g>
  );
}

/** Разнесённый вид соединения: винт → уголок → стенка → гайка. */
export function ScrewJoint() {
  return (
    <g>
      <g transform="translate(30 130) scale(2)">
        <Screw x={0} y={0} len={34} head={8} />
      </g>
      <rect x={140} y={70} width={10} height={120} fill={C.steelLight} stroke={C.ink} strokeWidth={1.3} />
      <rect x={190} y={60} width={12} height={140} fill={C.steel} stroke={C.ink} strokeWidth={1.3} />
      <g transform="translate(250 130) scale(2.2)">
        <Nut x={0} y={0} />
      </g>
      <line x1={100} y1={130} x2={320} y2={130} stroke={C.ink3} strokeDasharray="4 4" />
      <Callout x={60} y={80} n={1} tx={60} ty={115} />
      <Callout x={145} y={50} n={2} tx={145} ty={70} />
      <Callout x={196} y={40} n={3} tx={196} ty={60} />
      <Callout x={275} y={80} n={4} tx={270} ty={112} />
    </g>
  );
}

/* ---------- Раздел 2 ---------- */

/** Узел вала в разрезе: боковины — вертикальные стенки, вал горизонтален. */
export function AxleFig({ p, marks, state }: FigProps) {
  const { tx } = useT();
  const v = (p.v as string) ?? 'twosup';
  const y = 130;
  const wall = (x: number, key: string) => <rect key={key} x={x} y={60} width={14} height={140} fill={C.steel} stroke={C.ink} strokeWidth={1.3} />;
  const parts: ReactNode[] = [];
  if (v === 'collar' || v === 'twosup' || v === 'nobearing' || v === 'rub') {
    parts.push(wall(110, 'w1'), wall(230, 'w2'));
    parts.push(<Shaft key="s" x={40} y={y} len={330} h={12} />);
    if (v !== 'nobearing') parts.push(<Bearing key="b1" x={117} y={y} h={30} />);
    parts.push(<Bearing key="b2" x={237} y={y} h={30} />);
    if (v === 'nobearing') parts.push(<circle key="rub" cx={117} cy={y} r={14} fill="none" stroke={C.red} strokeWidth={2} strokeDasharray="3 3" />);
    parts.push(<WheelSection key="wh" x={280} y={y} w={40} h={96} />);
    if (v === 'rub') {
      parts.push(<rect key="gr" x={130} y={y - 44} width={10} height={88} fill={C.steelLight} stroke={marks?.includes('gap') ? C.red : C.ink} strokeWidth={1.3} />);
      parts.push(<Spacer key="sp" x={143} y={y} w={16} />);
    } else parts.push(<Spacer key="sp1" x={252} y={y} w={26} />);
    if (v === 'collar') {
      if (state === 'ok') parts.push(<Collar key="c" x={322} y={y} w={10} h={26} />);
      parts.push(<Arrow key="slide" x1={330} y1={86} x2={366} y2={86} />);
    } else parts.push(<Collar key="c" x={322} y={y} w={10} h={26} />);
    parts.push(label(117, 222, tx({ ru: 'боковина A', kk: 'A бүйірі', en: 'rail A' }), 'middle', C.ink3), label(237, 222, tx({ ru: 'боковина B', kk: 'B бүйірі', en: 'rail B' }), 'middle', C.ink3));
    return <g>{parts.map((el, i) => <Fragment key={i}>{el}</Fragment>)}</g>;
  }
  if (v === 'cantilever' || v === 'far') {
    parts.push(wall(110, 'w1'));
    parts.push(<Shaft key="s" x={40} y={y} len={v === 'far' ? 320 : 250} h={12} />);
    parts.push(<Bearing key="b1" x={117} y={y} h={30} />);
    const wx = v === 'far' ? 300 : 200;
    parts.push(<WheelSection key="wh" x={wx} y={y} w={40} h={96} />);
    parts.push(<Arrow key="load" x1={wx + 20} y1={y - 90} x2={wx + 20} y2={y - 52} />);
    parts.push(label(wx + 20, y - 96, tx({ ru: 'вес робота', kk: 'робот салмағы', en: 'robot weight' }), 'middle', C.red));
    return <g>{parts.map((el, i) => <Fragment key={i}>{el}</Fragment>)}</g>;
  }
  if (v === 'exploded') {
    // порядок слева направо: стопорное кольцо, подшипник A, проставка, шестерня, проставка, подшипник B, колесо, кольцо
    parts.push(<Shaft key="s" x={20} y={y} len={360} h={10} />);
    parts.push(<Collar key="c1" x={34} y={y - 60} />, <Callout key="n1" x={38} y={y - 92} n={1} />);
    parts.push(<Bearing key="b1" x={78} y={y + 60} h={28} />, <Callout key="n2" x={78} y={y + 98} n={2} />);
    parts.push(<Spacer key="sp1" x={104} y={y - 60} w={16} />, <Callout key="n3" x={112} y={y - 92} n={3} />);
    parts.push(<rect key="g" x={150} y={y + 22} width={12} height={76} fill={C.steelLight} stroke={C.ink} strokeWidth={1.3} />, <Callout key="n4" x={156} y={y + 114} n={4} />);
    parts.push(<Spacer key="sp2" x={186} y={y - 60} w={16} />, <Callout key="n5" x={194} y={y - 92} n={5} />);
    parts.push(<Bearing key="b2" x={236} y={y + 60} h={28} />, <Callout key="n6" x={236} y={y + 98} n={6} />);
    parts.push(<WheelSection key="wh" x={268} y={y - 60} w={34} h={70} />, <Callout key="n7" x={285} y={y - 106} n={7} />);
    parts.push(<Collar key="c2" x={334} y={y + 60} />, <Callout key="n8" x={338} y={y + 92} n={8} />);
    return <g>{parts.map((el, i) => <Fragment key={i}>{el}</Fragment>)}</g>;
  }
  return <g>{label(200, 130, v)}</g>;
}

/** Консольный вал: прогиб растёт как куб вылета (живой рисунок для tune 'beam'). */
export function BeamFig({ vals }: FigProps) {
  const { tx, num, unit: u } = useT();
  const L = vals?.L ?? 30;
  const out = runModel('beam', { L, two: vals?.two ?? 0 });
  const defl = out.defl ?? 0;
  const x0 = 110;
  const wx = x0 + 20 + L * 3.2;
  const drop = Math.min(48, defl * 14);
  return (
    <g>
      <rect x={96} y={60} width={14} height={140} fill={C.steel} stroke={C.ink} strokeWidth={1.3} />
      <Bearing x={103} y={130} h={30} />
      <path d={`M40 125 L${x0} 125 Q${(x0 + wx) / 2} 125 ${wx + 30} ${125 + drop} L${wx + 30} ${137 + drop} Q${(x0 + wx) / 2} 137 ${x0} 137 L40 137 Z`} fill={C.steel} stroke={C.ink} strokeWidth={1.3} />
      <g transform={`translate(0 ${drop * 0.85})`}>
        <WheelSection x={wx - 4} y={131} w={36} h={92} />
      </g>
      <Arrow x1={wx + 14} y1={40} x2={wx + 14} y2={74 + drop * 0.85} />
      <Dim x1={x0} y1={226} x2={wx + 14} y2={226} label={`${num(L)} ${u('mm')}`} />
      {label(300, 30, `${tx({ ru: 'прогиб', kk: 'иілу', en: 'deflection' })} ${num(defl, 2)} ${u('mm')}`, 'middle', defl > 0.5 ? C.red : C.teal)}
    </g>
  );
}

/** Стопка проставок между опорами (живой рисунок для tune 'spacer'). */
export function SpacerStack({ vals, p }: FigProps) {
  const { num, tx, unit: u } = useT();
  const gap = (vals?.gap ?? (p.gap as number)) || 30;
  const part = (vals?.part ?? (p.part as number)) || 20;
  const a = vals?.a ?? 0;
  const b = vals?.b ?? 0;
  const lenA = (p.lenA as number) || 3;
  const lenB = (p.lenB as number) || 6;
  const k = 7; // px на мм
  const left = 200 - (gap * k) / 2;
  const items: ReactNode[] = [];
  let x = left;
  for (let i = 0; i < a; i++) {
    items.push(<Spacer key={'a' + i} x={x} y={130} w={lenA * k} h={36} />);
    x += lenA * k;
  }
  for (let i = 0; i < b; i++) {
    items.push(<Spacer key={'b' + i} x={x} y={130} w={lenB * k} h={36} />);
    x += lenB * k;
  }
  const play = gap - (a * lenA + b * lenB + part);
  const over = play < 0;
  items.push(<rect key="part" x={x} y={70} width={part * k} height={120} rx={4} fill={over ? C.redLight : C.steelLight} stroke={C.ink} strokeWidth={1.3} />);
  return (
    <g>
      <rect x={left - 16} y={50} width={16} height={160} fill={C.steel} stroke={C.ink} strokeWidth={1.3} />
      <rect x={left + gap * k} y={50} width={16} height={160} fill={C.steel} stroke={C.ink} strokeWidth={1.3} />
      <Shaft x={20} y={130} len={360} h={10} />
      {items}
      <Dim x1={left} y1={232} x2={left + gap * k} y2={232} label={`${gap} ${u('mm')}`} />
      {label(200, 36, `${tx({ ru: 'люфт', kk: 'саңылау', en: 'play' })}: ${num(play, 1)} ${u('mm')}`, 'middle', over || play > 1 ? C.red : C.teal)}
    </g>
  );
}

/** Пруток 400 мм и два отрезка по 135 мм. */
export function BarCut() {
  const { unit: u } = useT();
  return (
    <g>
      <Shaft x={20} y={120} len={360} h={16} />
      <line x1={20 + 121.5} y1={96} x2={20 + 121.5} y2={144} stroke={C.red} strokeWidth={2} strokeDasharray="4 3" />
      <line x1={20 + 244} y1={96} x2={20 + 244} y2={144} stroke={C.red} strokeWidth={2} strokeDasharray="4 3" />
      <Dim x1={20} y1={170} x2={141.5} y2={170} label="135" />
      <Dim x1={142.5} y1={170} x2={264} y2={170} label="135" />
      <Dim x1={20} y1={214} x2={380} y2={214} label={`400 ${u('mm')}`} />
      <Dim x1={265} y1={80} x2={380} y2={80} label="?" />
    </g>
  );
}

/* ---------- Раздел 3 ---------- */

export function TorqueArm({ p }: FigProps) {
  const { num, unit: u } = useT();
  // числа в content, единицы — по языку
  const arm = `${num((p.arm as number) ?? 0.2, 2)} ${u('m')}`;
  const force = `${num((p.force as number) ?? 5, 1)} ${u('n')}`;
  return (
    <g>
      <Motor x={30} y={120} len={110} d={44} />
      <circle cx={150} cy={120} r={10} fill={C.steelLight} stroke={C.ink} />
      <rect x={150} y={112} width={190} height={16} rx={6} fill={C.steel} stroke={C.ink} strokeWidth={1.3} />
      <rect x={318} y={140} width={40} height={44} rx={4} fill={C.ink2} stroke={C.ink} />
      <line x1={338} y1={128} x2={338} y2={140} stroke={C.ink} strokeWidth={2} />
      <Arrow x1={338} y1={190} x2={338} y2={232} />
      <text x={350} y={222} fontSize={13} fill={C.red} fontWeight={700}>
        {force}
      </text>
      <Dim x1={150} y1={92} x2={338} y2={92} label={arm} />
    </g>
  );
}

/** Пара внешних шестерён: радиусы ∝ числу зубьев, зубья согласованы по фазе. angle — поворот ведущей. */
export function GearsFig({ p, vals, t = 0 }: FigProps & { t?: number }) {
  const { tx, num } = useT();
  const z1 = vals?.z1 ?? (p.z1 as number) ?? 12;
  const z2 = vals?.z2 ?? (p.z2 as number) ?? 36;
  const rpm = vals?.rpm ?? (p.rpm as number) ?? 300;
  const m = Math.min(200 / (z1 + z2 + 4), 4.2);
  const r1 = (m * z1) / 2;
  const r2 = (m * z2) / 2;
  const cx1 = 200 - (r1 + r2) / 2 - 0;
  const cx2 = cx1 + r1 + r2;
  const cy = 130;
  const th1 = t;
  const th2 = Math.PI - Math.PI / z2 - (th1 * z1) / z2;
  const g = gearPair(z1, z2, rpm);
  return (
    <g>
      <Gear cx={cx1} cy={cy} teeth={z1} module={m} phase={th1} />
      <Gear cx={cx2} cy={cy} teeth={z2} module={m} phase={th2} fill={C.steelLight} />
      {p.arrows !== false && (
        <g>
          <SpinArrow cx={cx1} cy={cy} r={r1 + m + 10} cw={true} color={C.ink} />
          {p.showOut !== false && <SpinArrow cx={cx2} cy={cy} r={r2 + m + 10} cw={false} color={C.red} />}
        </g>
      )}
      {/* подписи не ближе 60 от центра, чтобы у маленьких шестерён не налезали друг на друга */}
      {label(Math.min(cx1, 140), 244, `Z1 = ${z1}`)}
      {label(Math.max(cx2, 260), 244, `Z2 = ${z2}`)}
      {p.showOut !== false && label(Math.max(cx2, 260), 22, `${num(g.outAbs, 0)} ${tx({ ru: 'об/мин', kk: 'айн/мин', en: 'rpm' })}`, 'middle', C.red)}
      {label(Math.min(cx1, 140), 22, `${num(rpm)} ${tx({ ru: 'об/мин', kk: 'айн/мин', en: 'rpm' })}`)}
    </g>
  );
}

/** Ряд из трёх шестерён: A — ведущая, B — паразитная, C — ведомая. */
export function GearTrain({ p }: FigProps) {
  const teeth = (p.teeth as number[]) ?? [12, 16, 24];
  const m = 3.6;
  const r = teeth.map((z) => (m * z) / 2);
  const cx: number[] = [60 + r[0]!];
  for (let i = 1; i < teeth.length; i++) cx.push(cx[i - 1]! + r[i - 1]! + r[i]!);
  const shift = 200 - (cx[0]! + cx[cx.length - 1]!) / 2;
  const phases = [0];
  for (let i = 1; i < teeth.length; i++) phases.push(Math.PI - Math.PI / teeth[i]! - (phases[i - 1]! * teeth[i - 1]!) / teeth[i]!);
  return (
    <g>
      {teeth.map((z, i) => (
        <g key={i}>
          <Gear cx={cx[i]! + shift} cy={130} teeth={z} module={m} phase={phases[i]!} fill={i === 1 ? C.steelLight : C.steel} />
          <Callout x={cx[i]! + shift} y={228} n={['A', 'B', 'C', 'D'][i]!} />
        </g>
      ))}
      <SpinArrow cx={cx[0]! + shift} cy={130} r={r[0]! + 14} cw={true} color={C.ink} />
    </g>
  );
}

/** Составная передача: Z1→Z2 на общем валу с Z3→Z4. */
export function Gear2Fig({ vals, p }: FigProps) {
  const { num, tx } = useT();
  const v = { z1: 15, z2: 45, z3: 15, z4: 60, rpm: 300, ...(p as Record<string, number>), ...vals };
  const out = runModel('gear2', v);
  // модуль подбирается так, чтобы обе ступени поместились в рисунок
  const m = Math.min(2.1, 330 / (v.z1 + v.z2 / 2 + v.z3 / 2 + v.z4), 190 / Math.max(v.z2, v.z4));
  const r1 = (m * v.z1) / 2;
  const r2 = (m * v.z2) / 2;
  const r3 = (m * v.z3) / 2;
  const r4 = (m * v.z4) / 2;
  const c1 = 60 + r1;
  const c2 = c1 + r1 + r2;
  const c4 = c2 + r3 + r4;
  const rpmU = tx({ ru: 'об/мин', kk: 'айн/мин', en: 'rpm' });
  return (
    <g>
      <Gear cx={c1} cy={110} teeth={v.z1} module={m} />
      <Gear cx={c2} cy={110} teeth={v.z2} module={m} fill={C.steelLight} phase={Math.PI - Math.PI / v.z2} />
      <Gear cx={c2} cy={110} teeth={v.z3} module={m} fill={C.steel} hub={false} />
      <Gear cx={c4} cy={110} teeth={v.z4} module={m} fill={C.steelLight} phase={Math.PI - Math.PI / v.z4} />
      {label(c1, 228, `Z1 ${v.z1}`)}
      {label(c2, 228, `Z2 ${v.z2} · Z3 ${v.z3}`)}
      {label(Math.min(c4 + 10, 360), 228, `Z4 ${v.z4}`)}
      {(p as { showOut?: boolean }).showOut !== false && label(200, 252, `i = ${num(out.ratio ?? 0, 2)} · ${num(out.out ?? 0, 1)} ${rpmU}`, 'middle', C.red)}
    </g>
  );
}

/** Цепная передача (обе звёздочки вращаются в одну сторону). */
export function ChainFig({ vals, p }: FigProps) {
  const { num, tx } = useT();
  const z1 = vals?.z1 ?? (p.z1 as number) ?? 10;
  const z2 = vals?.z2 ?? (p.z2 as number) ?? 20;
  const rpm = vals?.rpm ?? (p.rpm as number) ?? 300;
  const slack = (p.slack as number) ?? 0;
  const r1 = z1 * 2.6;
  const r2 = z2 * 2.6;
  const c1: [number, number] = [70 + r1, 130];
  const c2: [number, number] = [330 - r2, 130];
  return (
    <g>
      <Loop c1={c1} r1={r1 + 2} c2={c2} r2={r2 + 2} slack={slack} width={6} />
      <Loop c1={c1} r1={r1 + 2} c2={c2} r2={r2 + 2} slack={slack} width={2} color={C.steel} dash="3 3" />
      <Sprocket cx={c1[0]} cy={130} teeth={z1} r={r1} />
      <Sprocket cx={c2[0]} cy={130} teeth={z2} r={r2} />
      <SpinArrow cx={c1[0]} cy={130} r={r1 + 14} cw color={C.ink} />
      {p.showOut !== false && <SpinArrow cx={c2[0]} cy={130} r={r2 + 14} cw color={C.red} />}
      {label(c1[0], 244, `${z1}T`)}
      {label(c2[0], 244, `${z2}T`)}
      {p.showOut !== false && label(c2[0], 24, `${num(rpm / (z2 / z1), 0)} ${tx({ ru: 'об/мин', kk: 'айн/мин', en: 'rpm' })}`, 'middle', C.red)}
    </g>
  );
}

/** Ременная передача сверху: правый шкив смещён вдоль вала. */
export function BeltAlign() {
  const { tx } = useT();
  return (
    <g>
      <Shaft x={60} y={70} len={110} h={8} />
      <Shaft x={230} y={70} len={110} h={8} />
      <rect x={100} y={50} width={28} height={40} rx={3} fill={C.steel} stroke={C.ink} strokeWidth={1.3} />
      <rect x={96} y={50} width={4} height={40} fill={C.steelDark} stroke={C.ink} />
      <rect x={128} y={50} width={4} height={40} fill={C.steelDark} stroke={C.ink} />
      <rect x={285} y={50} width={28} height={40} rx={3} fill={C.steel} stroke={C.red} strokeWidth={2.2} />
      <path d="M114 90 L114 200 L299 200 L299 90" fill="none" stroke={C.ink2} strokeWidth={8} strokeLinejoin="round" opacity={0.8} />
      <Dim x1={114} y1={36} x2={299} y2={36} label={tx({ ru: 'смещение 14 мм', kk: 'ығысу 14 мм', en: '14 mm offset' })} />
      {label(200, 236, tx({ ru: 'вид сверху на ремень', kk: 'белдікке жоғарыдан көрініс', en: 'top view of the belt' }), 'middle', C.ink3)}
    </g>
  );
}

/* ---------- Раздел 4 ---------- */

export function WheelRoll({ vals, p }: FigProps) {
  const { num, unit: u } = useT();
  const D = vals?.wheel ?? (p.wheel as number) ?? 90;
  // для энкодера оборот считаем из импульсов
  const tpr = vals?.tpr ?? (p.tpr as number) ?? 288;
  const revs = vals?.ticks !== undefined ? vals.ticks / tpr : (vals?.revs ?? 1);
  const dist = Math.PI * D * revs;
  const px = Math.min(300, dist * 0.25);
  return (
    <g>
      <line x1={30} y1={200} x2={380} y2={200} stroke={C.ink} strokeWidth={1.4} />
      <WheelSide cx={50 + px} cy={200 - 36} r={36} spin={dist / (D / 2)} />
      <line x1={50} y1={212} x2={50 + px} y2={212} stroke={C.red} strokeWidth={3} />
      <rect x={50 + 1000 * 0.25 - 2} y={150} width={4} height={50} fill={C.teal} />
      {label(50 + 250, 140, `1 ${u('m')}`, 'middle', C.teal)}
      {label(200, 40, `${num(dist, 0)} ${u('mm')}`, 'middle', C.red)}
      <Dim x1={14 + px} y1={128} x2={86 + px} y2={128} label={`D ${D}`} />
    </g>
  );
}

/** Бортовой привод сверху: левые/правые колёса, стрелки мощности. */
export function TankFig({ vals, p, marks }: FigProps) {
  const { tx } = useT();
  const l = vals?.left ?? (p.left as number) ?? 0;
  const r = vals?.right ?? (p.right as number) ?? 0;
  const wheel = (x: number, y: number, pw: number, key: string, mk: boolean) => (
    <g key={key}>
      <rect x={x - 12} y={y - 26} width={24} height={52} rx={5} fill={C.rubber} stroke={mk ? C.red : C.ink} strokeWidth={mk ? 3 : 1.3} />
      {Math.abs(pw) > 0.01 && <Arrow x1={x} y1={y} x2={x} y2={y - pw * 40} color={pw > 0 ? C.teal : C.red} w={3.2} />}
    </g>
  );
  return (
    <g>
      <rect x={140} y={50} width={120} height={160} rx={6} fill={C.steelLight} stroke={C.ink} strokeWidth={1.4} />
      <polygon points="200,58 190,74 210,74" fill={C.red} />
      {label(200, 40, tx({ ru: 'перед', kk: 'алды', en: 'front' }), 'middle', C.red)}
      {wheel(122, 90, l, 'l1', !!marks?.includes('left'))}
      {wheel(122, 170, l, 'l2', !!marks?.includes('left'))}
      {wheel(278, 90, r, 'r1', !!marks?.includes('right'))}
      {wheel(278, 170, r, 'r2', !!marks?.includes('right'))}
      {p.turn === 'right' && <SpinArrow cx={200} cy={130} r={46} cw color={C.red} />}
    </g>
  );
}

/** Mecanum сверху в X-конфигурации. wrong — колесо, установленное с неверным наклоном. */
export function MecanumFig({ vals, p, placed, marks, state }: FigProps) {
  const { tx } = useT();
  const cmd = vals ? mecanumWheels(vals.f ?? 0, vals.s ?? 0, vals.r ?? 0) : null;
  const wrong = p.wrong as string | undefined;
  const pos: Record<string, [number, number, 1 | -1]> = { fl: [130, 80, 1], fr: [270, 80, -1], bl: [130, 180, -1], br: [270, 180, 1] };
  return (
    <g>
      <rect x={150} y={44} width={100} height={172} rx={6} fill={C.steelLight} stroke={C.ink} strokeWidth={1.4} />
      <polygon points="200,52 188,72 212,72" fill={C.red} />
      {label(200, 34, tx({ ru: 'ПЕРЕД', kk: 'АЛДЫ', en: 'FRONT' }), 'middle', C.red)}
      {p.xlines !== false && !placed && (
        <g stroke={C.ink3} strokeDasharray="4 5" strokeWidth={1}>
          <line x1={110} y1={50} x2={290} y2={210} />
          <line x1={290} y1={50} x2={110} y2={210} />
        </g>
      )}
      {Object.entries(pos).map(([id, [x, y, lean]]) => {
        if (placed) {
          const part = placed[id];
          if (!part) return <rect key={id} x={x - 17} y={y - 30} width={34} height={60} rx={6} fill="none" stroke={C.red} strokeDasharray="5 4" strokeWidth={1.6} />;
          return <MecanumTop key={id} cx={x} cy={y} lean={part === 'a' ? 1 : -1} mark={marks?.includes(id) && state === 'bad'} />;
        }
        const ln = (wrong === id ? -lean : lean) as 1 | -1;
        return <MecanumTop key={id} cx={x} cy={y} lean={ln} mark={marks?.includes(id)} power={cmd ? cmd[id as 'fl'] : undefined} />;
      })}
      {['FL', 'FR', 'BL', 'BR'].map((n, i) => <Fragment key={n}>{label(i % 2 ? 318 : 82, i < 2 ? 84 : 184, n, 'middle', C.ink3)}</Fragment>)}
    </g>
  );
}
