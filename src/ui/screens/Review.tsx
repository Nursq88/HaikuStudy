import { findTask, lessonById, missionById } from '../../content/course';
import { dueReviews, sessionKey, upcomingReviews } from '../../engine/progress';
import { useT } from '../../i18n';
import { useStore } from '../store';
import { go } from '../router';
import { Swallow } from '../../art/Swallow';

export default function Review() {
  const { p, today } = useStore();
  const { t, tx, lang } = useT();
  const day = today();
  const due = dueReviews(p, day, 5);
  const allDue = dueReviews(p, day, 999);
  const up = upcomingReviews(p, day).slice(0, 8);
  const anyDone = Object.values(p.lessons).some((l) => l.done);
  const owner = (id: string) => {
    const e = findTask(id);
    if (!e) return '';
    return tx(lessonById(e.owner)?.title ?? missionById(e.owner)?.title);
  };
  const fmtDate = (d: string) => {
    const [y, m, dd] = d.split('-').map(Number) as [number, number, number];
    return new Intl.DateTimeFormat(lang === 'en' ? 'en-GB' : lang === 'kk' ? 'kk-KZ' : 'ru-RU', { day: 'numeric', month: 'short' }).format(new Date(y, m - 1, dd));
  };
  return (
    <div className="wrap">
      <div className="page-title" style={{ display: 'flex', gap: 12, alignItems: 'center' }}>
        <Swallow pose={due.length ? 'point' : 'watch'} size={72} />
        <div>
          <h1>{t('reviewTitle')}</h1>
          <p className="lead tnum">{t('reviewDue', { n: allDue.length })}</p>
        </div>
      </div>
      {(() => {
        // начатая тренировка продолжается с того же задания
        const open = [p.sessions[sessionKey('review', 'review')], p.sessions[sessionKey('practice', 'practice')]].find(Boolean);
        if (!open) return null;
        const base = open.queue.length - open.requeued.length;
        return (
          <div className="panel resume-card">
            <p>{open.kind === 'review' ? t('reviewTitle') : t('freePractice')} · <span className="tnum">{t('taskOf', { i: Math.min(open.pos + 1, base), n: base })}</span></p>
            <button className="btn big" style={{ marginTop: 10 }} onClick={() => go(open.kind === 'review' ? 'review/go' : 'practice')}>
              {t('reviewContinue')}
            </button>
          </div>
        );
      })()}
      {p.sessions[sessionKey('review', 'review')] ? null : due.length > 0 ? (
        <button className="btn big" onClick={() => go('review/go')}>
          {t('reviewStart', { n: due.length })}
        </button>
      ) : (
        <div>
          <p>{t('reviewEmpty')}</p>
          <button className="btn big" style={{ marginTop: 12 }} onClick={() => go(anyDone ? 'practice' : 'lesson/s1-l1')}>
            {anyDone ? t('freePractice') : t('startFirst')}
          </button>
        </div>
      )}
      <p className="note" style={{ marginTop: 10 }}>
        {t('intervalNote')} {t('reviewBonus')}
      </p>
      {p.mistakes.length > 0 && (
        <section className="panel">
          <h2>{t('recentMistakes')}</h2>
          <ul className="gl-list">
            {p.mistakes.slice(0, 8).map((m) => {
              const e = findTask(m.task);
              const r = p.review[m.task];
              return (
                <li key={m.task} style={{ gridTemplateColumns: '1fr' }}>
                  <div>
                    <b>{tx(e?.task.goal)}</b>
                    <div className="note">
                      {owner(m.task)} · {fmtDate(m.at)}
                      {r && !r.done ? ` · ${t('dueOn', { d: fmtDate(r.due) })}` : r?.done ? ` · ${t('doneMark')}` : ''}
                    </div>
                  </div>
                </li>
              );
            })}
          </ul>
        </section>
      )}
      {up.length > 0 && (
        <section className="panel">
          <h2>{t('upcoming')}</h2>
          <ul className="gl-list">
            {up.map(([id, r]) => (
              <li key={id} style={{ gridTemplateColumns: '1fr auto' }}>
                <span>{tx(findTask(id)?.task.goal)}</span>
                <span className="note tnum">{fmtDate(r.due)}</span>
              </li>
            ))}
          </ul>
        </section>
      )}
    </div>
  );
}
