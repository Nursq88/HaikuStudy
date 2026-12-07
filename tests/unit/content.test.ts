import { describe, expect, it } from 'vitest';
import { validateCourse, ALL_TYPES } from '../../src/content/validate';
import { LESSONS, MISSIONS, ROUTE, SECTIONS } from '../../src/content/course';
import { check, parseNumber, solutionOf, wrongOf } from '../../src/engine/check';
import { FIGURE_KINDS } from '../../src/figures/kinds';
import { FIGURES } from '../../src/figures/index';
import { completeLesson, completeMission, emptyProgress, XP_LESSON, XP_MISSION } from '../../src/engine/progress';
import { currentItem, installedCount, isUnlocked } from '../../src/engine/unlock';
import { GLOSSARY } from '../../src/content/glossary';

const tasks = [...LESSONS.flatMap((l) => l.tasks), ...MISSIONS.flatMap((m) => m.steps)];

describe('контент', () => {
  it('validateCourse без ошибок', () => {
    const r = validateCourse();
    expect(r.errors).toEqual([]);
    expect(r.stats.lessonTasks).toBeGreaterThanOrEqual(120);
    expect(r.stats.choiceShare).toBeLessThanOrEqual(0.4);
    expect(r.stats.glossary).toBeGreaterThanOrEqual(35);
  });

  it('8 разделов × 3 урока + миссия', () => {
    expect(SECTIONS).toHaveLength(8);
    for (const s of SECTIONS) {
      expect(s.lessons).toHaveLength(3);
      for (const l of s.lessons) expect(l.tasks.length).toBeGreaterThanOrEqual(5);
    }
  });

  it('список рисунков совпадает с реестром', () => {
    expect([...FIGURE_KINDS].sort()).toEqual(Object.keys(FIGURES).sort());
  });

  it('словарь ищется на трёх языках', () => {
    for (const g of GLOSSARY) for (const k of ['ru', 'kk', 'en'] as const) expect(g.term[k].trim().length).toBeGreaterThan(0);
  });
});

describe('проверка ответов', () => {
  it.each(ALL_TYPES)('тип %s: эталон принимается, ошибка отклоняется', (type) => {
    const list = tasks.filter((t) => t.type === type);
    expect(list.length).toBeGreaterThan(0);
    for (const t of list) {
      expect(check(t, solutionOf(t)).ok, t.id).toBe(true);
      const w = wrongOf(t);
      if (w) expect(check(t, w).ok, t.id).toBe(false);
    }
  });

  it('пустой ответ — «неполный», а не ошибка', () => {
    const t = tasks.find((x) => x.type === 'choice')!;
    expect(check(t, { type: 'choice', pick: '' }).incomplete).toBe(true);
  });

  it('числа с запятой, точкой, пробелами и дробью', () => {
    expect(parseNumber('94,25')).toBe(94.25);
    expect(parseNumber('94.25')).toBe(94.25);
    expect(parseNumber('1 000')).toBe(1000);
    expect(parseNumber('1/3')).toBeCloseTo(0.3333, 4);
    expect(parseNumber('−5')).toBe(-5);
    expect(parseNumber('100 об/мин')).toBe(100);
    expect(parseNumber('abc')).toBeNull();
    expect(parseNumber('1/0')).toBeNull();
  });

  it('числовой ответ принимает запятую и точку одинаково', () => {
    for (const t of tasks) {
      if (t.type !== 'numeric') continue;
      const s = String(t.answer);
      expect(check(t, { type: 'numeric', text: s, unit: t.unit }).ok, t.id).toBe(true);
      expect(check(t, { type: 'numeric', text: s.replace('.', ','), unit: t.unit }).ok, t.id).toBe(true);
    }
  });
});

describe('полный маршрут с пустого профиля', () => {
  it('всё открывается по порядку, XP и узлы сходятся', () => {
    let p = emptyProgress();
    let day = '2026-09-01';
    expect(currentItem(p)?.id).toBe('s1-l1');
    for (const item of ROUTE) {
      expect(isUnlocked(p, item.id), item.id).toBe(true);
      const next = ROUTE[ROUTE.indexOf(item) + 1];
      if (next) expect(isUnlocked(p, next.id), next.id).toBe(false);
      p = item.kind === 'lesson' ? completeLesson(p, item.id, { firstTry: 5, total: 5, hints: 0 }, day).p : completeMission(p, item.id, day).p;
      day = item.kind === 'mission' ? day.replace(/\d\d$/, (d) => String(Number(d) + 1).padStart(2, '0')) : day;
    }
    expect(currentItem(p)).toBeNull();
    expect(installedCount(p)).toBe(8);
    expect(p.xp).toBe(LESSONS.length * XP_LESSON + MISSIONS.length * XP_MISSION);
    expect(p.stamps.haiku).toBeDefined();
    expect(p.stamps.builder).toBeDefined();
    expect(p.stamps.streak7).toBeDefined();
  });
});
