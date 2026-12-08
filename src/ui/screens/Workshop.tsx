import { useEffect, useMemo, useRef, useState } from 'react';
import { useT } from '../../i18n';
import { href, go } from '../router';
import { GearsFig } from '../../figures/mech';
import { gearPair } from '../../engine/models';
import { GEAR_TEETH, RELATED, SEEDS, autoLayout, encodeChallenge, gearGoal, mecanumLayout, type Bench } from '../../engine/challenge';
import { markBench } from '../../engine/progress';
import { isUnlocked } from '../../engine/unlock';
import { lessonById } from '../../content/course';
import { LessonIntro } from './LessonIntro';
import { useStore } from '../store';
import { ShareDialog } from '../Share';
import { DriveSim } from '../sim/DriveSim';
import { AutoSim } from '../sim/AutoSim';
import type { Block } from '../../content/types';
import { C } from '../../art/palette';
import { Gear, MecanumTop } from '../../art/parts';

/** Seed испытания берётся из адреса (#/workshop/auto/37): перезагрузка и ссылка друга дают то же поле.
 * Новый seed — только по кнопке «Другое испытание». */
function useSeed(bench: Bench, seedStr?: string): [number, () => void] {
  const valid = !!seedStr && /^\d{1,2}$/.test(seedStr) && Number(seedStr) < SEEDS;
  const [fallback] = useState(() => Math.floor(Math.random() * SEEDS));
  const seed = valid ? Number(seedStr) : fallback;
  useEffect(() => {
    if (!valid) go(`workshop/${bench}/${seed}`, true);
  }, [valid, bench, seed]);
  const another = () => {
    let n = Math.floor(Math.random() * SEEDS);
    if (n === seed) n = (n + 1) % SEEDS;
    go(`workshop/${bench}/${n}`, true);
  };
  return [seed, another];
}

