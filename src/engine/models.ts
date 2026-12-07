/* Чистые математические модели. Один и тот же код рисует стенд и проверяет ответ. */
import type { L, ModelId, UnitId } from '../content/types';

export type Vals = Record<string, number>;

/** Внешняя зубчатая пара. Z1 — ведущая, Z2 — ведомая. i = Z2/Z1. */
export function gearPair(z1: number, z2: number, n1: number) {
  const i = z2 / z1;
  return {
    ratio: i,
    /** Обороты выхода со знаком: внешняя пара меняет направление. */
    out: -n1 / i,
    outAbs: Math.abs(n1) / i,
    torque: i,
    dir: -Math.sign(n1 || 1),
  };
}

/** Знак: +1 — по часовой. Скорость выхода для цепочки внешних зацеплений с паразитными шестернями. */
export function gearTrain(teeth: number[], n1: number) {
  if (teeth.length < 2) return { ratio: 1, out: n1 };
  const first = teeth[0]!;
  const last = teeth[teeth.length - 1]!;
  const meshes = teeth.length - 1;
  const ratio = last / first;
  const sign = meshes % 2 === 0 ? 1 : -1;
  return { ratio, out: (sign * n1) / ratio };
}

/** Колёса Mecanum, X-конфигурация (диагонали роликов сверху образуют «X»).
 * f — вперёд, s — вправо, r — поворот по часовой. Положительная команда колеса = тяга вперёд. */
export function mecanumWheels(f: number, s: number, r: number) {
  const fl = f + s + r;
  const fr = f - s - r;
  const bl = f - s + r;
  const br = f + s - r;
  const k = Math.max(1, Math.abs(fl), Math.abs(fr), Math.abs(bl), Math.abs(br));
  return { fl: fl / k, fr: fr / k, bl: bl / k, br: br / k };
}

/** Прямая кинематика: скорости колёс -> скорость корпуса (в долях от максимума). */
export function mecanumBody(w: { fl: number; fr: number; bl: number; br: number }) {
  return {
    vf: (w.fl + w.fr + w.bl + w.br) / 4,
    vs: (w.fl - w.fr - w.bl + w.br) / 4,
    w: (w.fl - w.fr + w.bl - w.br) / 4,
  };
}

const deg = Math.PI / 180;

/** Захват на сервоприводе: два пальца длиной L поворачиваются на угол θ = p·R от сомкнутого положения. */
export function clawGap(p: number, rangeDeg: number, fingerMm: number, stopDeg: number) {
  const want = p * rangeDeg;
  const theta = Math.min(want, stopDeg);
  return { angle: want, gap: 2 * fingerMm * Math.sin(theta * deg), hitsStop: want > stopDeg + 0.01 ? 1 : 0 };
}

/** Каскадный подъёмник: каждая ступень проходит равное расстояние, каретка — n × вытянутый шнур. */
export function cascadeLift(stages: number, spoolTurns: number, spoolDiamMm: number, stageTravelMm: number) {
  const pull = Math.PI * spoolDiamMm * spoolTurns;
  const want = stages * pull;
  const max = stages * stageTravelMm;
  return { height: Math.min(want, max), want, max, over: want > max + 0.5 ? 1 : 0 };
}

/** Устойчивость: запас = полубаза − (a/g)·h_ц.м. Если запас < 0 — опрокидывание при разгоне. */
export function tipping(loadHeightCm: number, halfBaseCm: number, accelG: number, robotKg: number, loadKg: number, robotComCm: number) {
  const com = (robotKg * robotComCm + loadKg * loadHeightCm) / (robotKg + loadKg);
  return { com, margin: halfBaseCm - accelG * com };
}

export function encoderTicks(distMm: number, wheelDiamMm: number, ticksPerRev: number) {
  return (distMm / (Math.PI * wheelDiamMm)) * ticksPerRev;
}

export function runModel(model: ModelId, v: Vals): Vals {
  switch (model) {
    case 'gear': {
      const g = gearPair(v.z1 ?? 12, v.z2 ?? 36, v.rpm ?? 300);
      return { ratio: g.ratio, out: g.outAbs, dir: g.dir, torque: g.torque };
    }
    case 'gear2': {
      const i = ((v.z2 ?? 1) / (v.z1 ?? 1)) * ((v.z4 ?? 1) / (v.z3 ?? 1));
      return { ratio: i, out: (v.rpm ?? 0) / i, dir: 1, torque: i };
    }
    case 'chain': {
      const i = (v.z2 ?? 1) / (v.z1 ?? 1);
      return { ratio: i, out: (v.rpm ?? 0) / i, dir: 1, torque: i };
    }
    case 'servo': {
      const range = v.range ?? 270;
      const finger = v.finger ?? 60;
      const stop = v.stop ?? 60;
      const o = clawGap(v.pOpen ?? 0, range, finger, stop);
      const c = clawGap(v.pClose ?? 0, range, finger, stop);
      const w = v.width ?? 70;
      return { gapOpen: o.gap, gapClose: c.gap, hitsStop: Math.max(o.hitsStop, c.hitsStop), clearance: o.gap - w, squeeze: w - c.gap };
    }
    case 'lift': {
      const l = cascadeLift(v.stages ?? 2, v.turns ?? 1, v.spool ?? 30, v.travel ?? 300);
      return { height: l.height, want: l.want, max: l.max, over: l.over };
    }
    case 'mecanumCmd': {
      const w = mecanumWheels(v.f ?? 0, v.s ?? 0, v.r ?? 0);
      const b = mecanumBody(w);
      return { ...w, ...b };
    }
    case 'encoder': {
      const dist = ((v.ticks ?? 0) / (v.tpr ?? 1)) * Math.PI * (v.wheel ?? 75);
      return { dist, revs: (v.ticks ?? 0) / (v.tpr ?? 1) };
    }
    case 'spacer': {
      const used = (v.a ?? 0) * (v.lenA ?? 3) + (v.b ?? 0) * (v.lenB ?? 6) + (v.part ?? 0);
      return { play: (v.gap ?? 0) - used, used };
    }
    case 'wheelDist': {
      return { dist: Math.PI * (v.wheel ?? 90) * (v.revs ?? 1) };
    }
    case 'tipping': {
      const t = tipping(v.h ?? 10, v.half ?? 20, v.a ?? 0.3, v.robot ?? 10, v.load ?? 1, v.com ?? 10);
      return { com: t.com, margin: t.margin };
    }
    case 'beam': {
      // Консоль: прогиб растёт как куб вылета. Нормировано: при вылете 30 мм — 1 мм (учебная величина).
      const L = v.L ?? 30;
      return { defl: (v.two ?? 0) > 0 ? 0.05 * (L / 30) : Math.pow(L / 30, 3) };
    }
    case 'tank': {
      const l = v.left ?? 0;
      const r = v.right ?? 0;
      return { v: (l + r) / 2, w: (l - r) / 2 };
    }
  }
}

