/* Учебный симулятор поля: кинематика Mecanum без проскальзывания, фиксированный шаг 1/60 с.
 * Координаты поля в см: x вправо, y вверх. Курс th в градусах, 0 — «вперёд» = +y, положительный — по часовой. */
import { mecanumBody, mecanumWheels } from './models';
import type { Block, DriveInput } from '../content/types';

export const DT = 1 / 60;
export const VMAX = 60; // см/с при полной команде
export const WMAX = 120; // град/с при полной команде поворота
export const ROBOT = 40; // см, квадратный корпус
export const LIFT_MAX = 45; // см
export const LIFT_SPEED = 20; // см/с
export const SENSOR_MAX = 200; // см (датчик 2 м)
export const TIME_LIMIT = 30; // с, учебное ограничение стенда
export const SHELF_DROP = 12; // см: если отпустить выше полки больше чем на столько — элемент не удержится

export interface Rect {
  x: number;
  y: number;
  w: number;
  h: number;
}
export interface Zone extends Rect {
  /** Высота полки, см (0 — пол). */
  shelf?: number;
}
export interface Element {
  id: string;
  x: number;
  y: number;
  z: number;
}

export interface Scenario {
  id: string;
  field: { w: number; h: number };
  start: { x: number; y: number; th: number; lift?: number; claw?: 'open' | 'closed'; holding?: string };
  elements: Element[];
  walls: Rect[];
  zone?: Zone;
  /** Ворота: робот должен проехать через них с курсом в пределах допуска. */
  gate?: { rect: Rect; keepHeading: number; tol: number };
  goal: 'reach' | 'grab' | 'deliver' | 'stopNear' | 'gate' | 'pose';
  /** Для stopNear: допустимое показание датчика спереди, см. */
  near?: [number, number];
  /** Для pose: требуемый курс. */
  heading?: number;
  /** Режимы: claw/lift доступны. */
  tools?: boolean;
}

export interface World {
  x: number;
  y: number;
  th: number;
  lift: number;
  claw: 'open' | 'closed';
  holding: string | null;
  elements: Element[];
  t: number;
  trail: { x: number; y: number; th: number }[];
  wheels: { fl: number; fr: number; bl: number; br: number };
  gatePassed: boolean;
  gateBad: boolean;
  /** Итоговый статус, если симуляция остановлена. */
  fail: FailCode | null;
  emptyGrab: boolean;
}

export type FailCode = 'out' | 'wall' | 'timeout' | 'gateTurn' | 'shelfHit';

export function initWorld(sc: Scenario): World {
  const w = makeWorld(sc);
  if (sc.start.holding) {
    w.holding = sc.start.holding;
    w.claw = 'closed';
    syncHeld(w);
  }
  return w;
}

function makeWorld(sc: Scenario): World {
  return {
    x: sc.start.x,
    y: sc.start.y,
    th: sc.start.th,
    lift: sc.start.lift ?? 0,
    claw: sc.start.claw ?? 'open',
    holding: null,
    elements: sc.elements.map((e) => ({ ...e })),
    t: 0,
    trail: [{ x: sc.start.x, y: sc.start.y, th: sc.start.th }],
    wheels: { fl: 0, fr: 0, bl: 0, br: 0 },
    gatePassed: false,
    gateBad: false,
    fail: null,
    emptyGrab: false,
  };
}

const rad = (d: number) => (d * Math.PI) / 180;
export const fwd = (th: number) => ({ x: Math.sin(rad(th)), y: Math.cos(rad(th)) });
export const right = (th: number) => ({ x: Math.cos(rad(th)), y: -Math.sin(rad(th)) });

/** Точка захвата перед роботом. */
export function clawPoint(w: { x: number; y: number; th: number }) {
  const f = fwd(w.th);
  const d = ROBOT / 2 + 7;
  return { x: w.x + f.x * d, y: w.y + f.y * d };
}

export function robotCorners(w: { x: number; y: number; th: number }) {
  const f = fwd(w.th);
  const r = right(w.th);
  const h = ROBOT / 2;
  return [
    [1, 1],
    [1, -1],
    [-1, -1],
    [-1, 1],
  ].map(([a, b]) => ({ x: w.x + f.x * h * a! + r.x * h * b!, y: w.y + f.y * h * a! + r.y * h * b! }));
}

function inRect(p: { x: number; y: number }, r: Rect) {
  return p.x >= r.x && p.x <= r.x + r.w && p.y >= r.y && p.y <= r.y + r.h;
}

