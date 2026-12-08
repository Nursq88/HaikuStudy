import { describe, expect, it } from 'vitest';
import {
  completeLesson,
  completeMission,
  completeReview,
  currentStreak,
  dueReviews,
  emptyProgress,
  FORMAT,
  longestStreak,
  recordMistake,
  recordReviewSuccess,
  sanitize,
  XP_LESSON,
  XP_MISSION,
  XP_REVIEW,
} from '../../src/engine/progress';
import { addDays, daysBetween, localDate } from '../../src/engine/dates';
import { parseImport } from '../../src/engine/storage';
import { KNOWN } from '../../src/content/course';

const stats = { firstTry: 4, total: 5, hints: 1 };

describe('награды', () => {
  it('урок даёт XP один раз', () => {
    const a = completeLesson(emptyProgress(), 's1-l1', stats, '2026-03-01');
    expect(a.xp).toBe(XP_LESSON);
    const b = completeLesson(a.p, 's1-l1', { firstTry: 5, total: 5, hints: 0 }, '2026-03-02');
    expect(b.xp).toBe(0);
    expect(b.p.xp).toBe(XP_LESSON);
    expect(b.p.lessons['s1-l1']!.firstTry).toBe(5); // лучший результат сохраняется
  });

  it('миссия даёт XP один раз и ставит штамп рамы', () => {
    const a = completeMission(emptyProgress(), 's1-m', '2026-03-01');
    expect(a.xp).toBe(XP_MISSION);
    expect(a.p.stamps.frame).toBe('2026-03-01');
    expect(completeMission(a.p, 's1-m', '2026-03-02').xp).toBe(0);
  });

  it('бонус повторения — один раз за местный день', () => {
    const a = completeReview(emptyProgress(), '2026-03-01', 3);
    const b = completeReview(a.p, '2026-03-01', 2);
    const c = completeReview(b.p, '2026-03-02', 1);
    expect([a.xp, b.xp, c.xp]).toEqual([XP_REVIEW, 0, XP_REVIEW]);
    expect(completeReview(emptyProgress(), '2026-03-01', 0).xp).toBe(0);
  });
});

describe('даты и серии', () => {
  it('addDays переходит границы месяца, года и високосного дня', () => {
    expect(addDays('2026-01-31', 1)).toBe('2026-02-01');
    expect(addDays('2026-12-31', 1)).toBe('2027-01-01');
    expect(addDays('2028-02-28', 1)).toBe('2028-02-29');
    expect(addDays('2026-03-01', -1)).toBe('2026-02-28');
    expect(daysBetween('2026-12-30', '2027-01-02')).toBe(3);
  });

  it('localDate берёт местную дату, а не UTC', () => {
    const late = new Date(2026, 5, 10, 23, 50);
    expect(localDate(late)).toBe('2026-06-10');
  });

  it('серия считается по местным дням и переживает «сегодня ещё не занимался»', () => {
    let p = emptyProgress();
    for (const d of ['2026-12-30', '2026-12-31', '2027-01-01']) p = completeLesson(p, 's1-l1', stats, d).p;
    expect(currentStreak(p, '2027-01-01')).toBe(3);
    expect(currentStreak(p, '2027-01-02')).toBe(3);
    expect(currentStreak(p, '2027-01-03')).toBe(0);
    expect(p.bestStreak).toBe(3);
    expect(longestStreak(p)).toBe(3);
  });

  it('пропуск дня обрывает серию', () => {
    let p = emptyProgress();
    for (const d of ['2026-04-01', '2026-04-02', '2026-04-04']) p = completeReview(p, d, 1).p;
    expect(currentStreak(p, '2026-04-04')).toBe(1);
    expect(longestStreak(p)).toBe(2);
  });
});

