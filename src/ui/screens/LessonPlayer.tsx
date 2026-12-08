import { useEffect, useMemo, useState } from 'react';
import { findTask, lessonById, missionById, LESSONS } from '../../content/course';
import type { L, Task } from '../../content/types';
import { GLOSSARY } from '../../content/glossary';
import { check, type Answer, type CheckResult } from '../../engine/check';
import {
  completeLesson,
  completeMission,
  completeReview,
  dueReviews,
  recordMistake,
  recordReviewSuccess,
  type Progress,
  type Session,
  type SessionKind,
} from '../../engine/progress';
import { isUnlocked } from '../../engine/unlock';
import { useT } from '../../i18n';
import { Swallow } from '../../art/Swallow';
import { Stamp } from '../../art/Stamp';
import { useStore } from '../store';
import { go } from '../router';
import { LangSelect } from '../common';
import { TaskView } from '../tasks/TaskView';
import { fmtOut } from '../tasks/views';
import { OUT_INFO } from '../../engine/models';
import { verdictText } from '../sim/AutoSim';
import { TermDialog } from './Glossary';
import { sfx } from '../sfx';
import { setLastResult } from './Result';

function shuffle<T>(a: T[]): T[] {
  const b = [...a];
  for (let i = b.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [b[i], b[j]] = [b[j]!, b[i]!];
  }
  // не оставляем исходный порядок, если можно иначе
  if (b.length > 2 && b.every((x, i) => x === a[i])) [b[0], b[1]] = [b[1]!, b[0]!];
  return b;
}

function orderFor(task: Task): string[] | undefined {
  switch (task.type) {
    case 'choice':
    case 'diagnose':
      return shuffle(task.options.map((o) => o.id));
    case 'match':
      return shuffle(task.right.map((r) => r.id));
    case 'order':
      return shuffle(task.items.map((i) => i.id));
    default:
      return undefined;
  }
}

export function sessionTasks(kind: SessionKind, id: string, p: Progress, today: string): string[] {
  if (kind === 'lesson') return lessonById(id)?.tasks.map((t) => t.id) ?? [];
  if (kind === 'mission') return missionById(id)?.steps.map((t) => t.id) ?? [];
  if (kind === 'review') return dueReviews(p, today, 5);
  // свободная практика: до 5 заданий из пройденных уроков
  const done = LESSONS.filter((l) => p.lessons[l.id]?.done).flatMap((l) => l.tasks.filter((t) => t.type !== 'drive').map((t) => t.id));
  return shuffle(done).slice(0, 5);
}

export function newSession(kind: SessionKind, id: string, queue: string[]): Session {
  const order: Record<string, string[]> = {};
  for (const tid of queue) {
    const t = findTask(tid)?.task;
    const o = t && orderFor(t);
    if (o) order[tid] = o;
  }
  return { kind, id, queue, pos: 0, drafts: {}, order, wrong: [], firstTryOk: [], hints: 0, requeued: [], solved: 0 };
}