/** Точки по периметру корпуса (каждые ~5 см) — для проверки столкновений с тонкими стенками. */
function robotEdgePoints(w: { x: number; y: number; th: number }) {
  const c = robotCorners(w);
  const pts: { x: number; y: number }[] = [];
  for (let i = 0; i < 4; i++) {
    const a = c[i]!;
    const b = c[(i + 1) % 4]!;
    for (let k = 0; k < 8; k++) pts.push({ x: a.x + ((b.x - a.x) * k) / 8, y: a.y + ((b.y - a.y) * k) / 8 });
  }
  return pts;
}

function insideRobot(p: { x: number; y: number }, w: { x: number; y: number; th: number }) {
  const f = fwd(w.th);
  const r = right(w.th);
  const dx = p.x - w.x;
  const dy = p.y - w.y;
  const a = dx * f.x + dy * f.y;
  const b = dx * r.x + dy * r.y;
  return Math.abs(a) <= ROBOT / 2 && Math.abs(b) <= ROBOT / 2;
}

export function collides(sc: Scenario, w: { x: number; y: number; th: number }): FailCode | null {
  const pts = robotEdgePoints(w);
  for (const p of pts) if (p.x < 0 || p.y < 0 || p.x > sc.field.w || p.y > sc.field.h) return 'out';
  for (const wall of sc.walls) {
    if (pts.some((p) => inRect(p, wall))) return 'wall';
    const corners = [
      { x: wall.x, y: wall.y },
      { x: wall.x + wall.w, y: wall.y },
      { x: wall.x, y: wall.y + wall.h },
      { x: wall.x + wall.w, y: wall.y + wall.h },
    ];
    if (corners.some((p) => insideRobot(p, w))) return 'wall';
  }
  return null;
}

/** Датчик расстояния спереди по центру: луч до границы поля или стенки, см от передней грани. */
export function frontDistance(sc: Scenario, w: { x: number; y: number; th: number }) {
  const f = fwd(w.th);
  const ox = w.x + f.x * (ROBOT / 2);
  const oy = w.y + f.y * (ROBOT / 2);
  let best = Infinity;
  const consider = (t: number) => {
    if (t >= 0 && t < best) best = t;
  };
  // границы поля
  if (f.x > 1e-9) consider((sc.field.w - ox) / f.x);
  if (f.x < -1e-9) consider((0 - ox) / f.x);
  if (f.y > 1e-9) consider((sc.field.h - oy) / f.y);
  if (f.y < -1e-9) consider((0 - oy) / f.y);
  for (const r of sc.walls) {
    // пересечение луча с AABB (slab)
    let tmin = -Infinity;
    let tmax = Infinity;
    for (const [o, d, lo, hi] of [
      [ox, f.x, r.x, r.x + r.w],
      [oy, f.y, r.y, r.y + r.h],
    ] as const) {
      if (Math.abs(d) < 1e-9) {
        if (o < lo || o > hi) {
          tmin = Infinity;
        }
      } else {
        const t1 = (lo - o) / d;
        const t2 = (hi - o) / d;
        tmin = Math.max(tmin, Math.min(t1, t2));
        tmax = Math.min(tmax, Math.max(t1, t2));
      }
    }
    if (tmax >= tmin && tmax >= 0) consider(Math.max(0, tmin));
  }
  return Math.min(best, SENSOR_MAX + 1);
}

function syncHeld(w: World) {
  if (!w.holding) return;
  const e = w.elements.find((el) => el.id === w.holding);
  if (!e) return;
  const c = clawPoint(w);
  e.x = c.x;
  e.y = c.y;
  e.z = w.lift;
}

export function closeClaw(sc: Scenario, w: World) {
  if (w.claw === 'closed') return;
  w.claw = 'closed';
  const c = clawPoint(w);
  const e = w.elements.find((el) => Math.hypot(el.x - c.x, el.y - c.y) <= 9 && Math.abs(el.z - w.lift) <= 6);
  if (e) {
    w.holding = e.id;
    syncHeld(w);
  } else {
    w.emptyGrab = true;
  }
  void sc;
}

export function openClaw(sc: Scenario, w: World) {
  if (w.claw === 'open') return;
  w.claw = 'open';
  if (!w.holding) return;
  const e = w.elements.find((el) => el.id === w.holding);
  w.holding = null;
  if (!e) return;
  // элемент падает на поверхность под захватом
  const z = sc.zone;
  if (z && z.shelf && inRect(e, z)) {
    if (e.z + 0.5 < z.shelf) {
      w.fail = 'shelfHit';
      e.z = 0;
    } else if (e.z > z.shelf + SHELF_DROP) {
      // слишком высоко: элемент падает с полки и отскакивает на пол
      e.z = 0;
    } else e.z = z.shelf;
  } else e.z = 0;
}

