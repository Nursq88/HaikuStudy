/* «Мой робот»: собранный робот в сборе и по узлам, выбор узла, демонстрация и переход к уроку или стенду. */
import { useEffect, useState } from 'react';
import { SECTIONS } from '../../content/course';
import { NODES } from '../../content/nodes';
import { Robot } from '../../art/Robot';
import { Stamp } from '../../art/Stamp';
import { installedCount, draftSection, isUnlocked } from '../../engine/unlock';
import { useT } from '../../i18n';
import { useStore } from '../store';
import { go, href } from '../router';
import { PartPict } from '../common';

export const reducedMotion = () => typeof window !== 'undefined' && !!window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;

/** Анимация подъёма и захвата для демонстраций 5, 6 и 8. */
function useDemoMotion(demo: number | undefined) {
  const [phase, setPhase] = useState(0);
  useEffect(() => {
    if (!demo || ![5, 6, 8].includes(demo) || reducedMotion()) {
      setPhase(0);
      return;
    }
    let raf = 0;
    const t0 = performance.now();
    const tick = (now: number) => {
      setPhase(((now - t0) / 2400) % 1);
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [demo]);
  const wave = 0.5 - 0.5 * Math.cos(phase * Math.PI * 2);
  const lift = demo === 6 || demo === 8 ? 0.1 + 0.8 * wave : 0.35;
  const claw: 'open' | 'closed' = (demo === 5 || demo === 8) && (reducedMotion() ? true : phase > 0.5) ? 'closed' : 'open';
  return { lift, claw };
}

export default function MyRobot({ node }: { node?: string }) {
  const { p } = useStore();
  const { t, tx } = useT();
  const inst = installedCount(p);
  const draft = draftSection(p);
  const [explode, setExplode] = useState(false);
  const initial = Number(node) >= 1 && Number(node) <= 8 ? Number(node) : undefined;
  const [sel, setSel] = useState<number | undefined>(initial);
  const [demo, setDemo] = useState<number | undefined>(undefined);
  const motion = useDemoMotion(demo);
  const pick = (n: number) => {
    setSel(n === sel ? undefined : n);
    setDemo(undefined);
  };
  const info = sel ? NODES[sel - 1] : undefined;
  const sec = sel ? SECTIONS[sel - 1] : undefined;
  const built = sel ? sel <= inst : false;
  const linkTarget = info ? (info.link.kind === 'bench' ? `workshop/${info.link.id}` : isUnlocked(p, info.link.id) ? `lesson/${info.link.id}` : null) : null;

  return (
    <div className="wrap wide myrobot">
      <div className="page-title">
        <h1>{t('myRobot')}</h1>
        <p className="lead">{t('nodesBuilt', { a: inst, b: 8 })}</p>
      </div>
      <div className="seg" role="group" aria-label={t('robotView')}>
        <button className={!explode ? 'on' : ''} aria-pressed={!explode} onClick={() => setExplode(false)}>
          {t('viewAssembled')}
        </button>
        <button className={explode ? 'on' : ''} aria-pressed={explode} onClick={() => setExplode(true)}>
          {t('viewExploded')}
        </button>
      </div>
      <div className="myrobot-grid">
        <figure className={'sheet robot-stage' + (explode ? ' exploded' : '')}>
          <Robot
            installed={inst}
            draft={draft}
            ghost
            explode={explode}
            focus={sel}
            demo={demo}
            lift={motion.lift}
            claw={motion.claw}
            onPick={pick}
            table={!explode}
            className="robot"
            title={t('robotAlt', { n: inst })}
          />
          <figcaption className="stage-cap">{explode ? t('explodedCap') : t('assembledCap')}</figcaption>
        </figure>
        <div className="node-panel">
          {info && sec ? (
            <div className="panel node-card" aria-live="polite">
              <div className="node-head">
                <span className="node-pict" aria-hidden="true">
                  <PartPict n={sec.n} />
                </span>
                <div>
                  <div className="kicker">{t('section', { n: sec.n })}</div>
                  <h2>{tx(sec.part)}</h2>
                  <div className="en-term" lang="en">
                    {info.en}
                  </div>
                </div>
                {built && (
                  <span className="node-stamp" aria-hidden="true">
                    <Stamp n={sec.n} size={44} />
                  </span>
                )}
              </div>
              <p>{tx(info.fn)}</p>
              {built ? (
                <>
                  <div className="row-btns">
                    <button className="btn small" aria-pressed={demo === sel} onClick={() => setDemo(demo === sel ? undefined : sel)}>
                      {demo === sel ? t('demoStop') : t('demoShow')}
                    </button>
                    {linkTarget && (
                      <a className="btn small ghost" href={href(linkTarget)}>
                        {info.link.kind === 'bench' ? t('toBench') : t('toLesson')}
                      </a>
                    )}
                  </div>
                  {demo === sel && <p className="note">{tx(info.demo)}</p>}
                </>
              ) : (
                <p className="why">
                  {t('nodeFuture', { m: tx(sec.mission.title) })}
                  {linkTarget && (
                    <>
                      {' '}
                      <a href={href(linkTarget)}>{info.link.kind === 'bench' ? t('toBench') : t('toLesson')}</a>
                    </>
                  )}
                </p>
              )}
            </div>
          ) : (
            <p className="note node-hint">{t('pickNode')}</p>
          )}
          <ol className="node-list" aria-label={t('nodeList')}>
            {SECTIONS.map((s) => {
              const done = s.n <= inst;
              return (
                <li key={s.id}>
                  <button className={'node-item' + (sel === s.n ? ' on' : '') + (done ? ' done' : '')} aria-pressed={sel === s.n} onClick={() => pick(s.n)}>
                    <span className="tnum">{s.n}</span>
                    <span className="nm">{tx(s.part)}</span>
                    <span className="st">{done ? t('nodeBuilt') : draft === s.n ? t('nodeDraft') : t('nodeLocked')}</span>
                  </button>
                </li>
              );
            })}
          </ol>
          <p className="note">
            <a href={href('')} onClick={(e) => (e.preventDefault(), go(''))}>
              {t('toRoute')}
            </a>
          </p>
        </div>
      </div>
    </div>
  );
}
