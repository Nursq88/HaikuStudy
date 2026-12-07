import { createContext, useContext } from 'react';
import type { L, Lang, UnitId } from '../content/types';
import { UI, type UiKey } from './ui';

export const LangCtx = createContext<Lang>('ru');
export const useLang = () => useContext(LangCtx);

export function fmt(s: string, vars?: Record<string, string | number>) {
  if (!vars) return s;
  return s.replace(/\{(\w+)\}/g, (_, k: string) => (vars[k] !== undefined ? String(vars[k]) : `{${k}}`));
}

export function useT() {
  const lang = useLang();
  const t = (key: UiKey, vars?: Record<string, string | number>) => fmt(UI[key][lang], vars);
  const tx = (l: L | undefined, vars?: Record<string, string | number>) => (l ? fmt(l[lang], vars) : '');
  const num = (n: number, digits = 0) => formatNum(n, lang, digits);
  return { t, tx, lang, num, unit: (u: UnitId) => unitLabel(u, lang) };
}

export function formatNum(n: number, lang: Lang, digits = 0) {
  const r = Number(n.toFixed(digits));
  return new Intl.NumberFormat(lang === 'en' ? 'en-US' : lang === 'kk' ? 'kk-KZ' : 'ru-RU', { maximumFractionDigits: digits, minimumFractionDigits: 0 }).format(Object.is(r, -0) ? 0 : r);
}

const UNITS: Record<UnitId, L> = {
  rpm: { ru: 'об/мин', kk: 'айн/мин', en: 'rpm' },
  mm: { ru: 'мм', kk: 'мм', en: 'mm' },
  cm: { ru: 'см', kk: 'см', en: 'cm' },
  deg: { ru: '°', kk: '°', en: '°' },
  x: { ru: '×', kk: '×', en: '×' },
  nm: { ru: 'Н·м', kk: 'Н·м', en: 'N·m' },
  n: { ru: 'Н', kk: 'Н', en: 'N' },
  ticks: { ru: 'имп.', kk: 'имп.', en: 'counts' },
  s: { ru: 'с', kk: 'с', en: 's' },
  teeth: { ru: 'зуб.', kk: 'тіс', en: 'T' },
  pcs: { ru: 'шт.', kk: 'дана', en: 'pcs' },
  v: { ru: 'В', kk: 'В', en: 'V' },
  kg: { ru: 'кг', kk: 'кг', en: 'kg' },
  g: { ru: 'g', kk: 'g', en: 'g' },
  m: { ru: 'м', kk: 'м', en: 'm' },
  none: { ru: '', kk: '', en: '' },
};

export function unitLabel(u: UnitId, lang: Lang) {
  return UNITS[u][lang];
}
