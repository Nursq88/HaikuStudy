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

function storage(): Storage | null {
  try {
    const s = window.localStorage;
    const probe = '__hs_probe__';
    s.setItem(probe, '1');
    s.removeItem(probe);
    return s;
  } catch {
    return null;
  }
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
