/* Модель прогресса. Чистые функции: (состояние, событие) -> новое состояние. */
import type { Lang } from '../content/types';
import { LANGS } from '../content/types';
import { addDays, isDateStr } from './dates';
import type { Answer } from './check';

export const FORMAT = 'haikustudy-progress';
export const FORMAT_VERSION = 1;

export const XP_LESSON = 10;
export const XP_MISSION = 25;
export const XP_REVIEW = 5;
export const DAILY_GOAL_XP = 10;
export const REVIEW_INTERVALS = [1, 3, 7] as const;

export interface LessonRec {
  done: boolean;
  firstTry: number;
  total: number;
  hints: number;
  at: string;
}
export interface MissionRec {
  done: boolean;
  at: string;
  /** Лучший результат (например, число блоков в программе финала). */
  best?: number;
}
export interface DayRec {
  lessons: number;
  missions: number;
  reviews: number;
  xp: number;
}
export interface ReviewRec {
  /** 0 — ошибка, повтор в текущей тренировке; 1..3 — интервалы 1/3/7 дней. */
  stage: number;
  due: string;
  lapses: number;
  done: boolean;
}
export interface MistakeRec {
  task: string;
  at: string;
}

export type SessionKind = 'lesson' | 'mission' | 'review' | 'practice';

export interface Session {
  kind: SessionKind;
  /** lessonId / missionId / 'review' / 'practice' */
  id: string;
  queue: string[];
  pos: number;
  drafts: Record<string, Answer>;
  /** Порядок вариантов для заданий (перемешан один раз и сохранён). */
  order: Record<string, string[]>;
  wrong: string[];
  firstTryOk: string[];
  hints: number;
  /** Задания, уже повторённые в конце урока (чтобы не зациклиться). */
  requeued: string[];
  /** Сколько заданий решено верно в этой сессии. */
  solved: number;
}

export interface Progress {
  format: typeof FORMAT;
  v: number;
  lang: Lang;
  sound: boolean;
  xp: number;
  lessons: Record<string, LessonRec>;
  missions: Record<string, MissionRec>;
  activity: Record<string, DayRec>;
  bestStreak: number;
  review: Record<string, ReviewRec>;
  mistakes: MistakeRec[];
  reviewBonus: string[];
  reviewOk: number;
  stamps: Record<string, string>;
  benches: Record<string, boolean>;
  session: Session | null;
  challenges: number;
}

export function emptyProgress(lang: Lang = 'ru'): Progress {
  return {
    format: FORMAT,
    v: FORMAT_VERSION,
    lang,
    sound: false,
    xp: 0,
    lessons: {},
    missions: {},
    activity: {},
    bestStreak: 0,
    review: {},
    mistakes: [],
    reviewBonus: [],
    reviewOk: 0,
    stamps: {},
    benches: {},
    session: null,
    challenges: 0,
  };
}

const clone = <T,>(x: T): T => structuredClone(x);

function bumpDay(p: Progress, today: string, kind: keyof DayRec, xp: number) {
  const d = p.activity[today] ?? { lessons: 0, missions: 0, reviews: 0, xp: 0 };
  d[kind] += kind === 'xp' ? 0 : 1;
  d.xp += xp;
  p.activity[today] = d;
  p.xp += xp;
  p.bestStreak = Math.max(p.bestStreak, currentStreak(p, today));
}

/** Текущая серия: подряд идущие дни с занятием, заканчивая сегодня (или вчера, если сегодня ещё не занимались). */
export function currentStreak(p: Pick<Progress, 'activity'>, today: string): number {
  const active = (d: string) => {
    const a = p.activity[d];
    return !!a && a.lessons + a.missions + a.reviews > 0;
  };
  let day = active(today) ? today : addDays(today, -1);
  let n = 0;
  while (active(day)) {
    n++;
    day = addDays(day, -1);
  }
  return n;
}

export function completeLesson(p0: Progress, lessonId: string, stats: { firstTry: number; total: number; hints: number }, today: string) {
  const p = clone(p0);
  const first = !p.lessons[lessonId]?.done;
  const xp = first ? XP_LESSON : 0;
  const prev = p.lessons[lessonId];
  p.lessons[lessonId] = {
    done: true,
    firstTry: first ? stats.firstTry : Math.max(prev?.firstTry ?? 0, stats.firstTry),
    total: stats.total,
    hints: first ? stats.hints : Math.min(prev?.hints ?? stats.hints, stats.hints),
    at: prev?.at ?? today,
  };
  bumpDay(p, today, 'lessons', xp);
  if (stats.firstTry === stats.total && stats.hints === 0) p.stamps.clean ??= today;
  p.session = null;
  return { p: awardStamps(p, today), xp };
}

