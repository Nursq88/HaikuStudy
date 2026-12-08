/* Робот игрока в проекции три четверти. installed — сколько узлов закреплено миссиями (0..8).
 * draft — номер раздела (1..8), чей узел нарисован красным карандашом как черновик. */
import { memo, type ReactNode } from 'react';
import { C } from './palette';
import { Box, COS, CylY, HoleY, P, ScrewY, ScrewZ, SH, hull, pts, ringY, ringZ, type Mode, type V3 } from './iso';
import { SwallowShape } from './Swallow';
import { SWALLOW_W } from './swallowPaths';

export interface RobotProps {
  installed: number;
  draft?: number;
  /** Подъём каретки 0..1 (для анимации финала). */
  lift?: number;
  claw?: 'open' | 'closed';
  /** Подсветить узел (номер раздела). */
  focus?: number;
  /** Показывать стол и сетку. */
  table?: boolean;
  title?: string;
  className?: string;
}

const RAIL_Y = 162; // внутренняя грань боковины
const RAIL_W = 16;
const RAIL_Z0 = 14;
const RAIL_H = 48;
const RAIL_Z1 = RAIL_Z0 + RAIL_H;
const AX = 150; // положение осей по x
const AZ = 37.5; // высота осей (радиус колеса 75 мм / 2)
const WR = 37.5;

function modeFor(section: number, installed: number, draft?: number): Mode | null {
  if (installed >= section) return 'solid';
  if (draft === section) return 'draft';
  return null;
}

function Rail({ side, mode, lying }: { side: -1 | 1; mode: Mode; lying?: boolean }) {
  const y0 = side > 0 ? RAIL_Y : -RAIL_Y - RAIL_W;
  const z0 = lying ? 0 : RAIL_Z0;
  const shift = lying ? (side > 0 ? 18 : -10) : 0;
  return (
    <g>
      <Box at={[-210 + shift, y0, z0]} size={[420, RAIL_W, RAIL_H]} sh={SH.steel} mode={mode} />
      {mode === 'solid' && side > 0 && (
        <g>
          {Array.from({ length: 26 }, (_, i) => -200 + i * 16).map((x) => (
            <HoleY key={x} x={x + shift} y={y0 + RAIL_W} z={z0 + RAIL_H / 2} r={2.6} />
          ))}
          {Array.from({ length: 13 }, (_, i) => -192 + i * 32).map((x) => (
            <HoleY key={'b' + x} x={x + shift} y={y0 + RAIL_W} z={z0 + 10} r={1.7} />
          ))}
          {/* паз U-профиля сверху */}
          <polygon points={pts([P(-206 + shift, y0 + 4, z0 + RAIL_H), P(206 + shift, y0 + 4, z0 + RAIL_H), P(206 + shift, y0 + 12, z0 + RAIL_H), P(-206 + shift, y0 + 12, z0 + RAIL_H)])} fill={C.steelDark} stroke="none" />
        </g>
      )}
      {mode === 'solid' && side < 0 && (
        <polygon points={pts([P(-206 + shift, y0 + 4, z0 + RAIL_H), P(206 + shift, y0 + 4, z0 + RAIL_H), P(206 + shift, y0 + 12, z0 + RAIL_H), P(-206 + shift, y0 + 12, z0 + RAIL_H)])} fill={C.steelDark} stroke="none" />
      )}
    </g>
  );
}

function Cross({ x0, mode }: { x0: number; mode: Mode }) {
  return (
    <g>
      <Box at={[x0, -RAIL_Y, RAIL_Z0]} size={[16, RAIL_Y * 2, RAIL_H]} sh={SH.steel} mode={mode} />
      {mode === 'solid' && (
        <polygon points={pts([P(x0 + 4, -RAIL_Y + 4, RAIL_Z1), P(x0 + 12, -RAIL_Y + 4, RAIL_Z1), P(x0 + 12, RAIL_Y - 4, RAIL_Z1), P(x0 + 4, RAIL_Y - 4, RAIL_Z1)])} fill={C.steelDark} stroke="none" />
      )}
    </g>
  );
}

