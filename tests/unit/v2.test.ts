/* V2: миграция с v1, сессии, итоги, финальный заезд, задача дня, испытания. */
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { KNOWN, MISSIONS, LESSONS } from '../../src/content/course';
import { getScenario } from '../../src/content/scenarios';
import type { Block, DriveInput } from '../../src/content/types';
import {
  completeLesson,
  completeMission,
  completeReview,
  emptyProgress,
  exportJson,
  putSession,
  recordMistake,
  recordReviewSuccess,
  sanitize,
  sessionKey,
  type Progress,
  type Session,
} from '../../src/engine/progress';
import { runProgram } from '../../src/engine/sim';
import { autoPart, carryOf, recordInputs, scenarioFrom, thin, type RunPart } from '../../src/engine/run';
import { dailyTask, withDaily } from '../../src/engine/daily';
import { autoLayout, decodeChallenge, encodeChallenge, mecanumLayout } from '../../src/engine/challenge';
import { plural } from '../../src/i18n';

const reload = (p: Progress) => sanitize(JSON.parse(JSON.stringify(p)), KNOWN)!;
const v1raw = () => JSON.parse(readFileSync(new URL('../fixtures/v1-export.json', import.meta.url), 'utf8')) as Record<string, unknown>;

function session(kind: Session['kind'], id: string, queue: string[], extra: Partial<Session> = {}): Session {
  return { kind, id, queue, pos: 0, drafts: {}, order: {}, wrong: [], firstTryOk: [], hints: 0, requeued: [], solved: 0, checkedPos: null, attempt: 'a1', startedAt: '2026-03-01', ...extra };
}

function doneUpTo(stopBefore: string): Progress {
  let p = emptyProgress();
  for (const s of ['s1', 's2', 's3', 's4', 's5', 's6', 's7', 's8']) {
    for (const l of LESSONS.filter((x) => x.id.startsWith(s + '-'))) {
      if (l.id === stopBefore) return p;
      p = completeLesson(p, l.id, { firstTry: 5, total: 5, hints: 0 }, '2026-01-05').p;
    }
    const m = MISSIONS.find((x) => x.id === s + '-m')!;
    if (m.id === stopBefore) return p;
    p = completeMission(p, m.id, '2026-01-05').p;
  }
  return p;
}

describe('миграция старого экспорта v1', () => {
  it('прогресс, XP по истории activity, сессия и даты штампов переносятся', () => {
    const raw = v1raw();
    expect(raw.v).toBe(1);
    const p = sanitize(raw, KNOWN)!;
    expect(p.v).toBe(2);
    expect(p.lang).toBe('kk');
    expect(Object.keys(p.lessons)).toEqual(expect.arrayContaining(['s1-l1', 's1-l2', 's1-l3', 's2-l1']));
    expect(p.missions['s1-m']?.done).toBe(true);
    // 70 дней тренировок в activity: старый формат хранил только 60 дат, новый считает по истории
    expect(p.reviewBonus.length).toBe(70);
    expect(p.xp).toBe(4 * 10 + 25 + 70 * 5);
    // старая единственная сессия стала сессией урока
    const s = p.sessions[sessionKey('lesson', 's2-l2')];
    expect(s?.pos).toBe(1);
    expect(p.last).toBe(sessionKey('lesson', 's2-l2'));
    expect(s?.checkedPos).toBeNull();
    // дата штампа рамы сохранена
    expect(p.stamps.frame).toBe('2026-03-02');
    expect(p.review['s2-l1-t2']?.stage).toBe(0);
  });

  it('после миграции экспорт и повторный импорт ничего не меняют', () => {
    const p = sanitize(v1raw(), KNOWN)!;
    const again = sanitize(JSON.parse(exportJson(p)), KNOWN)!;
    expect(again).toEqual(p);
  });

  it('повреждённые записи отбрасываются, остальной старый прогресс остаётся', () => {
    const raw = v1raw();
    (raw.lessons as Record<string, unknown>)['s5-l1'] = { done: true };
    (raw.missions as Record<string, unknown>)['s8-m'] = { done: true };
    raw.session = { kind: 'mission', id: 's8-m', queue: ['s8-m-t1'], pos: 0 };
    const p = sanitize(raw, KNOWN)!;
    expect(p.missions['s8-m']).toBeUndefined();
    expect(p.missions['s1-m']?.done).toBe(true);
    expect(p.final).toBeNull();
    expect(p.sessions[sessionKey('mission', 's8-m')]).toBeUndefined();
  });
});

