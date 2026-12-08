import { useCallback, useEffect, useId, useRef, type ReactNode } from 'react';
import type { Fig, Lang } from '../content/types';
import { LANGS } from '../content/types';
import { FIGURES } from '../figures';
import type { Vals } from '../engine/models';
import { useT } from '../i18n';
import { UI } from '../i18n/ui';

export function TaskFigure({
  spec,
  vals,
  marks,
  state,
  placed,
  t,
  children,
  label,
  grid = true,
}: {
  spec: Fig;
  vals?: Vals;
  marks?: string[];
  state?: 'idle' | 'ok' | 'bad';
  placed?: Record<string, string>;
  t?: number;
  children?: ReactNode;
  label?: string;
  grid?: boolean;
}) {
  const Comp = FIGURES[spec.k];
  return (
    <div className="fig">
      {grid && <div className="grid" aria-hidden="true" />}
      <svg viewBox="0 0 400 260" role="img" aria-label={label}>
        {Comp ? <Comp p={spec} vals={vals} marks={marks} state={state} placed={placed} t={t} /> : null}
        {children}
      </svg>
    </div>
  );
}

/** Маленький рисунок (для вариантов ответа и словаря). */
export function MiniFigure({ spec }: { spec: Fig }) {
  const Comp = FIGURES[spec.k];
  return <svg viewBox="0 0 400 260" aria-hidden="true">{Comp ? <Comp p={spec} /> : null}</svg>;
}

export function Dialog({ title, onClose, children, wide }: { title: string; onClose: () => void; children: ReactNode; wide?: boolean }) {
  const { t } = useT();
  const ref = useRef<HTMLDivElement>(null);
  const id = useId();
  useEffect(() => {
    const prev = document.activeElement as HTMLElement | null;
    ref.current?.focus();
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => {
      window.removeEventListener('keydown', onKey);
      prev?.focus?.();
    };
  }, [onClose]);
  return (
    <div className="dialog-backdrop" onClick={(e) => e.target === e.currentTarget && onClose()}>
      <div className="dialog" role="dialog" aria-modal="true" aria-labelledby={id} tabIndex={-1} ref={ref} style={wide ? { maxWidth: 760 } : undefined}>
        <div className="row">
          <h2 id={id}>{title}</h2>
          <button className="iconbtn" onClick={onClose} aria-label={t('close')}>
            <svg viewBox="0 0 24 24" width="20" height="20" className="navicon">
              <path d="M6 6l12 12M18 6L6 18" />
            </svg>
          </button>
        </div>
        <div style={{ marginTop: 10 }}>{children}</div>
      </div>
    </div>
  );
}

export function LangSelect({ value, onChange }: { value: Lang; onChange: (l: Lang) => void }) {
  const { t } = useT();
  return (
    <label className="langsel">
      <span className="sr-only">{t('language')}</span>
      <span className="lang-code" aria-hidden="true">
        {value === 'kk' ? 'KZ' : value.toUpperCase()}
      </span>
      <select value={value} onChange={(e) => onChange(e.target.value as Lang)} aria-label={t('language')}>
        {LANGS.map((l) => (
          <option key={l} value={l} lang={l}>
            {l === 'ru' ? 'RU · Русский' : l === 'kk' ? 'KZ · Қазақша' : 'EN · English'}
          </option>
        ))}
      </select>
    </label>
  );
}

export function langShort(l: Lang) {
  return UI.langName[l];
}

export function NavIcon({ name }: { name: 'course' | 'workshop' | 'review' | 'profile' | 'glossary' }) {
  return (
    <svg viewBox="0 0 28 28" className="navicon" aria-hidden="true">
      {name === 'course' && (
        <g>
          <circle cx="7" cy="6" r="3" />
          <circle cx="7" cy="22" r="3" />
          <path d="M7 9v10M13 6h11M13 14h8M13 22h11" />
          <circle cx="7" cy="14" r="1.5" />
        </g>
      )}
      {name === 'workshop' && (
        <g>
          <circle cx="14" cy="14" r="5" />
          <path d="M14 3v4M14 21v4M3 14h4M21 14h4M6.2 6.2l2.8 2.8M19 19l2.8 2.8M6.2 21.8L9 19M19 9l2.8-2.8" />
        </g>
      )}
      {name === 'review' && (
        <g>
          <path d="M5 14a9 9 0 1 0 3-6.7" />
          <path d="M5 4v5h5" />
          <path d="M14 9v5l3 2" />
        </g>
      )}
      {name === 'profile' && (
        <g>
          <rect x="5" y="9" width="18" height="12" rx="2" />
          <path d="M9 9V6h10v3M10 15h1M17 15h1" />
          <path d="M14 21v3" />
        </g>
      )}
      {name === 'glossary' && (
        <g>
          <path d="M6 4h13a3 3 0 0 1 3 3v17H9a3 3 0 0 1-3-3z" />
          <path d="M6 21a3 3 0 0 1 3-3h13M11 9h7" />
        </g>
      )}
    </svg>
  );
}

