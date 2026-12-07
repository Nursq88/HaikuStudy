/* Проверка ответов. Одна логика для всех языков. */
import type { Block, L, Task, UnitId } from '../content/types';
import { runModel, type Vals } from './models';
import { runProgram, type Verdict } from './sim';
import { getScenario } from '../content/scenarios';

export type Answer =
  | { type: 'choice'; pick: string }
  | { type: 'hotspot'; spot: string }
  | { type: 'match'; pairs: Record<string, string> }
  | { type: 'order'; seq: string[] }
  | { type: 'numeric'; text: string; unit?: UnitId }
  | { type: 'tune'; vals: Vals }
  | { type: 'diagnose'; pick: string }
  | { type: 'place'; placed: Record<string, string> }
  | { type: 'program'; blocks: Block[] }
  | { type: 'drive'; verdict: Verdict };

export interface CheckResult {
  ok: boolean;
  /** Конкретная причина ошибки. */
  why?: L;
  /** Что подсветить на рисунке (spot/slot/option/left id). */
  mark?: string[];
  /** Для tune: какое условие не выполнено и фактическое значение. */
  fail?: { out: string; value: number; min?: number; max?: number };
  /** Для program/drive: код вердикта симулятора. */
  verdict?: Verdict;
  /** Для numeric: распознанное число. */
  value?: number;
  /** Ответ не дан или неполный — проверять нечего. */
  incomplete?: boolean;
}

/** Разбирает число: «100», «100,5», «1 000», «1/3», «100 об/мин». */
export function parseNumber(text: string): number | null {
  const s = text.replace(/[\u00a0\u202f\s]/g, '').replace(/\u2212/g, '-');
  const frac = s.match(/^(-?\d+(?:[.,]\d+)?)\/(\d+(?:[.,]\d+)?)/);
  if (frac) {
    const a = Number(frac[1]!.replace(',', '.'));
    const b = Number(frac[2]!.replace(',', '.'));
    return b === 0 ? null : a / b;
  }
  const m = s.match(/^-?\d+(?:[.,]\d+)?|^-?[.,]\d+/);
  if (!m) return null;
  const n = Number(m[0].replace(',', '.'));
  return Number.isFinite(n) ? n : null;
}

const near = (a: number, b: number, tol: number) => Math.abs(a - b) <= tol + 1e-9;

export function check(task: Task, ans: Answer): CheckResult {
  if (ans.type !== task.type) return { ok: false, incomplete: true };
  switch (task.type) {
    case 'choice':
    case 'diagnose': {
      const a = ans as { pick: string };
      if (!a.pick) return { ok: false, incomplete: true };
      if (task.correct.includes(a.pick)) return { ok: true };
      const opt = task.options.find((o) => o.id === a.pick);
      return { ok: false, why: opt?.why, mark: [a.pick] };
    }
    case 'hotspot': {
      const a = ans as { spot: string };
      if (!a.spot) return { ok: false, incomplete: true };
      if (task.correct.includes(a.spot)) return { ok: true, mark: [a.spot] };
      const sp = task.spots.find((s) => s.id === a.spot);
      return { ok: false, why: sp?.why, mark: [a.spot] };
    }
    case 'match': {
      const a = ans as { pairs: Record<string, string> };
      const lefts = task.left.map((l) => l.id);
      if (lefts.some((id) => !a.pairs[id])) return { ok: false, incomplete: true };
      const wrong = lefts.filter((id) => a.pairs[id] !== task.pairs[id]);
      return wrong.length ? { ok: false, mark: wrong } : { ok: true };
    }
    case 'order': {
      const a = ans as { seq: string[] };
      if (a.seq.length !== task.items.length) return { ok: false, incomplete: true };
      const all = [task.correct, ...(task.alt ?? [])];
      if (all.some((c) => c.every((id, i) => a.seq[i] === id))) return { ok: true };
      // первая позиция, где ответ расходится со всеми верными порядками
      let firstBad = 0;
      while (firstBad < a.seq.length && all.some((c) => c.slice(0, firstBad + 1).every((id, i) => a.seq[i] === id))) firstBad++;
      const badId = a.seq[firstBad]!;
      const item = task.items.find((it) => it.id === badId);
      return { ok: false, mark: [badId], why: item?.why };
    }
    case 'numeric': {
      const a = ans as { text: string; unit?: UnitId };
      const v = parseNumber(a.text);
      if (v === null) return { ok: false, incomplete: true };
      let factor = 1;
      if (a.unit && a.unit !== task.unit) {
        const alt = task.altUnits?.find((u) => u.unit === a.unit);
        if (!alt) return { ok: false, value: v };
        factor = alt.factor;
      }
      if (near(v, task.answer * factor, task.tol * factor)) return { ok: true, value: v };
      const trap = task.traps?.find((t) => near(v, t.value * factor, (t.tol ?? task.tol) * factor));
      return { ok: false, why: trap?.why, value: v };
    }
    case 'tune': {
      const a = ans as { vals: Vals };
      const outs = runModel(task.model, { ...task.fixed, ...a.vals });
      for (const g of task.target) {
        const v = outs[g.out] ?? NaN;
        if ((g.min !== undefined && v < g.min - 1e-9) || (g.max !== undefined && v > g.max + 1e-9) || Number.isNaN(v)) {
          const trap = task.traps?.find((t) => Object.entries(t.when).every(([k, val]) => a.vals[k] === val));
          return { ok: false, why: trap?.why, fail: { out: g.out, value: v, min: g.min, max: g.max } };
        }
      }
      return { ok: true };
    }
    case 'place': {
      const a = ans as { placed: Record<string, string> };
      if (task.slots.some((s) => !a.placed[s.id])) return { ok: false, incomplete: true };
      const bad = task.slots.filter((s) => !s.accepts.includes(a.placed[s.id]!));
      if (!bad.length) return { ok: true };
      const part = task.tray.find((p) => p.id === a.placed[bad[0]!.id]);
      return { ok: false, why: part?.why, mark: bad.map((s) => s.id) };
    }
    case 'program': {
      const a = ans as { blocks: Block[] };
      if (!a.blocks.length) return { ok: false, incomplete: true };
      if (a.blocks.length > task.maxBlocks) return { ok: false, verdict: { ok: false, code: 'tooManyBlocks' } };
      if (a.blocks.some((b) => !task.palette.includes(b.kind))) return { ok: false, verdict: { ok: false, code: 'tooManyBlocks' } };
      const sc = getScenario(task.scenario);
      const r = runProgram(sc, a.blocks);
      return { ok: r.verdict.ok, verdict: r.verdict };
    }
    case 'drive': {
      const a = ans as { verdict: Verdict };
      return { ok: a.verdict.ok, verdict: a.verdict };
    }
  }
}

