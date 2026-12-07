import { describe, expect, it } from 'vitest';
import { decodeChallenge, encodeChallenge, GEAR_GOALS, gearGoal, isLocalHost, SEEDS } from '../../src/engine/challenge';
import { gearPair } from '../../src/engine/models';

describe('ссылка-вызов', () => {
  it('кодируется и раскодируется обратно', () => {
    for (const b of ['gear', 'mecanum', 'auto'] as const) {
      const link = encodeChallenge(b, 42);
      const parts = link.split('/').slice(1);
      expect(decodeChallenge(parts)).toEqual({ bench: b, id: expect.any(String), seed: 42 });
    }
  });

  it('seed обрезается в допустимый диапазон', () => {
    expect(encodeChallenge('gear', 500).endsWith(`/${SEEDS - 1}`)).toBe(true);
    expect(encodeChallenge('gear', -3).endsWith('/0')).toBe(true);
  });

  it('неверные ссылки отклоняются', () => {
    const bad = [
      [],
      ['1', 'gear', 'g-speed'],
      ['2', 'gear', 'g-speed', '1'],
      ['1', 'laser', 'g-speed', '1'],
      ['1', 'gear', 'm-course', '1'],
      ['1', 'gear', 'g-speed', '100'],
      ['1', 'gear', 'g-speed', '-1'],
      ['1', 'gear', 'g-speed', '1e1'],
      ['1', 'gear', 'g-speed', '<b>'],
      ['1', 'gear', 'g-speed', '1', 'extra'],
    ];
    for (const p of bad) expect(decodeChallenge(p), p.join('/')).toBeNull();
  });

  it('у каждой цели стенда передач есть точное решение', () => {
    expect(GEAR_GOALS.length).toBeGreaterThan(10);
    for (let s = 0; s < SEEDS; s++) {
      const g = gearGoal(s);
      expect(gearPair(g.z1, g.z2, g.rpm).outAbs).toBeCloseTo(g.target, 9);
    }
  });

  it('локальный адрес распознаётся (для предупреждения про QR)', () => {
    expect(isLocalHost('localhost')).toBe(true);
    expect(isLocalHost('127.0.0.1')).toBe(true);
    expect(isLocalHost('192.168.1.5')).toBe(false);
    expect(isLocalHost('example.org')).toBe(false);
  });
});