export function completeMission(p0: Progress, missionId: string, today: string, score?: number) {
  const p = clone(p0);
  const first = !p.missions[missionId]?.done;
  const xp = first ? XP_MISSION : 0;
  const prev = p.missions[missionId];
  const best = score === undefined ? prev?.best : prev?.best === undefined ? score : Math.min(prev.best, score);
  p.missions[missionId] = { done: true, at: prev?.at ?? today, ...(best !== undefined ? { best } : {}) };
  bumpDay(p, today, 'missions', xp);
  p.session = null;
  return { p: awardStamps(p, today), xp };
}

/** Тренировка повторения завершена. Бонус — один раз за местный день. */
export function completeReview(p0: Progress, today: string, solved: number) {
  const p = clone(p0);
  let xp = 0;
  if (solved > 0 && !p.reviewBonus.includes(today)) {
    xp = XP_REVIEW;
    p.reviewBonus.push(today);
    if (p.reviewBonus.length > 60) p.reviewBonus.shift();
  }
  if (solved > 0) bumpDay(p, today, 'reviews', xp);
  p.session = null;
  return { p: awardStamps(p, today), xp };
}

/** Ошибка в задании: навык возвращается к первому интервалу, повтор — в текущей тренировке. */
export function recordMistake(p0: Progress, taskId: string, today: string) {
  const p = clone(p0);
  const r = p.review[taskId];
  p.review[taskId] = { stage: 0, due: today, lapses: (r?.lapses ?? 0) + 1, done: false };
  p.mistakes = [{ task: taskId, at: today }, ...p.mistakes.filter((m) => m.task !== taskId)].slice(0, 40);
  return p;
}

/** Верное решение задания, которое есть в очереди повторения. */
export function recordReviewSuccess(p0: Progress, taskId: string, today: string, inReview: boolean) {
  const p = clone(p0);
  const r = p.review[taskId];
  if (!r) return p;
  if (r.stage === 0) {
    // исправлено после ошибки -> через 1 день
    p.review[taskId] = { ...r, stage: 1, due: addDays(today, REVIEW_INTERVALS[0]) };
  } else if (inReview) {
    if (r.stage >= REVIEW_INTERVALS.length) p.review[taskId] = { ...r, done: true, due: today };
    else p.review[taskId] = { ...r, stage: r.stage + 1, due: addDays(today, REVIEW_INTERVALS[r.stage]!) };
    p.reviewOk += 1;
  }
  return p;
}

export function dueReviews(p: Progress, today: string, limit = 5): string[] {
  return Object.entries(p.review)
    .filter(([, r]) => !r.done && r.due <= today)
    .sort((a, b) => (a[1].due < b[1].due ? -1 : a[1].due > b[1].due ? 1 : b[1].lapses - a[1].lapses))
    .slice(0, limit)
    .map(([id]) => id);
}

export function upcomingReviews(p: Progress, today: string) {
  return Object.entries(p.review)
    .filter(([, r]) => !r.done && r.due > today)
    .sort((a, b) => (a[1].due < b[1].due ? -1 : 1));
}

export function markBench(p0: Progress, bench: string, today: string) {
  if (p0.benches[bench]) return p0;
  const p = clone(p0);
  p.benches[bench] = true;
  return awardStamps(p, today);
}

export function markChallenge(p0: Progress, today: string) {
  const p = clone(p0);
  p.challenges += 1;
  return awardStamps(p, today);
}

export const MISSION_ORDER = ['s1', 's2', 's3', 's4', 's5', 's6', 's7', 's8'].map((s) => `${s}-m`);

export const STAMPS = ['frame', 'clean', 'mechanic', 'tester', 'fixer', 'streak3', 'streak7', 'challenger', 'builder', 'haiku'] as const;
export type StampId = (typeof STAMPS)[number];

export function awardStamps(p: Progress, today: string): Progress {
  const has = (m: string) => !!p.missions[m]?.done;
  const give = (id: StampId, cond: boolean) => {
    if (cond && !p.stamps[id]) p.stamps[id] = today;
  };
  give('frame', has('s1-m'));
  give('mechanic', MISSION_ORDER.slice(0, 4).every(has));
  give('builder', MISSION_ORDER.slice(0, 7).every(has));
  give('haiku', has('s8-m'));
  give('tester', !!(p.benches.gear && p.benches.mecanum && p.benches.auto));
  give('fixer', p.reviewOk >= 10);
  give('streak3', p.bestStreak >= 3);
  give('streak7', p.bestStreak >= 7);
  give('challenger', p.challenges >= 1);
  return p;
}

