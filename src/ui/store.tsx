import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import type { Progress } from '../engine/progress';
import { load, save } from '../engine/storage';
import { localDate } from '../engine/dates';

export interface UpdateOpts {
  /** Частое мелкое изменение (ползунок, черновик): запись в хранилище откладывается и сбрасывается при уходе со страницы. */
  soft?: boolean;
}

interface Store {
  p: Progress;
  update: (fn: (p: Progress) => Progress, opts?: UpdateOpts) => void;
  replace: (p: Progress) => void;
  storageOk: boolean;
  corrupt: boolean;
  today: () => string;
}

const Ctx = createContext<Store | null>(null);

export function StoreProvider({ children }: { children: ReactNode }) {
  // Ленивая инициализация: localStorage читается и разбирается один раз.
  const [initial] = useState(load);
  const [p, setP] = useState<Progress>(initial.p);
  const [storageOk, setOk] = useState(initial.ok);
  const latest = useRef(p);
  const pending = useRef<ReturnType<typeof setTimeout> | null>(null);
  const flush = useCallback(() => {
    if (pending.current) {
      clearTimeout(pending.current);
      pending.current = null;
    }
    if (!save(latest.current)) setOk(false);
  }, []);
  const update = useCallback(
    (fn: (p: Progress) => Progress, opts?: UpdateOpts) => {
      const prev = latest.current;
      const next = fn(prev);
      if (next === prev) return;
      latest.current = next;
      setP(next);
      if (opts?.soft) {
        if (pending.current) clearTimeout(pending.current);
        pending.current = setTimeout(flush, 400);
      } else flush(); // существенное действие сохраняется сразу
    },
    [flush],
  );
  const replace = useCallback((next: Progress) => update(() => next), [update]);
  useEffect(() => {
    const onHide = () => {
      if (pending.current) flush();
    };
    const onVis = () => document.visibilityState === 'hidden' && onHide();
    window.addEventListener('pagehide', onHide);
    document.addEventListener('visibilitychange', onVis);
    return () => {
      window.removeEventListener('pagehide', onHide);
      document.removeEventListener('visibilitychange', onVis);
    };
  }, [flush]);
  useEffect(() => {
    document.documentElement.lang = p.lang;
  }, [p.lang]);
  const value = useMemo<Store>(() => ({ p, update, replace, storageOk, corrupt: initial.corrupt, today: () => localDate() }), [p, update, replace, storageOk, initial.corrupt]);
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export function useStore() {
  const s = useContext(Ctx);
  if (!s) throw new Error('StoreProvider missing');
  return s;
}
