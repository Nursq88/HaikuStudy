/* Сценарии учебного поля Haiku (без привязки к сезону FTC). Размеры в см. */
import type { Scenario } from '../engine/sim';

const F = { w: 240, h: 180 };

export const SCENARIOS: Record<string, Scenario> = {
  's4-strafe': {
    id: 's4-strafe',
    field: F,
    start: { x: 50, y: 90, th: 0 },
    elements: [],
    walls: [],
    zone: { x: 160, y: 65, w: 65, h: 50 },
    goal: 'pose',
    heading: 0,
  },
  's4-gate': {
    id: 's4-gate',
    field: F,
    start: { x: 50, y: 90, th: 0 },
    elements: [],
    walls: [
      { x: 118, y: 0, w: 6, h: 60 },
      { x: 118, y: 120, w: 6, h: 60 },
    ],
    gate: { rect: { x: 108, y: 60, w: 26, h: 60 }, keepHeading: 0, tol: 15 },
    zone: { x: 170, y: 65, w: 60, h: 50 },
    goal: 'gate',
  },
  's8-pose': {
    id: 's8-pose',
    field: F,
    start: { x: 50, y: 50, th: 0 },
    elements: [],
    walls: [],
    zone: { x: 160, y: 110, w: 60, h: 60 },
    goal: 'pose',
    heading: 90,
  },
  'a-reach': {
    id: 'a-reach',
    field: F,
    start: { x: 40, y: 40, th: 0 },
    elements: [],
    walls: [],
    zone: { x: 150, y: 120, w: 60, h: 50 },
    goal: 'reach',
  },
  'a-wall': {
    id: 'a-wall',
    field: F,
    start: { x: 120, y: 40, th: 0 },
    elements: [],
    walls: [],
    goal: 'stopNear',
    near: [8, 12],
  },
  'a-grab': {
    id: 'a-grab',
    field: F,
    start: { x: 60, y: 40, th: 0 },
    elements: [{ id: 'e1', x: 60, y: 120, z: 0 }],
    walls: [],
    goal: 'grab',
    tools: true,
  },
  'a-grab-late': {
    id: 'a-grab-late',
    field: F,
    start: { x: 60, y: 40, th: 0 },
    elements: [{ id: 'e1', x: 60, y: 120, z: 0 }],
    walls: [],
    goal: 'grab',
    tools: true,
  },
  'final-auto': {
    id: 'final-auto',
    field: F,
    start: { x: 50, y: 30, th: 0 },
    elements: [{ id: 'e1', x: 120, y: 110, z: 0 }],
    walls: [{ x: 200, y: 120, w: 40, h: 50 }],
    zone: { x: 200, y: 120, w: 40, h: 50, shelf: 20 },
    goal: 'grab',
    tools: true,
  },
  'final-teleop': {
    id: 'final-teleop',
    field: F,
    start: { x: 93, y: 110, th: 90, holding: 'e1' },
    elements: [{ id: 'e1', x: 120, y: 110, z: 0 }],
    walls: [{ x: 200, y: 120, w: 40, h: 50 }],
    zone: { x: 200, y: 120, w: 40, h: 50, shelf: 20 },
    goal: 'deliver',
    tools: true,
  },
  'bench-mecanum': {
    id: 'bench-mecanum',
    field: F,
    start: { x: 50, y: 50, th: 0 },
    elements: [],
    walls: [{ x: 110, y: 0, w: 14, h: 110 }],
    zone: { x: 175, y: 30, w: 50, h: 50 },
    goal: 'reach',
  },
  'bench-auto': {
    id: 'bench-auto',
    field: F,
    start: { x: 60, y: 30, th: 0 },
    elements: [{ id: 'e1', x: 60, y: 110, z: 0 }],
    walls: [],
    zone: { x: 160, y: 60, w: 60, h: 50 },
    goal: 'deliver',
    tools: true,
  },
};

export function getScenario(id: string): Scenario {
  const s = SCENARIOS[id];
  if (!s) throw new Error(`Unknown scenario ${id}`);
  return s;
}