export const OUT_INFO: Record<string, { label: L; unit: UnitId; digits: number }> = {
  ratio: { label: { ru: 'передаточное отношение', kk: 'беріліс қатынасы', en: 'gear ratio' }, unit: 'x', digits: 2 },
  out: { label: { ru: 'обороты на выходе', kk: 'шығыстағы айналым', en: 'output speed' }, unit: 'rpm', digits: 0 },
  dir: { label: { ru: 'направление', kk: 'бағыт', en: 'direction' }, unit: 'none', digits: 0 },
  torque: { label: { ru: 'множитель момента', kk: 'момент көбейткіші', en: 'torque multiplier' }, unit: 'x', digits: 2 },
  gapOpen: { label: { ru: 'раскрытие захвата', kk: 'қармауыштың ашылуы', en: 'open gap' }, unit: 'mm', digits: 0 },
  gapClose: { label: { ru: 'зазор в закрытом положении', kk: 'жабық күйдегі саңылау', en: 'closed gap' }, unit: 'mm', digits: 0 },
  hitsStop: { label: { ru: 'упор пальцев', kk: 'саусақ тірегі', en: 'finger stop' }, unit: 'none', digits: 0 },
  clearance: { label: { ru: 'запас при раскрытии', kk: 'ашылудағы қор', en: 'open clearance' }, unit: 'mm', digits: 0 },
  squeeze: { label: { ru: 'сжатие элемента', kk: 'элементті қысу', en: 'squeeze' }, unit: 'mm', digits: 0 },
  height: { label: { ru: 'высота каретки', kk: 'каретка биіктігі', en: 'carriage height' }, unit: 'mm', digits: 0 },
  want: { label: { ru: 'запрошенная высота', kk: 'сұралған биіктік', en: 'requested height' }, unit: 'mm', digits: 0 },
  max: { label: { ru: 'максимальный ход', kk: 'ең үлкен жүріс', en: 'max travel' }, unit: 'mm', digits: 0 },
  over: { label: { ru: 'выход за предел хода', kk: 'жүріс шегінен асу', en: 'over-travel' }, unit: 'none', digits: 0 },
  fl: { label: { ru: 'переднее левое', kk: 'алдыңғы сол', en: 'front left' }, unit: 'none', digits: 2 },
  fr: { label: { ru: 'переднее правое', kk: 'алдыңғы оң', en: 'front right' }, unit: 'none', digits: 2 },
  bl: { label: { ru: 'заднее левое', kk: 'артқы сол', en: 'back left' }, unit: 'none', digits: 2 },
  br: { label: { ru: 'заднее правое', kk: 'артқы оң', en: 'back right' }, unit: 'none', digits: 2 },
  vf: { label: { ru: 'скорость вперёд', kk: 'алға жылдамдық', en: 'forward speed' }, unit: 'none', digits: 2 },
  vs: { label: { ru: 'скорость вбок', kk: 'бүйірге жылдамдық', en: 'sideways speed' }, unit: 'none', digits: 2 },
  w: { label: { ru: 'скорость поворота', kk: 'бұрылу жылдамдығы', en: 'turn rate' }, unit: 'none', digits: 2 },
  dist: { label: { ru: 'пройденный путь', kk: 'жүрілген жол', en: 'distance' }, unit: 'mm', digits: 0 },
  revs: { label: { ru: 'обороты колеса', kk: 'дөңгелек айналымы', en: 'wheel revolutions' }, unit: 'none', digits: 2 },
  play: { label: { ru: 'осевой люфт', kk: 'осьтік саңылау', en: 'axial play' }, unit: 'mm', digits: 1 },
  used: { label: { ru: 'занято на валу', kk: 'біліктегі бос емес орын', en: 'used length' }, unit: 'mm', digits: 1 },
  defl: { label: { ru: 'прогиб вала', kk: 'біліктің иілуі', en: 'shaft deflection' }, unit: 'mm', digits: 2 },
  v: { label: { ru: 'скорость вперёд', kk: 'алға жылдамдық', en: 'forward speed' }, unit: 'none', digits: 2 },
  com: { label: { ru: 'высота центра масс', kk: 'масса центрінің биіктігі', en: 'centre of mass height' }, unit: 'cm', digits: 1 },
  margin: { label: { ru: 'запас устойчивости', kk: 'орнықтылық қоры', en: 'stability margin' }, unit: 'cm', digits: 1 },
};