/* ---------------- Валидация и миграция ---------------- */

const isObj = (x: unknown): x is Record<string, unknown> => typeof x === 'object' && x !== null && !Array.isArray(x);
const num = (x: unknown, d = 0, min = 0, max = 1e7) => (typeof x === 'number' && Number.isFinite(x) ? Math.min(max, Math.max(min, x)) : d);
const idOk = (s: string) => /^[a-z0-9][a-z0-9-]{0,40}$/.test(s);

/**
 * Проверяет и очищает данные (из localStorage или импорта).
 * Возвращает null, если это не прогресс HaikuStudy или версия из будущего.
 * knownLessons/knownMissions/knownTasks отбрасывают неизвестные ID.
 */
export function sanitize(raw: unknown, known: { lessons: Set<string>; missions: Set<string>; tasks: Set<string> }): Progress | null {
  if (!isObj(raw) || raw.format !== FORMAT) return null;
  const v = num(raw.v, 0, 0, 1000);
  if (v < 1 || v > FORMAT_VERSION) return null;
  const p = emptyProgress();
  p.lang = LANGS.includes(raw.lang as Lang) ? (raw.lang as Lang) : 'ru';
  p.sound = raw.sound === true;
  if (isObj(raw.lessons))
    for (const [k, r] of Object.entries(raw.lessons))
      if (known.lessons.has(k) && isObj(r) && r.done === true)
        p.lessons[k] = { done: true, firstTry: num(r.firstTry, 0, 0, 100), total: num(r.total, 0, 0, 100), hints: num(r.hints, 0, 0, 1000), at: isDateStr(r.at) ? r.at : '1970-01-01' };
  if (isObj(raw.missions))
    for (const [k, r] of Object.entries(raw.missions))
      if (known.missions.has(k) && isObj(r) && r.done === true)
        p.missions[k] = { done: true, at: isDateStr(r.at) ? r.at : '1970-01-01', ...(typeof r.best === 'number' ? { best: num(r.best, 0, 0, 1000) } : {}) };
  // Нельзя иметь миссию без пройденных до неё миссий: отрезаем «дыры» в последовательности.
  let chainOk = true;
  for (const m of MISSION_ORDER) {
    if (!chainOk) delete p.missions[m];
    else if (!p.missions[m]) chainOk = false;
  }
  if (isObj(raw.activity))
    for (const [k, r] of Object.entries(raw.activity))
      if (isDateStr(k) && isObj(r)) p.activity[k] = { lessons: num(r.lessons, 0, 0, 1000), missions: num(r.missions, 0, 0, 1000), reviews: num(r.reviews, 0, 0, 1000), xp: num(r.xp, 0, 0, 100000) };
  if (isObj(raw.review))
    for (const [k, r] of Object.entries(raw.review))
      if (known.tasks.has(k) && isObj(r) && isDateStr(r.due))
        p.review[k] = { stage: Math.round(num(r.stage, 0, 0, 3)), due: r.due, lapses: num(r.lapses, 0, 0, 1000), done: r.done === true };
  if (Array.isArray(raw.mistakes))
    p.mistakes = raw.mistakes.filter((m): m is MistakeRec => isObj(m) && typeof m.task === 'string' && known.tasks.has(m.task) && isDateStr(m.at)).slice(0, 40).map((m) => ({ task: m.task, at: m.at }));
  if (Array.isArray(raw.reviewBonus)) p.reviewBonus = raw.reviewBonus.filter(isDateStr).slice(-60);
  p.reviewOk = num(raw.reviewOk, 0, 0, 100000);
  p.challenges = num(raw.challenges, 0, 0, 100000);
  if (isObj(raw.benches)) for (const b of ['gear', 'mecanum', 'auto']) if (raw.benches[b] === true) p.benches[b] = true;
  // XP пересчитывается из фактических достижений, а не берётся на веру.
  p.xp =
    Object.keys(p.lessons).length * XP_LESSON + Object.keys(p.missions).length * XP_MISSION + p.reviewBonus.filter((d) => (p.activity[d]?.reviews ?? 0) > 0).length * XP_REVIEW;
  p.bestStreak = Math.round(num(raw.bestStreak, 0, 0, 100000));
  p.session = sanitizeSession(raw.session, known);
  p.stamps = {};
  if (isObj(raw.stamps)) for (const [k, d] of Object.entries(raw.stamps)) if (k === 'clean' && isDateStr(d)) p.stamps.clean = d;
  const lastDay = Object.keys(p.activity).sort().pop() ?? '1970-01-01';
  // Лучшая серия не может быть длиннее числа активных дней.
  p.bestStreak = Math.max(Math.min(p.bestStreak, Object.keys(p.activity).length), longestStreak(p));
  return awardStamps(p, lastDay);
}

