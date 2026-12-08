import { useEffect, useMemo, useRef, useState } from 'react';
import { missionById } from '../../content/course';
import { getScenario } from '../../content/scenarios';
import { runProgram } from '../../engine/sim';
import { autoPart, recordInputs, replayFrames, type RunEvent, type RunRecord, type RunSample } from '../../engine/run';
import { useT } from '../../i18n';
import { C } from '../../art/palette';
import { SWALLOW } from '../../art/swallowPaths';
import { Robot } from '../../art/Robot';
import { Stamp } from '../../art/Stamp';
import { FieldView } from '../sim/FieldView';
import { useStore } from '../store';
import { go } from '../router';

function reduced() {
  return typeof window !== 'undefined' && !!window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
}

/** Эталонный заезд из решений финальной миссии — только как отдельная демонстрация. */
export function referenceRecord(): RunRecord {
  const m = missionById('s8-m');
  let auto = null;
  let teleop = null;
  for (const task of m?.steps ?? []) {
    if (task.type === 'program' && task.scenario === 'final-auto') auto = autoPart(runProgram(getScenario('final-auto'), task.solution).frames);
    if (task.type === 'drive' && task.scenario === 'final-teleop') teleop = recordInputs(getScenario('final-teleop'), task.solution).part;
  }
  return { attempt: 'reference', auto, teleop, ok: true };
}

type Frame = RunSample & { phase: 'auto' | 'teleop' };

