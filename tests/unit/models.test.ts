import { describe, expect, it } from 'vitest';
import { cascadeLift, clawGap, encoderTicks, gearPair, gearTrain, mecanumBody, mecanumWheels, runModel, tipping } from '../../src/engine/models';

describe('зубчатые передачи', () => {
  it('пара 12→36: в 3 раза медленнее, в 3 раза больше момент, направление меняется', () => {
    const g = gearPair(12, 36, 300);
    expect(g.ratio).toBe(3);
    expect(g.outAbs).toBe(100);
    expect(g.out).toBe(-100);
    expect(g.torque).toBe(3);
  });

  it('паразитная шестерня не меняет передаточное число, но меняет направление', () => {
    const two = gearTrain([20, 40], 300);
    const three = gearTrain([20, 15, 40], 300);
    expect(two.ratio).toBe(2);
    expect(three.ratio).toBe(2);
    expect(two.out).toBe(-150);
    expect(three.out).toBe(150);
  });

  it('модель gear2 считает две ступени', () => {
    const o = runModel('gear2', { z1: 15, z2: 45, z3: 15, z4: 60, rpm: 600 });
    expect(o.ratio).toBeCloseTo(12, 6);
    expect(o.out).toBeCloseTo(50, 6);
  });
});

describe('Mecanum', () => {
  it('вперёд, вбок, поворот', () => {
    expect(mecanumWheels(1, 0, 0)).toEqual({ fl: 1, fr: 1, bl: 1, br: 1 });
    expect(mecanumWheels(0, 1, 0)).toEqual({ fl: 1, fr: -1, bl: -1, br: 1 });
    expect(mecanumWheels(0, 0, 1)).toEqual({ fl: 1, fr: -1, bl: 1, br: -1 });
  });

  it('нормализация по максимуму, если сумма больше 1', () => {
    const w = mecanumWheels(0.8, 0.6, 0.6);
    expect(w.fl).toBeCloseTo(1, 6);
    expect(w.bl).toBeCloseTo(0.4, 6);
    expect(Math.max(...Object.values(w).map(Math.abs))).toBeLessThanOrEqual(1);
  });

  it('прямая кинематика обращает обратную', () => {
    for (const [f, s, r] of [
      [0.3, 0.2, 0.1],
      [-0.5, 0.1, 0],
      [0, -0.4, 0.4],
    ] as const) {
      const b = mecanumBody(mecanumWheels(f, s, r));
      expect(b.vf).toBeCloseTo(f, 6);
      expect(b.vs).toBeCloseTo(s, 6);
      expect(b.w).toBeCloseTo(r, 6);
    }
  });
});

describe('захват, подъёмник, устойчивость, энкодер', () => {
  it('сервозахват упирается в упор', () => {
    const free = clawGap(0.18, 270, 60, 60);
    const stop = clawGap(0.3, 270, 60, 60);
    expect(free.hitsStop).toBe(0);
    expect(stop.hitsStop).toBe(1);
    expect(stop.gap).toBeCloseTo(2 * 60 * Math.sin(Math.PI / 3), 6);
  });

  it('каскад: каретка проходит n × шнур, но не больше хода', () => {
    const l = cascadeLift(2, 1, 30, 160);
    expect(l.height).toBeCloseTo(2 * Math.PI * 30, 6);
    expect(l.over).toBe(0);
    const over = cascadeLift(2, 2, 30, 160);
    expect(over.height).toBe(320);
    expect(over.over).toBe(1);
  });

  it('центр масс и запас устойчивости', () => {
    const t = tipping(40, 18, 0, 9, 3, 8);
    expect(t.com).toBeCloseTo(16, 6);
    expect(t.margin).toBe(18);
    expect(tipping(90, 18, 0.7, 9, 3, 8).margin).toBeLessThan(0);
  });

  it('импульсы энкодера на 500 мм при колесе 90 мм и 288 имп./об.', () => {
    expect(encoderTicks(500, 90, 288)).toBeCloseTo(509.3, 1);
  });
});