describe('независимые сессии', () => {
  it('тренировка не стирает позицию урока, два возврата подряд работают', () => {
    let p = emptyProgress();
    p = putSession(p, session('lesson', 's1-l1', LESSONS[0]!.tasks.map((t) => t.id), { pos: 2 }));
    p = putSession(p, session('review', 'review', ['s1-l1-t2']));
    expect(p.last).toBe('review:review');
    p = completeReview(p, '2026-03-01', 1, { kind: 'review', attempt: 'a1', stats: { firstTry: 1, total: 1, hints: 0 } }).p;
    expect(p.sessions['review:review']).toBeUndefined();
    const r = reload(reload(p));
    expect(r.sessions['lesson:s1-l1']?.pos).toBe(2);
  });

  it('checkedPos сохраняется только при наличии ответа на этой позиции', () => {
    const q = LESSONS[0]!.tasks.map((t) => t.id);
    let p = putSession(emptyProgress(), session('lesson', 's1-l1', q, { checkedPos: 0 }));
    expect(reload(p).sessions['lesson:s1-l1']?.checkedPos).toBeNull();
    const order = LESSONS[0]!.tasks[1]!.type === 'choice' ? { [q[1]!]: (LESSONS[0]!.tasks[1] as { options: { id: string }[] }).options.map((o) => o.id) } : {};
    p = putSession(emptyProgress(), session('lesson', 's1-l1', q, { pos: 1, checkedPos: 1, order, drafts: { [q[1]!]: { type: 'choice', pick: 'ftc' } } }));
    expect(reload(p).sessions['lesson:s1-l1']?.checkedPos).toBe(1);
  });

  it('чужие задания в очереди и неверный порядок вариантов отклоняются', () => {
    const q = LESSONS[0]!.tasks.map((t) => t.id);
    const bad1 = putSession(emptyProgress(), session('lesson', 's1-l1', [...q.slice(0, 2), 's8-m-t2', ...q.slice(2)]));
    expect(reload(bad1).sessions['lesson:s1-l1']).toBeUndefined();
    const t2 = LESSONS[0]!.tasks[1] as { id: string; options: { id: string }[] };
    // поддельный порядок вариантов отбрасывается, задание покажет исходный порядок
    const bad2 = putSession(emptyProgress(), session('lesson', 's1-l1', q, { order: { [t2.id]: ['x', 'y'] } }));
    expect(reload(bad2).sessions['lesson:s1-l1']?.order[t2.id]).toBeUndefined();
    const good2 = putSession(emptyProgress(), session('lesson', 's1-l1', q, { order: { [t2.id]: [...t2.options.map((o) => o.id)].reverse() } }));
    expect(reload(good2).sessions['lesson:s1-l1']?.order[t2.id]).toEqual([...t2.options.map((o) => o.id)].reverse());
    // тренировка из непройденных уроков — подделка
    const bad3 = putSession(emptyProgress(), session('practice', 'practice', ['s7-l1-t1']));
    expect(reload(bad3).sessions['practice:practice']).toBeUndefined();
  });
});

describe('итоги занятий', () => {
  it('итог урока хранится и не начисляет XP повторно после перезагрузки', () => {
    const p = completeLesson(emptyProgress(), 's1-l1', { firstTry: 4, total: 5, hints: 1 }, '2026-03-01', { wrong: ['s1-l1-t2'], attempt: 'att' }).p;
    const r = reload(p);
    expect(r.results['lesson:s1-l1']).toMatchObject({ xp: 10, firstTry: 4, total: 5, hints: 1, wrong: ['s1-l1-t2'], attempt: 'att' });
    expect(r.xp).toBe(10);
  });

  it('итог незавершённой миссии и финала без записи не создаётся', () => {
    const p = emptyProgress();
    (p.results as Record<string, unknown>)['mission:s8-m'] = { kind: 'mission', id: 's8-m', at: '2026-03-01', xp: 25, firstTry: 3, total: 3, hints: 0, wrong: [], attempt: 'x', installedBefore: 7 };
    p.final = { attempt: 'x', auto: null, teleop: null, ok: true };
    const r = reload(p);
    expect(r.results['mission:s8-m']).toBeUndefined();
    expect(r.final).toBeNull();
  });
});