/** Один шаг движения по команде (f, s, r) — общий для TeleOp, стенда и автономного режима. */
export function stepMotion(sc: Scenario, w: World, f: number, s: number, r: number, dt = DT) {
  if (w.fail) return;
  const wh = mecanumWheels(f, s, r);
  w.wheels = wh;
  const b = mecanumBody(wh);
  const F = fwd(w.th);
  const R = right(w.th);
  const nx = w.x + (F.x * b.vf + R.x * b.vs) * VMAX * dt;
  const ny = w.y + (F.y * b.vf + R.y * b.vs) * VMAX * dt;
  const nth = w.th + b.w * WMAX * dt;
  const hit = collides(sc, { x: nx, y: ny, th: nth });
  if (hit) {
    w.fail = hit;
    w.wheels = { fl: 0, fr: 0, bl: 0, br: 0 };
    return;
  }
  w.x = nx;
  w.y = ny;
  w.th = nth;
  w.t += dt;
  const last = w.trail[w.trail.length - 1]!;
  if (Math.hypot(last.x - w.x, last.y - w.y) > 3) {
    w.trail.push({ x: w.x, y: w.y, th: w.th });
    if (w.trail.length > 400) w.trail.shift();
  }
  if (sc.gate) {
    const g = sc.gate;
    if (inRect({ x: w.x, y: w.y }, g.rect)) {
      if (Math.abs(normAngle(w.th - g.keepHeading)) > g.tol) w.gateBad = true;
      else w.gatePassed = true;
    }
  }
  syncHeld(w);
  shelfCheck(sc, w);
}

/** Удерживаемый элемент не может войти в полку ниже её края. */
function shelfCheck(sc: Scenario, w: World) {
  const z = sc.zone;
  if (!w.holding || !z?.shelf) return;
  const e = w.elements.find((el) => el.id === w.holding);
  if (e && inRect(e, z) && e.z + 0.5 < z.shelf) w.fail = 'shelfHit';
}

export function stepLift(w: World, target: number, dt = DT) {
  const t = Math.max(0, Math.min(LIFT_MAX, target));
  const d = t - w.lift;
  const m = LIFT_SPEED * dt;
  w.lift = Math.abs(d) <= m ? t : w.lift + Math.sign(d) * m;
  syncHeld(w);
}

export function normAngle(a: number) {
  let x = ((a + 180) % 360) - 180;
  if (x < -180) x += 360;
  return x;
}

export function inZone(sc: Scenario, p: { x: number; y: number }) {
  return !!sc.zone && inRect(p, sc.zone);
}

export interface Verdict {
  ok: boolean;
  code: 'ok' | FailCode | 'notReached' | 'notHolding' | 'notDelivered' | 'wrongHeight' | 'notNear' | 'gateMissed' | 'emptyGrab' | 'tooManyBlocks' | 'wrongHeading';
  detail?: number;
}

/** Итог по состоянию поля. */
export function judge(sc: Scenario, w: World): Verdict {
  if (w.fail) return { ok: false, code: w.fail };
  switch (sc.goal) {
    case 'reach':
      return inZone(sc, w) ? { ok: true, code: 'ok' } : { ok: false, code: 'notReached' };
    case 'pose': {
      if (!inZone(sc, w)) return { ok: false, code: 'notReached' };
      const err = Math.abs(normAngle(w.th - (sc.heading ?? 0)));
      return err <= 10 ? { ok: true, code: 'ok' } : { ok: false, code: 'wrongHeading', detail: err };
    }
    case 'gate':
      if (w.gateBad) return { ok: false, code: 'gateTurn' };
      if (!w.gatePassed) return { ok: false, code: 'gateMissed' };
      return inZone(sc, w) ? { ok: true, code: 'ok' } : { ok: false, code: 'notReached' };
    case 'grab':
      if (w.holding) return { ok: true, code: 'ok' };
      return { ok: false, code: w.emptyGrab ? 'emptyGrab' : 'notHolding' };
    case 'stopNear': {
      const d = frontDistance(sc, w);
      const [a, b] = sc.near ?? [5, 15];
      return d >= a && d <= b ? { ok: true, code: 'ok', detail: d } : { ok: false, code: 'notNear', detail: d };
    }
    case 'deliver': {
      const e = w.elements[0];
      if (!e || w.holding) return { ok: false, code: w.holding ? 'notDelivered' : 'notHolding' };
      if (!inZone(sc, e)) return { ok: false, code: 'notDelivered' };
      const need = sc.zone?.shelf ?? 0;
      if (Math.abs(e.z - need) > 0.5) return { ok: false, code: 'wrongHeight', detail: e.z };
      return { ok: true, code: 'ok' };
    }
  }
}