export default function Workshop({ bench, seed }: { bench?: string; seed?: string }) {
  if (bench === 'gear') return <GearBench key={seed} seedStr={seed} />;
  if (bench === 'mecanum') return <MecanumBench key={seed} seedStr={seed} />;
  if (bench === 'auto') return <AutoBench key={seed} seedStr={seed} />;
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

function BenchHead({ title, onShare, onAnother }: { title: string; onShare?: () => void; onAnother?: () => void }) {
  const { t } = useT();
  return (
    <div className="page-title bench-head">
      <a className="iconbtn" href={href('workshop')} aria-label={t('back')}>
        <svg viewBox="0 0 24 24" width="20" height="20" className="navicon">
          <path d="M15 5l-7 7 7 7" />
        </svg>
      </a>
      <h1>{title}</h1>
      {(onAnother || onShare) && (
        <div className="bench-actions">
          {onAnother && (
            <button className="btn quiet small" onClick={onAnother}>
              {t('anotherChallenge')}
            </button>
          )}
          {onShare && (
            <button className="btn quiet small" onClick={onShare}>
              {t('challengeFriend')}
            </button>
          )}
        </div>
      )}
    </div>
  );
}

/** Цель тренажёра на входе. */
function GoalCard({ text, ok }: { text: string; ok?: boolean }) {
  const { t } = useT();
  return (
    <div className={'goal-card' + (ok ? ' ok' : '')} role="status">
      <span className="goal-tag">{ok ? t('goalReached') : t('goalMode')}</span>
      <span>{text}</span>
    </div>
  );
}

/* ---------------- Стенд передач ---------------- */

/** Компактный выбор числа зубьев: стрелки и раскрываемый список всех вариантов. */
function GearPicker({ label, value, onChange, disabled }: { label: string; value: number; onChange: (n: number) => void; disabled?: boolean }) {
  const { t } = useT();
  const i = GEAR_TEETH.indexOf(value);
  return (
    <div className="gear-pick">
      <span className="gp-label">{label}</span>
      <div className="stepper">
        <button className="btn quiet small" disabled={disabled || i <= 0} onClick={() => onChange(GEAR_TEETH[i - 1]!)} aria-label={`${label}: −`}>
          ‹
        </button>
        <output className="tnum" aria-live="polite">
          {t('teeth', { n: value })}
        </output>
        <button className="btn quiet small" disabled={disabled || i >= GEAR_TEETH.length - 1} onClick={() => onChange(GEAR_TEETH[i + 1]!)} aria-label={`${label}: +`}>
          ›
        </button>
      </div>
      {!disabled && (
        <details className="gp-all">
          <summary>{t('allOptions')}</summary>
          <div className="chips">
            {GEAR_TEETH.map((n) => (
              <button key={n} className="chip" aria-pressed={value === n} onClick={() => onChange(n)}>
                {n}
              </button>
            ))}
          </div>
        </details>
      )}
    </div>
  );
}

export function GearPlayground({ z1, z2, rpm, setZ1, setZ2, setRpm, lockZ1, lockRpm }: { z1: number; z2: number; rpm: number; setZ1?: (n: number) => void; setZ2: (n: number) => void; setRpm?: (n: number) => void; lockZ1?: boolean; lockRpm?: boolean }) {
  const { t, num, unit } = useT();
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
  const maxRev = Math.max(revA, revB, 0.001);
  return (
    <div className="bench-layout">
      <div>
        <div className="fig" style={{ margin: '0 0 8px' }}>
          <svg viewBox="0 0 400 260" role="img" aria-label={`${t('driver')} ${z1}, ${t('driven')} ${z2}, ${num(rpm)} → ${num(g.outAbs, 1)} ${unit('rpm')}`}>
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
        {/* одинаковое время — разное число оборотов */}
        <div className="rev-compare" aria-label={t('revCount', { a: num(revA, 2), b: num(revB, 2) })}>
          <div>
            <span>{t('driver')}</span>
            <div className="bar">
              <i style={{ width: `${(revA / maxRev) * 100}%` }} />
            </div>
            <b className="tnum">{num(revA, 2)}</b>
          </div>
          <div>
            <span>{t('driven')}</span>
            <div className="bar b">
              <i style={{ width: `${(revB / maxRev) * 100}%` }} />
            </div>
            <b className="tnum">{num(revB, 2)}</b>
          </div>
          <p className="note">{t('revSameTime')}</p>
        </div>
      </div>
      <div>
        <div className="tune">
          <div className="gear-picks">
            <GearPicker label={t('driver')} value={z1} onChange={(n) => setZ1?.(n)} disabled={lockZ1} />
            <span className="gp-arrow" aria-hidden="true">
              →
            </span>
            <GearPicker label={t('driven')} value={z2} onChange={setZ2} />
          </div>
          {!lockRpm && (
            <label>
              <span className="row">
                <span>{t('inputRpm')}</span>
                <output>
                  {num(rpm)} {unit('rpm')}
                </output>
              </span>
              <input type="range" min={30} max={600} step={10} value={rpm} onChange={(e) => setRpm?.(Number(e.target.value))} />
            </label>
          )}
          <div className="readout" aria-live="polite">
            <div>
              <span>{t('inputRpm')}</span>
              <b>
                {num(rpm)} {unit('rpm')}
              </b>
            </div>
            <div>
              <span>{t('outputRpm')}</span>
              <b>
                {num(g.outAbs, 1)} {unit('rpm')}
              </b>
            </div>
            <div>
              <span>{t('ratio')}</span>
              <b>
                {z2} : {z1} = {num(g.ratio, 2)}
              </b>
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

function GearBench({ seedStr }: { seedStr?: string }) {
  const { t } = useT();
  const { update, today } = useStore();
  const [seed, another] = useSeed('gear', seedStr);
  const goal = gearGoal(seed);
  const [mode, setMode] = useState<'free' | 'goal'>('goal');
  const [z1, setZ1] = useState(goal.z1);
  const [z2, setZ2] = useState(goal.z1);
  const [rpm, setRpm] = useState(goal.rpm);
  const [share, setShare] = useState(false);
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
      <BenchHead title={t('benchGear')} onShare={() => setShare(true)} onAnother={another} />
      <div className="tabs" role="group">
        <button aria-pressed={mode === 'goal'} onClick={enterGoal}>
          {t('goalMode')}
        </button>
        <button aria-pressed={mode === 'free'} onClick={() => setMode('free')}>
          {t('freeMode')}
        </button>
      </div>
      {mode === 'goal' && <GoalCard ok={ok} text={t('gearGoalShort', { out: goal.target, in: goal.rpm, z1: goal.z1 })} />}
      <GearPlayground z1={z1} z2={z2} rpm={rpm} setZ1={setZ1} setZ2={setZ2} setRpm={setRpm} lockZ1={mode === 'goal'} lockRpm={mode === 'goal'} />
      {share && <ShareDialog path={encodeChallenge('gear', seed)} goalText={t('ch.gear')} onClose={() => setShare(false)} />}
    </div>
  );
}

/* ---------------- Стенд Mecanum ---------------- */

function MecanumBench({ seedStr }: { seedStr?: string }) {
  const { t } = useT();
  const { update, today } = useStore();
  const [seed, another] = useSeed('mecanum', seedStr);
  const [mode, setMode] = useState<'free' | 'goal'>('goal');
  const [share, setShare] = useState(false);
  const goalSc = useMemo(() => mecanumLayout(seed), [seed]);
  const free = useMemo(() => ({ ...goalSc, id: 'bench-free', walls: [], zone: undefined }), [goalSc]);
  const sc = mode === 'free' ? free : goalSc;
  return (
    <div className="wrap wide">
      <BenchHead title={t('benchMecanum')} onShare={() => setShare(true)} onAnother={another} />
      <div className="tabs" role="group">
        <button aria-pressed={mode === 'goal'} onClick={() => setMode('goal')}>
          {t('goalMode')}
        </button>
        <button aria-pressed={mode === 'free'} onClick={() => setMode('free')}>
          {t('freeMode')}
        </button>
      </div>
      {mode === 'goal' ? <GoalCard text={t('mecanumGoal')} /> : <p className="note">{t('mecanumFree')}</p>}
      <div className="bench-layout">
        <DriveSim
          key={mode + sc.id}
          sc={sc}
          explain
          onVerdict={(v) => {
            if (v.ok && mode === 'goal') update((p) => markBench(p, 'mecanum', today()));
          }}
        />
        <div>
          <details className="why-box">
            <summary>{t('whyMecanum')}</summary>
            <p style={{ marginTop: 8 }}>{t('mecanumWhy')}</p>
            <h2 style={{ marginTop: 12 }}>{t('wheelCmd')}</h2>
            <p className="mono" style={{ fontSize: '0.92rem', marginTop: 6, lineHeight: 1.7 }}>
              FL = f + s + r<br />
              FR = f − s − r<br />
              BL = f − s + r<br />
              BR = f + s − r<br />÷ max(1, |FL|, |FR|, |BL|, |BR|)
            </p>
            <p className="note">{t('fsrLegend')}</p>
          </details>
        </div>
      </div>
      {share && <ShareDialog path={encodeChallenge('mecanum', seed)} goalText={t('ch.mecanum')} onClose={() => setShare(false)} />}
    </div>
  );
}

/* ---------------- Стенд автономии ---------------- */

function AutoBench({ seedStr }: { seedStr?: string }) {
  const { t, tx } = useT();
  const { p, update, today } = useStore();
  const [seed, another] = useSeed('auto', seedStr);
  const sc = useMemo(() => autoLayout(seed), [seed]);
  const [blocks, setBlocks] = useState<Block[]>([]);
  const [share, setShare] = useState(false);
  const [showIntro, setShowIntro] = useState(false);
  const related = lessonById(RELATED.auto);
  const open = related ? isUnlocked(p, related.id) : false;
  return (
    <div className="wrap wide">
      <BenchHead title={t('benchAuto')} onShare={() => setShare(true)} onAnother={another} />
      <GoalCard text={t('ch.auto')} />
      <AutoSim
        sc={sc}
        palette={['drive', 'turn', 'driveUntil', 'stop', 'grab', 'lift', 'release', 'wait']}
        maxBlocks={12}
        blocks={blocks}
        setBlocks={setBlocks}
        onRun={(r) => {
          if (r.verdict.ok) update((prev) => markBench(prev, 'auto', today()));
        }}
      />
      {share && <ShareDialog path={encodeChallenge('auto', seed)} goalText={t('ch.auto')} onClose={() => setShare(false)} />}
      {related && (
        <div className="panel related" style={{ marginTop: 16 }}>
          <p>
            {t('challengeRelated')}: <b>{tx(related.title)}</b>
          </p>
          {open ? (
            <a className="btn small" href={href('lesson/' + related.id)} style={{ marginTop: 8 }}>
              {t('toLesson')}
            </a>
          ) : (
            <>
              <p className="why">{t('relatedLocked')}</p>
              <button className="linklike" onClick={() => setShowIntro(!showIntro)} aria-expanded={showIntro}>
                {t('howItWorks')}
              </button>
              {showIntro && <LessonIntro lessonId={related.id} />}
            </>
          )}
        </div>
      )}
    </div>
  );
}

export type { Bench };
