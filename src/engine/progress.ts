/* Модель прогресса. Чистые функции: (состояние, событие) -> новое состояние.
 * Формат v2: независимые черновики занятий (kind+id), сохранённые итоги, запись финального заезда.
 * Данные v1 читаются и переводятся в v2 в sanitize(). См. docs/migration.md. */
import type { Lang } from '../content/types';
import { LANGS } from '../content/types';
import { addDays, isDateStr } from './dates';
import type { Answer } from './check';
import type { Carry, RunEvent, RunPart, RunRecord, RunSample } from './run';

export const FORMAT = 'haikustudy-progress';
export const FORMAT_VERSION = 2;

export const XP_LESSON = 10;
export const XP_MISSION = 25;
export const XP_REVIEW = 5;
export const DAILY_GOAL_XP = 10;
export const REVIEW_INTERVALS = [1, 3, 7] as const;
/** Сколько незавершённых занятий хранить одновременно. */
export const MAX_SESSIONS = 40;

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
  /** Лучший результат (например, число ошибок). */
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

export type SessionKind = 'lesson' | 'mission' | 'review' | 'practice' | 'daily';
export const SESSION_KINDS: SessionKind[] = ['lesson', 'mission', 'review', 'practice', 'daily'];

export interface Session {
  kind: SessionKind;
  /** lessonId / missionId / 'review' / 'practice' / 'daily' */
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
  /** Позиция, ответ на которой уже проверен и принят: после перезагрузки показываем разбор и «Дальше». */
  checkedPos: number | null;
  /** Идентификатор попытки (финальный заезд связывает AUTO и TELEOP одной попыткой). */
  attempt: string;
  startedAt: string;
  /** Поле после принятой AUTO-программы: с него стартует TELEOP. */
  carry?: Carry;
  /** Запись финального заезда этой попытки. */
  run?: RunRecord;
}

/** Сводка фактического завершения занятия: показывается на экране итога и после перезагрузки. */
export interface ResultRec {
  kind: SessionKind;
  id: string;
  at: string;
  xp: number;
  firstTry: number;
  total: number;
  hints: number;
  wrong: string[];
  attempt: string;
  installedBefore: number;
}

export interface DailyRec {
  date: string;
  task: string;
  done: boolean;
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
  /** Местные даты, за которые выдан бонус тренировки (по одной на день). */
  reviewBonus: string[];
  reviewOk: number;
  stamps: Record<string, string>;
  benches: Record<string, boolean>;
  /** Незавершённые занятия, ключ sessionKey(kind, id). */
  sessions: Record<string, Session>;
  /** Ключ последнего начатого занятия. */
  last: string | null;
  results: Record<string, ResultRec>;
  /** Запись последнего пройденного финала (для повтора и открытки). */
  final: RunRecord | null;
  /** Личные рекорды в вызовах, ключ challengeKey(); меньше — лучше. */
  best: Record<string, number>;
  daily: DailyRec | null;
  challenges: number;
}

export const sessionKey = (kind: SessionKind, id: string) => `${kind}:${id}`;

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
    sessions: {},
    last: null,
    results: {},
    final: null,
    best: {},
    daily: null,
    challenges: 0,
  };
}

const clone = <T,>(x: T): T => structuredClone(x);

export function getSession(p: Progress, kind: SessionKind, id: string): Session | null {
  return p.sessions[sessionKey(kind, id)] ?? null;
}

/** Записывает черновик занятия, не трогая остальные. */
export function putSession(p: Progress, s: Session): Progress {
  const key = sessionKey(s.kind, s.id);
  const sessions = { ...p.sessions, [key]: s };
  // старейшие черновики уходят первыми, текущий остаётся всегда
  const keys = Object.keys(sessions);
  if (keys.length > MAX_SESSIONS) {
    const old = keys.filter((k) => k !== key).sort((a, b) => (sessions[a]!.startedAt < sessions[b]!.startedAt ? -1 : 1));
    for (const k of old.slice(0, keys.length - MAX_SESSIONS)) delete sessions[k];
  }
  return { ...p, sessions, last: key };
}