describe('интервалы повторения', () => {
  it('исправление — завтра, затем 3 и 7 дней, досрочно и дважды в день не продвигается', () => {
    const id = 's1-l1-t2';
    let p = recordMistake(emptyProgress(), id, '2026-05-01');
    p = recordReviewSuccess(p, id, '2026-05-01', false);
    expect(p.review[id]).toMatchObject({ stage: 1, due: '2026-05-02' });
    p = recordReviewSuccess(p, id, '2026-05-01', true); // в тот же день
    expect(p.review[id]).toMatchObject({ stage: 1, due: '2026-05-02' });
    expect(p.reviewOk).toBe(0);
    p = recordReviewSuccess(p, id, '2026-05-02', false); // свободная практика
    expect(p.review[id]!.stage).toBe(1);
    p = recordReviewSuccess(p, id, '2026-05-02', true);
    expect(p.review[id]).toMatchObject({ stage: 2, due: '2026-05-05' });
    p = recordReviewSuccess(p, id, '2026-05-02', true); // двойное нажатие
    expect(p.reviewOk).toBe(1);
    p = recordReviewSuccess(p, id, '2026-05-05', true);
    expect(p.review[id]).toMatchObject({ stage: 3, due: '2026-05-12' });
    p = recordReviewSuccess(p, id, '2026-05-12', true);
    expect(p.review[id]!.done).toBe(true);
    expect(reload(p).reviewOk).toBe(3);
  });

  it('бонус дня на границе полуночи: 23:59 и 00:00 — два разных дня', () => {
    let p = completeReview(emptyProgress(), '2026-02-01', 1).p;
    p = completeReview(p, '2026-02-02', 1).p;
    expect(reload(p).xp).toBe(10);
  });
});

describe('финальный заезд', () => {
  const sc = getScenario('final-auto');
  const progs: [Block[], [number, number, number]][] = [
    [
      [{ kind: 'drive', value: 80 }, { kind: 'turn', value: 90 }, { kind: 'drive', value: 43 }, { kind: 'grab' }],
      [93, 110, 90],
    ],
    [
      [{ kind: 'turn', value: 90 }, { kind: 'drive', value: 70 }, { kind: 'turn', value: -90 }, { kind: 'drive', value: 53 }, { kind: 'grab' }],
      [120, 83, 0],
    ],
  ];
  it.each(progs)('AUTO передаёт фактическое состояние в TELEOP', (prog, [x, y, th]) => {
    const r = runProgram(sc, prog);
    expect(r.verdict.ok).toBe(true);
    const c = carryOf(r.world);
    expect([c.x, c.y, c.th]).toEqual([x, y, th]);
    expect(c.holding).toBe('e1');
    expect(c.claw).toBe('closed');
    const t = scenarioFrom(getScenario('final-teleop'), c);
    expect(t.start).toMatchObject({ x, y, th, holding: 'e1', claw: 'closed' });
    const part = autoPart(r.frames);
    expect(part.events.map((e) => e.type)).toContain('grab');
    expect(part.samples[0]).toMatchObject({ x: 50, y: 30 });
    expect(part.samples[part.samples.length - 1]).toMatchObject({ x, y, hold: 1 });
  });

  it('TELEOP из альтернативного конца AUTO доставляет элемент на полку без скачка координат', () => {
    const r = runProgram(sc, progs[1]![0]);
    const t = scenarioFrom(getScenario('final-teleop'), carryOf(r.world));
    const inputs: DriveInput[] = [
      { f: 0, s: 0, r: 0, t: 1.4, lift: 25 },
      { f: 0, s: 0, r: 0.75, t: 1 },
      { f: 0, s: -0.5, r: 0, t: 1.3 },
      { f: 0.5, s: 0, r: 0, t: 1.8 },
      { f: 0, s: 0, r: 0, t: 0.3, claw: 'open' },
    ];
    const out = recordInputs(t, inputs);
    expect(out.verdict.ok).toBe(true);
    expect(out.part.samples[0]).toMatchObject({ x: 120, y: 83, th: 0, hold: 1 });
    expect(out.part.events.map((e) => e.type)).toEqual(['start', 'lift', 'release', 'end']);
    for (let i = 1; i < out.part.samples.length; i++) {
      const a = out.part.samples[i - 1]!;
      const b = out.part.samples[i]!;
      expect(Math.hypot(b.x - a.x, b.y - a.y)).toBeLessThan(10);
    }
  });

  it('пустой захват и отпускание мимо полки дают неуспех', () => {
    const empty = runProgram(sc, [{ kind: 'drive', value: 30 }, { kind: 'grab' }]);
    expect(empty.verdict.ok).toBe(false);
    expect(autoPart(empty.frames).events.map((e) => e.type)).toContain('emptyGrab');
    const t = scenarioFrom(getScenario('final-teleop'), carryOf(runProgram(sc, progs[0]![0]).world));
    const out = recordInputs(t, [{ f: 0, s: 0, r: 0, t: 0.3, claw: 'open' }]);
    expect(out.verdict.ok).toBe(false);
  });

  it('прореживание сохраняет первый, последний кадр и кадры событий', () => {
    const samples = Array.from({ length: 3000 }, (_, i) => ({ t: i / 10, x: i, y: 0, th: 0, lift: 0, claw: 0 as const, hold: 0 as const, ex: 0, ey: 0, ez: 0 }));
    const part: RunPart = { samples, events: [{ t: 0, type: 'start', i: 0 }, { t: 123.7, type: 'grab', i: 1237 }, { t: 299.9, type: 'end', i: 2999 }] };
    const th = thin(part, 600);
    expect(th.samples.length).toBeLessThanOrEqual(600);
    expect(th.samples[0]!.x).toBe(0);
    expect(th.samples[th.samples.length - 1]!.x).toBe(2999);
    expect(th.samples[th.events[1]!.i]!.x).toBe(1237);
  });

  it('запись финала принимается только для пройденной миссии и одной попытки', () => {
    let p = doneUpTo('s8-m');
    const r = runProgram(sc, progs[0]![0]);
    const run = { attempt: 'a7', auto: autoPart(r.frames), teleop: recordInputs(getScenario('final-teleop'), [{ f: 1, s: 0, r: 0, t: 1.4, lift: 25 }, { f: 0, s: -1, r: 0, t: 0.6 }, { f: 0, s: 0, r: 0, t: 0.2, claw: 'open' }]).part, ok: true };
    p = completeMission(p, 's8-m', '2026-03-01', 0, { attempt: 'a7', run }).p;
    const back = reload(p);
    expect(back.final?.attempt).toBe('a7');
    expect(back.final?.teleop?.samples.length).toBeGreaterThan(2);
    expect(back.results['mission:s8-m']?.attempt).toBe('a7');
  });
});

