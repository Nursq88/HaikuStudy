/* Воспроизведения ошибок из аудита V2 (коммит 7a5462b). Каждый тест падал до исправления. */
import { describe, expect, it } from 'vitest';
import { completeLesson, completeMission, completeReview, emptyProgress, recordMistake, recordReviewSuccess, sanitize, XP_MISSION, XP_REVIEW, type Progress } from '../../src/engine/progress';
import { addDays } from '../../src/engine/dates';
import { KNOWN } from '../../src/content/course';

const reload = (p: Progress) => sanitize(JSON.parse(JSON.stringify(p)), KNOWN)!;

function reviewDays(n: number, from = '2026-01-01') {
  let p = emptyProgress();
  for (let i = 0; i < n; i++) p = completeReview(p, addDays(from, i), 1).p;
  return p;
}

describe('1.2 бонус тренировки не теряется', () => {
  it.each([61, 365])('%i дней подряд по +5 XP переживают перезагрузку', (n) => {
    const p = reviewDays(n);
    expect(p.xp).toBe(n * XP_REVIEW);
    expect(reload(p).xp).toBe(n * XP_REVIEW);
    expect(reload(reload(p)).xp).toBe(n * XP_REVIEW);
  });

  it('повторная тренировка в тот же день бонус не даёт, и после перезагрузки тоже', () => {
    let p = completeReview(emptyProgress(), '2026-02-01', 2).p;
    p = completeReview(p, '2026-02-01', 3).p;
    expect(p.xp).toBe(XP_REVIEW);
    expect(reload(p).xp).toBe(XP_REVIEW);
  });
});

describe('1.2 даты штампов сохраняются', () => {
  it('штамп рамы, полученный в первый день, не переезжает на день последней активности', () => {
    let p = emptyProgress();
    for (const l of ['s1-l1', 's1-l2', 's1-l3']) p = completeLesson(p, l, { firstTry: 5, total: 5, hints: 0 }, '2026-03-01').p;
    p = completeMission(p, 's1-m', '2026-03-01').p;
    p = completeReview(p, '2026-03-08', 1).p;
    expect(p.stamps.frame).toBe('2026-03-01');
    expect(reload(p).stamps.frame).toBe('2026-03-01');
    expect(reload(p).xp).toBe(3 * 10 + XP_MISSION + XP_REVIEW);
  });
});

describe('1.2 интервалы повторения нельзя пройти за один день', () => {
  it('исправление сегодня назначает завтра, повтор в тот же день интервал не сокращает', () => {
    const day = '2026-04-10';
    let p = recordMistake(emptyProgress(), 's1-l1-t2', day);
    p = recordReviewSuccess(p, 's1-l1-t2', day, true);
    expect(p.review['s1-l1-t2']).toMatchObject({ stage: 1, due: addDays(day, 1) });
    p = recordReviewSuccess(p, 's1-l1-t2', day, true);
    p = recordReviewSuccess(p, 's1-l1-t2', day, true);
    p = recordReviewSuccess(p, 's1-l1-t2', day, true);
    expect(p.review['s1-l1-t2']).toMatchObject({ stage: 1, due: addDays(day, 1), done: false });
    expect(p.reviewOk).toBe(0);
  });
});