/** Уголки и винты в углах рамы — видимое крепление. */
function Corners() {
  const out: ReactNode[] = [];
  for (const x0 of [-194, 178]) {
    for (const side of [-1, 1] as const) {
      const y0 = side > 0 ? RAIL_Y - 16 : -RAIL_Y;
      out.push(<Box key={`c${x0}${side}`} at={[x0, y0, RAIL_Z1]} size={[16, 16, 2.5]} sh={SH.steel} sw={0.8} />);
      out.push(<ScrewZ key={`s${x0}${side}`} x={x0 + 8} y={y0 + 8} z={RAIL_Z1 + 2.5} />);
    }
  }
  // винты через ближнюю боковину в торцы поперечин
  out.push(<ScrewY key="n1" x={-202} y={RAIL_Y + RAIL_W} z={RAIL_Z0 + 16} />, <ScrewY key="n2" x={-202} y={RAIL_Y + RAIL_W} z={RAIL_Z0 + 32} />);
  out.push(<ScrewY key="n3" x={202} y={RAIL_Y + RAIL_W} z={RAIL_Z0 + 16} />, <ScrewY key="n4" x={202} y={RAIL_Y + RAIL_W} z={RAIL_Z0 + 32} />);
  return <g>{out}</g>;
}

function Stands() {
  return (
    <g>
      {[-120, 104].map((x) => (
        <Box key={x} at={[x, -RAIL_Y - 30, 0]} size={[16, RAIL_Y * 2 + 60, RAIL_Z0]} sh={SH.delrin} sw={0.9} />
      ))}
    </g>
  );
}

const hexR = (t: number) => {
  const k = Math.PI / 3;
  const a = ((t % k) + k) % k;
  return 4.3 / Math.cos(a - k / 2);
};

function Axle({ x, side, mode, spin }: { x: number; side: -1 | 1; mode: Mode; spin?: boolean }) {
  const y0 = side > 0 ? 40 : -230;
  const y1 = side > 0 ? 230 : -40;
  return (
    <g>
      <CylY cx={x} cz={AZ} y0={y0} y1={y1} r={4.3} rf={hexR} band={C.steelDark} face={C.steelLight} mode={mode} />
      {mode === 'solid' && (
        // подшипник в боковине
        <CylY cx={x} cz={AZ} y0={side > 0 ? RAIL_Y + RAIL_W : -RAIL_Y - RAIL_W - 3} y1={side > 0 ? RAIL_Y + RAIL_W + 3 : -RAIL_Y - RAIL_W} r={9} band={C.steelDeep} face={C.steel}>
          <polygon points={pts(ringY(x, side > 0 ? RAIL_Y + RAIL_W + 3.2 : -RAIL_Y - RAIL_W + 0.2, AZ, hexR, 24))} fill={C.ink} />
        </CylY>
      )}
      {spin && <polygon className="spin-ring" points={pts(ringY(x, side > 0 ? RAIL_Y + RAIL_W + 4 : -RAIL_Y - RAIL_W - 4, AZ, () => 16, 36))} />}
    </g>
  );
}

const gearR = (r: number, teeth: number) => (t: number) => r + (Math.cos(t * teeth) > 0.2 ? 2.6 : -1.2);