export function dropSession(p: Progress, kind: SessionKind, id: string): Progress {
  const key = sessionKey(kind, id);
  if (!p.sessions[key]) return p;
  const sessions = { ...p.sessions };
  delete sessions[key];
  return { ...p, sessions, last: p.last === key ? null : p.last };
}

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

export const MISSION_ORDER = ['s1', 's2', 's3', 's4', 's5', 's6', 's7', 's8'].map((s) => `${s}-m`);

function installed(p: Progress) {
  let n = 0;
  for (const m of MISSION_ORDER) {
    if (p.missions[m]?.done) n++;
    else break;
  }
  return n;
}

export interface Finish {
  wrong?: string[];
  attempt?: string;
  stats?: { firstTry: number; total: number; hints: number };
}

function finish(p: Progress, kind: SessionKind, id: string, today: string, xp: number, f: Finish, installedBefore: number) {
  const st = f.stats ?? { firstTry: 0, total: 0, hints: 0 };
  p.results[sessionKey(kind, id)] = { kind, id, at: today, xp, firstTry: st.firstTry, total: st.total, hints: st.hints, wrong: [...(f.wrong ?? [])], attempt: f.attempt ?? '', installedBefore };
  const key = sessionKey(kind, id);
  if (p.sessions[key]) {
    const sessions = { ...p.sessions };
    delete sessions[key];
    p.sessions = sessions;
  }
  if (p.last === key) p.last = null;
}

export function completeLesson(p0: Progress, lessonId: string, stats: { firstTry: number; total: number; hints: number }, today: string, f: Finish = {}) {
  const p = clone(p0);
  const before = installed(p);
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
  finish(p, 'lesson', lessonId, today, xp, { ...f, stats }, before);
  return { p: awardStamps(p, today), xp };
}

export function completeMission(p0: Progress, missionId: string, today: string, score?: number, f: Finish & { run?: RunRecord } = {}) {
  const p = clone(p0);
  const before = installed(p);
  const first = !p.missions[missionId]?.done;
  const xp = first ? XP_MISSION : 0;
  const prev = p.missions[missionId];
  const best = score === undefined ? prev?.best : prev?.best === undefined ? score : Math.min(prev.best, score);
  p.missions[missionId] = { done: true, at: prev?.at ?? today, ...(best !== undefined ? { best } : {}) };
  bumpDay(p, today, 'missions', xp);
  if (f.run && f.run.ok) p.final = { ...clone(f.run), at: today };
  finish(p, 'mission', missionId, today, xp, f, before);
  return { p: awardStamps(p, today), xp };
}

