/* Автоматическая проверка курса: полнота переводов, ID, рисунки, решаемость, баланс типов. */
import { LANGS, type L, type Task, type UnitId } from './types';
import { SECTIONS, LESSONS, MISSIONS } from './course';
import { GLOSSARY } from './glossary';
import { SCENARIOS } from './scenarios';
import { FIGURE_KINDS } from '../figures/kinds';
import { check, solutionOf, wrongOf } from '../engine/check';
import { runInputs, runProgram } from '../engine/sim';
import { runModel } from '../engine/models';

const UNITS: UnitId[] = ['rpm', 'mm', 'cm', 'deg', 'x', 'nm', 'n', 'ticks', 's', 'teeth', 'pcs', 'v', 'kg', 'g', 'none'];
export const ALL_TYPES = ['choice', 'hotspot', 'match', 'order', 'numeric', 'tune', 'diagnose', 'place', 'program', 'drive'] as const;

export interface Report {
  errors: string[];
  warnings: string[];
  stats: {
    sections: number;
    lessons: number;
    missions: number;
    lessonTasks: number;
    missionSteps: number;
    totalTasks: number;
    choiceShare: number;
    byType: Record<string, number>;
    glossary: number;
  };
}

const isL = (v: unknown): v is L => !!v && typeof v === 'object' && LANGS.every((k) => typeof (v as Record<string, unknown>)[k] === 'string') && Object.keys(v as object).length === 3;

/** Обходит объект и проверяет все локализованные строки. */
function walkL(v: unknown, path: string, out: string[], warn: string[]) {
  if (Array.isArray(v)) return v.forEach((x, i) => walkL(x, `${path}[${i}]`, out, warn));
  // строка с кириллицей вне L не переведётся на en — её надо обернуть в t(...)
  if (typeof v === 'string' && /[А-Яа-яЁёӘәҒғҚқҢңӨөҰұҮүІі]/.test(v)) out.push(`${path}: строка без перевода «${v.slice(0, 40)}»`);
  if (!v || typeof v !== 'object') return;
  if (isL(v)) {
    for (const k of LANGS) if (!v[k].trim()) out.push(`${path}: пустой перевод «${k}»`);
    // длинные фразы должны действительно отличаться между ru и en
    if (v.ru === v.en && /[А-Яа-яЁё]/.test(v.ru)) out.push(`${path}: en совпадает с ru — вероятно, не переведено`);
    if (v.en.length > 24 && /[А-Яа-яЁё]/.test(v.en)) out.push(`${path}: в en кириллица`);
    if (v.kk.length > 24 && v.kk === v.ru && /[А-Яа-яЁё]/.test(v.ru)) warn.push(`${path}: kk совпадает с ru`);
    return;
  }
  for (const [k, x] of Object.entries(v)) walkL(x, `${path}.${k}`, out, warn);
}

function walkFigs(v: unknown, path: string, out: string[]) {
  if (Array.isArray(v)) return v.forEach((x, i) => walkFigs(x, `${path}[${i}]`, out));
  if (!v || typeof v !== 'object') return;
  for (const [k, x] of Object.entries(v)) {
    if (k === 'fig' && x && typeof x === 'object') {
      const kind = (x as { k?: unknown }).k;
      if (typeof kind !== 'string' || !FIGURE_KINDS.includes(kind)) out.push(`${path}.fig: неизвестный рисунок «${String(kind)}»`);
    }
    walkFigs(x, `${path}.${k}`, out);
  }
}

