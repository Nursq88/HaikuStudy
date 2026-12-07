import { ROUTE, SECTIONS, type RouteItem } from '../content/course';
import type { Progress } from './progress';

export function isDone(p: Progress, item: RouteItem) {
  return item.kind === 'lesson' ? !!p.lessons[item.id]?.done : !!p.missions[item.id]?.done;
}

/** Строго по порядку: операция открыта, если все предыдущие пройдены. */
export function isUnlocked(p: Progress, id: string) {
  for (const item of ROUTE) {
    if (item.id === id) return true;
    if (!isDone(p, item)) return false;
  }
  return false;
}

/** Первая непройденная операция (или null, если курс завершён). */
export function currentItem(p: Progress): RouteItem | null {
  return ROUTE.find((it) => !isDone(p, it)) ?? null;
}

/** Сколько узлов закреплено миссиями. */
export function installedCount(p: Progress) {
  let n = 0;
  for (const s of SECTIONS) {
    if (p.missions[s.mission.id]?.done) n++;
    else break;
  }
  return n;
}

/** Раздел, чей узел рисуется черновиком (есть пройденные уроки, но миссия не выполнена). */
export function draftSection(p: Progress): number | undefined {
  const inst = installedCount(p);
  const s = SECTIONS[inst];
  if (!s) return undefined;
  return s.lessons.some((l) => p.lessons[l.id]?.done) ? s.n : undefined;
}

export function lockReason(p: Progress, item: RouteItem): 'lesson' | 'mission' | 'section' | null {
  if (isUnlocked(p, item.id)) return null;
  if (item.kind === 'mission') return 'mission';
  const sIdx = SECTIONS.findIndex((s) => s.id === item.section.id);
  if (item.section.lessons[0]?.id === item.id && sIdx > 0) return 'section';
  return 'lesson';
}
