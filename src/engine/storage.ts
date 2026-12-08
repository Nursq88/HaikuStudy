import { KNOWN } from '../content/course';
import type { Lang } from '../content/types';
import { emptyProgress, sanitize, type Progress } from './progress';

export const KEY = 'haikustudy:progress';
const CORRUPT_KEY = 'haikustudy:corrupt-backup';

export interface LoadResult {
  p: Progress;
  ok: boolean;
  corrupt: boolean;
}

let cached: Storage | null | undefined;

/** Проверка доступности localStorage выполняется один раз за запуск, а не при каждом сохранении. */
function storage(): Storage | null {
  if (cached !== undefined) return cached;
  try {
    const s = window.localStorage;
    const probe = '__hs_probe__';
    s.setItem(probe, '1');
    s.removeItem(probe);
    cached = s;
  } catch {
    cached = null;
  }
  return cached;
}

/** Для тестов: забыть результат проверки хранилища. */
export function resetStorageProbe() {
  cached = undefined;
}

function guessLang(): Lang {
  const l = (typeof navigator !== 'undefined' ? navigator.language : 'ru').toLowerCase();
  if (l.startsWith('kk')) return 'kk';
  if (l.startsWith('ru')) return 'ru';
  if (l.startsWith('en')) return 'ru'; // язык по умолчанию — русский, как решила команда
  return 'ru';
}

export function load(): LoadResult {
  const s = storage();
  if (!s) return { p: emptyProgress(guessLang()), ok: false, corrupt: false };
  const raw = s.getItem(KEY);
  if (!raw) return { p: emptyProgress(guessLang()), ok: true, corrupt: false };
  try {
    const p = sanitize(JSON.parse(raw), KNOWN);
    if (p) return { p, ok: true, corrupt: false };
  } catch {
    /* ниже — резервная копия */
  }
  try {
    s.setItem(CORRUPT_KEY, raw);
  } catch {
    /* нет места — не страшно */
  }
  return { p: emptyProgress(guessLang()), ok: true, corrupt: true };
}

export function save(p: Progress): boolean {
  const s = storage();
  if (!s) return false;
  try {
    s.setItem(KEY, JSON.stringify(p));
    return true;
  } catch {
    return false;
  }
}

export function clearAll() {
  const s = storage();
  s?.removeItem(KEY);
}

export function parseImport(text: string): Progress | null {
  try {
    return sanitize(JSON.parse(text), KNOWN);
  } catch {
    return null;
  }
}

export interface ImportReport {
  p: Progress;
  /** В файле были записи, которые не прошли проверку и пропущены. */
  dropped: boolean;
}

const count = (o: unknown) => (o && typeof o === 'object' ? Object.values(o as Record<string, { done?: unknown }>).filter((v) => v && typeof v === 'object' && v.done === true).length : 0);

/** Разбор файла импорта с отчётом: какие данные приняты, было ли что-то отброшено. */
export function parseImportReport(text: string): ImportReport | null {
  let raw: unknown;
  try {
    raw = JSON.parse(text);
  } catch {
    return null;
  }
  const p = sanitize(raw, KNOWN);
  if (!p) return null;
  const r = raw as { lessons?: unknown; missions?: unknown };
  const dropped = count(r.lessons) > Object.keys(p.lessons).length || count(r.missions) > Object.keys(p.missions).length;
  return { p, dropped };
}