function Drive({ x, side, mode, spin }: { x: number; side: -1 | 1; mode: Mode; spin?: boolean }) {
  const gy0 = side > 0 ? RAIL_Y - 18 : -RAIL_Y + 8;
  const mx = x > 0 ? x - 46 : x + 46;
  const my0 = side > 0 ? 34 : -RAIL_Y + 4;
  const my1 = side > 0 ? RAIL_Y - 4 : -34;
  return (
    <g>
      {/* мотор с планетарным редуктором */}
      <CylY cx={mx} cz={AZ + 4} y0={my0} y1={my1} r={17} band={C.ink} face={C.ink2} mode={mode}>
        <polygon points={pts(ringY(mx, my1 + 0.1, AZ + 4, () => 5, 12))} fill={C.steel} />
      </CylY>
      {mode === 'solid' &&
        [0.25, 0.5, 0.75].map((k) => {
          const yy = side > 0 ? my0 + (my1 - my0) * k : my0 + (my1 - my0) * k;
          return <polygon key={k} points={pts(ringY(mx, yy, AZ + 4, () => 17.4, 24))} fill="none" stroke={C.steelDark} strokeWidth={1} />;
        })}
      {/* ведущая и ведомая шестерни */}
      <CylY cx={mx} cz={AZ + 4} y0={gy0} y1={gy0 + 8} r={14} rf={gearR(13, 14)} band={C.steelDark} face={C.steel} mode={mode} />
      <CylY cx={x} cz={AZ} y0={gy0} y1={gy0 + 8} r={30} rf={gearR(29, 30)} band={C.steelDark} face={C.steelLight} mode={mode}>
        <polygon points={pts(ringY(x, gy0 + 8.1, AZ, () => 18, 24))} fill="none" stroke={C.steelDark} strokeWidth={0.9} />
      </CylY>
      {spin && (
        <>
          <polygon className="spin-ring" points={pts(ringY(x, gy0 + 9, AZ, () => 34, 40))} />
          <polygon className="spin-ring rev" points={pts(ringY(mx, gy0 + 9, AZ + 4, () => 18, 30))} />
        </>
      )}
    </g>
  );
}

function Wheel({ x, side, mode, spin }: { x: number; side: -1 | 1; mode: Mode; spin?: boolean }) {
  const y0 = side > 0 ? RAIL_Y + RAIL_W + 8 : -RAIL_Y - RAIL_W - 48;
  const y1 = y0 + 40;
  // X-конфигурация: ролики на ближней стороне наклонены в разные стороны у переднего и заднего колеса
  const lean = (x > 0 ? 1 : -1) * side * 0.5;
  const rollers: ReactNode[] = [];
  if (mode === 'solid')
    for (let i = 0; i < 10; i++) {
      const t = -Math.PI / 4 + (i / 10) * Math.PI;
      const t2 = t + lean;
      const a = P(x + WR * Math.cos(t), y0 + 3, AZ + WR * Math.sin(t));
      const b = P(x + WR * Math.cos(t2), y1 - 3, AZ + WR * Math.sin(t2));
      rollers.push(<line key={i} x1={a[0]} y1={a[1]} x2={b[0]} y2={b[1]} stroke={C.ink3} strokeWidth={5} strokeLinecap="round" />);
      rollers.push(<line key={'h' + i} x1={a[0]} y1={a[1]} x2={b[0]} y2={b[1]} stroke={C.rubber2} strokeWidth={2} strokeLinecap="round" />);
    }
  return (
    <g>
      {mode === 'draft' && <CylY cx={x} cz={AZ} y0={y0} y1={y1} r={WR} mode="draft" />}
      {mode === 'solid' && (
        <g>
          <polygon points={pts(hull([...ringY(x, y0, AZ, () => WR, 40), ...ringY(x, y1, AZ, () => WR, 40)]))} fill={C.rubber} stroke={C.ink} strokeWidth={1.1} />
          {rollers}
          <polygon points={pts(ringY(x, y1, AZ, () => WR - 1, 40))} fill={C.steel} stroke={C.ink} strokeWidth={1.1} />
          <polygon points={pts(ringY(x, y1 + 0.5, AZ, () => 26, 30))} fill={C.steelLight} stroke={C.ink} strokeWidth={0.9} />
          {[0, 1, 2, 3, 4, 5].map((i) => {
            const t = (i / 6) * Math.PI * 2;
            return <polygon key={i} points={pts(ringY(x + 18 * Math.cos(t), y1 + 0.6, AZ + 18 * Math.sin(t), () => 3.2, 8))} fill={C.steelDark} stroke="none" />;
          })}
          <polygon points={pts(ringY(x, y1 + 0.8, AZ, () => 9, 20))} fill={C.steelDark} stroke={C.ink} strokeWidth={0.8} />
          <polygon points={pts(ringY(x, y1 + 1, AZ, hexR, 24))} fill={C.ink} />
        </g>
      )}
      {spin && <polygon className="spin-ring" points={pts(ringY(x, y1 + 2, AZ, () => WR + 4, 48))} />}
    </g>
  );
}