describe('интервальное повторение 1 / 3 / 7', () => {
  it('ошибка → завтра → через 3 дня → через 7 → выучено', () => {
    const id = 's1-l1-t1';
    let p = recordMistake(emptyProgress(), id, '2026-05-01');
    expect(dueReviews(p, '2026-05-01')).toEqual([id]);
    p = recordReviewSuccess(p, id, '2026-05-01', false);
    expect(p.review[id]!.due).toBe('2026-05-02');
    expect(dueReviews(p, '2026-05-01')).toEqual([]);
    p = recordReviewSuccess(p, id, '2026-05-02', true);
    expect(p.review[id]!.due).toBe('2026-05-05');
    p = recordReviewSuccess(p, id, '2026-05-05', true);
    expect(p.review[id]!.due).toBe('2026-05-12');
    p = recordReviewSuccess(p, id, '2026-05-12', true);
    expect(p.review[id]!.done).toBe(true);
    expect(dueReviews(p, '2026-06-01')).toEqual([]);
  });

  it('повторная ошибка возвращает к началу', () => {
    const id = 's1-l1-t2';
    let p = recordMistake(emptyProgress(), id, '2026-05-01');
    p = recordReviewSuccess(p, id, '2026-05-01', false);
    p = recordMistake(p, id, '2026-05-02');
    expect(p.review[id]!.stage).toBe(0);
    expect(p.review[id]!.lapses).toBe(2);
  });
});

describe('импорт и проверка данных', () => {
  const good = () => {
    let p = emptyProgress('kk');
    for (const l of ['s1-l1', 's1-l2', 's1-l3']) p = completeLesson(p, l, stats, '2026-03-01').p;
    p = completeMission(p, 's1-m', '2026-03-01').p;
    return JSON.parse(JSON.stringify(p)) as Record<string, unknown>;
  };

  it('свой экспорт читается обратно', () => {
    const p = parseImport(JSON.stringify(good()));
    expect(p).not.toBeNull();
    expect(p!.lang).toBe('kk');
    expect(p!.lessons['s1-l1']!.done).toBe(true);
    expect(p!.xp).toBe(3 * XP_LESSON + XP_MISSION);
  });

  it('битый JSON, чужой формат и версия из будущего отклоняются', () => {
    expect(parseImport('{нет')).toBeNull();
    expect(parseImport(JSON.stringify({ format: 'other', v: 1 }))).toBeNull();
    expect(parseImport(JSON.stringify({ ...good(), v: 99 }))).toBeNull();
    expect(parseImport(JSON.stringify({ ...good(), v: 0 }))).toBeNull();
    expect(parseImport('null')).toBeNull();
  });

  it('XP не берётся на веру, неизвестные ID и дыры в миссиях отбрасываются', () => {
    const raw = { ...good(), xp: 999999, lessons: { 's1-l1': { done: true }, 's1-l2': { done: true }, 's1-l3': { done: true }, 'evil-x': { done: true } }, missions: { 's1-m': { done: true }, 's3-m': { done: true } } };
    const p = sanitize(raw, KNOWN)!;
    expect(p.lessons['evil-x']).toBeUndefined();
    expect(p.missions['s3-m']).toBeUndefined();
    expect(p.xp).toBe(3 * XP_LESSON + XP_MISSION);
  });

  it('штампы пересчитываются, подделать нельзя', () => {
    const p = sanitize({ ...good(), stamps: { haiku: '2026-01-01', clean: '2026-03-01' } }, KNOWN)!;
    expect(p.stamps.haiku).toBeUndefined();
    expect(p.stamps.frame).toBeDefined();
  });

  it('мусорные значения обрезаются', () => {
    const raw = { format: FORMAT, v: 1, lang: 'xx', bestStreak: 1e9, activity: { 'не-дата': { lessons: 5 } }, session: { kind: 'lesson', id: 's1-l1', queue: ['<script>'] } };
    const p = sanitize(raw, KNOWN)!;
    expect(p.lang).toBe('ru');
    expect(p.bestStreak).toBe(0);
    expect(Object.keys(p.activity)).toEqual([]);
    expect(p.sessions).toEqual({});
    expect(p.last).toBeNull();
  });
});
