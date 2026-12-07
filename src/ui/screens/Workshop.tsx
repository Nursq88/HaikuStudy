import { useEffect, useMemo, useRef, useState } from 'react';
import { useT } from '../../i18n';
import { href, go } from '../router';
import { GearsFig } from '../../figures/mech';
import { gearPair } from '../../engine/models';
import { GEAR_TEETH, encodeChallenge, gearGoal, type Bench } from '../../engine/challenge';
import { markBench } from '../../engine/progress';
import { useStore } from '../store';
import { ShareDialog } from '../Share';
import { DriveSim } from '../sim/DriveSim';
import { AutoSim } from '../sim/AutoSim';
import { SCENARIOS } from '../../content/scenarios';
import type { Block } from '../../content/types';
import type { Scenario } from '../../engine/sim';
import { C } from '../../art/palette';
import { Gear, MecanumTop } from '../../art/parts';

export default function Workshop({ bench }: { bench?: string }) {
  if (bench === 'gear') return <GearBench />;
  if (bench === 'mecanum') return <MecanumBench />;
  if (bench === 'auto') return <AutoBench />;
  return <WorkshopList />;
}

function WorkshopList() {
  const { t } = useT();
  const { p } = useStore();
  const cards = [
    ['gear', t('benchGear'), t('benchGearLead')],
    ['mecanum', t('benchMecanum'), t('benchMecanumLead')],
    ['auto', t('benchAuto'), t('benchAutoLead')],
  ] as const;
  return (
    <div className="wrap">
      <div className="page-title">
        <h1>{t('workshopTitle')}</h1>
        <p className="lead">{t('workshopLead')}</p>
      </div>
      <div className="benches">
        {cards.map(([id, title, lead]) => (
          <a key={id} className="bench-card" href={href('workshop/' + id)}>
            <svg viewBox="0 0 120 78" aria-hidden="true">
              {id === 'gear' && (
                <g>
                  <Gear cx={38} cy={40} teeth={10} module={4} />
                  <Gear cx={38 + 20 + 34} cy={40} teeth={17} module={4} fill={C.steelLight} phase={Math.PI - Math.PI / 17} />
                </g>
              )}
              {id === 'mecanum' && (
                <g>
                  <rect x={40} y={8} width={40} height={62} rx={4} fill={C.steelLight} stroke={C.ink} />
                  <MecanumTop cx={30} cy={22} w={16} h={26} lean={1} />
                  <MecanumTop cx={90} cy={22} w={16} h={26} lean={-1} />
                  <MecanumTop cx={30} cy={56} w={16} h={26} lean={-1} />
                  <MecanumTop cx={90} cy={56} w={16} h={26} lean={1} />
                </g>
              )}
              {id === 'auto' && (
                <g>
                  <rect x={4} y={4} width={112} height={70} fill={C.paper2} stroke={C.ink} />
                  <path d="M20 64 L20 30 L80 30" fill="none" stroke={C.red} strokeDasharray="4 3" strokeWidth={2} />
                  <rect x={12} y={54} width={16} height={16} fill={C.steelLight} stroke={C.ink} />
                  <rect x={82} y={18} width={26} height={24} fill="none" stroke={C.red} strokeDasharray="3 2" />
                  <rect x={88} y={25} width={9} height={9} fill={C.gold} stroke={C.ink} />
                </g>
              )}
            </svg>
            <div>
              <h2>{title}</h2>
              <p>{lead}</p>
              {p.benches[id] && <p style={{ color: 'var(--teal)', fontWeight: 600 }}>✓ {t('goalReached')}</p>}
            </div>
          </a>
        ))}
      </div>
      <p className="note" style={{ marginTop: 16 }}>
        <a href={href('glossary')}>{t('nav.glossary')}</a>
      </p>
    </div>
  );
}