export function longestStreak(p: Pick<Progress, 'activity'>): number {
  const days = Object.entries(p.activity)
    .filter(([, a]) => a.lessons + a.missions + a.reviews > 0)
    .map(([d]) => d)
    .sort();
  let best = 0;
  let run = 0;
  let prev = '';
  for (const d of days) {
    run = prev && addDays(prev, 1) === d ? run + 1 : 1;
    best = Math.max(best, run);
    prev = d;
  }
  return best;
}

function sanitizeSession(s: unknown, known: { lessons: Set<string>; missions: Set<string>; tasks: Set<string> }): Session | null {
  if (!isObj(s)) return null;
  const kind = s.kind;
  if (kind !== 'lesson' && kind !== 'mission' && kind !== 'review' && kind !== 'practice') return null;
  const id = typeof s.id === 'string' ? s.id : '';
  if (kind === 'lesson' && !known.lessons.has(id)) return null;
  if (kind === 'mission' && !known.missions.has(id)) return null;
  if (!Array.isArray(s.queue)) return null;
  const queue = s.queue.filter((t): t is string => typeof t === 'string' && known.tasks.has(t));
  if (!queue.length) return null;
  const ids = (a: unknown) => (Array.isArray(a) ? a.filter((t): t is string => typeof t === 'string' && known.tasks.has(t)) : []);
  const order: Record<string, string[]> = {};
  if (isObj(s.order)) for (const [k, v] of Object.entries(s.order)) if (known.tasks.has(k) && Array.isArray(v)) order[k] = v.filter((x): x is string => typeof x === 'string' && idOk(x));
  const drafts: Record<string, Answer> = {};
  if (isObj(s.drafts)) for (const [k, v] of Object.entries(s.drafts)) if (known.tasks.has(k) && isObj(v) && typeof v.type === 'string') drafts[k] = sanitizeAnswer(v);
  return {
    kind,
    id,
    queue,
    pos: Math.min(queue.length - 1, Math.round(num(s.pos, 0, 0, 1000))),
    drafts,
    order,
    wrong: ids(s.wrong),
    firstTryOk: ids(s.firstTryOk),
    hints: num(s.hints, 0, 0, 1000),
    requeued: ids(s.requeued),
    solved: num(s.solved, 0, 0, 1000),
  };
}

/** Черновой ответ из хранилища: только допустимые поля простых типов. */
function sanitizeAnswer(v: Record<string, unknown>): Answer {
  const str = (x: unknown) => (typeof x === 'string' ? x.slice(0, 60) : '');
  const rec = (x: unknown) => {
    const o: Record<string, string> = {};
    if (isObj(x)) for (const [k, val] of Object.entries(x)) if (idOk(k) && typeof val === 'string' && idOk(val)) o[k] = val;
    return o;
  };
  switch (v.type) {
    case 'choice':
    case 'diagnose':
      return { type: v.type, pick: str(v.pick) };
    case 'hotspot':
      return { type: 'hotspot', spot: str(v.spot) };
    case 'match':
      return { type: 'match', pairs: rec(v.pairs) };
    case 'order':
      return { type: 'order', seq: Array.isArray(v.seq) ? v.seq.filter((x): x is string => typeof x === 'string' && idOk(x)).slice(0, 20) : [] };
    case 'numeric':
      return { type: 'numeric', text: str(v.text) };
    case 'tune': {
      const vals: Record<string, number> = {};
      if (isObj(v.vals)) for (const [k, val] of Object.entries(v.vals)) if (/^[a-zA-Z0-9]{1,12}$/.test(k) && typeof val === 'number' && Number.isFinite(val)) vals[k] = val;
      return { type: 'tune', vals };
    }
    case 'place':
      return { type: 'place', placed: rec(v.placed) };
    case 'program': {
      const kinds = ['drive', 'turn', 'driveUntil', 'stop', 'grab', 'lift', 'release', 'wait'];
      const blocks = Array.isArray(v.blocks)
        ? v.blocks
            .filter((b): b is Record<string, unknown> => isObj(b) && kinds.includes(String(b.kind)))
            .slice(0, 20)
            .map((b) => ({ kind: b.kind as never, ...(typeof b.value === 'number' && Number.isFinite(b.value) ? { value: Math.max(-1000, Math.min(1000, b.value)) } : {}) }))
        : [];
      return { type: 'program', blocks };
    }
    default:
      return { type: 'choice', pick: '' };
  }
}

export function exportJson(p: Progress): string {
  return JSON.stringify({ ...p, exportedAt: new Date().toISOString() }, null, 2);
}
