import { useState } from 'react';
import { useT } from '../../i18n';
import { RELATED, autoLayout, decodeChallenge, gearGoal, mecanumLayout } from '../../engine/challenge';
import { markChallenge } from '../../engine/progress';
import { isUnlocked } from '../../engine/unlock';
import { lessonById } from '../../content/course';
import type { Block } from '../../content/types';
import { useStore } from '../store';
import { go, href } from '../router';
import { Swallow } from '../../art/Swallow';
import { GearPlayground } from './Workshop';
import { DriveSim } from '../sim/DriveSim';
import { AutoSim } from '../sim/AutoSim';

export default function Challenge({ parts }: { parts: string[] }) {
  const { t, tx } = useT();
  const spec = decodeChallenge(parts);
  const [started, setStarted] = useState(false);
  const [result, setResult] = useState<string | null>(null);
  const { p, update, today } = useStore();
  if (!spec) {
    return (
      <div className="wrap" style={{ paddingTop: 24 }}>
        <Swallow pose="think" size={96} />
        <h1 style={{ marginTop: 8 }}>{t('challengeTitle')}</h1>
        <p className="lead">{t('challengeBad')}</p>
        <button className="btn" style={{ marginTop: 16 }} onClick={() => go('')}>
          {t('challengeHome')}
        </button>
      </div>
    );
  }
  const related = lessonById(RELATED[spec.bench]);
  const goalText = t(`ch.${spec.bench}`);
  const win = (r: string) => {
    if (result) return;
    setResult(r);
    update((prev) => markChallenge(prev, today()));
  };
  return (
    <div className="wrap wide">
      <div className="page-title" style={{ display: 'flex', gap: 12, alignItems: 'center' }}>
        <Swallow pose="point" size={72} />
        <div>
          <h1>{t('challengeTitle')}</h1>
          <p className="lead">{t('challengeLead')}</p>
        </div>
      </div>
      <p style={{ fontWeight: 650 }}>{goalText}</p>
      <p className="note">{t('challengeNoProgress')}</p>
      {!started ? (
        <button className="btn big" style={{ marginTop: 16 }} onClick={() => setStarted(true)}>
          {t('challengeStart')}
        </button>
      ) : (
        <div style={{ marginTop: 12 }}>
          {spec.bench === 'gear' && <GearChallenge seed={spec.seed} onWin={win} />}
          {spec.bench === 'mecanum' && <MecanumChallenge seed={spec.seed} onWin={win} />}
          {spec.bench === 'auto' && <AutoChallenge seed={spec.seed} onWin={win} />}
        </div>
      )}
      {result && (
        <div className="panel" role="status">
          <h2>{t('challengeResult', { r: result })}</h2>
          {related && (
            <p style={{ marginTop: 8 }}>
              {t('challengeRelated')}:{' '}
              {isUnlocked(p, related.id) ? <a href={href('lesson/' + related.id)}>{tx(related.title)}</a> : <span>{tx(related.title)}</span>}
            </p>
          )}
          <button className="btn quiet" style={{ marginTop: 10 }} onClick={() => go('')}>
            {t('challengeHome')}
          </button>
        </div>
      )}
    </div>
  );
}

function GearChallenge({ seed, onWin }: { seed: number; onWin: (r: string) => void }) {
  const { t } = useT();
  const g = gearGoal(seed);
  const [z2, setZ2] = useState(g.z1);
  const [tries, setTries] = useState(0);
  const [msg, setMsg] = useState('');
  const check = () => {
    const n = tries + 1;
    setTries(n);
    if (Math.abs((g.rpm * g.z1) / z2 - g.target) < 0.5) {
      setMsg(t('goalReached'));
      onWin(t('res.tries', { n }));
    } else setMsg(t('goalNot'));
  };
  return (
    <div>
      <p className="sim-status">{t('gearGoal', { rpm: g.target, dir: t('opposite'), in: g.rpm, z1: g.z1 })}</p>
      <GearPlayground z1={g.z1} z2={z2} rpm={g.rpm} setZ2={setZ2} lockZ1 lockRpm />
      <div className="toolbar">
        <button className="btn" onClick={check}>
          {t('check')}
        </button>
        <span className="tnum note">{t('res.tries', { n: tries })}</span>
        <span role="status">{msg}</span>
      </div>
    </div>
  );
}

function MecanumChallenge({ seed, onWin }: { seed: number; onWin: (r: string) => void }) {
  const { t, num } = useT();
  const sc = mecanumLayout(seed);
  return (
    <div>
      <p className="note">{t('mecanumGoal')}</p>
      <DriveSim
        sc={sc}
        onVerdict={(v, w) => {
          if (v.ok) onWin(t('res.time', { t: num(w.t, 1) }));
        }}
      />
    </div>
  );
}

function AutoChallenge({ seed, onWin }: { seed: number; onWin: (r: string) => void }) {
  const { t } = useT();
  const sc = autoLayout(seed);
  const [blocks, setBlocks] = useState<Block[]>([]);
  return (
    <AutoSim
      sc={sc}
      palette={['drive', 'turn', 'driveUntil', 'stop', 'grab', 'lift', 'release', 'wait']}
      maxBlocks={12}
      blocks={blocks}
      setBlocks={setBlocks}
      onRun={(r) => {
        if (r.verdict.ok) onWin(t('res.blocks', { n: blocks.length }));
      }}
    />
  );
}