/** Канонический верный ответ — для автоматической проверки контента. */
export function solutionOf(task: Task): Answer {
  switch (task.type) {
    case 'choice':
      return { type: 'choice', pick: task.correct[0]! };
    case 'diagnose':
      return { type: 'diagnose', pick: task.correct[0]! };
    case 'hotspot':
      return { type: 'hotspot', spot: task.correct[0]! };
    case 'match':
      return { type: 'match', pairs: { ...task.pairs } };
    case 'order':
      return { type: 'order', seq: [...task.correct] };
    case 'numeric':
      return { type: 'numeric', text: String(task.answer).replace('.', ',') };
    case 'tune':
      return { type: 'tune', vals: { ...task.solution } };
    case 'place': {
      const placed: Record<string, string> = {};
      for (const s of task.slots) placed[s.id] = s.accepts[0]!;
      return { type: 'place', placed };
    }
    case 'program':
      return { type: 'program', blocks: task.solution };
    case 'drive':
      return { type: 'drive', verdict: { ok: true, code: 'ok' } };
  }
}

/** Заведомо неверный ответ — проверка, что задание не принимает всё подряд. */
export function wrongOf(task: Task): Answer | null {
  switch (task.type) {
    case 'choice':
    case 'diagnose': {
      const o = task.options.find((x) => !task.correct.includes(x.id));
      return o ? { type: task.type, pick: o.id } : null;
    }
    case 'hotspot': {
      const s = task.spots.find((x) => !task.correct.includes(x.id));
      return s ? { type: 'hotspot', spot: s.id } : null;
    }
    case 'match': {
      const ids = task.left.map((l) => l.id);
      const pairs: Record<string, string> = {};
      ids.forEach((id, i) => (pairs[id] = task.pairs[ids[(i + 1) % ids.length]!]!));
      return { type: 'match', pairs };
    }
    case 'order':
      return { type: 'order', seq: [...task.correct].reverse() };
    case 'numeric':
      return { type: 'numeric', text: String(task.answer * 3 + 17) };
    case 'tune': {
      const vals: Vals = {};
      for (const p of task.params) vals[p.key] = p.init;
      return { type: 'tune', vals };
    }
    case 'place': {
      const placed: Record<string, string> = {};
      for (const s of task.slots) placed[s.id] = task.tray.find((p) => !s.accepts.includes(p.id))?.id ?? '';
      return { type: 'place', placed };
    }
    case 'program':
      return { type: 'program', blocks: task.start && task.start.length ? task.start : [{ kind: 'stop' }] };
    case 'drive':
      return { type: 'drive', verdict: { ok: false, code: 'notReached' } };
  }
}
