import { useState } from 'react';
import { useT } from '../../i18n';
import { RELATED, SCORE_KIND, autoLayout, challengeKey, decodeChallenge, encodeChallenge, gearGoal, mecanumLayout, type Bench, type ChallengeScore } from '../../engine/challenge';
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
import { copyText, shareUrl } from '../Share';

export function useScoreText() {
  const { t, num } = useT();
  return (s: ChallengeScore) => (s.kind === 'tries' ? t('res.tries', { n: s.value }) : s.kind === 'time' ? t('res.time', { t: num(s.value, 1) }) : t('res.blocks', { n: s.value }));
}

/** Испытание по ссылке. Поле строится из той же спецификации (стенд + seed), что у автора. */
export default function Challenge({ parts }: { parts: string[] }) {
  const { t, tx } = useT();
  const spec = decodeChallenge(parts);
  const [started, setStarted] = useState(false);
  const [round, setRound] = useState(0);
  const [result, setResult] = useState<ChallengeScore | null>(null);
  const [prevBest, setPrevBest] = useState<number | undefined>(undefined);
  const [shareMsg, setShareMsg] = useState('');
  const { p, update, today } = useStore();
  const scoreText = useScoreText();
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
  const key = challengeKey(spec.bench, spec.seed);
  const best = p.best[key];
  const related = lessonById(RELATED[spec.bench]);
  const win = (value: number) => {
    if (result) return;
    const s = { kind: SCORE_KIND[spec.bench], value };
    setPrevBest(p.best[key]);
    setResult(s);
    update((prev) => markChallenge(prev, today(), key, value));
  };
  const again = () => {
    setResult(null);
    setShareMsg('');
    setRound((r) => r + 1);
  };
  const shareResult = async () => {
    if (!result) return;
    const url = shareUrl(encodeChallenge(spec.bench, spec.seed));
    const text = t('shareResultText', { r: scoreText(result) });
    if (typeof navigator.share === 'function') {
      try {
        await navigator.share({ title: 'HaikuStudy', text, url });
        return;
      } catch {
        /* отменено — пробуем копирование */
      }
    }
    setShareMsg((await copyText(`${text} ${url}`)) ? t('copied') : t('copyFailed'));
  };
  const record = result && (prevBest === undefined || result.value < prevBest);
  return (
    <div className="wrap wide">
      <div className="page-title" style={{ display: 'flex', gap: 12, alignItems: 'center' }}>
        <Swallow pose="point" size={72} />
        <div>
          <h1>{t('challengeTitle')}</h1>
          <p className="lead">{t('challengeLead')}</p>
        </div>
      </div>
      <p style={{ fontWeight: 650 }}>{t(`ch.${spec.bench}`)}</p>
      <p className="note">
        {t('challengeNoProgress')} {best !== undefined && !result && <b>{t('bestSoFar', { r: scoreText({ kind: SCORE_KIND[spec.bench], value: best }) })}</b>}
      </p>
      {!started ? (
        <button className="btn big" style={{ marginTop: 16 }} onClick={() => setStarted(true)}>
          {t('challengeStart')}
        </button>
      ) : (
        <div style={{ marginTop: 12 }} key={round}>
          <Bench bench={spec.bench} seed={spec.seed} onWin={win} />
        </div>
      )}
      {result && (
        <div className="panel challenge-result" role="status">
          <h2>{t('challengeResult', { r: scoreText(result) })}</h2>
          <p className="note">{record ? t('newBest') : t('bestSoFar', { r: scoreText({ kind: result.kind, value: Math.min(prevBest ?? result.value, result.value) }) })}</p>
          <div className="toolbar">
            <button className="btn small" onClick={again}>
              {t('playAgain')}
            </button>
            <button className="btn quiet" onClick={shareResult}>
              {t('shareResult')}
            </button>
            {shareMsg && <span role="status">{shareMsg}</span>}
          </div>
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

export function Bench({ bench, seed, onWin }: { bench: Bench; seed: number; onWin: (v: number) => void }) {
  if (bench === 'gear') return <GearChallenge seed={seed} onWin={onWin} />;
  if (bench === 'mecanum') return <MecanumChallenge seed={seed} onWin={onWin} />;
  return <AutoChallenge seed={seed} onWin={onWin} />;
}

function GearChallenge({ seed, onWin }: { seed: number; onWin: (v: number) => void }) {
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
      onWin(n);
    } else setMsg(t('goalNot'));
  };
  return (
    <div>
      <p className="sim-status">{t('gearGoalShort', { out: g.target, in: g.rpm, z1: g.z1 })}</p>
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

function MecanumChallenge({ seed, onWin }: { seed: number; onWin: (v: number) => void }) {
  const { t } = useT();
  const sc = mecanumLayout(seed);
  return (
    <div>
      <p className="note">{t('mecanumGoal')}</p>
      <DriveSim
        sc={sc}
        explain
        onVerdict={(v, w) => {
          if (v.ok) onWin(Math.round(w.t * 10) / 10);
        }}
      />
    </div>
  );
}

function AutoChallenge({ seed, onWin }: { seed: number; onWin: (v: number) => void }) {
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
        if (r.verdict.ok) onWin(blocks.length);
      }}
    />
  );
}
