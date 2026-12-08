import type { Lesson, Mission, Section, Task } from './types';
import { S1 } from './s1';
import { S2 } from './s2';
import { S3 } from './s3';
import { S4 } from './s4';
import { S5 } from './s5';
import { S6 } from './s6';
import { S7 } from './s7';
import { S8 } from './s8';

export const COURSE_VERSION = '1.0.0';
export const SECTIONS: Section[] = [S1, S2, S3, S4, S5, S6, S7, S8];

export const LESSONS: Lesson[] = SECTIONS.flatMap((s) => s.lessons);
export const MISSIONS: Mission[] = SECTIONS.map((s) => s.mission);

const taskIndex = new Map<string, { task: Task; owner: string; section: Section }>();
for (const s of SECTIONS) {
  for (const l of s.lessons) for (const t of l.tasks) taskIndex.set(t.id, { task: t, owner: l.id, section: s });
  for (const t of s.mission.steps) taskIndex.set(t.id, { task: t, owner: s.mission.id, section: s });
}

export const findTask = (id: string) => taskIndex.get(id);
export const lessonById = (id: string) => LESSONS.find((l) => l.id === id);
export const missionById = (id: string) => MISSIONS.find((m) => m.id === id);
export const sectionOf = (id: string) => SECTIONS.find((s) => s.id === id.split('-')[0]);

/** Что известно курсу: ID и структура. По этим данным sanitize() проверяет сохранения и импорт. */
export const KNOWN = {
  lessons: new Set(LESSONS.map((l) => l.id)),
  missions: new Set(MISSIONS.map((m) => m.id)),
  tasks: new Set(taskIndex.keys()),
  lessonTasks: new Map(LESSONS.map((l) => [l.id, l.tasks.map((t) => t.id)])),
  missionSteps: new Map(MISSIONS.map((m) => [m.id, m.steps.map((t) => t.id)])),
  missionLessons: new Map(SECTIONS.map((s) => [s.mission.id, s.lessons.map((l) => l.id)])),
  taskType: new Map([...taskIndex].map(([id, e]) => [id, e.task.type as string])),
  taskOpts: new Map(
    [...taskIndex].flatMap(([id, { task }]): [string, string[]][] =>
      task.type === 'choice' || task.type === 'diagnose' ? [[id, task.options.map((o) => o.id)]] : task.type === 'match' ? [[id, task.right.map((r) => r.id)]] : task.type === 'order' ? [[id, task.items.map((i) => i.id)]] : [],
    ),
  ),
};

/** Операции маршрута по порядку: урок, урок, урок, миссия, ... */
export type RouteItem = { kind: 'lesson'; id: string; section: Section; lesson: Lesson; n: number } | { kind: 'mission'; id: string; section: Section; mission: Mission; n: number };

export const ROUTE: RouteItem[] = (() => {
  const out: RouteItem[] = [];
  let n = 1;
  for (const s of SECTIONS) {
    for (const l of s.lessons) out.push({ kind: 'lesson', id: l.id, section: s, lesson: l, n: n++ });
    out.push({ kind: 'mission', id: s.mission.id, section: s, mission: s.mission, n: n++ });
  }
  return out;
})();
