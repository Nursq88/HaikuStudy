import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import type { Progress } from '../engine/progress';
import { load, save } from '../engine/storage';
import { localDate } from '../engine/dates';

interface Store {
  p: Progress;
  update: (fn: (p: Progress) => Progress) => void;
  replace: (p: Progress) => void;
  storageOk: boolean;
  corrupt: boolean;
  today: () => string;
}

const Ctx = createContext<Store | null>(null);

export function StoreProvider({ children }: { children: ReactNode }) {
  const initial = useRef(load());
  const [p, setP] = useState<Progress>(initial.current.p);
  const [storageOk, setOk] = useState(initial.current.ok);
  const latest = useRef(p);
  const update = useCallback((fn: (p: Progress) => Progress) => {
    const next = fn(latest.current);
    latest.current = next;
    setP(next);
    // Сохраняем сразу после каждого существенного действия.
    if (!save(next)) setOk(false);
  }, []);
  const replace = useCallback((next: Progress) => update(() => next), [update]);
  useEffect(() => {
    document.documentElement.lang = p.lang;
  }, [p.lang]);
  const value = useMemo<Store>(() => ({ p, update, replace, storageOk, corrupt: initial.current.corrupt, today: () => localDate() }), [p, update, replace, storageOk]);
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export function useStore() {
  const s = useContext(Ctx);
  if (!s) throw new Error('StoreProvider missing');
  return s;
}
