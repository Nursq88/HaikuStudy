/* Финальный заезд как одна попытка: AUTO передаёт поле в TELEOP, обе фазы записываются кадрами и событиями.
 * Та же запись используется для повтора и для открытки. */
import type { DriveInput } from '../content/types';
import { DT, closeClaw, initWorld, judge, openClaw, stepLift, stepMotion, type Element, type Scenario, type Verdict, type World } from './sim';

/** Состояние поля на границе фаз (конец принятой AUTO-программы). */
export interface Carry {
  x: number;
  y: number;
  th: number;
  lift: number;
  claw: 'open' | 'closed';
  holding: string | null;
  elements: Element[];
}

/** Кадр записи: поза робота, подъёмник, захват и положение элемента. */
export interface RunSample {
  t: number;
  x: number;
  y: number;
  th: number;
  lift: number;
  claw: 0 | 1;
  hold: 0 | 1;
  ex: number;
  ey: number;
  ez: number;
}
export type RunEventType = 'start' | 'grab' | 'emptyGrab' | 'release' | 'lift' | 'end';
export interface RunEvent {
  t: number;
  type: RunEventType;
  /** индекс кадра, к которому относится событие */
  i: number;
}
export interface RunPart {
  samples: RunSample[];
  events: RunEvent[];
}
export interface RunRecord {
  /** Идентификатор попытки: обе фазы обязаны принадлежать одной попытке. */
  attempt: string;
  auto: RunPart | null;
  teleop: RunPart | null;
  ok: boolean;
  at?: string;
}

export const MAX_SAMPLES = 600;
const r1 = (v: number) => Math.round(v * 10) / 10;

export function carryOf(w: World): Carry {
  return { x: r1(w.x), y: r1(w.y), th: r1(w.th), lift: r1(w.lift), claw: w.claw, holding: w.holding, elements: w.elements.map((e) => ({ id: e.id, x: r1(e.x), y: r1(e.y), z: r1(e.z) })) };
}

/** Сценарий следующей фазы стартует из фактического состояния поля. */
export function scenarioFrom(sc: Scenario, c: Carry): Scenario {
  return {
    ...sc,
    id: `${sc.id}@carry`,
    start: { x: c.x, y: c.y, th: c.th, lift: c.lift, claw: c.claw, ...(c.holding ? { holding: c.holding } : {}) },
    elements: c.elements.map((e) => ({ ...e })),
  };
}

export function sampleOf(w: { t: number; x: number; y: number; th: number; lift: number; claw: 'open' | 'closed'; elements: Element[] }, holding: string | null): RunSample {
  const e = w.elements[0];
  return { t: r1(w.t), x: r1(w.x), y: r1(w.y), th: r1(w.th), lift: r1(w.lift), claw: w.claw === 'closed' ? 1 : 0, hold: holding ? 1 : 0, ex: r1(e?.x ?? 0), ey: r1(e?.y ?? 0), ez: r1(e?.z ?? 0) };
}

/**
 * Прореживает запись до max кадров. Первый и последний кадр и все кадры событий сохраняются,
 * индексы событий пересчитываются на новые позиции.
 */
export function thin(part: RunPart, max = MAX_SAMPLES): RunPart {
  const n = part.samples.length;
  if (n <= max) return part;
  const keep = new Set<number>([0, n - 1, ...part.events.map((e) => e.i).filter((i) => i >= 0 && i < n)]);
  const room = Math.max(0, max - keep.size);
  const step = n / Math.max(1, room);
  for (let k = 0; k < room; k++) keep.add(Math.min(n - 1, Math.floor(k * step)));
  const idx = [...keep].sort((a, b) => a - b);
  const map = new Map(idx.map((old, i) => [old, i]));
  return { samples: idx.map((i) => part.samples[i]!), events: part.events.map((e) => ({ ...e, i: map.get(e.i) ?? 0 })) };
}