describe('задача дня', () => {
  it('выбор стабилен в течение даты, просроченная ошибка — первая, выполняется один раз', () => {
    let p = doneUpTo('s2-l1');
    const a = dailyTask(p, '2026-04-01');
    expect(a).toBe(dailyTask(p, '2026-04-01'));
    p = recordMistake(p, 's1-l2-t2', '2026-03-30');
    p = { ...p, daily: null };
    expect(dailyTask(p, '2026-04-01')).toBe('s1-l2-t2');
    p = withDaily(p, '2026-04-01');
    const xp0 = p.xp;
    p = completeReview(p, '2026-04-01', 1, { kind: 'daily' }).p;
    expect(p.daily?.done).toBe(true);
    p = completeReview(p, '2026-04-01', 1, { kind: 'daily' }).p;
    expect(p.xp).toBe(xp0 + 5);
    expect(reload(p).daily).toMatchObject({ date: '2026-04-01', done: true });
    expect(dailyTask(emptyProgress(), '2026-04-01')).toBeNull();
  });
});

describe('испытания', () => {
  it('ссылки v1 читаются, автор и гость строят одно поле', () => {
    for (const bench of ['gear', 'mecanum', 'auto'] as const) {
      const path = encodeChallenge(bench, 37);
      const spec = decodeChallenge(path.split('/').slice(1))!;
      expect(spec.seed).toBe(37);
    }
    expect(decodeChallenge(['1', 'mecanum', 'm-course', '7'])).toEqual({ bench: 'mecanum', id: 'm-course', seed: 7 });
    expect(JSON.stringify(mecanumLayout(7))).toBe(JSON.stringify(mecanumLayout(7)));
    expect(autoLayout(3)).toEqual(autoLayout(3));
    expect(decodeChallenge(['1', 'auto', 'a-fetch', '100'])).toBeNull();
  });

  it('личный рекорд хранится по конфигурации, лучший — меньший', () => {
    let p = emptyProgress();
    p = { ...p, best: { 'mecanum:7': 12.4, 'evil:1': 1, 'auto:999': 2 } };
    const r = reload(p);
    expect(r.best).toEqual({ 'mecanum:7': 12.4 });
  });
});

describe('числительные', () => {
  it.each([
    [1, 'день'],
    [2, 'дня'],
    [5, 'дней'],
    [11, 'дней'],
    [21, 'день'],
    [22, 'дня'],
    [112, 'дней'],
  ])('%i → %s', (n, w) => {
    expect(plural(n, 'ru', { ru: ['день', 'дня', 'дней'], kk: 'күн', en: ['day', 'days'] })).toBe(w);
  });
});