function checkTask(task: Task, where: string, errors: string[], warnings: string[], terms: Set<string>) {
  const e = (m: string) => errors.push(`${where} ${task.id}: ${m}`);
  for (const term of task.terms ?? []) if (!terms.has(term)) e(`термин «${term}» не найден в словаре`);
  // решение проходит, неверный ответ не проходит
  const sol = solutionOf(task);
  if (task.type === 'drive') {
    if (!SCENARIOS[task.scenario]) e(`нет сценария ${task.scenario}`);
    else {
      const r = runInputs(SCENARIOS[task.scenario]!, task.solution);
      if (!r.verdict.ok) e(`проверенный ввод не проходит: ${r.verdict.code}`);
    }
  } else if (!check(task, sol).ok) e('эталонное решение не проходит проверку');
  const wrong = wrongOf(task);
  if (wrong && task.type !== 'drive' && check(task, wrong).ok) e('заведомо неверный ответ засчитан');
  switch (task.type) {
    case 'choice':
    case 'diagnose': {
      const ids = task.options.map((o) => o.id);
      if (new Set(ids).size !== ids.length) e('повтор id вариантов');
      if (!task.correct.every((c) => ids.includes(c))) e('верный вариант отсутствует');
      if (task.options.length < 3) e('меньше трёх вариантов');
      for (const o of task.options) if (!task.correct.includes(o.id) && !o.why) e(`у варианта ${o.id} нет объяснения ошибки`);
      if (task.type === 'diagnose' && task.symptoms.length === 0) e('нет симптомов');
      break;
    }
    case 'hotspot': {
      const ids = task.spots.map((s) => s.id);
      if (!task.correct.every((c) => ids.includes(c))) e('верная зона отсутствует');
      if (task.spots.length < 2) e('меньше двух зон');
      for (const s of task.spots) {
        if (!task.correct.includes(s.id) && !s.why) e(`у зоны ${s.id} нет объяснения ошибки`);
        if (s.x < 0 || s.x > 400 || s.y < 0 || s.y > 260) e(`зона ${s.id} вне рисунка`);
      }
      for (let i = 0; i < task.spots.length; i++)
        for (let j = i + 1; j < task.spots.length; j++) {
          const a = task.spots[i]!;
          const b = task.spots[j]!;
          if (Math.hypot(a.x - b.x, a.y - b.y) < a.r + b.r - 2) e(`зоны ${a.id} и ${b.id} перекрываются`);
        }
      break;
    }
    case 'match': {
      const L = task.left.map((x) => x.id);
      const R = task.right.map((x) => x.id);
      if (Object.keys(task.pairs).sort().join() !== [...L].sort().join()) e('пары не покрывают левый столбец');
      if (new Set(Object.values(task.pairs)).size !== L.length) e('пары не взаимно однозначны');
      if (!Object.values(task.pairs).every((r) => R.includes(r))) e('пара ссылается на неизвестный правый элемент');
      break;
    }
    case 'order': {
      const ids = task.items.map((x) => x.id);
      if ([...task.correct].sort().join() !== [...ids].sort().join()) e('правильный порядок не совпадает с элементами');
      if (ids.length < 4) warnings.push(`${where} ${task.id}: в порядке меньше 4 шагов`);
      break;
    }
    case 'numeric': {
      if (!UNITS.includes(task.unit)) e(`неизвестная единица ${task.unit}`);
      for (const a of task.altUnits ?? []) if (!UNITS.includes(a.unit)) e(`неизвестная альт. единица ${a.unit}`);
      for (const tr of task.traps ?? []) if (Math.abs(tr.value - task.answer) <= Math.max(task.tol, tr.tol ?? 0)) e(`ловушка ${tr.value} совпадает с ответом`);
      // эквивалентные записи
      const dot = String(task.answer);
      const comma = dot.replace('.', ',');
      for (const text of [dot, comma, ` ${comma} `]) if (!check(task, { type: 'numeric', text }).ok) e(`не принимает запись «${text}»`);
      break;
    }
    case 'tune': {
      for (const p of task.params) {
        const v = task.solution[p.key];
        if (v === undefined) e(`нет решения для ${p.key}`);
        else if (v < p.min - 1e-9 || v > p.max + 1e-9) e(`решение ${p.key} вне диапазона`);
        else if (p.values && !p.values.includes(v)) e(`решение ${p.key} не из списка значений`);
        else if (!p.values && Math.abs((v - p.min) / p.step - Math.round((v - p.min) / p.step)) > 1e-6) e(`решение ${p.key} не попадает на шаг`);
        if (p.values && !p.values.includes(p.init)) e(`начальное ${p.key} не из списка`);
        if (!UNITS.includes(p.unit)) e(`неизвестная единица ${p.unit}`);
      }
      const outs = runModel(task.model, { ...task.fixed, ...Object.fromEntries(task.params.map((p) => [p.key, p.init])) });
      for (const g of task.target) if (outs[g.out] === undefined) e(`модель ${task.model} не выдаёт ${g.out}`);
      for (const tr of task.traps ?? []) if (check(task, { type: 'tune', vals: { ...Object.fromEntries(task.params.map((p) => [p.key, p.init])), ...tr.when } }).ok) e('ловушка настройки на самом деле проходит');
      break;
    }
    case 'place': {
      const tray = task.tray.map((x) => x.id);
      for (const s of task.slots) if (!s.accepts.every((a) => tray.includes(a))) e(`место ${s.id} принимает неизвестную деталь`);
      for (const p of task.tray) if (!task.slots.some((s) => s.accepts.includes(p.id)) && !p.why) e(`лишняя деталь ${p.id} без объяснения`);
      break;
    }
    case 'program': {
      if (!SCENARIOS[task.scenario]) e(`нет сценария ${task.scenario}`);
      if (task.solution.length > task.maxBlocks) e('решение длиннее лимита блоков');
      if (!task.solution.every((b) => task.palette.includes(b.kind))) e('решение использует блок вне палитры');
      if (task.start?.length) {
        const r = runProgram(SCENARIOS[task.scenario]!, task.start);
        if (r.verdict.ok) e('стартовая программа с ошибкой уже проходит');
      }
      break;
    }
    case 'drive':
      break;
  }
}