export function LessonPlayer({ kind, id }: { kind: SessionKind; id: string }) {
  const { p, update, today } = useStore();
  const { t, tx, num, unit } = useT();
  const s = p.session && p.session.kind === kind && p.session.id === id ? p.session : null;
  const [result, setResult] = useState<CheckResult | null>(null);
  const [notice, setNotice] = useState('');
  const [hintOpen, setHintOpen] = useState(false);
  const [term, setTerm] = useState<string | null>(null);
  const [attempt, setAttempt] = useState(0);
  const allowed = kind === 'review' || kind === 'practice' || isUnlocked(p, id);

  useEffect(() => {
    if (s || !allowed) return;
    const q = sessionTasks(kind, id, p, today());
    if (!q.length) {
      go(kind === 'review' || kind === 'practice' ? 'review' : '', true);
      return;
    }
    update((prev) => ({ ...prev, session: newSession(kind, id, q) }));
  }, [s, allowed, kind, id, p, today, update]);

  const taskId = s?.queue[s.pos];
  const entry = taskId ? findTask(taskId) : undefined;
  const task = entry?.task;
  const answer = taskId ? s?.drafts[taskId] : undefined;
  const isRepeat = !!(s && taskId && s.queue.indexOf(taskId) < s.pos);

  useEffect(() => {
    setResult(null);
    setHintOpen(false);
    setNotice('');
    setAttempt(0);
    window.scrollTo({ top: 0 });
  }, [taskId, s?.pos]);

  const title = useMemo(() => {
    if (kind === 'lesson') return tx(lessonById(id)?.title);
    if (kind === 'mission') return tx(missionById(id)?.title);
    return kind === 'review' ? t('reviewTitle') : t('freePractice');
  }, [kind, id, tx, t]);

  if (!allowed) {
    return (
      <div className="wrap" style={{ paddingTop: 40 }}>
        <p>{t('lockedLesson')}</p>
        <button className="btn" style={{ marginTop: 16 }} onClick={() => go('')}>
          {t('toRoute')}
        </button>
      </div>
    );
  }
  if (!s || !task || !taskId) return <div className="wrap" style={{ paddingTop: 40 }} aria-busy="true" />;

  const setAnswer = (a: Answer) => {
    if (result?.ok) return;
    if (result && !result.ok) setResult(null);
    setNotice('');
    update((prev) => (prev.session ? { ...prev, session: { ...prev.session, drafts: { ...prev.session.drafts, [taskId]: a } } } : prev));
  };

  const doCheck = () => {
    const ans = answer ?? (task.type === 'program' ? { type: 'program' as const, blocks: task.start ?? [] } : undefined);
    if (!ans) {
      setNotice(t('incomplete'));
      return;
    }
    const r = check(task, ans);
    if (r.incomplete) {
      setNotice(t('incomplete'));
      return;
    }
    setResult(r);
    if (p.sound) (r.ok ? sfx.ok : sfx.bad)();
    const day = today();
    update((prev) => {
      if (!prev.session) return prev;
      const sess: Session = structuredClone(prev.session);
      let np: Progress = { ...prev, session: sess };
      if (r.ok) {
        if (!sess.wrong.includes(taskId) && !sess.firstTryOk.includes(taskId)) sess.firstTryOk.push(taskId);
        sess.solved += 1;
        if (np.review[taskId]) np = recordReviewSuccess(np, taskId, day, kind === 'review' || kind === 'practice');
        // исправленная ошибка вернётся ещё раз в конце урока
        if (sess.wrong.includes(taskId) && !sess.requeued.includes(taskId)) {
          np.session!.requeued.push(taskId);
          np.session!.queue.push(taskId);
        }
      } else {
        if (!sess.wrong.includes(taskId)) sess.wrong.push(taskId);
        np = recordMistake(np, taskId, day);
      }
      return np;
    });
  };

  const next = () => {
    const day = today();
    const last = s.pos >= s.queue.length - 1;
    if (!last) {
      update((prev) => {
        if (!prev.session) return prev;
        const drafts = { ...prev.session.drafts };
        if (prev.session.queue.indexOf(taskId, prev.session.pos + 1) > -1) delete drafts[taskId];
        return { ...prev, session: { ...prev.session, pos: prev.session.pos + 1, drafts } };
      });
      return;
    }
    // завершение
    const unique = Array.from(new Set(s.queue));
    const stats = { firstTry: s.firstTryOk.filter((x) => unique.includes(x)).length, total: unique.length, hints: s.hints };
    let xp = 0;
    let installedBefore = 0;
    update((prev) => {
      installedBefore = Object.keys(prev.missions).length;
      const r = kind === 'lesson' ? completeLesson(prev, id, stats, day) : kind === 'mission' ? completeMission(prev, id, day, s.wrong.length) : completeReview(prev, day, s.solved);
      xp = r.xp;
      return r.p;
    });
    setLastResult({ kind, id, xp, wrong: s.wrong, stats, installedBefore });
    if (p.sound) sfx.stamp();
    go(`result/${kind}/${id}`, true);
  };

  const useHint = () => {
    if (!hintOpen)
      update((prev) => (prev.session ? { ...prev, session: { ...prev.session, hints: prev.session.hints + 1 } } : prev));
    setHintOpen(!hintOpen);
  };

  const progress = Math.round((s.pos / s.queue.length) * 100);
  const src = kind === 'lesson' ? lessonById(id)?.source : kind === 'mission' ? missionById(id)?.source : entry ? (lessonById(entry.owner)?.source ?? missionById(entry.owner)?.source) : undefined;

  let feedback = '';
  if (result && !result.ok) {
    if (result.why) feedback = tx(result.why);
    else if (result.fail) {
      const info = OUT_INFO[result.fail.out];
      const range =
        result.fail.min !== undefined && result.fail.max !== undefined
          ? t('rangeBetween', { a: fmtOut(result.fail.out, result.fail.min, num, unit), b: fmtOut(result.fail.out, result.fail.max, num, unit) })
          : result.fail.min !== undefined
            ? t('rangeMin', { a: fmtOut(result.fail.out, result.fail.min, num, unit) })
            : t('rangeMax', { b: fmtOut(result.fail.out, result.fail.max ?? 0, num, unit) });
      feedback = `${t('now', { label: tx(info?.label), value: fmtOut(result.fail.out, result.fail.value, num, unit) })} ${t('need', { range })}`;
    } else if (result.verdict) feedback = verdictText(result.verdict, t, num);
    else if (task.type === 'match') feedback = t('pairsWrong', { list: (result.mark ?? []).map((m) => tx(task.left.find((l) => l.id === m)?.label)).join(', ') });
    else if (task.type === 'order') {
      const bad = result.mark?.[0];
      const ans = answer?.type === 'order' ? answer.seq : [];
      feedback = t('orderWrong', { n: ans.indexOf(bad ?? '') + 1 });
    } else if (task.type === 'numeric') feedback = result.value !== undefined ? t('gotNumber', { v: num(result.value, 3) }) + ' ' + tx(task.hint) : t('wrongUnit');
    else if (task.type === 'place') feedback = t('slotWrong');
    else feedback = tx(task.hint);
  }

  const lockedView = !!result?.ok;
  return (
    <div className="lesson">
      <div className="lesson-top">
        <button className="iconbtn" onClick={() => go('')} aria-label={t('exitSave')} title={t('exitSave')}>
          <svg viewBox="0 0 24 24" width="22" height="22" className="navicon">
            <path d="M6 6l12 12M18 6L6 18" />
          </svg>
        </button>
        <div className="pbar" role="progressbar" aria-label={t('progressLabel')} aria-valuenow={progress} aria-valuemin={0} aria-valuemax={100}>
          <i style={{ width: `${Math.max(4, progress)}%` }} />
        </div>
        <LangSelect value={p.lang} onChange={(l) => update((prev) => ({ ...prev, lang: l }))} />
      </div>
      <main className="lesson-body" id="main" data-task={task.id}>
        <div className="task-kicker">
          <span>{title}</span>
          <span aria-hidden="true">·</span>
          <span className="tnum">{t('taskOf', { i: Math.min(s.pos + 1, s.queue.length), n: s.queue.length })}</span>
          {isRepeat && <span className="repeat">· {t('repeatTask')}</span>}
        </div>
        <h1 className="prompt" style={{ fontFamily: 'var(--font-body)', fontSize: '1.12rem' }}>
          {tx(task.prompt)}
        </h1>
        {entry?.owner === 's8-m' && (task.type === 'program' || task.type === 'drive') && (
          <div className={'mode-banner ' + (task.type === 'program' ? 'auto' : 'teleop')} role="status">
            {task.type === 'program' ? t('finalAuto') : t('finalTeleop')}
          </div>
        )}
        <p className="ins">{t(`ins.${task.type}` as 'ins.choice')}</p>
        {task.terms && task.terms.length > 0 && (
          <div className="terms" aria-label={t('terms')}>
            {task.terms.map((tid) => (
              <button key={tid} className="term-chip" onClick={() => setTerm(tid)}>
                <TermName id={tid} />
              </button>
            ))}
          </div>
        )}
        <div key={`${taskId}-${s.pos}-${task.type === 'drive' ? attempt : 0}`}>
          <TaskView task={task} answer={answer} set={setAnswer} result={result} locked={lockedView} order={s.order[taskId]} />
        </div>
        {hintOpen && (
          <div className="hintbox" role="note">
            <b>{t('hint')}: </b>
            {tx(task.hint)}
          </div>
        )}
        {src && (
          <p className="source">
            {t('learnMore')}:{' '}
            <a href={src.url} target="_blank" rel="noopener noreferrer" onClick={(e) => !navigator.onLine && (e.preventDefault(), setNotice(t('offlineLink')))}>
              {src.title}
            </a>
          </p>
        )}
      </main>
      <div className={'actionbar' + (result ? (result.ok ? ' ok' : ' bad') : '')}>
        {result && (
          <div className={'feedback ' + (result.ok ? 'ok' : 'bad')} role="status" aria-live="assertive">
            <div className={result.ok ? 'stamp-hit' : ''}>{result.ok ? <Stamp size={60} /> : <Swallow pose="tilt" size={64} />}</div>
            <div className="scroll">
              <div className="verdict">{result.ok ? t('correct') : t('wrong')}</div>
              <p>{result.ok ? tx(task.explain) : feedback}</p>
            </div>
          </div>
        )}
        {notice && !result && (
          <p className="note" role="status" style={{ maxWidth: 680, margin: '0 auto 8px' }}>
            {notice}
          </p>
        )}
        <div className="inner">
          {!result?.ok && (
            <button className="btn quiet" onClick={useHint} aria-expanded={hintOpen}>
              {hintOpen ? t('hideHint') : t('hint')}
            </button>
          )}
          {!result && (
            <button className="btn big" onClick={doCheck}>
              {t('check')}
            </button>
          )}
          {result && !result.ok && (
            <button
              className="btn big"
              onClick={() => {
                setResult(null);
                if (task.type === 'drive') setAttempt((a) => a + 1);
              }}
            >
              {t('retry')}
            </button>
          )}
          {result?.ok && (
            <button className="btn big teal" onClick={next} autoFocus>
              {t('next')}
            </button>
          )}
        </div>
      </div>
      {term && <TermDialog id={term} onClose={() => setTerm(null)} />}
    </div>
  );
}

function TermName({ id }: { id: string }) {
  const { tx } = useT();
  return <TermLabel id={id} render={(l) => tx(l)} />;
}

function TermLabel({ id, render }: { id: string; render: (l: L) => string }) {
  const term = GLOSSARY.find((g) => g.id === id);
  return <>{term ? render(term.term) : id}</>;
}