function BenchHead({ title, onShare }: { title: string; onShare?: () => void }) {
  const { t } = useT();
  return (
    <div className="page-title" style={{ display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}>
      <a className="iconbtn" href={href('workshop')} aria-label={t('back')}>
        <svg viewBox="0 0 24 24" width="20" height="20" className="navicon">
          <path d="M15 5l-7 7 7 7" />
        </svg>
      </a>
      <h1 style={{ flex: '1 1 10ch' }}>{title}</h1>
      {onShare && (
        <button className="btn quiet" onClick={onShare}>
          {t('challengeFriend')}
        </button>
      )}
    </div>
  );
}

/* ---------------- Стенд передач ---------------- */

export function GearPlayground({ z1, z2, rpm, setZ1, setZ2, setRpm, lockZ1, lockRpm }: { z1: number; z2: number; rpm: number; setZ1?: (n: number) => void; setZ2: (n: number) => void; setRpm?: (n: number) => void; lockZ1?: boolean; lockRpm?: boolean }) {
  const { t, num } = useT();
  const [playing, setPlaying] = useState(false);
  const [slow, setSlow] = useState(10);
  const [theta, setTheta] = useState(0);
  const raf = useRef(0);
  const last = useRef(0);
  const g = gearPair(z1, z2, rpm);
  useEffect(() => {
    if (!playing) return;
    const tick = (now: number) => {
      const dt = Math.min(0.1, (now - (last.current || now)) / 1000);
      last.current = now;
      if (!document.hidden) setTheta((th) => th + ((rpm * 2 * Math.PI) / 60 / slow) * dt);
      raf.current = requestAnimationFrame(tick);
    };
    last.current = 0;
    raf.current = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf.current);
  }, [playing, rpm, slow]);
  const revA = theta / (2 * Math.PI);
  const revB = (theta * z1) / z2 / (2 * Math.PI);
  return (
    <div className="bench-layout">
      <div>
        <div className="fig" style={{ margin: '0 0 8px' }}>
          <svg viewBox="0 0 400 260" role="img" aria-label={`${t('driver')} ${z1}, ${t('driven')} ${z2}, ${num(rpm)} → ${num(g.outAbs, 1)}`}>
            <GearsFig p={{ k: 'gears', arrows: true }} vals={{ z1, z2, rpm }} t={theta} />
          </svg>
        </div>
        <div className="toolbar">
          <button className="btn small" onClick={() => setPlaying(!playing)}>
            {playing ? t('pause') : t('play')}
          </button>
          <button className="btn quiet" onClick={() => setTheta((th) => th + (2 * Math.PI) / z1)}>
            {t('stepOnce')}
          </button>
          <button className="btn quiet" onClick={() => setTheta(0)}>
            {t('reset')}
          </button>
          <span className="tabs" style={{ margin: 0 }}>
            {[1, 10, 30].map((k) => (
              <button key={k} aria-pressed={slow === k} onClick={() => setSlow(k)}>
                {k === 1 ? '×1' : t('slow', { k })}
              </button>
            ))}
          </span>
        </div>
        {slow > 1 && <p className="note">{t('slowNote', { k: slow })}</p>}
        <p className="note tnum" aria-live="off">
          {t('revCount', { a: num(revA, 2), b: num(revB, 2) })}
        </p>
      </div>
      <div>
        <div className="tune">
          <fieldset style={{ border: 0, padding: 0, margin: 0 }} disabled={lockZ1}>
            <legend style={{ fontWeight: 600 }}>
              {t('driver')}: <b className="tnum">{z1}</b>
            </legend>
            {!lockZ1 && (
              <div className="chips" style={{ marginTop: 6 }}>
                {GEAR_TEETH.map((n) => (
                  <button key={n} className="chip" aria-pressed={z1 === n} onClick={() => setZ1?.(n)}>
                    {n}
                  </button>
                ))}
              </div>
            )}
          </fieldset>
          <fieldset style={{ border: 0, padding: 0, margin: 0 }}>
            <legend style={{ fontWeight: 600 }}>
              {t('driven')}: <b className="tnum">{z2}</b>
            </legend>
            <div className="chips" style={{ marginTop: 6 }}>
              {GEAR_TEETH.map((n) => (
                <button key={n} className="chip" aria-pressed={z2 === n} onClick={() => setZ2(n)}>
                  {n}
                </button>
              ))}
            </div>
          </fieldset>
          {!lockRpm && (
            <label>
              <span className="row">
                <span>{t('inputRpm')}</span>
                <output>{num(rpm)}</output>
              </span>
              <input type="range" min={30} max={600} step={10} value={rpm} onChange={(e) => setRpm?.(Number(e.target.value))} />
            </label>
          )}
          <div className="readout" aria-live="polite">
            <div>
              <span>{t('inputRpm')}</span>
              <b>{num(rpm)}</b>
            </div>
            <div>
              <span>{t('outputRpm')}</span>
              <b>{num(g.outAbs, 1)} об/мин</b>
            </div>
            <div>
              <span>{t('ratio')}</span>
              <b>{num(g.ratio, 2)}</b>
            </div>
            <div>
              <span>{t('torqueIdeal')}</span>
              <b>×{num(g.torque, 2)}</b>
            </div>
            <div>
              <span>{t('direction')}</span>
              <b>{t('opposite')}</b>
            </div>
          </div>
          <p className="note">{t('gearLoss')}</p>
        </div>
      </div>
    </div>
  );
}

