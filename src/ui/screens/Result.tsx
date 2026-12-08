import { useEffect, useState } from 'react';
import { findTask, lessonById, missionById, sectionOf } from '../../content/course';
import { NODES } from '../../content/nodes';
import { SESSION_KINDS, sessionKey, type SessionKind } from '../../engine/progress';
import { currentItem, draftSection, installedCount } from '../../engine/unlock';
import { useT } from '../../i18n';
import { Robot } from '../../art/Robot';
import { Swallow } from '../../art/Swallow';
import { Stamp } from '../../art/Stamp';
import { useStore } from '../store';
import { go, href } from '../router';
import { useBarHeight } from '../common';
import { FinalCelebration } from './Final';
import { resumeSession } from './Home';

function reduced() {
  return typeof window !== 'undefined' && !!window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
}

/** Анимация установки проигрывается один раз на попытку (перезагрузка её не повторяет). */
function seenOnce(key: string) {
  try {
    if (sessionStorage.getItem('hs-anim:' + key)) return true;
    sessionStorage.setItem('hs-anim:' + key, '1');
  } catch {
    /* без sessionStorage просто покажем ещё раз */
  }
  return false;
}

export function Result({ kind, id }: { kind: SessionKind; id: string }) {
  const { p } = useStore();
  const { t, tx } = useT();
  const validKind = SESSION_KINDS.includes(kind);
  const lesson = kind === 'lesson' ? lessonById(id) : undefined;
  const mission = kind === 'mission' ? missionById(id) : undefined;
  const r = validKind ? (p.results[sessionKey(kind, id)] ?? null) : null;
  const done = lesson ? !!p.lessons[id]?.done : mission ? !!p.missions[id]?.done : !!r;
  const inst = installedCount(p);
  const section = sectionOf(id);
  const isMission = kind === 'mission';
  const fly = isMission && !!r && !!section && r.installedBefore < section.n && section.n <= inst;
  // off → start (деталь над роботом) → move (встаёт на место) → off
  const [phase, setPhase] = useState<'off' | 'start' | 'move'>(() => (fly && !reduced() && !seenOnce(r!.attempt) ? 'start' : 'off'));
  useEffect(() => {
    if (phase === 'off') return;
    const h = setTimeout(() => setPhase(phase === 'start' ? 'move' : 'off'), phase === 'start' ? 400 : 1400);
    return () => clearTimeout(h);
  }, [phase]);
  const anim = phase !== 'off';
  const setAnim = (_: boolean) => setPhase('off');
  const next = currentItem(p);
  const barRef = useBarHeight<HTMLDivElement>();

  // Итога нет: адрес набран вручную, занятие не завершено или ссылка из старой версии.
  if (!validKind || !done || (kind !== 'lesson' && kind !== 'mission' && !r)) {
    const s = resumeSession(p);
    const target = s ? `${s.kind}/${s.id}` : next ? `${next.kind}/${next.id}` : '';
    return (
      <main className="result" id="main" tabIndex={-1}>
        <div className="head">
          <Swallow pose="tilt" size={80} />
          <div>
            <h1>{t('noResultTitle')}</h1>
            <p className="lead">{t('noResultText')}</p>
          </div>
        </div>
        <div className="actionbar" ref={barRef}>
          <div className="inner">
            <button className="btn big" onClick={() => go(target, true)}>
              {s || next ? t('toCurrent') : t('toRoute')}
            </button>
          </div>
        </div>
      </main>
    );
  }

  if (mission && id === 's8-m') return <FinalCelebration xp={r?.xp ?? 0} run={p.final} />;

  const startNext = () => {
    if (!next) go('');
    else go(`${next.kind}/${next.id}`);
  };
  const node = section ? NODES[section.n - 1] : undefined;
  const title = kind === 'lesson' ? t('resultTitle') : kind === 'mission' ? t('resultMission') : t('resultReview');
  const training = kind === 'review' || kind === 'practice' || kind === 'daily';
  return (
    <main className="result" id="main" tabIndex={-1}>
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
          <p className="lead">{lesson ? tx(lesson.title) : mission ? tx(mission.title) : kind === 'daily' ? t('dailyTitle') : ''}</p>
        </div>
      </div>
      {isMission && section && (
        <section className="install">
          <div className={'install-stage' + (anim ? ' animating' : '')}>
            <Robot installed={inst} focus={anim ? section.n : undefined} flyIn={phase === 'start' ? section.n : undefined} className="robot" title={t('robotAlt', { n: inst })} />
          </div>
          <p className="install-line">{node ? tx(node.result) : tx(mission?.install)}</p>
          <p className="note tnum">{t('nodesBuilt', { a: inst, b: 8 })}</p>
          {anim && (
            <button className="linklike" onClick={() => setAnim(false)}>
              {t('skipAnim')}
            </button>
          )}
        </section>
      )}
      <section>
        {r ? (
          <>
            {r.xp > 0 ? <div className="xp tnum">{t('xpGain', { n: r.xp })}</div> : <p className="note">{training ? t('xpNoneToday') : t('xpNone')}</p>}
            <p className="tnum">{t('firstTry', { a: r.firstTry, b: r.total })}</p>
            {r.hints > 0 && <p className="note tnum">{t('hintsUsed', { n: r.hints })}</p>}
          </>
        ) : (
          <p className="note">{t('legacyResult')}</p>
        )}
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
          {training && r.wrong.length > 0 && <p className="note">{t('repeatTomorrow')}</p>}
        </section>
      )}
      {kind === 'lesson' && (
        <section>
          <Robot installed={inst} draft={draftSection(p)} className="robot" title={t('robotAlt', { n: inst })} />
          <p className="note">{id === 's1-l1' ? t('draftSaved') : t('draftNote')}</p>
        </section>
      )}
      <div className="actionbar" ref={barRef}>
        <div className="inner">
          {next ? (
            <>
              <a className="btn quiet" href={href(training ? 'review' : '')}>
                {training ? t('nav.review') : t('toRoute')}
              </a>
              <button className="btn big teal" onClick={startNext} autoFocus>
                {`${t('nextGoal')}: ${next.kind === 'lesson' ? tx(next.lesson.title) : tx(next.mission.title)}`}
              </button>
            </>
          ) : (
            <button className="btn big teal" onClick={() => go('')} autoFocus>
              {t('toRoute')}
            </button>
          )}
        </div>
      </div>
    </main>
  );
}
