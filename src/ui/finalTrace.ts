/** Траектории финального заезда для повтора и открытки. Хранятся только в sessionStorage этой вкладки. */
export interface TracePoint {
  x: number;
  y: number;
  th: number;
}
export interface FinalTrace {
  auto: TracePoint[];
  teleop: TracePoint[];
}
const KEY = 'haikustudy:final-trace';

function read(): FinalTrace {
  try {
    const raw = sessionStorage.getItem(KEY);
    if (!raw) return { auto: [], teleop: [] };
    const v = JSON.parse(raw) as Partial<FinalTrace>;
    const ok = (a: unknown): TracePoint[] =>
      Array.isArray(a) ? a.filter((q): q is TracePoint => !!q && typeof q === 'object' && [q.x, q.y, q.th].every((n) => typeof n === 'number' && Number.isFinite(n))).slice(0, 4000) : [];
    return { auto: ok(v.auto), teleop: ok(v.teleop) };
  } catch {
    return { auto: [], teleop: [] };
  }
}

export function saveTrace(part: keyof FinalTrace, pts: TracePoint[]) {
  const cur = read();
  cur[part] = pts.slice(0, 4000).map((q) => ({ x: Math.round(q.x * 10) / 10, y: Math.round(q.y * 10) / 10, th: Math.round(q.th) }));
  try {
    sessionStorage.setItem(KEY, JSON.stringify(cur));
  } catch {
    /* хранилище недоступно: повтор покажет эталон */
  }
}

export const loadTrace = read;