function GearBench() {
  const { t } = useT();
  const { update, today } = useStore();
  const [mode, setMode] = useState<'free' | 'goal'>('free');
  const [z1, setZ1] = useState(12);
  const [z2, setZ2] = useState(36);
  const [rpm, setRpm] = useState(300);
  const [share, setShare] = useState(false);
  const [goalIdx] = useState(() => Math.floor(Math.random() * 100));
  const goal = gearGoal(goalIdx);
  const ok = mode === 'goal' && z1 === goal.z1 && rpm === goal.rpm && Math.abs((rpm * z1) / z2 - goal.target) < 0.5;
  useEffect(() => {
    if (ok) update((p) => markBench(p, 'gear', today()));
  }, [ok, update, today]);
  const enterGoal = () => {
    setMode('goal');
    setZ1(goal.z1);
    setRpm(goal.rpm);
    setZ2(goal.z1);
  };
  return (
    <div className="wrap wide">
      <BenchHead title={t('benchGear')} onShare={() => setShare(true)} />
      <div className="tabs" role="group">
        <button aria-pressed={mode === 'free'} onClick={() => setMode('free')}>
          {t('freeMode')}
        </button>
        <button aria-pressed={mode === 'goal'} onClick={enterGoal}>
          {t('goalMode')}
        </button>
      </div>
      {mode === 'goal' && (
        <p className={'sim-status ' + (ok ? 'ok' : '')} role="status">
          {t('gearGoal', { rpm: goal.target, dir: t('opposite'), in: goal.rpm, z1: goal.z1 })} {ok ? `— ${t('goalReached')}` : ''}
        </p>
      )}
      <GearPlayground z1={z1} z2={z2} rpm={rpm} setZ1={setZ1} setZ2={setZ2} setRpm={setRpm} lockZ1={mode === 'goal'} lockRpm={mode === 'goal'} />
      {share && <ShareDialog path={encodeChallenge('gear', goalIdx)} goalText={t('ch.gear')} onClose={() => setShare(false)} />}
    </div>
  );
}

/* ---------------- Стенд Mecanum ---------------- */

function MecanumBench() {
  const { t } = useT();
  const { update, today } = useStore();
  const [mode, setMode] = useState<'free' | 'goal'>('free');
  const [share, setShare] = useState(false);
  const [seed] = useState(() => Math.floor(Math.random() * 100));
  const free: Scenario = useMemo(() => ({ ...SCENARIOS['bench-mecanum']!, id: 'bench-free', walls: [] }), []);
  const sc = mode === 'free' ? free : SCENARIOS['bench-mecanum']!;
  return (
    <div className="wrap wide">
      <BenchHead title={t('benchMecanum')} onShare={() => setShare(true)} />
      <div className="tabs" role="group">
        <button aria-pressed={mode === 'free'} onClick={() => setMode('free')}>
          {t('freeMode')}
        </button>
        <button aria-pressed={mode === 'goal'} onClick={() => setMode('goal')}>
          {t('goalMode')}
        </button>
      </div>
      <p className="note">{mode === 'goal' ? t('mecanumGoal') : t('mecanumWhy')}</p>
      <div className="bench-layout">
        <DriveSim
          key={mode}
          sc={sc}
          onVerdict={(v) => {
            if (v.ok && mode === 'goal') update((p) => markBench(p, 'mecanum', today()));
          }}
        />
        <div>
          <h2>{t('wheelCmd')}</h2>
          <p className="mono" style={{ fontSize: '0.92rem', marginTop: 6, lineHeight: 1.7 }}>
            FL = f + s + r<br />
            FR = f − s − r<br />
            BL = f − s + r<br />
            BR = f + s − r<br />÷ max(1, |FL|, |FR|, |BL|, |BR|)
          </p>
          <p className="note">f — {t('driveStick').toLowerCase()} ↑, s — →, r — ↻</p>
          <p style={{ marginTop: 10 }}>{t('mecanumWhy')}</p>
        </div>
      </div>
      {share && <ShareDialog path={encodeChallenge('mecanum', seed)} goalText={t('ch.mecanum')} onClose={() => setShare(false)} />}
    </div>
  );
}

/* ---------------- Стенд автономии ---------------- */

function AutoBench() {
  const { t } = useT();
  const { update, today } = useStore();
  const [blocks, setBlocks] = useState<Block[]>([]);
  const [share, setShare] = useState(false);
  const [seed] = useState(() => Math.floor(Math.random() * 100));
  return (
    <div className="wrap wide">
      <BenchHead title={t('benchAuto')} onShare={() => setShare(true)} />
      <p className="note">{t('ch.auto')}</p>
      <AutoSim
        sc={SCENARIOS['bench-auto']!}
        palette={['drive', 'turn', 'driveUntil', 'stop', 'grab', 'lift', 'release', 'wait']}
        maxBlocks={12}
        blocks={blocks}
        setBlocks={setBlocks}
        onRun={(r) => {
          if (r.verdict.ok) update((p) => markBench(p, 'auto', today()));
        }}
      />
      {share && <ShareDialog path={encodeChallenge('auto', seed)} goalText={t('ch.auto')} onClose={() => setShare(false)} />}
      <p style={{ marginTop: 16 }}>
        <button className="linklike" onClick={() => go('lesson/s8-l2')}>
          {t('challengeRelated')}
        </button>
      </p>
    </div>
  );
}

export type { Bench };
