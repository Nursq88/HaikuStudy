import { useState } from 'react';
import { ROUTE, SECTIONS, findTask, type RouteItem } from '../../content/course';
import type { L } from '../../content/types';
import { currentItem, draftSection, installedCount, isDone, lockReason } from '../../engine/unlock';
import { sessionKey, type Progress, type Session } from '../../engine/progress';
import { dailyDone, dailyTask } from '../../engine/daily';
import { useT } from '../../i18n';
import { Robot } from '../../art/Robot';
import { Swallow } from '../../art/Swallow';
import { Stamp } from '../../art/Stamp';
import { PartPict } from '../common';
import { useStore } from '../store';
import { go, href } from '../router';

function itemTitle(it: RouteItem, tx: (l: L) => string) {
  return it.kind === 'lesson' ? tx(it.lesson.title) : tx(it.mission.title);
}

/** Незавершённое занятие курса, к которому ведёт «Продолжить»: последнее открытое, иначе текущее по маршруту. */
export function resumeSession(p: Progress): Session | null {
  const last = p.last ? p.sessions[p.last] : undefined;
  if (last && (last.kind === 'lesson' || last.kind === 'mission')) return last;
  const cur = currentItem(p);
  return cur ? (p.sessions[sessionKey(cur.kind, cur.id)] ?? null) : null;
}

export function TableScene({ fresh }: { fresh?: boolean }) {
  const { p } = useStore();
  const { t, tx } = useT();
  const inst = installedCount(p);
  const draft = draftSection(p);
  const cur = currentItem(p);
  const active = SECTIONS[Math.min(inst, 7)]!;
  return (
    <figure className="scene">
      <a className="scene-link" href={href('robot')} aria-label={t('openMyRobot')}>
        <Robot installed={inst} draft={draft} ghost={fresh} className="robot" title={t('robotAlt', { n: inst })} />
      </a>
      <div className="swallow-on-table" aria-hidden="true">
        <Swallow pose={inst >= 8 ? 'fly' : draft ? 'point' : 'watch'} size={96} />
      </div>
      <figcaption className="caption">
        <span className="nodes-count">
          <b className="tnum">{t('nodesBuilt', { a: inst, b: 8 })}</b>
          {cur && <span className="now-part"> · {t('nowBuilding', { part: tx(active.part) })}</span>}
          {' · '}
          <a className="linklike small" href={href('robot')}>
            {t('myRobot')} →
          </a>
        </span>
        {draft ? <span className="draft-note">{t('draftNote')}</span> : null}
      </figcaption>
    </figure>
  );
}

export function MainCta() {
  const { p } = useStore();
  const { t, tx } = useT();
  const cur = currentItem(p);
  const s = resumeSession(p);
  const fresh = Object.keys(p.lessons).length === 0 && !s;
  // Курс пройден — вместо пустой кнопки конкретные действия.
  if (!cur && !s) {
    return (
      <div className="cta-block">
        <button className="btn big" onClick={() => go('robot')}>
          {t('myRobot')}
        </button>
        <div className="cta-row">
          <a className="btn ghost" href={href('result/mission/s8-m')}>
            {t('finalReplay')}
          </a>
          <a className="btn ghost" href={href('workshop')}>
            {t('nav.workshop')}
          </a>
        </div>
      </div>
    );
  }
  let label = '';
  let meta = '';
  let target = '';
  let sub = '';
  if (s) {
    const it = ROUTE.find((r) => r.id === s.id);
    const base = s.queue.length - s.requeued.length;
    label = t('ctaResume', { i: Math.min(s.pos + 1, base), n: base });
    if (s.pos >= base) label = t('ctaResumeFix');
    meta = it ? itemTitle(it, tx) : '';
    target = `${s.kind}/${s.id}`;
    const tid = s.queue[s.pos];
    const goal = tid ? findTask(tid)?.task.goal : undefined;
    sub = goal ? tx(goal) : '';
  } else if (cur) {
    label = fresh ? t('ctaFirst') : cur.kind === 'mission' ? t('ctaMission') : t('ctaLesson');
    meta = cur.kind === 'lesson' ? t('minutes', { n: cur.lesson.minutes }) : t('stepsN', { n: cur.mission.steps.length });
    target = `${cur.kind}/${cur.id}`;
    sub = '';
  }
  return (
    <div className="cta-block">
      <button className="btn big" onClick={() => go(target)} data-testid="main-cta">
        <span>{label}</span>
        {meta && <span className="meta">· {meta}</span>}
      </button>
      {sub && <p className="sub">{sub}</p>}
    </div>
  );
}

function DailyCard() {
  const { p, today } = useStore();
  const { t, tx } = useT();
  const day = today();
  if (!Object.values(p.lessons).some((l) => l.done)) return null;
  const done = dailyDone(p, day);
  const tid = dailyTask(p, day);
  const goal = tid ? findTask(tid)?.task.goal : undefined;
  const open = !!p.sessions[sessionKey('daily', 'daily')];
  return (
    <section className={'daily' + (done ? ' done' : '')} aria-labelledby="daily-h">
      <div className="daily-tag" id="daily-h">
        {t('dailyTitle')}
      </div>
      {done ? (
        <p>{t('dailyDone')}</p>
      ) : tid ? (
        <>
          <p>{goal ? tx(goal) : ''}</p>
          <button className="btn small" onClick={() => go('daily')}>
            {open ? t('ctaContinue') : t('dailyStart')}
          </button>
        </>
      ) : (
        <p>{t('dailyNone')}</p>
      )}
    </section>
  );
}

