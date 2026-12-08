import { useEffect, useMemo, useRef, useState } from 'react';
import type { Block, BlockKind } from '../../content/types';
import { DT, runProgram, type AutoResult, type Scenario, type Verdict } from '../../engine/sim';
import { useT } from '../../i18n';
import type { UiKey } from '../../i18n/ui';
import { FieldView } from './FieldView';

export const DEFAULT_VALUE: Partial<Record<BlockKind, number>> = { drive: 50, turn: 90, driveUntil: 10, lift: 20, wait: 1 };
const HAS_VALUE: BlockKind[] = ['drive', 'turn', 'driveUntil', 'lift', 'wait'];

export function blockText(b: Block, t: (k: UiKey, v?: Record<string, string | number>) => string) {
  const name = t(`blk.${b.kind}` as UiKey);
  if (!HAS_VALUE.includes(b.kind)) return name;
  return `${name} · ${t(`blkd.${b.kind}` as UiKey, { v: b.value ?? 0 })}`;
}

export function verdictText(v: Verdict, t: (k: UiKey, v?: Record<string, string | number>) => string, num: (n: number, d?: number) => string) {
  return t(`v.${v.code}` as UiKey, { d: v.detail !== undefined ? num(v.detail, 0) : '' });
}

export function AutoSim({
  sc,
  palette,
  maxBlocks,
  blocks,
  setBlocks,
  onRun,
  locked,
}: {
  sc: Scenario;
  palette: BlockKind[];
  maxBlocks: number;
  blocks: Block[];
  setBlocks: (b: Block[]) => void;
  onRun?: (r: AutoResult) => void;
  locked?: boolean;
}) {
  const { t, num } = useT();
  const [res, setRes] = useState<AutoResult | null>(null);
  const [idx, setIdx] = useState(0);
  const [playing, setPlaying] = useState(false);
  const raf = useRef(0);
  const last = useRef(0);
  const acc = useRef(0);
  const sig = JSON.stringify(blocks);
  // Программа изменилась — прежний прогон недействителен.
  useEffect(() => {
    setRes(null);
    setIdx(0);
    setPlaying(false);
  }, [sig]);
  const frame = res?.frames[Math.min(idx, (res?.frames.length ?? 1) - 1)];
  const done = !!res && idx >= res.frames.length - 1;
  useEffect(() => {
    if (!playing || !res) return;
    const tick = (now: number) => {
      if (document.hidden) {
        last.current = now;
        raf.current = requestAnimationFrame(tick);
        return;
      }
      const dt = Math.min(0.1, (now - (last.current || now)) / 1000);
      last.current = now;
      acc.current += dt;
      const steps = Math.floor(acc.current / DT);
      acc.current -= steps * DT;
      setIdx((i) => {
        const n = Math.min(res.frames.length - 1, i + steps);
        if (n >= res.frames.length - 1) setPlaying(false);
        return n;
      });
      raf.current = requestAnimationFrame(tick);
    };
    last.current = 0;
    raf.current = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf.current);
  }, [playing, res]);
  useEffect(() => {
    if (done && res) onRun?.(res);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [done]);
  const compute = () => {
    const r = runProgram(sc, blocks);
    setRes(r);
    return r;
  };
  const run = () => {
    if (!blocks.length) return;
    const r = res ?? compute();
    if (done) setIdx(0);
    setPlaying(true);
    void r;
  };
  const step = () => {
    if (!blocks.length) return;
    const r = res ?? compute();
    setPlaying(false);
    const next = r.starts.find((s) => s > idx);
    setIdx(next ?? r.frames.length - 1);
  };
  const reset = () => {
    setPlaying(false);
    setIdx(0);
  };
  const add = (k: BlockKind) => {
    if (blocks.length >= maxBlocks) return;
    setBlocks([...blocks, HAS_VALUE.includes(k) ? { kind: k, value: DEFAULT_VALUE[k] } : { kind: k }]);
  };
  const edit = (i: number, v: number) => setBlocks(blocks.map((b, j) => (j === i ? { ...b, value: v } : b)));
  const move = (i: number, d: number) => {
    const j = i + d;
    if (j < 0 || j >= blocks.length) return;
    const n = [...blocks];
    [n[i], n[j]] = [n[j]!, n[i]!];
    setBlocks(n);
  };
  const del = (i: number) => setBlocks(blocks.filter((_, j) => j !== i));
  const pose = frame ?? { x: sc.start.x, y: sc.start.y, th: sc.start.th, lift: sc.start.lift ?? 0, claw: sc.start.claw ?? 'open', els: sc.elements, dist: 0, pc: -1, t: 0 };
  const trail = useMemo(() => (res ? res.frames.slice(0, idx + 1).filter((_, i) => i % 6 === 0).map((f) => ({ x: f.x, y: f.y })) : []), [res, idx]);
  const status = done && res ? res.verdict : null;
  // Шаг, на котором произошёл сбой: последний выполнявшийся блок.
  const failPc = useMemo(() => {
    if (!status || status.ok || !res) return -1;
    for (let i = res.frames.length - 1; i >= 0; i--) if (res.frames[i]!.pc >= 0) return res.frames[i]!.pc;
    return blocks.length - 1;
  }, [status, res, blocks.length]);
  const inputs = useRef<(HTMLInputElement | null)[]>([]);
  const focusFail = () => {
    const el = inputs.current[failPc];
    if (el) {
      el.focus();
      el.select();
    }
  };
  return (
    <div className="bench-layout">
      <div>
        <FieldView sc={sc} pose={pose} els={pose.els} trail={trail} stop={status && !status.ok ? { x: pose.x, y: pose.y } : undefined} label={t('pose', { x: num(pose.x), y: num(pose.y), th: num(((pose.th % 360) + 360) % 360) })} />
        <div className="readout" aria-live="polite" style={{ marginTop: 8 }}>
          <div>
            <span>{t('lblSensor')}</span>
            <b>{num(Math.min(frame?.dist ?? 0, 200), 0)} {t('cm')}</b>
          </div>
          <div>
            <span>{t('lblTime')}</span>
            <b>{num(pose.t, 1)} {t('sec')}</b>
          </div>
          <div>
            <span>{pose.claw === 'open' ? t('clawOpen') : t('clawClosed')}</span>
            <b>{t('liftReading', { h: num(pose.lift, 0) })}</b>
          </div>
        </div>
        <p className={'sim-status ' + (status ? (status.ok ? 'ok' : 'bad') : '')} role="status">
          {status ? verdictText(status, t, num) : frame && frame.pc >= 0 && blocks[frame.pc] ? t('activeCmd', { c: `${frame.pc + 1}. ${blockText(blocks[frame.pc]!, t)}` }) : ''}
        </p>
        {failPc >= 0 && blocks[failPc] && !locked && (
          <p className="fail-step">
            {t('failAt', { n: failPc + 1, c: blockText(blocks[failPc]!, t) })}{' '}
            {HAS_VALUE.includes(blocks[failPc]!.kind) && (
              <button className="linklike" onClick={focusFail}>
                {t('fixStep', { n: failPc + 1 })}
              </button>
            )}
          </p>
        )}
        <div className="toolbar">
          <button className="btn small" onClick={playing ? () => setPlaying(false) : run} disabled={!blocks.length}>
            {playing ? t('pause') : t('run')}
          </button>
          <button className="btn quiet" onClick={step} disabled={!blocks.length}>
            {t('stepCmd')}
          </button>
          <button className="btn quiet" onClick={reset} disabled={!res}>
            {t('resetSim')}
          </button>
        </div>
      </div>
      <div className="blocks">
        <h3>{t('program')} <span className="note">· {t('blocksUsed', { n: blocks.length })} / {maxBlocks}</span></h3>
        {blocks.length === 0 ? (
          <div className="order-empty">{t('emptyProgram')}</div>
        ) : (
          <ol className="prog">
            {blocks.map((b, i) => (
              <li key={i} className={'k-' + b.kind + (frame?.pc === i && !done ? ' active' : '') + (failPc === i ? ' fail' : '')} aria-current={frame?.pc === i && !done ? 'step' : undefined} style={{ borderLeftColor: b.kind === 'grab' || b.kind === 'release' || b.kind === 'lift' ? 'var(--red)' : b.kind === 'stop' || b.kind === 'wait' ? 'var(--ink-3)' : 'var(--teal)' }}>
                <span className="n">{i + 1}</span>
                <span className="body">
                  <b>{t(`blk.${b.kind}` as UiKey)}</b>
                  {HAS_VALUE.includes(b.kind) && (
                    <label>
                      <span className="sr-only">{t('value')}</span>
                      <input ref={(el) => void (inputs.current[i] = el)} type="number" inputMode="decimal" value={b.value ?? 0} step={b.kind === 'wait' ? 0.5 : 1} disabled={locked} onChange={(e) => edit(i, Math.max(-500, Math.min(500, Number(e.target.value) || 0)))} />
                    </label>
                  )}
                  {HAS_VALUE.includes(b.kind) && (
                    <>
                      <span className="unit">{t(`blku.${b.kind}` as UiKey)}</span>
                      <small className="desc">{t(`blkh.${b.kind}` as UiKey)}</small>
                    </>
                  )}
                </span>
                {!locked && (
                  <span className="ctl">
                    <button onClick={() => move(i, -1)} aria-label={t('moveUp')} disabled={i === 0}>
                      ▲
                    </button>
                    <button onClick={() => move(i, 1)} aria-label={t('moveDown')} disabled={i === blocks.length - 1}>
                      ▼
                    </button>
                    <button onClick={() => del(i)} aria-label={t('remove')}>
                      ✕
                    </button>
                  </span>
                )}
              </li>
            ))}
          </ol>
        )}
        <h3 style={{ marginTop: 8 }}>{t('blocks')}</h3>
        <div className="palette">
          {palette.map((k) => (
            <button key={k} className={'blk k-' + k} onClick={() => add(k)} disabled={locked || blocks.length >= maxBlocks}>
              + {t(`blk.${k}` as UiKey)}
            </button>
          ))}
        </div>
        <p className="note" style={{ marginTop: 8 }}>
          {t('maxBlocks', { n: maxBlocks })}. {t('autoSimplified')}
        </p>
      </div>
    </div>
  );
}
