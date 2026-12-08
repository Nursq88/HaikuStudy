import { useEffect, useState } from 'react';
import { findTask, lessonById, missionById, sectionOf } from '../../content/course';
import type { SessionKind } from '../../engine/progress';
import { currentItem, draftSection, installedCount } from '../../engine/unlock';
import { useT } from '../../i18n';
import { Robot } from '../../art/Robot';
import { Swallow } from '../../art/Swallow';
import { Stamp } from '../../art/Stamp';
import { useStore } from '../store';
import { go } from '../router';
import { FinalCelebration } from './Final';

export interface LastResult {
  kind: SessionKind;
  id: string;
  xp: number;
  wrong: string[];
  stats: { firstTry: number; total: number; hints: number };
  installedBefore: number;
}

let last: LastResult | null = null;
export const setLastResult = (r: LastResult) => {
  last = r;
};

function reduced() {
  return typeof window !== 'undefined' && window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
}

export function Result({ kind, id }: { kind: SessionKind; id: string }) {
  const { p } = useStore();
  const { t, tx } = useT();
  const r = last && last.kind === kind && last.id === id ? last : null;
  const inst = installedCount(p);
  const isMission = kind === 'mission';
  const [anim, setAnim] = useState(isMission && !!r && !reduced());
  useEffect(() => {
    if (!anim) return;
    const h = setTimeout(() => setAnim(false), 1600);
    return () => clearTimeout(h);
  }, [anim]);
  const lesson = kind === 'lesson' ? lessonById(id) : undefined;
  const mission = kind === 'mission' ? missionById(id) : undefined;
  const section = sectionOf(id);
  const next = currentItem(p);
  const startNext = () => {
    if (!next) go('');
    else go(`${next.kind}/${next.id}`);
  };
  if (mission && id === 's8-m') return <FinalCelebration xp={r?.xp ?? 0} />;
  const title = kind === 'lesson' ? t('resultTitle') : kind === 'mission' ? t('resultMission') : t('resultReview');
  return (
    <main className="result" id="main">
      <div className="head">
        {isMission ? (
          <div className="stamp-hit">
            <Stamp n={section?.n} size={84} />
          </div>
        ) : (
          <Swallow pose={kind === 'lesson' ? 'fly' : 'stamp'} size={92} />
        )}
        <div>
          <h1>{title}</h1>
          <p className="lead">{lesson ? tx(lesson.title) : mission ? tx(mission.title) : ''}</p>
        </div>
      </div>
      <section>
        {r && r.xp > 0 ? <div className="xp tnum">{t('xpGain', { n: r.xp })}</div> : <p className="note">{r ? t('xpNone') : ''}</p>}
        {r && kind !== 'review' && kind !== 'practice' && <p className="tnum">{t('firstTry', { a: r.stats.firstTry, b: r.stats.total })}</p>}
      </section>
      {lesson && (
        <section>
          <h2>{t('learned')}</h2>
          <p>{tx(lesson.learn)}</p>
        </section>
      )}
      {r && (
        <section>
          <h2>{t('fixedMistakes')}</h2>
          {r.wrong.length === 0 ? (
            <p>{t('noMistakes')}</p>
          ) : (
            <ul>
              {r.wrong.map((w) => (
                <li key={w}>{tx(findTask(w)?.task.goal)}</li>
              ))}
            </ul>
          )}
        </section>
      )}
      {(kind === 'lesson' || kind === 'mission') && (
        <section>
          <Robot installed={anim ? Math.min(inst, r?.installedBefore ?? inst) : inst} draft={anim ? section?.n : draftSection(p)} className={'robot' + (!anim && isMission ? ' snap' : '')} title={t('robotAlt', { n: inst })} />
          <p className="note">
            {isMission && mission ? t('partInstalled', { part: tx(section?.part) }) + '. ' + tx(mission.install) : id === 's1-l1' ? t('draftSaved') : t('draftNote')}
          </p>
          {anim && (
            <button className="linklike" onClick={() => setAnim(false)}>
              {t('skipAnim')}
            </button>
          )}
        </section>
      )}
      <div className="actionbar">
        <div className="inner">
          <button className="btn quiet" onClick={() => go('')}>
            {t('toRoute')}
          </button>
          <button className="btn big teal" onClick={startNext} autoFocus>
            {next ? `${t('nextGoal')}: ${next.kind === 'lesson' ? tx(next.lesson.title) : tx(next.mission.title)}` : t('toRoute')}
          </button>
        </div>
      </div>
    </main>
  );
}
