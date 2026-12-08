/* «Попробуй мой заезд»: ссылка содержит только версию, ID задания и seed стартовой ситуации.
 * Никакого кода и никакого прогресса — чужая ссылка не может ничего записать или выдать награды за главы. */
import type { Scenario } from './sim';

export type Bench = 'gear' | 'mecanum' | 'auto';
export const CH_VERSION = '1';
export const SEEDS = 100;

export interface ChallengeSpec {
  bench: Bench;
  id: string;
  seed: number;
}

const IDS: Record<Bench, string> = { gear: 'g-speed', mecanum: 'm-course', auto: 'a-fetch' };
export const RELATED: Record<Bench, string> = { gear: 's3-l2', mecanum: 's4-l3', auto: 's8-l2' };

export function encodeChallenge(bench: Bench, seed: number) {
  const s = Math.max(0, Math.min(SEEDS - 1, Math.floor(seed)));
  return `c/${CH_VERSION}/${bench}/${IDS[bench]}/${s}`;
}

/** parts — сегменты после «c/». Возвращает null при любом несоответствии. */
export function decodeChallenge(parts: string[]): ChallengeSpec | null {
  if (parts.length !== 4) return null;
  const [v, bench, id, seedStr] = parts as [string, string, string, string];
  if (v !== CH_VERSION) return null;
  if (bench !== 'gear' && bench !== 'mecanum' && bench !== 'auto') return null;
  if (IDS[bench] !== id) return null;
  if (!/^\d{1,2}$/.test(seedStr)) return null;
  const seed = Number(seedStr);
  if (seed < 0 || seed >= SEEDS) return null;
  return { bench, id, seed };
}

export const GEAR_TEETH = [12, 15, 20, 24, 30, 36, 40, 45, 48, 60, 72];

/** Все решаемые цели стенда передач: вход, ведущая, нужный выход. */
export const GEAR_GOALS = (() => {
  const out: { rpm: number; z1: number; target: number; z2: number }[] = [];
  for (const rpm of [150, 300, 450, 600])
    for (const z1 of [12, 15, 20, 24])
      for (const z2 of GEAR_TEETH) {
        const target = (rpm * z1) / z2;
        if (z2 !== z1 && Number.isInteger(target) && target >= 25 && target <= 1800) out.push({ rpm, z1, target, z2 });
      }
  return out;
})();

export function gearGoal(seed: number) {
  return GEAR_GOALS[(seed * 37) % GEAR_GOALS.length]!;
}

const F = { w: 240, h: 180 };

/** Раскладки поля Mecanum: стенка и зона меняются, у всех есть проезд. */
export function mecanumLayout(seed: number): Scenario {
  const k = seed % 10;
  const wallX = 100 + (k % 5) * 8;
  const fromTop = k >= 5;
  return {
    id: `ch-m-${seed}`,
    field: F,
    start: { x: 45, y: fromTop ? 130 : 50, th: 0 },
    elements: [],
    walls: [fromTop ? { x: wallX, y: 70, w: 14, h: 110 } : { x: wallX, y: 0, w: 14, h: 110 }],
    zone: { x: 175, y: fromTop ? 100 + (k % 3) * 10 : 20 + (k % 3) * 10, w: 50, h: 50 },
    goal: 'reach',
  };
}

/** Раскладки автономного заезда: элемент и зона доставки. */
export function autoLayout(seed: number): Scenario {
  const k = seed % 10;
  const ex = 50 + (k % 4) * 10;
  const ey = 100 + (k % 3) * 10;
  return {
    id: `ch-a-${seed}`,
    field: F,
    start: { x: ex, y: 30, th: 0 },
    elements: [{ id: 'e1', x: ex, y: ey, z: 0 }],
    walls: [],
    zone: { x: 165, y: ey - 30, w: 55, h: 55 },
    goal: 'deliver',
    tools: true,
  };
}

export function isLocalHost(host: string) {
  return host === 'localhost' || host === '127.0.0.1' || host === '[::1]' || host === '::1' || host.endsWith('.localhost');
}

/** Ключ конфигурации для личного рекорда. */
export const challengeKey = (bench: Bench, seed: number) => `${bench}:${seed}`;

/** Числовой результат испытания: попытки, секунды или блоки. Меньше — лучше. */
export interface ChallengeScore {
  kind: 'tries' | 'time' | 'blocks';
  value: number;
}
export const SCORE_KIND: Record<Bench, ChallengeScore['kind']> = { gear: 'tries', mecanum: 'time', auto: 'blocks' };
