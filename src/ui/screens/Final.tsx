import { useEffect, useMemo, useRef, useState } from 'react';
import { missionById } from '../../content/course';
import { getScenario } from '../../content/scenarios';
import { runInputs, runProgram } from '../../engine/sim';
import { useT } from '../../i18n';
import { C } from '../../art/palette';
import { SWALLOW } from '../../art/swallowPaths';
import { Robot } from '../../art/Robot';
import { Stamp } from '../../art/Stamp';
import { FieldView } from '../sim/FieldView';
import { loadTrace, type TracePoint } from '../finalTrace';
import { useStore } from '../store';
import { go } from '../router';

function reduced() {
  return typeof window !== 'undefined' && !!window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
}

/** Эталонные траектории из решений задач финальной миссии (если игрок открыл экран в новой вкладке). */
function referenceTrace(): { auto: TracePoint[]; teleop: TracePoint[] } {
  const m = missionById('s8-m');
  let auto: TracePoint[] = [];
  let teleop: TracePoint[] = [];
  for (const task of m?.steps ?? []) {
    if (task.type === 'program' && task.scenario === 'final-auto') {
      auto = runProgram(getScenario('final-auto'), task.solution)
        .frames.filter((_, i) => i % 4 === 0)
        .map((f) => ({ x: f.x, y: f.y, th: f.th }));
    }
    if (task.type === 'drive' && task.scenario === 'final-teleop') {
      teleop = runInputs(getScenario('final-teleop'), task.solution).world.trail;
    }
  }
  return { auto, teleop };
}

export function FinalCelebration({ xp }: { xp: number }) {
  const { t, num } = useT();
  const { p, today } = useStore();
  const robotRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [saved, setSaved] = useState(false);
  const { trace, isRef } = useMemo(() => {
    const own = loadTrace();
    if (own.auto.length > 1 && own.teleop.length > 1) return { trace: own, isRef: false };
    const ref = referenceTrace();
    return { trace: { auto: own.auto.length > 1 ? own.auto : ref.auto, teleop: own.teleop.length > 1 ? own.teleop : ref.teleop }, isRef: true };
  }, []);
  const path = useMemo(() => [...trace.auto, ...trace.teleop], [trace]);
  const [idx, setIdx] = useState(reduced() ? Math.max(0, path.length - 1) : 0);
  const [playing, setPlaying] = useState(!reduced() && path.length > 1);
  useEffect(() => {
    if (!playing) return;
    let raf = 0;
    let last = performance.now();
    let acc = 0;
    const loop = (now: number) => {
      acc += (now - last) / 1000;
      last = now;
      const step = Math.floor(acc * 30);
      if (step > 0) {
        acc -= step / 30;
        setIdx((i) => {
          const n = Math.min(path.length - 1, i + step);
          if (n >= path.length - 1) setPlaying(false);
          return n;
        });
      }
      raf = requestAnimationFrame(loop);
    };
    raf = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(raf);
  }, [playing, path.length]);

  const sc = getScenario('final-auto');
  const cur = path[idx] ?? { x: sc.start.x, y: sc.start.y, th: sc.start.th };
  const inTeleop = idx >= trace.auto.length;
  const delivered = idx >= path.length - 1;
  const els = delivered ? [{ id: 'e1', x: 220, y: 145, z: 20 }] : inTeleop ? [] : idx > trace.auto.length * 0.9 ? [] : sc.elements;
  const pose = { x: cur.x, y: cur.y, th: cur.th, lift: inTeleop ? 25 : 0, claw: (inTeleop && !delivered) || idx > trace.auto.length * 0.9 ? ('closed' as const) : ('open' as const) };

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
    const line = (pts: TracePoint[], color: string, dash: number[]) => {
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
    line(trace.auto, C.teal, []);
    line(trace.teleop, C.red, [14, 10]);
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
  }, [t]);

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
        {isRef && <p className="note">{t('replayRef')}</p>}
        <div className={'mode-banner ' + (inTeleop ? 'teleop' : 'auto')} aria-live="polite">
          {inTeleop ? t('finalTeleop') : t('finalAuto')}
        </div>
        <FieldView sc={sc} pose={pose} els={els} trail={path.slice(0, idx + 1)} ghostTrail={path} label={t('replay')} />
        <div className="toolbar">
          <button
            className="btn small"
            onClick={() => {
              setIdx(0);
              setPlaying(!reduced());
              if (reduced()) setIdx(path.length - 1);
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
          <button className="btn quiet" onClick={() => go('review')}>
            {t('reviewMore')}
          </button>
          <button className="btn big teal" onClick={() => go('')}>
            {t('toRoute')}
          </button>
        </div>
      </div>
    </main>
  );
}