function Lift({ mode, h }: { mode: Mode; h: number }) {
  const ext = 40 + h * 160;
  const towers: ReactNode[] = [];
  for (const y of [-74, 54]) {
    towers.push(
      <g key={y}>
        <Box at={[164, y, RAIL_Z1]} size={[20, 20, 240]} sh={SH.steel} mode={mode} />
        <Box at={[168, y + 3, RAIL_Z1 + ext]} size={[14, 14, 220]} sh={SH.steel} mode={mode} />
      </g>,
    );
  }
  return (
    <g>
      {towers}
      {mode === 'solid' && (
        <g>
          {/* шнур каскадного подъёмника */}
          <line x1={P(174, 0, RAIL_Z1 + 10)[0]} y1={P(174, 0, RAIL_Z1 + 10)[1]} x2={P(174, 0, RAIL_Z1 + 220)[0]} y2={P(174, 0, RAIL_Z1 + 220)[1]} stroke={C.red} strokeWidth={1.2} />
          <Box at={[160, -74, RAIL_Z1 + 232]} size={[28, 148, 8]} sh={SH.steel} sw={0.9} />
        </g>
      )}
    </g>
  );
}

function Claw({ mode, z, open }: { mode: Mode; z: number; open: boolean }) {
  const spread = open ? 30 : 15;
  return (
    <g>
      {/* кронштейн и серво */}
      <Box at={[184, -26, z]} size={[30, 52, 6]} sh={SH.steel} mode={mode} />
      <Box at={[196, -20, z + 6]} size={[20, 40, 26]} sh={SH.dark} mode={mode} />
      {mode === 'solid' && <polygon points={pts(ringZ(206, 0, z + 32.2, 6, 16))} fill={C.steel} stroke={C.ink} strokeWidth={0.8} />}
      {/* пальцы */}
      <Box at={[214, -spread - 6, z + 2]} size={[66, 6, 22]} sh={SH.red} mode={mode} />
      <Box at={[274, -spread - 6, z + 2]} size={[6, 12, 22]} sh={SH.red} mode={mode} />
      <Box at={[214, spread, z + 2]} size={[66, 6, 22]} sh={SH.red} mode={mode} />
      <Box at={[274, spread - 6, z + 2]} size={[6, 12, 22]} sh={SH.red} mode={mode} />
    </g>
  );
}

function Electronics({ mode, on, signal }: { mode: Mode; on: boolean; signal?: boolean }) {
  return (
    <g>
      <Box at={[-176, -120, RAIL_Z1]} size={[230, 240, 3]} sh={SH.paper} mode={mode} sw={0.9} />
      {/* Control Hub */}
      <Box at={[-160, -70, RAIL_Z1 + 3]} size={[110, 140, 22]} sh={SH.dark} mode={mode} />
      {mode === 'solid' && (
        <g>
          {Array.from({ length: 6 }, (_, i) => (
            <Box key={i} at={[-158 + i * 16, 70, RAIL_Z1 + 10]} size={[10, 3, 8]} sh={SH.steel} sw={0.6} />
          ))}
          <polygon points={pts(ringZ(-70, 40, RAIL_Z1 + 25.2, 5, 12))} fill={on ? C.teal : C.ink3} stroke={C.ink} strokeWidth={0.7} />
          {/* бумажная бирка на хабе */}
          <polygon points={pts([P(-140, -40, RAIL_Z1 + 25.2), P(-100, -40, RAIL_Z1 + 25.2), P(-100, 20, RAIL_Z1 + 25.2), P(-140, 20, RAIL_Z1 + 25.2)])} fill={C.paper} stroke={C.ink} strokeWidth={0.7} />
          <line x1={P(-130, -30, RAIL_Z1 + 25.3)[0]} y1={P(-130, -30, RAIL_Z1 + 25.3)[1]} x2={P(-130, 10, RAIL_Z1 + 25.3)[0]} y2={P(-130, 10, RAIL_Z1 + 25.3)[1]} stroke={C.red} strokeWidth={1.2} />
        </g>
      )}
      {/* аккумулятор */}
      <Box at={[-30, -60, RAIL_Z1 + 3]} size={[70, 110, 34]} sh={SH.teal} mode={mode} />
      {/* датчик расстояния спереди */}
      <Box at={[210, -10, RAIL_Z0 + 8]} size={[8, 20, 22]} sh={SH.dark} mode={mode} />
      {mode === 'solid' && <polygon points={pts(ringY(218.2, 0, RAIL_Z0 + 19, () => 0, 4))} />}
      {signal && (
        <g className="signal">
          {/* путь сигнала: хаб → моторы колёс и датчик спереди */}
          {[
            [P(-105, 0, RAIL_Z1 + 26), P(-105, -110, RAIL_Z1 + 26), P(AX - 46, -110, AZ + 22)],
            [P(-105, 0, RAIL_Z1 + 26), P(-105, 110, RAIL_Z1 + 26), P(-AX + 46, 110, AZ + 22)],
            [P(-50, 0, RAIL_Z1 + 26), P(214, 0, RAIL_Z1 + 2), P(214, 0, RAIL_Z0 + 24)],
          ].map((path, i) => (
            <polyline key={i} points={pts(path)} />
          ))}
        </g>
      )}
    </g>
  );
}