export function FinalCelebration({ xp, run }: { xp: number; run: RunRecord | null }) {
  const { t, num } = useT();
  const { p, today } = useStore();
  const robotRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [saved, setSaved] = useState(false);
  const [demo, setDemo] = useState(false);
  const own = run && run.auto && run.teleop ? run : null;
  const rec = useMemo(() => (demo ? referenceRecord() : own), [demo, own]);
  const frames: Frame[] = useMemo(() => (rec ? replayFrames(rec) : []), [rec]);
  const autoLen = rec?.auto?.samples.length ?? 0;
  const autoEnd = rec?.auto?.samples[autoLen - 1]?.t ?? 0;
  /** Общее время кадра: TELEOP идёт после AUTO. */
  const T = (f: Frame) => (f.phase === 'auto' ? f.t : autoEnd + f.t);
  const total = frames.length ? T(frames[frames.length - 1]!) : 0;
  const [clock, setClock] = useState(reduced() ? Number.MAX_SAFE_INTEGER : 0);
  const [playing, setPlaying] = useState(!reduced() && frames.length > 1);
  useEffect(() => {
    setClock(reduced() ? Number.MAX_SAFE_INTEGER : 0);
    setPlaying(!reduced() && frames.length > 1);
  }, [frames]);
  useEffect(() => {
    if (!playing) return;
    let raf = 0;
    let last = performance.now();
    const loop = (now: number) => {
      const dt = ((now - last) / 1000) * 1.5;
      last = now;
      setClock((c) => {
        const n = c + dt;
        if (n >= total) setPlaying(false);
        return Math.min(n, total);
      });
      raf = requestAnimationFrame(loop);
    };
    raf = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(raf);
  }, [playing, total]);
  let idx = 0;
  for (let i = 0; i < frames.length; i++) if (T(frames[i]!) <= clock) idx = i;
  const sc = getScenario('final-auto');
  const f = frames[idx];
  const inTeleop = f?.phase === 'teleop';
  const pose = f ? { x: f.x, y: f.y, th: f.th, lift: f.lift, claw: f.claw ? ('closed' as const) : ('open' as const) } : { x: sc.start.x, y: sc.start.y, th: sc.start.th, lift: 0, claw: 'open' as const };
  const els = f ? [{ id: sc.elements[0]?.id ?? 'e1', x: f.ex, y: f.ey, z: f.ez }] : sc.elements;
  const events: { ev: RunEvent; phase: 'auto' | 'teleop'; at: number }[] = rec
    ? [
        ...(rec.auto?.events ?? []).map((ev) => ({ ev, phase: 'auto' as const, at: ev.t })),
        ...(rec.teleop?.events ?? []).map((ev) => ({ ev, phase: 'teleop' as const, at: autoEnd + ev.t })),
      ].filter((e) => e.ev.type !== 'start' && e.ev.type !== 'end')
    : [];
  const telePts = (own?.teleop?.samples ?? []).map((q) => ({ x: q.x, y: q.y }));

  const drawPostcard = async () => {
    const cv = canvasRef.current;
    if (!cv) return;
    const W = 1200;
    const H = 800;
    cv.width = W;
    cv.height = H;
    const g = cv.getContext('2d');
    if (!g) return;
    await document.fonts?.ready;
    const CREAM = '#EFE5D5';
    g.fillStyle = C.night;
    g.fillRect(0, 0, W, H);
    g.strokeStyle = C.swallowDark;
    g.lineWidth = 3;
    g.strokeRect(28, 28, W - 56, H - 56);
    g.lineWidth = 1;
    g.strokeRect(40, 40, W - 80, H - 80);
    // ласточка Haiku в углу
    const logo = (x: number, y: number, k: number, tones: string[]) => {
      g.save();
      g.translate(x, y);
      g.scale(k, k);
      [SWALLOW.sil, SWALLOW.mid, SWALLOW.dark].forEach((d, i) => {
        if (!tones[i]) return;
        g.fillStyle = tones[i]!;
        g.fill(new Path2D(d), 'evenodd');
      });
      g.restore();
    };
    logo(990, 62, 1.25, [C.swallow, C.swallowMid, C.swallowDark]);
    // заголовок
    g.fillStyle = CREAM;
    g.font = "800 64px 'Geologica Variable', 'Golos Text', sans-serif";
    g.fillText('HaikuStudy', 80, 132);
    g.font = "500 24px 'Golos Text', sans-serif";
    g.fillStyle = C.swallowMid;
    g.fillText(`${t('postcardSub')} · Haiku Robotics · Almaty`, 82, 172);
    // лист чертежа под роботом
    g.fillStyle = C.paper;
    g.beginPath();
    g.roundRect(60, 200, 600, 454, 14);
    g.fill();
    // робот
    const svg = robotRef.current?.querySelector('svg');
    if (svg) {
      const clone = svg.cloneNode(true) as SVGSVGElement;
      clone.setAttribute('xmlns', 'http://www.w3.org/2000/svg');
      clone.setAttribute('width', '780');
      clone.setAttribute('height', '590');
      const data = new XMLSerializer().serializeToString(clone);
      const img = new Image();
      img.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(data);
      try {
        await img.decode();
        g.drawImage(img, 60, 200, 600, 454);
      } catch {
        /* без робота открытка всё равно сохранится */
      }
    }
    // поле с траекторией
    const fx = 700;
    const fy = 230;
    const k = 1.75;
    const F = sc.field;
    g.fillStyle = C.paper2;
    g.fillRect(fx, fy, F.w * k, F.h * k);
    g.strokeStyle = C.ink;
    g.lineWidth = 2;
    g.strokeRect(fx, fy, F.w * k, F.h * k);
    const z = sc.zone;
    if (z) {
      g.fillStyle = C.paper3;
      g.fillRect(fx + z.x * k, fy + (F.h - z.y - z.h) * k, z.w * k, z.h * k);
      g.strokeStyle = C.red;
      g.strokeRect(fx + z.x * k, fy + (F.h - z.y - z.h) * k, z.w * k, z.h * k);
    }
    const line = (pts: { x: number; y: number }[], color: string, dash: number[]) => {
      if (pts.length < 2) return;
      g.strokeStyle = color;
      g.lineWidth = 5;
      g.lineCap = 'round';
      g.lineJoin = 'round';
      g.setLineDash(dash);
      g.beginPath();
      pts.forEach((q, i) => (i ? g.lineTo(fx + q.x * k, fy + (F.h - q.y) * k) : g.moveTo(fx + q.x * k, fy + (F.h - q.y) * k)));
      g.stroke();
      g.setLineDash([]);
    };
    // открытка — только по собственной записи, без эталона
    line(own ? (own.auto?.samples ?? []) : [], C.teal, []);
    line(telePts, C.red, [14, 10]);
    if (!own) {
      g.font = "500 18px 'Golos Text', sans-serif";
      g.fillStyle = C.ink;
      g.fillText(t('noRunShort'), fx + 12, fy + 28);
    }
    g.font = "600 18px 'Golos Text', sans-serif";
    g.fillStyle = '#8FC5A0';
    g.fillText(t('legendAuto'), fx, fy + F.h * k + 30);
    g.fillStyle = '#E8735A';
    g.fillText(t('legendTeleop'), fx, fy + F.h * k + 56);
    // подпись
    g.fillStyle = CREAM;
    g.font = "800 40px 'Geologica Variable', 'Golos Text', sans-serif";
    g.fillText(t('postcardLine'), 80, 712);
    g.font = "500 22px 'Golos Text', sans-serif";
    g.fillStyle = C.swallowMid;
    g.fillText(`${today()} · ${num(p.xp)} XP`, 82, 745);
    // печать с ласточкой
    g.save();
    g.translate(1060, 690);
    g.rotate(-0.1);
    g.strokeStyle = C.stamp;
    g.lineWidth = 6;
    g.strokeRect(-56, -56, 112, 112);
    g.lineWidth = 2;
    g.strokeRect(-46, -46, 92, 92);
    logo(-24, -42, 0.5, [C.stamp]);
    g.fillStyle = C.stamp;
    g.textAlign = 'center';
    g.font = "700 16px 'Golos Text', sans-serif";
    g.fillText('FTC · 8/8', 0, 36);
    g.restore();
  };

  useEffect(() => {
    void drawPostcard();
    // открытка перерисовывается при смене языка
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [t, own]);

  const savePng = async () => {
    await drawPostcard();
    const cv = canvasRef.current;
    if (!cv) return;
    const a = document.createElement('a');
    a.href = cv.toDataURL('image/png');
    a.download = `haikustudy-postcard-${today()}.png`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setSaved(true);
  };

  return (
    <main className="result final" id="main">
      <div className="head">
        <div className="stamp-hit">
          <Stamp n="H" size={84} label={t('stamp.haiku')} />
        </div>
        <div>
          <h1>{t('finalWin')}</h1>
          {xp > 0 && <div className="xp tnum">{t('xpGain', { n: xp })}</div>}
        </div>
      </div>
      <div ref={robotRef}>
        <Robot installed={8} className="robot snap" title={t('robotAlt', { n: 8 })} />
      </div>
      <section>
        <h2>{t('replay')}</h2>
        {!own && !demo && (
          <div className="panel" role="status">
            <p>{t('noRunRecord')}</p>
            <button className="btn small" style={{ marginTop: 10 }} onClick={() => setDemo(true)}>
              {t('showReference')}
            </button>
          </div>
        )}
        {demo && (
          <p className="note demo-note" role="status">
            {t('replayRef')}{' '}
            {own && (
              <button className="linklike" onClick={() => setDemo(false)}>
                {t('backToMine')}
              </button>
            )}
          </p>
        )}
        {rec && (
          <>
            <div className={'mode-banner ' + (inTeleop ? 'teleop' : 'auto')} aria-live="polite">
              {inTeleop ? t('finalTeleop') : t('finalAuto')}
            </div>
            <FieldView sc={sc} pose={pose} els={els} trail={frames.slice(0, idx + 1)} ghostTrail={frames} label={t('replay')} />
            <div className="toolbar">
              <button
                className="btn small"
                onClick={() => {
                  setClock(reduced() ? total : 0);
                  setPlaying(!reduced());
                }}
              >
                {t('replayPlay')}
              </button>
              <span className="note">
                <span style={{ color: C.teal, fontWeight: 700 }}>━ </span>
                {t('legendAuto')} · <span style={{ color: C.red, fontWeight: 700 }}>┅ </span>
                {t('legendTeleop')}
              </span>
            </div>
            {events.length > 0 && (
              <ol className="events" aria-label={t('runEvents')}>
                {events.map((e, i) => (
                  <li key={i}>
                    <button className={'event' + (clock >= e.at ? ' past' : '')} onClick={() => (setPlaying(false), setClock(e.at))}>
                      <span className="tnum">{e.phase === 'auto' ? 'AUTO' : 'TELEOP'} · {num(e.ev.t, 1)} {t('sec')}</span>
                      <b>{t(`ev.${e.ev.type}` as 'ev.grab')}</b>
                    </button>
                  </li>
                ))}
              </ol>
            )}
          </>
        )}
        {own && !demo && (
          <p className="note">
            <button className="linklike" onClick={() => setDemo(true)}>
              {t('showReference')}
            </button>
          </p>
        )}
      </section>
      <section>
        <h2>{t('postcard')}</h2>
        <canvas ref={canvasRef} className="postcard" width={1200} height={800} aria-label={t('postcard')} role="img" />
        <div className="toolbar">
          <button className="btn small teal" onClick={savePng}>
            {t('savePng')}
          </button>
          {saved && <span role="status">{t('postcardSaved')}</span>}
        </div>
      </section>
      <section>
        <p>{t('finalNext')}</p>
      </section>
      <div className="actionbar">
        <div className="inner three">
          <button className="btn quiet" onClick={() => go('mission/s8-m')}>
            {t('improve')}
          </button>
          {Object.values(p.review).some((r) => !r.done) ? (
            <button className="btn quiet" onClick={() => go('review')}>
              {t('reviewMore')}
            </button>
          ) : (
            <button className="btn quiet" onClick={() => go('robot')}>
              {t('myRobot')}
            </button>
          )}
          <button className="btn big teal" onClick={() => go('')}>
            {t('toRoute')}
          </button>
        </div>
      </div>
    </main>
  );
}