/** Небольшой записыватель для ручного управления. */
export class Recorder {
  part: RunPart = { samples: [], events: [] };
  private lastT = -1;
  constructor(w: World) {
    this.reset(w);
  }
  reset(w: World) {
    this.part = { samples: [sampleOf(w, w.holding)], events: [{ t: 0, type: 'start', i: 0 }] };
    this.lastT = w.t;
  }
  /** Кадр не чаще раза в 0,1 с, если не произошло событие. */
  sample(w: World, force = false) {
    if (!force && w.t - this.lastT < 0.1) return;
    this.lastT = w.t;
    this.part.samples.push(sampleOf(w, w.holding));
    if (this.part.samples.length > MAX_SAMPLES * 4) this.part = thin(this.part, MAX_SAMPLES * 2);
  }
  event(w: World, type: RunEventType) {
    this.sample(w, true);
    this.part.events.push({ t: r1(w.t), type, i: this.part.samples.length - 1 });
  }
  finish(w: World): RunPart {
    this.event(w, 'end');
    return thin(this.part);
  }
}

/** Запись AUTO из кадров симулятора: события захвата, отпускания и подъёма по фактическим изменениям. */
export function autoPart(frames: { t: number; x: number; y: number; th: number; lift: number; claw: 'open' | 'closed'; els: Element[]; hold: boolean }[]): RunPart {
  const samples: RunSample[] = [];
  const events: RunEvent[] = [];
  let prevLiftMoving = false;
  frames.forEach((f, i) => {
    samples.push(sampleOf({ ...f, elements: f.els }, f.hold ? 'e' : null));
    if (i === 0) events.push({ t: 0, type: 'start', i: 0 });
    else {
      const p = frames[i - 1]!;
      if (p.claw === 'open' && f.claw === 'closed') events.push({ t: r1(f.t), type: f.hold ? 'grab' : 'emptyGrab', i });
      if (p.claw === 'closed' && f.claw === 'open') events.push({ t: r1(f.t), type: 'release', i });
      const moving = Math.abs(f.lift - p.lift) > 1e-6;
      if (moving && !prevLiftMoving) events.push({ t: r1(f.t), type: 'lift', i });
      prevLiftMoving = moving;
    }
  });
  if (frames.length) events.push({ t: r1(frames[frames.length - 1]!.t), type: 'end', i: frames.length - 1 });
  return thin({ samples, events });
}

export function newAttempt() {
  return `${Date.now().toString(36)}-${Math.floor(Math.random() * 1e6).toString(36)}`;
}

/** Ручной заезд по готовому сценарию ввода с записью (для эталонной демонстрации и тестов). */
export function recordInputs(sc: Scenario, inputs: DriveInput[]): { part: RunPart; world: World; verdict: Verdict } {
  const w = initWorld(sc);
  const rec = new Recorder(w);
  let liftTarget = w.lift;
  for (const inp of inputs) {
    if (inp.lift !== undefined && inp.lift !== liftTarget) {
      liftTarget = inp.lift;
      rec.event(w, 'lift');
    }
    if (inp.claw === 'close' && w.claw !== 'closed') {
      closeClaw(sc, w);
      rec.event(w, w.holding ? 'grab' : 'emptyGrab');
    }
    if (inp.claw === 'open' && w.claw !== 'open') {
      openClaw(sc, w);
      rec.event(w, 'release');
    }
    const n = Math.round(inp.t / DT);
    for (let i = 0; i < n && !w.fail; i++) {
      stepMotion(sc, w, inp.f, inp.s, inp.r);
      stepLift(w, liftTarget);
      rec.sample(w);
    }
    if (w.fail) break;
  }
  const verdict = judge(sc, w);
  return { part: rec.finish(w), world: w, verdict };
}

/** Последовательность кадров повтора: AUTO, затем TELEOP; у каждого кадра — фаза. */
export function replayFrames(r: RunRecord): (RunSample & { phase: 'auto' | 'teleop' })[] {
  const a = (r.auto?.samples ?? []).map((s) => ({ ...s, phase: 'auto' as const }));
  const b = (r.teleop?.samples ?? []).map((s) => ({ ...s, phase: 'teleop' as const }));
  return [...a, ...b];
}
