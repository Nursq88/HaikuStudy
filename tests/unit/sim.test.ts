import { describe, expect, it } from 'vitest';
import { AUTO_POWER, VMAX, WMAX, clawPoint, initWorld, judge, runInputs, runProgram, stepMotion, type Scenario } from '../../src/engine/sim';
import { getScenario } from '../../src/content/scenarios';
import { autoLayout, mecanumLayout, SEEDS } from '../../src/engine/challenge';
import { MISSIONS } from '../../src/content/course';
import type { DriveTask, ProgramTask } from '../../src/content/types';

const open: Scenario = { id: 't', field: { w: 240, h: 180 }, start: { x: 120, y: 40, th: 0 }, elements: [], walls: [], goal: 'reach', zone: { x: 0, y: 0, w: 10, h: 10 } };

describe('кинематика стенда', () => {
  it('скорость и угловая скорость ограничены', () => {
    const w = initWorld(open);
    for (let i = 0; i < 60; i++) stepMotion(open, w, 5, 0, 0); // команда больше 1 — обрезается
    expect(w.y - 40).toBeCloseTo(VMAX, 0);
    const w2 = initWorld(open);
    for (let i = 0; i < 60; i++) stepMotion(open, w2, 0, 0, 1);
    expect(Math.abs(w2.th)).toBeCloseTo(WMAX, 0);
  });

  it('курс 0 смотрит на +y, положительный поворот — по часовой (к +x)', () => {
    const w = initWorld(open);
    for (let i = 0; i < 45; i++) stepMotion(open, w, 0, 0, 1); // 90°
    const c = clawPoint(w);
    expect(c.x).toBeGreaterThan(w.x + 20);
  });

  it('выезд за поле — провал', () => {
    const r = runProgram(open, [{ kind: 'drive', value: 500 }]);
    expect(r.verdict.ok).toBe(false);
    expect(r.verdict.code).toBe('out');
  });

  it('программа детерминирована', () => {
    const sc = getScenario('a-reach');
    const p = [
      { kind: 'drive' as const, value: 100 },
      { kind: 'turn' as const, value: 90 },
    ];
    const a = runProgram(sc, p);
    const b = runProgram(sc, p);
    expect(a.frames.length).toBe(b.frames.length);
    expect(a.world.x).toBe(b.world.x);
    expect(AUTO_POWER).toBeLessThan(1);
  });
});

const steps = MISSIONS.flatMap((m) => m.steps);
const finalAuto = steps.find((t) => t.type === 'program' && t.scenario === 'final-auto') as ProgramTask;
const finalTele = steps.find((t) => t.type === 'drive' && t.scenario === 'final-teleop') as DriveTask;

describe('финал', () => {
  it('победа: AUTO берёт элемент, TELEOP ставит его на полку', () => {
    expect(runProgram(getScenario('final-auto'), finalAuto.solution).verdict.ok).toBe(true);
    expect(runInputs(getScenario('final-teleop'), finalTele.solution).verdict.ok).toBe(true);
  });

  it('поражение 1: AUTO закрывает захват, не доехав до элемента', () => {
    const short = finalAuto.solution.map((b, i) => (i === 0 ? { ...b, value: (b.value ?? 0) - 30 } : b));
    const v = runProgram(getScenario('final-auto'), short).verdict;
    expect(v.ok).toBe(false);
    expect(v.code).toBe('emptyGrab');
  });

  it('поражение 2: TELEOP отпускает элемент без подъёма — врезается в полку', () => {
    const noLift = finalTele.solution.map((s) => ({ ...s, lift: undefined }));
    const v = runInputs(getScenario('final-teleop'), noLift).verdict;
    expect(v.ok).toBe(false);
  });
});

describe('раскладки вызовов', () => {
  it('у каждой раскладки автономного заезда есть решение', () => {
    for (let seed = 0; seed < SEEDS; seed++) {
      const sc = autoLayout(seed);
      const e = sc.elements[0]!;
      const reach = e.y - sc.start.y - 27;
      const r = runProgram(sc, [
        { kind: 'drive', value: reach },
        { kind: 'grab' },
        { kind: 'turn', value: 90 },
        { kind: 'drive', value: 163 - e.x },
        { kind: 'release' },
      ]);
      expect(r.verdict, `seed ${seed}`).toEqual({ ok: true, code: 'ok' });
    }
  });

  it('у каждой раскладки Mecanum есть проезд мимо стенки', () => {
    for (let seed = 0; seed < SEEDS; seed++) {
      const sc = mecanumLayout(seed);
      const z = sc.zone!;
      const fromTop = sc.start.y > 90;
      const clearY = fromTop ? 35 : 145;
      const zc = z.y + z.h / 2;
      const r = runInputs(sc, [
        { f: fromTop ? -1 : 1, s: 0, r: 0, t: Math.abs(clearY - sc.start.y) / VMAX },
        { f: 0, s: 1, r: 0, t: (z.x + z.w / 2 - sc.start.x) / VMAX },
        { f: fromTop ? 1 : -1, s: 0, r: 0, t: Math.abs(clearY - zc) / VMAX },
      ]);
      expect(r.verdict, `seed ${seed}`).toEqual({ ok: true, code: 'ok' });
      expect(judge(sc, r.world).ok).toBe(true);
    }
  });
});