function Route() {
  const { p } = useStore();
  const { t, tx } = useT();
  const cur = currentItem(p);
  const inst = installedCount(p);
  const activeId = cur?.section.id;
  const [openSec, setOpenSec] = useState<string | null>(null);
  return (
    <section className="route" aria-labelledby="route-h">
      <h2 id="route-h" className="route-h">
        {t('route')}
      </h2>
      <ol className="sections">
        {SECTIONS.map((s) => {
          const items = ROUTE.filter((r) => r.section.id === s.id);
          const done = s.n <= inst;
          const active = s.id === activeId;
          const expanded = active || openSec === s.id;
          const firstLock = items[0] ? lockReason(p, items[0]) : null;
          const locked = !done && !active && !!firstLock;
          const doneCount = items.filter((it) => isDone(p, it)).length;
          const why = firstLock === 'section' ? t('lockedSection', { n: s.n - 1 }) : firstLock ? t('lockedLesson') : '';
          return (
            <li key={s.id} className={'sec' + (done ? ' done' : '') + (active ? ' active' : '') + (locked ? ' locked' : '')}>
              <button className="sec-head" aria-expanded={expanded} onClick={() => !active && setOpenSec(expanded ? null : s.id)}>
                <span className="sec-pict" aria-hidden="true">
                  <PartPict n={s.n} />
                </span>
                <span className="sec-text">
                  <span className="sec-n">{t('section', { n: s.n })}</span>
                  <span className="sec-title">{tx(s.title)}</span>
                  <span className="sec-meta">
                    {t('installs', { part: tx(s.part) })} · <span className="tnum">{t('ofN', { a: doneCount, b: items.length })}</span>
                  </span>
                </span>
                {done ? (
                  <span className="sec-stamp" aria-hidden="true">
                    <Stamp n={s.n} size={40} />
                  </span>
                ) : active ? (
                  <span className="sec-now">{t('goalNow')}</span>
                ) : null}
              </button>
              {locked && expanded && <p className="why sec-why">{why}</p>}
              {expanded && (
                <ol className="ops">
                  {items.map((it) => {
                    const idone = isDone(p, it);
                    const lock = lockReason(p, it);
                    const isCur = cur?.id === it.id;
                    const sess = p.sessions[sessionKey(it.kind, it.id)];
                    const cls = ['op', it.kind === 'mission' ? 'mission' : '', idone ? 'done' : '', isCur ? 'current' : '', lock ? 'locked' : ''].filter(Boolean).join(' ');
                    const base = sess ? sess.queue.length - sess.requeued.length : 0;
                    return (
                      <li key={it.id} className={cls} aria-current={isCur ? 'step' : undefined}>
                        <span className="num tnum" aria-hidden="true">
                          {it.kind === 'mission' ? <Swallow pose="point" size={22} /> : it.n}
                        </span>
                        <div className="body">
                          <div className="title">{itemTitle(it, tx)}</div>
                          <div className="meta">
                            {it.kind === 'mission' ? t('mission') : t('lesson')}
                            {it.kind === 'lesson' ? ` · ${t('minutes', { n: it.lesson.minutes })}` : ''}
                            {idone ? ` · ${t('doneMark')}` : ''}
                            {sess && !idone ? ` · ${t('taskOf', { i: Math.min(sess.pos + 1, base), n: base })}` : ''}
                          </div>
                        </div>
                        {idone && (
                          <span className="stamp" aria-hidden="true">
                            <Stamp n={it.kind === 'mission' ? s.n : undefined} size={36} />
                          </span>
                        )}
                        {!lock && (
                          <a className="cover" href={href(`${it.kind}/${it.id}`)} aria-label={`${itemTitle(it, tx)}${idone ? ', ' + t('doneMark') : ''}`}>
                            <span className="sr-only">{itemTitle(it, tx)}</span>
                          </a>
                        )}
                      </li>
                    );
                  })}
                </ol>
              )}
              {active && items.some((it) => lockReason(p, it)) && <p className="note sec-why">{t('opensInOrder')}</p>}
            </li>
          );
        })}
      </ol>
    </section>
  );
}

export function Home() {
  const { p } = useStore();
  const { t, tx } = useT();
  const cur = currentItem(p);
  const fresh = Object.keys(p.lessons).length === 0 && !resumeSession(p);
  const [whatOpen, setWhatOpen] = useState(false);
  const section = cur?.section ?? SECTIONS[SECTIONS.length - 1]!;
  return (
    <div className="home-grid">
      <div className="col-route">
        <div className="wrap">
          <div className="hero">
            <div className="kicker">
              {t('section', { n: section.n })} · {tx(section.title)}
            </div>
            <h1>{fresh ? t('freshTitle') : cur ? itemTitle(cur, tx) : t('courseDone')}</h1>
            <p className="goal">{fresh ? t('firstGoal') : cur?.kind === 'mission' ? tx(cur.mission.brief) : cur ? t('youWillLearn', { x: tx(cur.lesson.learn) }) : t('finalWin')}</p>
            {fresh && (
              <div className="what">
                <button className="linklike small" aria-expanded={whatOpen} onClick={() => setWhatOpen(!whatOpen)}>
                  {t('whatWillBe')}
                </button>
                {whatOpen && <p className="note">{t('whatWillBeText')}</p>}
              </div>
            )}
          </div>
          <div className="mobile-scene">
            <TableScene fresh={fresh} />
            <MainCta />
          </div>
          <DailyCard />
          <Route />
          <p className="footer-note">{t('independent')}</p>
        </div>
      </div>
      <aside className="col-table scene-desktop-only" aria-label={t('robotCaption')}>
        <TableScene fresh={fresh} />
        <MainCta />
      </aside>
    </div>
  );
}