/** Маленькая пиктограмма узла по номеру раздела (для маршрута). */
export function PartPict({ n }: { n: number }) {
  const s = { fill: 'none', stroke: 'currentColor', strokeWidth: 1.6, strokeLinejoin: 'round' as const, strokeLinecap: 'round' as const };
  return (
    <svg viewBox="0 0 64 44" aria-hidden="true">
      <g {...s}>
        {n === 1 && (
          <g>
            <rect x="8" y="8" width="48" height="5" />
            <rect x="8" y="31" width="48" height="5" />
            <rect x="8" y="13" width="5" height="18" />
            <rect x="51" y="13" width="5" height="18" />
          </g>
        )}
        {n === 2 && (
          <g>
            <path d="M6 22h52" strokeWidth="4" />
            <rect x="16" y="12" width="5" height="20" />
            <rect x="42" y="12" width="5" height="20" />
          </g>
        )}
        {n === 3 && (
          <g>
            <circle cx="22" cy="22" r="9" strokeDasharray="3 2" />
            <circle cx="42" cy="22" r="13" strokeDasharray="3 2" />
          </g>
        )}
        {n === 4 && (
          <g>
            <rect x="10" y="6" width="12" height="14" rx="2" />
            <rect x="42" y="6" width="12" height="14" rx="2" />
            <rect x="10" y="25" width="12" height="14" rx="2" />
            <rect x="42" y="25" width="12" height="14" rx="2" />
            <path d="M12 9l8 8M44 17l8-8M12 36l8-8M44 28l8 8" />
          </g>
        )}
        {n === 5 && (
          <g>
            <rect x="8" y="16" width="14" height="12" />
            <path d="M22 18l26-8M22 26l26 8" strokeWidth="3" />
          </g>
        )}
        {n === 6 && (
          <g>
            <rect x="18" y="6" width="8" height="34" />
            <rect x="30" y="2" width="8" height="34" />
            <path d="M40 10h14" strokeWidth="3" />
          </g>
        )}
        {n === 7 && (
          <g>
            <rect x="10" y="8" width="36" height="26" rx="3" />
            <path d="M14 13h6M24 13h6M34 13h6" />
            <circle cx="40" cy="27" r="2" />
            <path d="M46 20h10" />
          </g>
        )}
        {n === 8 && (
          <g>
            <path d="M14 14q4-6 18-6t18 6l5 18q0 5-5 4l-7-6H21l-7 6q-5 1-5-4z" />
            <circle cx="24" cy="21" r="3" />
            <circle cx="40" cy="21" r="3" />
          </g>
        )}
      </g>
    </svg>
  );
}

/** Реальная высота фиксированной нижней панели → CSS-переменная --ab-h (отступ содержимого).
 * Возвращает callback-ref: панель может появиться не на первом рендере. */
export function useBarHeight<T extends HTMLElement>() {
  const ro = useRef<ResizeObserver | null>(null);
  useEffect(() => () => {
    ro.current?.disconnect();
    document.documentElement.style.removeProperty('--ab-h');
  }, []);
  return useCallback((el: T | null) => {
    ro.current?.disconnect();
    if (!el) return;
    const set = () => document.documentElement.style.setProperty('--ab-h', `${Math.ceil(el.getBoundingClientRect().height)}px`);
    set();
    if (typeof ResizeObserver !== 'undefined') {
      ro.current = new ResizeObserver(set);
      ro.current.observe(el);
    }
  }, []);
}