export function validateCourse(): Report {
  const errors: string[] = [];
  const warnings: string[] = [];
  const ids = new Map<string, string>();
  const reg = (id: string, what: string) => {
    if (ids.has(id)) errors.push(`повтор ID ${id} (${what} и ${ids.get(id)})`);
    ids.set(id, what);
  };
  const terms = new Set(GLOSSARY.map((g) => g.id));
  const byType: Record<string, number> = {};
  let lessonTasks = 0;
  let missionSteps = 0;
  let choices = 0;

  if (SECTIONS.length !== 8) errors.push(`разделов ${SECTIONS.length}, нужно 8`);
  SECTIONS.forEach((s, i) => {
    reg(s.id, 'раздел');
    if (s.n !== i + 1) errors.push(`${s.id}: номер ${s.n}, ожидается ${i + 1}`);
    if (s.lessons.length !== 3) errors.push(`${s.id}: уроков ${s.lessons.length}, нужно 3`);
    for (const l of s.lessons) {
      reg(l.id, 'урок');
      if (!l.id.startsWith(s.id + '-')) errors.push(`${l.id}: не в разделе ${s.id}`);
      if (!/^https:\/\//.test(l.source.url)) errors.push(`${l.id}: нет источника`);
      if (l.tasks.length < 5) errors.push(`${l.id}: заданий ${l.tasks.length}, нужно ≥5`);
      if (l.minutes < 3 || l.minutes > 6) warnings.push(`${l.id}: время ${l.minutes} мин`);
      const active = l.tasks.filter((t) => ['hotspot', 'order', 'tune', 'place', 'program', 'drive'].includes(t.type));
      if (!active.length) errors.push(`${l.id}: нет действия со схемой, порядком, параметрами или симулятором`);
      const types = new Set(l.tasks.map((t) => t.type));
      if (types.size < 3) warnings.push(`${l.id}: мало разных типов (${types.size})`);
      for (const task of l.tasks) {
        reg(task.id, 'задание');
        lessonTasks++;
        byType[task.type] = (byType[task.type] ?? 0) + 1;
        if (task.type === 'choice') choices++;
        checkTask(task, l.id, errors, warnings, terms);
      }
    }
    const m = s.mission;
    reg(m.id, 'миссия');
    if (!/^https:\/\//.test(m.source.url)) errors.push(`${m.id}: нет источника`);
    if (m.steps.length < 3) errors.push(`${m.id}: шагов ${m.steps.length}, нужно ≥3`);
    for (const task of m.steps) {
      reg(task.id, 'шаг миссии');
      missionSteps++;
      byType[task.type] = (byType[task.type] ?? 0) + 1;
      checkTask(task, m.id, errors, warnings, terms);
    }
  });

  walkL(SECTIONS, 'SECTIONS', errors, warnings);
  walkFigs(SECTIONS, 'SECTIONS', errors);

  // словарь
  if (GLOSSARY.length < 35) errors.push(`терминов ${GLOSSARY.length}, нужно ≥35`);
  const gIds = new Set<string>();
  for (const g of GLOSSARY) {
    if (gIds.has(g.id)) errors.push(`словарь: повтор ${g.id}`);
    gIds.add(g.id);
    if (!LESSONS.some((l) => l.id === g.lesson) && !MISSIONS.some((m) => m.id === g.lesson)) errors.push(`словарь ${g.id}: нет урока ${g.lesson}`);
    if (!g.en.trim()) errors.push(`словарь ${g.id}: нет английского названия`);
  }
  walkL(GLOSSARY, 'GLOSSARY', errors, warnings);
  walkFigs(GLOSSARY, 'GLOSSARY', errors);

  // все типы взаимодействия
  for (const ty of ALL_TYPES) if (!byType[ty]) errors.push(`тип «${ty}» нигде не используется`);
  const choiceShare = lessonTasks ? choices / lessonTasks : 0;
  if (choiceShare > 0.4) errors.push(`доля заданий с одним выбором ${(choiceShare * 100).toFixed(1)}% > 40%`);
  if (lessonTasks < 120) errors.push(`заданий в уроках ${lessonTasks}, нужно ≥120`);

  return {
    errors,
    warnings,
    stats: { sections: SECTIONS.length, lessons: LESSONS.length, missions: MISSIONS.length, lessonTasks, missionSteps, totalTasks: lessonTasks + missionSteps, choiceShare, byType, glossary: GLOSSARY.length },
  };
}