function HaikuSeal() {
  // Пластина с ласточкой Haiku на ближней боковине (появляется после финала)
  const y = RAIL_Y + RAIL_W + 0.3;
  const c = [P(-40, y, RAIL_Z0 + 6), P(0, y, RAIL_Z0 + 6), P(0, y, RAIL_Z0 + 42), P(-40, y, RAIL_Z0 + 42)];
  // логотип (u вправо, v вниз) ложится в плоскость боковины: x растёт с u, z убывает с v
  const k = 0.3;
  const [ex, ey] = P(-20 - (SWALLOW_W * k) / 2, y, RAIL_Z0 + 39);
  const m = [k * COS, k * 0.5, 0, k, ex, ey].map((v) => +v.toFixed(3)).join(' ');
  return (
    <g>
      <polygon points={pts(c)} fill={C.night} stroke={C.swallowDark} strokeWidth={1} />
      <g transform={`matrix(${m})`}>
        <SwallowShape tone="light" />
      </g>
    </g>
  );
}

/** Смещение узла в разнесённом виде (мм в координатах робота); side — сторона для парных деталей. */
const EXPLODE: Record<number, (side: number) => V3> = {
  1: () => [0, 0, 0],
  2: (sd) => [0, sd * 70, 0],
  3: () => [0, 0, 150],
  4: (sd) => [0, sd * 170, 0],
  5: () => [200, 0, 40],
  6: () => [90, 0, 0],
  7: () => [-60, 0, 250],
  8: () => [0, 60, 0],
};
/** Точки крепления узлов для выносных линий. */
const ANCHOR: Record<number, (side: number) => V3> = {
  1: () => [0, 0, 0],
  2: (sd) => [AX, sd * 200, AZ],
  3: (sd) => [AX - 46, sd * 100, AZ + 4],
  4: (sd) => [AX, sd * (RAIL_Y + RAIL_W + 28), AZ],
  5: () => [214, 0, RAIL_Z0 + 20],
  6: () => [174, 0, RAIL_Z1 + 120],
  7: () => [-105, 0, RAIL_Z1 + 25],
  8: () => [-20, RAIL_Y + RAIL_W, RAIL_Z0 + 24],
};
const PAIRED = new Set([2, 4]);

export interface RobotViewProps extends RobotProps {
  /** Будущие узлы — тонким контуром. */
  ghost?: boolean;
  /** Разнесённый вид. */
  explode?: boolean;
  /** Узел с демонстрацией (вращение, сигнал и т. п.). */
  demo?: number;
  /** Узел, который ещё «висит» над местом установки (анимация после миссии). */
  flyIn?: number;
  onPick?: (n: number) => void;
}