/* ---------------- Автономная программа ---------------- */

export const AUTO_POWER = 0.6;

export interface AutoFrame {
  x: number;
  y: number;
  th: number;
  lift: number;
  claw: 'open' | 'closed';
  pc: number;
  els: Element[];
  dist: number;
  t: number;
  /** робот держит элемент */
  hold: boolean;
}

export interface AutoResult {
  frames: AutoFrame[];
  verdict: Verdict;
  world: World;
  /** Индекс кадра начала каждой команды. */
  starts: number[];
}

/** Детерминированно исполняет учебные блоки. Никакого eval: только разбор типизированных команд. */
export function runProgram(sc: Scenario, program: Block[], limit = TIME_LIMIT): AutoResult {
  const w = initWorld(sc);
  const frames: AutoFrame[] = [];
  const starts: number[] = [];
  const snap = (pc: number) =>
    frames.push({ x: w.x, y: w.y, th: w.th, lift: w.lift, claw: w.claw, pc, els: w.elements.map((e) => ({ ...e })), dist: frontDistance(sc, w), t: w.t, hold: !!w.holding });
  snap(-1);
  let timedOut = false;
  for (let pc = 0; pc < program.length && !w.fail; pc++) {
    const b = program[pc]!;
    starts.push(frames.length);
    const v = b.value ?? 0;
    const tick = () => {
      snap(pc);
      if (w.t > limit) timedOut = true;
    };
    if (b.kind === 'drive') {
      const sign = Math.sign(v) || 1;
      let left = Math.abs(v);
      const per = AUTO_POWER * VMAX * DT;
      while (left > 1e-6 && !w.fail && !timedOut) {
        const k = Math.min(1, left / per);
        stepMotion(sc, w, sign * AUTO_POWER * k, 0, 0);
        left -= per * k;
        tick();
      }
    } else if (b.kind === 'turn') {
      const sign = Math.sign(v) || 1;
      let left = Math.abs(v);
      const per = AUTO_POWER * WMAX * DT;
      while (left > 1e-6 && !w.fail && !timedOut) {
        const k = Math.min(1, left / per);
        stepMotion(sc, w, 0, 0, sign * AUTO_POWER * k);
        left -= per * k;
        tick();
      }
    } else if (b.kind === 'driveUntil') {
      let guard = 0;
      while (frontDistance(sc, w) > v && !w.fail && !timedOut && guard < 5000) {
        const d = frontDistance(sc, w) - v;
        const per = AUTO_POWER * VMAX * DT;
        stepMotion(sc, w, AUTO_POWER * Math.min(1, d / per), 0, 0);
        guard++;
        tick();
      }
    } else if (b.kind === 'lift') {
      const target = Math.max(0, Math.min(LIFT_MAX, v));
      while (Math.abs(w.lift - target) > 1e-6 && !timedOut) {
        stepLift(w, target);
        w.t += DT;
        tick();
      }
    } else {
      const dur = b.kind === 'wait' ? Math.max(0, Math.min(10, v)) : b.kind === 'stop' ? 0.2 : 0.4;
      if (b.kind === 'grab') closeClaw(sc, w);
      if (b.kind === 'release') openClaw(sc, w);
      if (b.kind === 'stop') w.wheels = { fl: 0, fr: 0, bl: 0, br: 0 };
      const n = Math.round(dur / DT);
      for (let i = 0; i < n && !timedOut; i++) {
        w.t += DT;
        tick();
      }
    }
    if (timedOut) break;
  }
  if (timedOut && !w.fail) w.fail = 'timeout';
  snap(program.length);
  let verdict = judge(sc, w);
  if (!verdict.ok && w.emptyGrab && (verdict.code === 'notHolding' || verdict.code === 'notDelivered')) verdict = { ok: false, code: 'emptyGrab' };
  return { frames, verdict, world: w, starts };
}

/** Прогоняет скрипт ручного управления (для тестов и повтора траектории). */
export function runInputs(sc: Scenario, inputs: DriveInput[]) {
  const w = initWorld(sc);
  let liftTarget = w.lift;
  for (const inp of inputs) {
    if (inp.lift !== undefined) liftTarget = inp.lift;
    if (inp.claw === 'close') closeClaw(sc, w);
    if (inp.claw === 'open') openClaw(sc, w);
    const n = Math.round(inp.t / DT);
    for (let i = 0; i < n && !w.fail; i++) {
      stepMotion(sc, w, inp.f, inp.s, inp.r);
      stepLift(w, liftTarget);
    }
    if (w.fail) break;
  }
  return { world: w, verdict: judge(sc, w) };
}
