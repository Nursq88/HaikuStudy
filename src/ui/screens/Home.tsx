import { useEffect, useRef } from 'react';
import { ROUTE, SECTIONS, type RouteItem } from '../../content/course';
import { currentItem, draftSection, installedCount, isDone, lockReason } from '../../engine/unlock';
import { useT } from '../../i18n';
import { Robot } from '../../art/Robot';
import { Swallow } from '../../art/Swallow';
import { Stamp } from '../../art/Stamp';
import { PartPict } from '../common';
import { useStore } from '../store';
import { go, href } from '../router';

function itemTitle(it: RouteItem, tx: (l: import('../../content/types').L) => string) {
  return it.kind === 'lesson' ? tx(it.lesson.title) : tx(it.mission.title);
}

export function TableScene({ compact }: { compact?: boolean }) {
  const { p } = useStore();
  const { t, tx } = useT();
  const inst = installedCount(p);
  const draft = draftSection(p);
  const built = SECTIONS.slice(0, inst).map((s) => tx(s.part));
  return (
    <figure className="scene" style={{ margin: compact ? undefined : undefined }}>
      <Robot installed={inst} draft={draft} className="robot" title={t('robotAlt', { n: inst })} />
      <div className="swallow-on-table" aria-hidden="true">
        <Swallow pose={inst >= 8 ? 'fly' : draft ? 'point' : 'watch'} size={120} />
      </div>
      <figcaption className="caption">
        {built.length ? t('installedParts', { list: built.join(', ') }) : t('nothingYet')}
        {draft ? <span style={{ display: 'block', color: 'var(--red)' }}>{t('draftNote')}</span> : null}
      </figcaption>
    </figure>
  );
}

export function MainCta() {
  const { p } = useStore();
  const { t, tx } = useT();
  const cur = currentItem(p);
  const fresh = Object.keys(p.lessons).length === 0 && !p.session;
  const s = p.session;
  if (!cur && !s) {
    return (
      <div className="cta-block">
        <button className="btn big teal" onClick={() => go('workshop')}>
          {t('nav.workshop')}
        </button>
      </div>
    );
  }
  let label = '';
  let meta = '';
  let target = '';
  if (s && (s.kind === 'lesson' || s.kind === 'mission')) {
    const it = ROUTE.find((r) => r.id === s.id);
    label = t('ctaResume', { i: Math.min(s.pos + 1, s.queue.length), n: s.queue.length });
    meta = it ? itemTitle(it, tx) : '';
    target = `${s.kind}/${s.id}`;
  } else if (cur) {
    label = fresh ? t('ctaFirst') : cur.kind === 'mission' ? t('ctaMission') : t('ctaLesson');
    meta = cur.kind === 'lesson' ? t('minutes', { n: cur.lesson.minutes }) : `${cur.mission.steps.length} × ${t('op', { n: '' }).trim()}`;
    target = `${cur.kind}/${cur.id}`;
  }
  return (
    <div className="cta-block">
      <button className="btn big" onClick={() => go(target)} data-testid="main-cta">
        <span>{label}</span>
        {meta && <span className="meta">· {meta}</span>}
      </button>
      {!fresh && cur && !s && <p className="sub">{itemTitle(cur, tx)}</p>}
    </div>
  );
}

export function Home() {
  const { p } = useStore();
  const { t, tx } = useT();
  const cur = currentItem(p);
  const fresh = Object.keys(p.lessons).length === 0;
  const curRef = useRef<HTMLLIElement>(null);
  useEffect(() => {
    // По возвращении — фокус на актуальной операции.
    if (!fresh && curRef.current) curRef.current.scrollIntoView({ block: 'center' });
  }, [fresh]);
  const section = cur?.section ?? SECTIONS[SECTIONS.length - 1]!;
  return (
    <div className="home-grid">
      <div className="col-route">
        <div className="wrap">
          <div className="hero">
            <div className="kicker">
              {t('section', { n: section.n })} · {tx(section.title)}
            </div>
            <h1>{cur ? itemTitle(cur, tx) : t('finalWin')}</h1>
            <p className="goal">{fresh ? t('firstGoal') : cur?.kind === 'mission' ? tx(cur.mission.brief) : cur ? tx(cur.lesson.learn) : ''}</p>
            <p className="course-line">{t('course')}</p>
          </div>
          <div className="mobile-scene">
            <TableScene />
            <MainCta />
          </div>
          <section className="route" aria-labelledby="route-h">
            <h2 id="route-h" className="sr-only">
              {t('route')}
            </h2>
            {SECTIONS.map((s) => {
              const items = ROUTE.filter((r) => r.section.id === s.id);
              return (
                <div key={s.id}>
                  <h2>
                    <span className="sec-n">{t('section', { n: s.n })}</span> {tx(s.title)}
                  </h2>
                  <p className="sec-part">{t('installs', { part: tx(s.part) })}</p>
                  <ol className="ops">
                    {items.map((it) => {
                      const done = isDone(p, it);
                      const lock = lockReason(p, it);
                      const isCur = cur?.id === it.id;
                      const cls = ['op', it.kind === 'mission' ? 'mission' : '', done ? 'done' : '', isCur ? 'current' : '', lock ? 'locked' : ''].join(' ');
                      const why = lock === 'lesson' ? t('lockedLesson') : lock === 'mission' ? t('lockedMission') : lock === 'section' ? t('lockedSection', { n: s.n - 1 }) : '';
                      const resumable = p.session && p.session.id === it.id && p.session.kind === it.kind;
                      return (
                        <li key={it.id} className={cls} ref={isCur ? curRef : undefined} aria-current={isCur ? 'step' : undefined}>
                          <span className="num tnum">{it.n}</span>
                          <div className="body">
                            <div className="title">{itemTitle(it, tx)}</div>
                            <div className="meta">
                              {it.kind === 'mission' ? t('mission') : t('lesson')}
                              {it.kind === 'lesson' ? ` · ${t('minutes', { n: it.lesson.minutes })}` : ''}
                              {done ? ` · ${t('doneMark')}` : ''}
                              {resumable ? ` · ${t('taskOf', { i: (p.session?.pos ?? 0) + 1, n: p.session?.queue.length ?? 0 })}` : ''}
                            </div>
                            {lock && <div className="why">{why}</div>}
                          </div>
                          {done ? (
                            <span className="stamp" aria-hidden="true">
                              <Stamp n={it.kind === 'mission' ? s.n : undefined} size={48} />
                            </span>
                          ) : (
                            <span className="pict" style={{ color: isCur ? 'var(--red)' : 'var(--ink-3)' }}>
                              {it.kind === 'mission' ? <PartPict n={s.n} /> : null}
                            </span>
                          )}
                          {!lock && (
                            <a className="cover" href={href(`${it.kind}/${it.id}`)} aria-label={`${t('op', { n: it.n })}: ${itemTitle(it, tx)}${done ? ', ' + t('doneMark') : ''}`}>
                              <span className="sr-only">{itemTitle(it, tx)}</span>
                            </a>
                          )}
                        </li>
                      );
                    })}
                  </ol>
                </div>
              );
            })}
          </section>
          <p className="footer-note">{t('independent')}</p>
        </div>
      </div>
      <aside className="col-table scene-desktop-only" aria-label={t('robotCaption')}>
        <TableScene />
        <MainCta />
      </aside>
    </div>
  );
}