export const Robot = memo(function Robot({ installed, draft, lift = 0.35, claw = 'open', table = true, title, className, focus, ghost, explode, demo, flyIn, onPick }: RobotViewProps) {
  const m = (n: number): Mode | null => modeFor(n, installed, draft) ?? (ghost ? 'draft' : null);
  const frame = modeFor(1, installed, draft) ?? (ghost ? 'draft' : null);
  const axles = m(2);
  const drive = m(3);
  const wheels = m(4);
  const clawM = m(5);
  const liftM = m(6);
  const elec = m(7);
  const done = installed >= 8;
  const hasLift = installed >= 6 || (ghost && liftM !== null);
  const clawZ = hasLift ? RAIL_Z1 + 40 + lift * 160 + 60 : RAIL_Z0 + 6;
  const tableQuad = [P(-330, -300, 0), P(330, -300, 0), P(330, 300, 0), P(-330, 300, 0)];
  const dots: ReactNode[] = [];
  if (table)
    for (let x = -260; x <= 260; x += 40)
      for (let y = -260; y <= 260; y += 40) {
        const p = P(x, y, 0);
        dots.push(<circle key={`${x}:${y}`} cx={p[0]} cy={p[1]} r={1.3} />);
      }
  const shadow = ringZ(10, 0, 0, 250, 40);
  const ws = wheels === 'solid';
  const isGhost = (n: number) => !!ghost && installed < n && draft !== n;
  /** Обёртка узла: класс, подсветка, смещение в разнесённом виде, выбор нажатием. */
  const N = (n: number, el: ReactNode, side = 1, key?: string) => {
    const e = EXPLODE[n]!(side);
    const o: [number, number] = explode ? P(...e) : flyIn === n ? P(e[0] * 1.6, e[1] * 1.6, e[2] * 1.6 + 220) : [0, 0];
    const cls = ['rnode', `rnode-${n}`, isGhost(n) ? 'ghost' : '', focus ? (focus === n ? 'focus' : 'dim') : '', demo === n ? 'demo' : ''].filter(Boolean).join(' ');
    return (
      <g key={key} className={cls} data-node={n} style={{ transform: `translate(${o[0].toFixed(1)}px, ${o[1].toFixed(1)}px)` }} onClick={onPick ? () => onPick(n) : undefined}>
        {el}
      </g>
    );
  };
  const leaders: ReactNode[] = [];
  if (explode)
    for (let n = 2; n <= 8; n++) {
      if (!m(n) && !(n === 8 && (done || ghost))) continue;
      for (const sd of PAIRED.has(n) ? [-1, 1] : [1]) {
        const a = ANCHOR[n]!(sd);
        const off = EXPLODE[n]!(sd);
        const p0 = P(...a);
        const p1 = P(a[0] + off[0], a[1] + off[1], a[2] + off[2]);
        leaders.push(<line key={`${n}${sd}`} className={'leader' + (focus && focus !== n ? ' dim' : '')} x1={p0[0]} y1={p0[1]} x2={p1[0]} y2={p1[1]} />);
        leaders.push(<circle key={`${n}${sd}c`} className={'leader-dot' + (focus && focus !== n ? ' dim' : '')} cx={p0[0]} cy={p0[1]} r={3} />);
      }
    }
  const vb = explode ? '-560 -620 1120 980' : '-390 -340 780 590';
  return (
    <svg viewBox={vb} className={className} role="img" aria-label={title} data-installed={installed} data-draft={draft ?? undefined} data-explode={explode ? 1 : undefined}>
      {title && <title>{title}</title>}
      {table && !explode && (
        <g>
          <polygon points={pts(tableQuad)} fill={C.paper2} stroke={C.ink} strokeWidth={1.2} strokeOpacity={0.35} />
          <g fill={C.ink} opacity={0.22}>
            {dots}
          </g>
          <polygon points={pts(shadow.map(([x, y]) => [x, y * 0.92 + 8]))} fill={C.ink} opacity={installed > 0 ? 0.1 : 0.05} />
        </g>
      )}
      <g className="leaders">{leaders}</g>
      {wheels && (
        <>
          {N(4, <Wheel x={-AX} side={-1} mode={wheels} spin={demo === 4} />, -1, 'w1')}
          {N(4, <Wheel x={AX} side={-1} mode={wheels} spin={demo === 4} />, -1, 'w2')}
        </>
      )}
      {!ws && !explode && (installed >= 1 || draft === 1) && <Stands />}
      {installed < 1 ? (
        <>
          <Rail side={-1} mode="solid" lying={!draft} />
          {frame === 'draft' && N(1, <Cross x0={-210} mode="draft" />, 1, 'c1')}
        </>
      ) : (
        N(
          1,
          <>
            <Rail side={-1} mode="solid" />
            <Cross x0={-210} mode="solid" />
          </>,
          1,
          'f1',
        )
      )}
      {axles && (
        <>
          {N(2, <Axle x={-AX} side={-1} mode={axles} spin={demo === 2} />, -1, 'a1')}
          {N(2, <Axle x={AX} side={-1} mode={axles} spin={demo === 2} />, -1, 'a2')}
        </>
      )}
      {drive && (
        <>
          {N(3, <Drive x={-AX} side={-1} mode={drive} spin={demo === 3} />, -1, 'd1')}
          {N(3, <Drive x={AX} side={-1} mode={drive} spin={demo === 3} />, -1, 'd2')}
        </>
      )}
      {elec && N(7, <Electronics mode={elec} on={done || demo === 7} signal={demo === 7} />, 1, 'e')}
      {axles && (
        <>
          {N(2, <Axle x={-AX} side={1} mode={axles} spin={demo === 2} />, 1, 'a3')}
          {N(2, <Axle x={AX} side={1} mode={axles} spin={demo === 2} />, 1, 'a4')}
        </>
      )}
      {drive && (
        <>
          {N(3, <Drive x={-AX} side={1} mode={drive} spin={demo === 3} />, 1, 'd3')}
          {N(3, <Drive x={AX} side={1} mode={drive} spin={demo === 3} />, 1, 'd4')}
        </>
      )}
      {liftM && N(6, <Lift mode={liftM} h={lift} />, 1, 'l')}
      {installed < 1 ? frame === 'draft' && N(1, <Cross x0={194} mode="draft" />, 1, 'c2') : N(1, <Cross x0={194} mode="solid" />, 1, 'c3')}
      {clawM && N(5, <Claw mode={clawM} z={liftM === 'solid' || (liftM === 'draft' && clawM === 'solid') || (ghost && liftM) ? clawZ : RAIL_Z0 + 6} open={claw === 'open'} />, 1, 'k')}
      {installed < 1 ? (
        <Rail side={1} mode="solid" lying={!draft} />
      ) : (
        N(
          1,
          <>
            <Rail side={1} mode="solid" />
            <Corners />
          </>,
          1,
          'f2',
        )
      )}
      {installed === 0 && demo === 1 && <FrameOutline />}
      {installed >= 1 && demo === 1 && N(1, <FrameOutline />, 1, 'fo')}
      {(done || (ghost && installed < 8)) && N(8, done ? <HaikuSeal /> : <SealGhost />, 1, 's')}
      {wheels && (
        <>
          {N(4, <Wheel x={-AX} side={1} mode={wheels} spin={demo === 4} />, 1, 'w3')}
          {N(4, <Wheel x={AX} side={1} mode={wheels} spin={demo === 4} />, 1, 'w4')}
        </>
      )}
    </svg>
  );
});

/** Контур жёсткого прямоугольника рамы (демонстрация узла 1). */
function FrameOutline() {
  const z = RAIL_Z1 + 1;
  const c = [P(-210, -RAIL_Y - RAIL_W, z), P(210, -RAIL_Y - RAIL_W, z), P(210, RAIL_Y + RAIL_W, z), P(-210, RAIL_Y + RAIL_W, z)];
  return <polygon className="demo-outline" points={pts(c)} />;
}

function SealGhost() {
  const y = RAIL_Y + RAIL_W + 0.3;
  const c = [P(-40, y, RAIL_Z0 + 6), P(0, y, RAIL_Z0 + 6), P(0, y, RAIL_Z0 + 42), P(-40, y, RAIL_Z0 + 42)];
  return <polygon points={pts(c)} fill="none" stroke={C.red} strokeWidth={1.4} strokeDasharray="5 3" />;
}
