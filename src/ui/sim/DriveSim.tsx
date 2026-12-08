import { useCallback, useEffect, useRef, useState, type PointerEvent as RPE } from 'react';
import { DT, closeClaw, initWorld, judge, openClaw, stepLift, stepMotion, LIFT_MAX, type Scenario, type Verdict, type World } from '../../engine/sim';
import { useT } from '../../i18n';
import { FieldView } from './FieldView';
import { Recorder, type RunPart } from '../../engine/run';
import { verdictText } from './AutoSim';

interface Cmd {
  f: number;
  s: number;
  r: number;
}

/** Ручное управление Mecanum. Цикл с фиксированным шагом не зависит от частоты кадров. */
export function DriveSim({
  sc,
  onVerdict,
  locked,
  autoJudge = true,
  showWheels = true,
  onWorld,
  startLabel,
  explain,
}: {
  /** Показать расшифровку текущего движения (стенд Mecanum). */
  explain?: boolean;
  sc: Scenario;
  /** part — запись попытки с начала (или с последнего сброса) до этого момента. */
  onVerdict?: (v: Verdict, w: World, part: RunPart) => void;
  /** Подпись о стартовой позиции (например, «Тренировочный старт»). */
  startLabel?: string;
  locked?: boolean;
  autoJudge?: boolean;
  showWheels?: boolean;
  onWorld?: (w: World) => void;
}) {
  const { t, num } = useT();
  const world = useRef<World>(initWorld(sc));
  const rec = useRef<Recorder>(new Recorder(world.current));
  const joy = useRef<Cmd>({ f: 0, s: 0, r: 0 });
  const keys = useRef<Record<string, boolean>>({});
  const liftTarget = useRef(world.current.lift);
  const [, force] = useState(0);
  const [verdict, setVerdict] = useState<Verdict | null>(null);
  const lastCode = useRef('');
  const raf = useRef(0);
  const acc = useRef(0);
  const last = useRef(0);
  const knobL = useRef<HTMLDivElement>(null);
  const knobR = useRef<HTMLDivElement>(null);
  // Колбэки держим в ref, чтобы цикл анимации не перезапускался при каждом рендере родителя.
  const cbVerdict = useRef(onVerdict);
  const cbWorld = useRef(onWorld);
  cbVerdict.current = onVerdict;
  cbWorld.current = onWorld;

  const report = useCallback(
    (w: World, final = false) => {
      const v = judge(sc, w);
      const show = v.ok || !!w.fail || final;
      const code = show ? v.code : '';
      if (code !== lastCode.current) {
        lastCode.current = code;
        setVerdict(show ? v : null);
        if (show) rec.current.sample(w, true);
        cbVerdict.current?.(v, w, v.ok ? rec.current.finish(w) : rec.current.part);
      }
    },
    [sc],
  );

  const reset = useCallback(() => {
    world.current = initWorld(sc);
    rec.current = new Recorder(world.current);
    liftTarget.current = world.current.lift;
    joy.current = { f: 0, s: 0, r: 0 };
    lastCode.current = '';
    setVerdict(null);
    cbVerdict.current?.({ ok: false, code: 'notReached' }, world.current, rec.current.part);
    force((x) => x + 1);
  }, [sc]);

  useEffect(() => {
    const loop = (now: number) => {
      const dt = Math.min(0.1, (now - (last.current || now)) / 1000);
      last.current = now;
      if (!document.hidden && !locked) {
        acc.current += dt;
        const k = keys.current;
        const kf = (k.ArrowUp || k.KeyW ? 1 : 0) - (k.ArrowDown || k.KeyS ? 1 : 0);
        const ks = (k.ArrowRight || k.KeyD ? 1 : 0) - (k.ArrowLeft || k.KeyA ? 1 : 0);
        const kr = (k.KeyE ? 1 : 0) - (k.KeyQ ? 1 : 0);
        const cmd = { f: clamp(joy.current.f + kf), s: clamp(joy.current.s + ks), r: clamp(joy.current.r + kr) };
        const w = world.current;
        let moved = false;
        while (acc.current >= DT) {
          acc.current -= DT;
          if (w.fail) break;
          if (cmd.f || cmd.s || cmd.r || Math.abs(w.lift - liftTarget.current) > 1e-6) {
            stepMotion(sc, w, cmd.f, cmd.s, cmd.r);
            stepLift(w, liftTarget.current);
            moved = true;
          } else w.wheels = { fl: 0, fr: 0, bl: 0, br: 0 };
        }
        if (moved) {
          rec.current.sample(w);
          force((x) => (x + 1) % 1e6);
          cbWorld.current?.(w);
          if (autoJudge || w.fail) report(w);
        }
      }
      raf.current = requestAnimationFrame(loop);
    };
    raf.current = requestAnimationFrame(loop);
    const down = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement)?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || (e.target as HTMLElement)?.isContentEditable) return;
      if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'KeyW', 'KeyA', 'KeyS', 'KeyD', 'KeyQ', 'KeyE'].includes(e.code)) {
        keys.current[e.code] = true;
        e.preventDefault();
      }
    };
    const up = (e: KeyboardEvent) => {
      keys.current[e.code] = false;
    };
    const blur = () => {
      keys.current = {};
      joy.current = { f: 0, s: 0, r: 0 };
    };
    window.addEventListener('keydown', down);
    window.addEventListener('keyup', up);
    window.addEventListener('blur', blur);
    document.addEventListener('visibilitychange', blur);
    return () => {
      cancelAnimationFrame(raf.current);
      window.removeEventListener('keydown', down);
      window.removeEventListener('keyup', up);
      window.removeEventListener('blur', blur);
      document.removeEventListener('visibilitychange', blur);
    };
  }, [sc, locked, autoJudge, report]);

  const stickHandlers = (kind: 'move' | 'turn') => {
    const knob = kind === 'move' ? knobL : knobR;
    const set = (e: RPE<HTMLDivElement>) => {
      const r = e.currentTarget.getBoundingClientRect();
      const cx = r.left + r.width / 2;
      const cy = r.top + r.height / 2;
      const R = kind === 'move' ? r.width / 2 - 20 : r.width / 2 - 24;
      let dx = (e.clientX - cx) / R;
      let dy = kind === 'move' ? (e.clientY - cy) / R : 0;
      const m = Math.hypot(dx, dy);
      if (m > 1) {
        dx /= m;
        dy /= m;
      }
      if (kind === 'move') joy.current = { ...joy.current, f: -dy, s: dx };
      else joy.current = { ...joy.current, r: dx };
      if (knob.current) knob.current.style.transform = `translate(calc(-50% + ${dx * R}px), calc(-50% + ${dy * R}px))`;
    };
    const release = () => {
      if (kind === 'move') joy.current = { ...joy.current, f: 0, s: 0 };
      else joy.current = { ...joy.current, r: 0 };
      if (knob.current) knob.current.style.transform = 'translate(-50%, -50%)';
    };
    return {
      onPointerDown: (e: RPE<HTMLDivElement>) => {
        if (locked) return;
        e.currentTarget.setPointerCapture(e.pointerId);
        set(e);
      },
      onPointerMove: (e: RPE<HTMLDivElement>) => {
        if (e.currentTarget.hasPointerCapture(e.pointerId)) set(e);
      },
      onPointerUp: release,
      onPointerCancel: release,
      onLostPointerCapture: release,
    };
  };

  const w = world.current;
  const toggleClaw = () => {
    if (w.claw === 'open') {
      closeClaw(sc, w);
      rec.current.event(w, w.holding ? 'grab' : 'emptyGrab');
    } else {
      openClaw(sc, w);
      rec.current.event(w, 'release');
    }
    force((x) => x + 1);
    report(w, true);
  };
  const liftBy = (d: number) => {
    liftTarget.current = Math.max(0, Math.min(LIFT_MAX, liftTarget.current + d));
    rec.current.event(w, 'lift');
    force((x) => x + 1);
  };
  return (
    <div>
      {startLabel && <p className="note start-label">{startLabel}</p>}
      <FieldView sc={sc} pose={w} els={w.elements} trail={w.trail} wheels={showWheels ? w.wheels : undefined} label={t('pose', { x: num(w.x), y: num(w.y), th: num(((w.th % 360) + 360) % 360) })} />
      <p className={'sim-status ' + (verdict ? (verdict.ok ? 'ok' : 'bad') : '')} role="status" aria-live="polite">
        {verdict ? verdictText(verdict, t, num) : t('pose', { x: num(w.x), y: num(w.y), th: num(((w.th % 360) + 360) % 360) })}
      </p>
      {showWheels && (
        <div className="wheelbars" aria-label={t('wheelCmd')}>
          {(['fl', 'fr', 'bl', 'br'] as const).map((k) => {
            const v = w.wheels[k];
            return (
              <div key={k}>
                <span className="tnum">{k.toUpperCase()}</span>
                <div className="bar">
                  <i style={{ background: v >= 0 ? 'var(--teal)' : 'var(--red)', top: v >= 0 ? `${50 - v * 48}%` : '50%', bottom: v >= 0 ? '50%' : `${50 + v * 48}%` }} />
                </div>
                <span className="tnum">{num(v, 2)}</span>
              </div>
            );
          })}
        </div>
      )}
      {explain && <p className="note motion-now tnum">{motionText(w.wheels, t)}</p>}
      <div className="joys">
        <div className="joy" {...stickHandlers('move')} role="application" aria-label={t('driveStick') + '. ' + t('keysHint')} tabIndex={0}>
          <div className="knob" ref={knobL} />
          <span className="lbl">{t('driveStick')}</span>
        </div>
        <div style={{ display: 'grid', gap: 8, justifyItems: 'center' }}>
          {sc.tools && (
            <>
              <button className="btn small" onClick={toggleClaw} disabled={locked}>
                {w.claw === 'open' ? t('clawToggleClose') : t('clawToggleOpen')}
              </button>
              <div style={{ display: 'flex', gap: 6 }}>
                <button className="btn quiet" onClick={() => liftBy(5)} disabled={locked} aria-label={t('liftUp')}>
                  ▲ 5
                </button>
                <button className="btn quiet" onClick={() => liftBy(-5)} disabled={locked} aria-label={t('liftDown')}>
                  ▼ 5
                </button>
              </div>
              <span className="note tnum">{t('liftReading', { h: num(w.lift, 0) })}</span>
            </>
          )}
          <button className="btn quiet small" onClick={reset}>
            {t('resetSim')}
          </button>
        </div>
        <div className="joy h" {...stickHandlers('turn')} role="application" aria-label={t('turnStick')} tabIndex={0}>
          <div className="knob" ref={knobR} />
          <span className="lbl">{t('turnStick')}</span>
        </div>
      </div>
      <p className="note" style={{ marginTop: 30 }}>
        {t('keysHint')} {t('mecanumModel')}
      </p>
    </div>
  );
}

const clamp = (v: number) => Math.max(-1, Math.min(1, v));

/** Расшифровка движения по командам колёс: f, s, r восстанавливаются из FL, FR, BL, BR. */
export function motionText(wh: { fl: number; fr: number; bl: number; br: number }, t: (k: 'motionNow' | 'mStop' | 'mFwd' | 'mBack' | 'mRight' | 'mLeft' | 'mCw' | 'mCcw', v?: Record<string, string>) => string) {
  const f = (wh.fl + wh.fr + wh.bl + wh.br) / 4;
  const s = (wh.fl - wh.fr - wh.bl + wh.br) / 4;
  const r = (wh.fl - wh.fr + wh.bl - wh.br) / 4;
  const parts: string[] = [];
  const e = 0.05;
  if (f > e) parts.push(t('mFwd'));
  if (f < -e) parts.push(t('mBack'));
  if (s > e) parts.push(t('mRight'));
  if (s < -e) parts.push(t('mLeft'));
  if (r > e) parts.push(t('mCw'));
  if (r < -e) parts.push(t('mCcw'));
  return t('motionNow', { m: parts.length ? parts.join(' + ') : t('mStop') });
}