/** Тренировка завершена. Бонус — один раз за местный день, сколько бы тренировок ни было. */
export function completeReview(p0: Progress, today: string, solved: number, f: Finish & { kind?: 'review' | 'practice' | 'daily'; task?: string } = {}) {
  const p = clone(p0);
  const kind = f.kind ?? 'review';
  let xp = 0;
  if (solved > 0 && !p.reviewBonus.includes(today)) {
    xp = XP_REVIEW;
    p.reviewBonus = [...p.reviewBonus, today].sort();
  }
  if (solved > 0) bumpDay(p, today, 'reviews', xp);
  if (kind === 'daily' && p.daily && p.daily.date === today) p.daily = { ...p.daily, done: true };
  finish(p, kind, kind, today, xp, f, installed(p));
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

/**
 * Верное решение задания из очереди повторения.
 * Исправление ошибки назначает повтор на завтра. Этап растёт только при повторении в срок (due наступил),
 * поэтому досрочная практика, перезагрузка и повтор в той же сессии интервал не сокращают.
 */
export function recordReviewSuccess(p0: Progress, taskId: string, today: string, inReview: boolean) {
  const r = p0.review[taskId];
  if (!r || r.done) return p0;
  if (r.stage === 0) {
    const p = clone(p0);
    p.review[taskId] = { ...r, stage: 1, due: addDays(today, REVIEW_INTERVALS[0]) };
    return p;
  }
  if (!inReview || r.due > today) return p0;
  const p = clone(p0);
  if (r.stage >= REVIEW_INTERVALS.length) p.review[taskId] = { ...r, done: true, due: today };
  else p.review[taskId] = { ...r, stage: r.stage + 1, due: addDays(today, REVIEW_INTERVALS[r.stage]!) };
  p.reviewOk += 1;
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

export function markChallenge(p0: Progress, today: string, key?: string, score?: number) {
  const p = clone(p0);
  p.challenges += 1;
  if (key && score !== undefined && Number.isFinite(score)) p.best[key] = p.best[key] === undefined ? score : Math.min(p.best[key]!, score);
  return awardStamps(p, today);
}

export const STAMPS = ['frame', 'clean', 'mechanic', 'tester', 'fixer', 'streak3', 'streak7', 'challenger', 'builder', 'haiku'] as const;
export type StampId = (typeof STAMPS)[number];

function stampConditions(p: Progress): Record<StampId, boolean> {
  const has = (m: string) => !!p.missions[m]?.done;
  return {
    frame: has('s1-m'),
    clean: false, // выдаётся только в момент урока без ошибок и подсказок
    mechanic: MISSION_ORDER.slice(0, 4).every(has),
    builder: MISSION_ORDER.slice(0, 7).every(has),
    haiku: has('s8-m'),
    tester: !!(p.benches.gear && p.benches.mecanum && p.benches.auto),
    fixer: p.reviewOk >= 10,
    streak3: p.bestStreak >= 3,
    streak7: p.bestStreak >= 7,
    challenger: p.challenges >= 1,
  };
}

export function awardStamps(p: Progress, today: string): Progress {
  const c = stampConditions(p);
  for (const id of STAMPS) if (c[id] && !p.stamps[id]) p.stamps[id] = today;
  return p;
}

/* ---------------- Валидация и миграция ---------------- */

export interface Known {
  lessons: Set<string>;
  missions: Set<string>;
  tasks: Set<string>;
  /** Структура курса: задания урока, шаги миссии, уроки раздела миссии, тип и варианты заданий. */
  lessonTasks?: Map<string, string[]>;
  missionSteps?: Map<string, string[]>;
  missionLessons?: Map<string, string[]>;
  taskType?: Map<string, string>;
  taskOpts?: Map<string, string[]>;
}

const isObj = (x: unknown): x is Record<string, unknown> => typeof x === 'object' && x !== null && !Array.isArray(x);
const num = (x: unknown, d = 0, min = 0, max = 1e7) => (typeof x === 'number' && Number.isFinite(x) ? Math.min(max, Math.max(min, x)) : d);
const idOk = (s: string) => /^[a-z0-9][a-z0-9-]{0,40}$/.test(s);
const attemptOk = (s: unknown): s is string => typeof s === 'string' && /^[a-z0-9-]{1,40}$/.test(s);

/**
 * Проверяет и очищает данные (из localStorage или импорта), переводит v1 в v2.
 * Возвращает null, если это не прогресс HaikuStudy или версия из будущего.
 */
export function sanitize(raw: unknown, known: Known): Progress | null {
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
  // Миссия засчитывается только по порядку и только после всех уроков своего раздела.
  let chainOk = true;
  for (const m of MISSION_ORDER) {
    const lessonsDone = (known.missionLessons?.get(m) ?? []).every((l) => p.lessons[l]?.done);
    if (!chainOk || !lessonsDone) delete p.missions[m];
    if (!p.missions[m]) chainOk = false;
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
  // Бонус тренировки — по одному на каждый местный день, в который тренировка завершена.
  // Источник — история activity (в v1 список reviewBonus обрезался до 60 дат). Дубликаты невозможны.
  p.reviewBonus = Object.keys(p.activity)
    .filter((d) => (p.activity[d]?.reviews ?? 0) > 0)
    .sort();
  p.reviewOk = num(raw.reviewOk, 0, 0, 100000);
  p.challenges = num(raw.challenges, 0, 0, 100000);
  if (isObj(raw.benches)) for (const b of ['gear', 'mecanum', 'auto']) if (raw.benches[b] === true) p.benches[b] = true;
  // XP пересчитывается из фактических достижений, а не берётся на веру.
  p.xp = Object.keys(p.lessons).length * XP_LESSON + Object.keys(p.missions).length * XP_MISSION + p.reviewBonus.length * XP_REVIEW;
  p.bestStreak = Math.round(num(raw.bestStreak, 0, 0, 100000));
  const lastDay = Object.keys(p.activity).sort().pop() ?? '1970-01-01';
  // Лучшая серия не может быть длиннее числа активных дней.
  p.bestStreak = Math.max(Math.min(p.bestStreak, Object.keys(p.activity).length), longestStreak(p));

  // Сеансы: v1 хранил один session, v2 — словарь sessions.
  const doneLessonTasks = new Set([...Object.keys(p.lessons)].flatMap((l) => known.lessonTasks?.get(l) ?? []));
  const ctx: SessionCtx = { known, reviewIds: new Set(Object.keys(p.review)), doneLessonTasks, finalOpen: !!p.missions['s7-m'] || !known.missionLessons };
  const rawSessions: unknown[] = v === 1 ? [raw.session] : isObj(raw.sessions) ? Object.values(raw.sessions).slice(0, MAX_SESSIONS * 2) : [];
  for (const rs of rawSessions) {
    const s = sanitizeSession(rs, ctx);
    if (s) p.sessions[sessionKey(s.kind, s.id)] = s;
  }
  const keys = Object.keys(p.sessions);
  if (keys.length > MAX_SESSIONS) for (const k of keys.sort((a, b) => (p.sessions[a]!.startedAt < p.sessions[b]!.startedAt ? -1 : 1)).slice(0, keys.length - MAX_SESSIONS)) delete p.sessions[k];
  const lastRaw = v === 1 ? (isObj(raw.session) ? sessionKey(raw.session.kind as SessionKind, String(raw.session.id)) : null) : raw.last;
  p.last = typeof lastRaw === 'string' && p.sessions[lastRaw] ? lastRaw : null;

  // Итоги занятий: только для реально завершённых.
  if (isObj(raw.results))
    for (const [k, r] of Object.entries(raw.results)) {
      const res = sanitizeResult(r, known);
      if (!res || sessionKey(res.kind, res.id) !== k) continue;
      if (res.kind === 'lesson' && !p.lessons[res.id]?.done) continue;
      if (res.kind === 'mission' && !p.missions[res.id]?.done) continue;
      p.results[k] = res;
    }
  p.final = p.missions['s8-m']?.done ? sanitizeRun(raw.final) : null;
  if (p.final && !p.final.ok) p.final = null;
  if (isObj(raw.best)) for (const [k, val] of Object.entries(raw.best)) if (/^(gear|mecanum|auto):\d{1,2}$/.test(k) && typeof val === 'number' && Number.isFinite(val)) p.best[k] = num(val, 0, 0, 100000);
  if (isObj(raw.daily) && isDateStr(raw.daily.date) && typeof raw.daily.task === 'string' && known.tasks.has(raw.daily.task)) p.daily = { date: raw.daily.date, task: raw.daily.task, done: raw.daily.done === true };

  p.stamps = restoreStamps(p, isObj(raw.stamps) ? raw.stamps : {}, lastDay);
  return p;
}

/** Штамп сохраняет исходную дату, если условие выполнено. Без даты — дата из самих достижений. */
function restoreStamps(p: Progress, raw: Record<string, unknown>, lastDay: string): Record<string, string> {
  const c = stampConditions(p);
  const out: Record<string, string> = {};
  const missionAt = (n: number) =>
    MISSION_ORDER.slice(0, n)
      .map((m) => p.missions[m]?.at ?? '')
      .sort()
      .pop() ?? lastDay;
  const derived: Partial<Record<StampId, string>> = {
    frame: p.missions['s1-m']?.at,
    mechanic: missionAt(4),
    builder: missionAt(7),
    haiku: p.missions['s8-m']?.at,
    streak3: streakReached(p, 3),
    streak7: streakReached(p, 7),
  };
  for (const id of STAMPS) {
    const stored = raw[id];
    if (id === 'clean') {
      if (isDateStr(stored)) out.clean = stored;
      continue;
    }
    if (!c[id]) continue;
    const d = derived[id];
    out[id] = isDateStr(stored) ? stored : d && d !== '1970-01-01' ? d : lastDay;
  }
  return out;
}

/** День, когда серия впервые достигла n дней. */
function streakReached(p: Pick<Progress, 'activity'>, n: number): string | undefined {
  const days = Object.entries(p.activity)
    .filter(([, a]) => a.lessons + a.missions + a.reviews > 0)
    .map(([d]) => d)
    .sort();
  let run = 0;
  let prev = '';
  for (const d of days) {
    run = prev && addDays(prev, 1) === d ? run + 1 : 1;
    if (run >= n) return d;
    prev = d;
  }
  return undefined;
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

interface SessionCtx {
  known: Known;
  reviewIds: Set<string>;
  doneLessonTasks: Set<string>;
  finalOpen: boolean;
}

/** Обязательная часть очереди для занятия (для урока и миссии — все задания по порядку). */
function requiredQueue(kind: SessionKind, id: string, known: Known): string[] | null {
  if (kind === 'lesson') return known.lessonTasks?.get(id) ?? null;
  if (kind === 'mission') return known.missionSteps?.get(id) ?? null;
  return null;
}

function sanitizeSession(s: unknown, ctx: SessionCtx): Session | null {
  const { known } = ctx;
  if (!isObj(s)) return null;
  const kind = s.kind as SessionKind;
  if (!SESSION_KINDS.includes(kind)) return null;
  const id = typeof s.id === 'string' ? s.id : '';
  if (kind === 'lesson' && !known.lessons.has(id)) return null;
  if (kind === 'mission' && !known.missions.has(id)) return null;
  if ((kind === 'review' || kind === 'practice' || kind === 'daily') && id !== kind) return null;
  if (!Array.isArray(s.queue) || s.queue.length > 60) return null;
  const queue = s.queue.filter((t): t is string => typeof t === 'string');
  if (!queue.length || queue.some((t) => !known.tasks.has(t))) return null;
  const wrong = new Set(Array.isArray(s.wrong) ? s.wrong.filter((t): t is string => typeof t === 'string' && queue.includes(t)) : []);
  // Принадлежность очереди: обязательные задания по порядку, затем только повторы исправленных ошибок.
  const req = requiredQueue(kind, id, known);
  let base: string[];
  if (req) {
    if (queue.length < req.length || req.some((t, i) => queue[i] !== t)) return null;
    base = req;
  } else {
    const allowed = kind === 'review' ? ctx.reviewIds : ctx.doneLessonTasks;
    // обязательная часть тренировки — задания до первого повтора
    const seen = new Set<string>();
    let cut = queue.length;
    for (let i = 0; i < queue.length; i++) {
      if (seen.has(queue[i]!)) {
        cut = i;
        break;
      }
      seen.add(queue[i]!);
    }
    base = queue.slice(0, cut);
    if (base.some((t) => !allowed.has(t))) return null;
    if (kind === 'review' || kind === 'practice') {
      if (base.length > 10) return null;
    } else if (base.length !== 1) return null;
  }
  const extra = queue.slice(base.length);
  if (extra.some((t) => !base.includes(t) || !wrong.has(t)) || new Set(extra).size !== extra.length) return null;
  const ids = (a: unknown) => (Array.isArray(a) ? [...new Set(a.filter((t): t is string => typeof t === 'string' && base.includes(t)))] : []);
  const order: Record<string, string[]> = {};
  if (isObj(s.order))
    for (const [k, val] of Object.entries(s.order)) {
      const opts = known.taskOpts?.get(k);
      if (!base.includes(k) || !Array.isArray(val)) continue;
      const list = val.filter((x): x is string => typeof x === 'string' && idOk(x));
      // порядок вариантов — перестановка именно вариантов этого задания
      if (opts && (list.length !== opts.length || !opts.every((o) => list.includes(o)))) continue;
      order[k] = list;
    }
  const drafts: Record<string, Answer> = {};
  if (isObj(s.drafts))
    for (const [k, val] of Object.entries(s.drafts)) {
      if (!base.includes(k) || !isObj(val) || typeof val.type !== 'string') continue;
      const want = known.taskType?.get(k);
      if (want && val.type !== want) continue;
      const a = sanitizeAnswer(val);
      if (a) drafts[k] = a;
    }
  const pos = Math.min(queue.length - 1, Math.round(num(s.pos, 0, 0, 1000)));
  const checkedPos = typeof s.checkedPos === 'number' && Math.round(s.checkedPos) === pos && drafts[queue[pos]!] ? pos : null;
  const requeued = ids(s.requeued).filter((t) => wrong.has(t));
  const out: Session = {
    kind,
    id,
    queue,
    pos,
    drafts,
    order,
    wrong: [...wrong],
    firstTryOk: ids(s.firstTryOk).filter((t) => !wrong.has(t)),
    hints: num(s.hints, 0, 0, 1000),
    requeued,
    solved: Math.round(num(s.solved, 0, 0, queue.length)),
    checkedPos,
    attempt: attemptOk(s.attempt) ? s.attempt : '',
    startedAt: isDateStr(s.startedAt) ? s.startedAt : '1970-01-01',
  };
  if (kind === 'mission' && id === 's8-m' && ctx.finalOpen) {
    const carry = sanitizeCarry(s.carry);
    if (carry) out.carry = carry;
    const run = sanitizeRun(s.run);
    if (run && out.attempt && run.attempt === out.attempt) out.run = run;
  }
  return out;
}

function sanitizeResult(r: unknown, known: Known): ResultRec | null {
  if (!isObj(r)) return null;
  const kind = r.kind as SessionKind;
  if (!SESSION_KINDS.includes(kind) || typeof r.id !== 'string') return null;
  if (kind === 'lesson' && !known.lessons.has(r.id)) return null;
  if (kind === 'mission' && !known.missions.has(r.id)) return null;
  if ((kind === 'review' || kind === 'practice' || kind === 'daily') && r.id !== kind) return null;
  if (!isDateStr(r.at)) return null;
  return {
    kind,
    id: r.id,
    at: r.at,
    xp: num(r.xp, 0, 0, XP_MISSION),
    firstTry: num(r.firstTry, 0, 0, 100),
    total: num(r.total, 0, 0, 100),
    hints: num(r.hints, 0, 0, 1000),
    wrong: Array.isArray(r.wrong) ? [...new Set(r.wrong.filter((t): t is string => typeof t === 'string' && known.tasks.has(t)))].slice(0, 60) : [],
    attempt: attemptOk(r.attempt) ? r.attempt : '',
    installedBefore: Math.round(num(r.installedBefore, 0, 0, 8)),
  };
}

const finite = (x: unknown): x is number => typeof x === 'number' && Number.isFinite(x);

function sanitizeCarry(c: unknown): Carry | null {
  if (!isObj(c) || ![c.x, c.y, c.th, c.lift].every(finite)) return null;
  if (c.claw !== 'open' && c.claw !== 'closed') return null;
  const els = Array.isArray(c.elements) ? c.elements.filter((e): e is { id: string; x: number; y: number; z: number } => isObj(e) && typeof e.id === 'string' && idOk(e.id) && [e.x, e.y, e.z].every(finite)).slice(0, 4) : [];
  const holding = typeof c.holding === 'string' && els.some((e) => e.id === c.holding) ? c.holding : null;
  const clampXY = (v: number) => Math.max(-50, Math.min(400, v));
  return {
    x: clampXY(c.x as number),
    y: clampXY(c.y as number),
    th: Math.max(-3600, Math.min(3600, c.th as number)),
    lift: Math.max(0, Math.min(100, c.lift as number)),
    claw: c.claw,
    holding,
    elements: els.map((e) => ({ id: e.id, x: clampXY(e.x), y: clampXY(e.y), z: Math.max(0, Math.min(100, e.z)) })),
  };
}

const EVENT_TYPES = ['start', 'grab', 'emptyGrab', 'release', 'lift', 'end'];

function sanitizePart(x: unknown): RunPart | null {
  if (!isObj(x) || !Array.isArray(x.samples) || !Array.isArray(x.events)) return null;
  const samples: RunSample[] = x.samples
    .slice(0, 2000)
    .filter((q): q is Record<string, number> => isObj(q) && ['t', 'x', 'y', 'th', 'lift', 'ex', 'ey', 'ez'].every((k) => finite(q[k])))
    .map((q) => ({ t: q.t!, x: q.x!, y: q.y!, th: q.th!, lift: q.lift!, claw: q.claw ? 1 : 0, hold: q.hold ? 1 : 0, ex: q.ex!, ey: q.ey!, ez: q.ez! }));
  if (samples.length < 1) return null;
  const events: RunEvent[] = x.events
    .slice(0, 200)
    .filter((e): e is Record<string, unknown> => isObj(e) && EVENT_TYPES.includes(String(e.type)) && finite(e.t) && finite(e.i))
    .map((e) => ({ t: e.t as number, type: e.type as RunEvent['type'], i: Math.max(0, Math.min(samples.length - 1, Math.round(e.i as number))) }));
  return { samples, events };
}

function sanitizeRun(r: unknown): RunRecord | null {
  if (!isObj(r) || !attemptOk(r.attempt)) return null;
  const auto = r.auto ? sanitizePart(r.auto) : null;
  const teleop = r.teleop ? sanitizePart(r.teleop) : null;
  return { attempt: r.attempt, auto, teleop, ok: r.ok === true && !!auto && !!teleop, ...(isDateStr(r.at) ? { at: r.at } : {}) };
}

/** Черновой ответ из хранилища: только допустимые поля простых типов. */
function sanitizeAnswer(v: Record<string, unknown>): Answer | null {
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
      return { type: 'numeric', text: str(v.text), ...(typeof v.unit === 'string' && /^[a-z/%]{1,8}$/i.test(v.unit) ? { unit: v.unit as never } : {}) };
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
    case 'drive': {
      const vd = isObj(v.verdict) ? v.verdict : null;
      if (!vd || typeof vd.code !== 'string' || !/^[a-zA-Z]{1,20}$/.test(vd.code)) return null;
      return { type: 'drive', verdict: { ok: vd.ok === true && vd.code === 'ok', code: vd.code as never, ...(finite(vd.detail) ? { detail: vd.detail } : {}) } };
    }
    default:
      return null;
  }
}

export function exportJson(p: Progress): string {
  return JSON.stringify({ ...p, exportedAt: new Date().toISOString() }, null, 2);
}
