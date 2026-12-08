/* «Задача дня»: одно существующее упражнение из открытых тем. Выбор стабилен в течение местной даты,
 * просроченные ошибки идут первыми. Завершение отмечается в progress.daily один раз. */
import { LESSONS } from '../content/course';
import { dueReviews, type Progress } from './progress';

function hash(s: string) {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

/** Кандидаты: задания пройденных уроков без ручного вождения. */
export function dailyPool(p: Progress): string[] {
  return LESSONS.filter((l) => p.lessons[l.id]?.done).flatMap((l) => l.tasks.filter((t) => t.type !== 'drive' && t.type !== 'program').map((t) => t.id));
}

/** Задание дня для даты today или null, если подходящих нет. */
export function dailyTask(p: Progress, today: string): string | null {
  if (p.daily && p.daily.date === today) return p.daily.task;
  const due = dueReviews(p, today, 20).filter((id) => !id.includes('-m-'));
  if (due.length) return due[hash(today) % due.length]!;
  const pool = dailyPool(p);
  if (!pool.length) return null;
  return pool[hash(today + ':daily') % pool.length]!;
}

/** Закрепить выбор на сегодня (до первого показа на главной или старта). */
export function withDaily(p: Progress, today: string): Progress {
  if (p.daily && p.daily.date === today) return p;
  const task = dailyTask(p, today);
  if (!task) return p;
  return { ...p, daily: { date: today, task, done: false } };
}

export function dailyDone(p: Progress, today: string) {
  return !!p.daily && p.daily.date === today && p.daily.done;
}
