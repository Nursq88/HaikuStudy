import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { clearAll, KEY, load, resetStorageProbe, save } from '../../src/engine/storage';
import { completeLesson, emptyProgress } from '../../src/engine/progress';

class MemStorage {
  m = new Map<string, string>();
  getItem(k: string) {
    return this.m.get(k) ?? null;
  }
  setItem(k: string, v: string) {
    this.m.set(k, String(v));
  }
  removeItem(k: string) {
    this.m.delete(k);
  }
}

let mem: MemStorage;
beforeEach(() => {
  mem = new MemStorage();
  resetStorageProbe();
  (globalThis as unknown as { window: unknown }).window = { localStorage: mem };
});
afterEach(() => {
  resetStorageProbe();
  delete (globalThis as unknown as { window?: unknown }).window;
});

describe('хранилище', () => {
  it('пустое хранилище — новый профиль', () => {
    const r = load();
    expect(r.corrupt).toBe(false);
    expect(r.p.xp).toBe(0);
  });

  it('сохранение и загрузка после перезагрузки', () => {
    const p = completeLesson(emptyProgress(), 's1-l1', { firstTry: 5, total: 5, hints: 0 }, '2026-02-02').p;
    expect(save(p)).toBe(true);
    const r = load();
    expect(r.p.lessons['s1-l1']?.done).toBe(true);
    expect(r.p.xp).toBe(10);
  });

  it('повреждённые данные не ломают игру и сохраняются в резервную копию', () => {
    mem.setItem(KEY, '{"format":"haikustudy-progress", обрыв');
    const r = load();
    expect(r.corrupt).toBe(true);
    expect(r.p.xp).toBe(0);
    expect(mem.getItem('haikustudy:corrupt-backup')).toContain('обрыв');
  });

  it('сброс удаляет прогресс', () => {
    save(emptyProgress());
    clearAll();
    expect(mem.getItem(KEY)).toBeNull();
  });

  it('без localStorage игра работает в памяти', () => {
    delete (globalThis as unknown as { window?: unknown }).window;
    resetStorageProbe();
    expect(load().ok).toBe(false);
    expect(save(emptyProgress())).toBe(false);
  });
});
