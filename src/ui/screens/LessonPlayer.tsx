import { useEffect, useMemo, useRef, useState } from 'react';
import { findTask, lessonById, missionById, LESSONS } from '../../content/course';
import type { L, Task } from '../../content/types';
import { GLOSSARY } from '../../content/glossary';
import { getScenario } from '../../content/scenarios';
import { check, type Answer, type CheckResult } from '../../engine/check';
import {
  completeLesson,
  completeMission,
  completeReview,
  dueReviews,
  putSession,
  recordMistake,
  recordReviewSuccess,
  sessionKey,
  type Progress,
  type Session,
  type SessionKind,
} from '../../engine/progress';
import { autoPart, carryOf, newAttempt, scenarioFrom, type RunPart } from '../../engine/run';
import { runProgram } from '../../engine/sim';
import { dailyDone, dailyTask, withDaily } from '../../engine/daily';
import { isUnlocked } from '../../engine/unlock';
import { useT } from '../../i18n';
import { Swallow } from '../../art/Swallow';
import { Stamp } from '../../art/Stamp';
import { useStore } from '../store';
import { go } from '../router';
import { LangSelect, useBarHeight } from '../common';
import { TaskView } from '../tasks/TaskView';
import { fmtOut } from '../tasks/views';
import { OUT_INFO } from '../../engine/models';
import { verdictText } from '../sim/AutoSim';
import { TermDialog } from './Glossary';
import { LessonIntro, hasIntro } from './LessonIntro';
import { sfx } from '../sfx';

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
  if (kind === 'daily') {
    const d = dailyTask(p, today);
    return d ? [d] : [];
  }
  // свободная практика: до 5 заданий из пройденных уроков
  const done = LESSONS.filter((l) => p.lessons[l.id]?.done).flatMap((l) => l.tasks.filter((t) => t.type !== 'drive').map((t) => t.id));
  return shuffle(done).slice(0, 5);
}

export function newSession(kind: SessionKind, id: string, queue: string[], today = '1970-01-01'): Session {
  const order: Record<string, string[]> = {};
  for (const tid of queue) {
    const t = findTask(tid)?.task;
    const o = t && orderFor(t);
    if (o) order[tid] = o;
  }
  return { kind, id, queue, pos: 0, drafts: {}, order, wrong: [], firstTryOk: [], hints: 0, requeued: [], solved: 0, checkedPos: null, attempt: newAttempt(), startedAt: today };
}

/** Обязательная часть очереди: всё, что было в ней при старте (повторы исправленных ошибок идут после). */
export function baseLength(s: Session) {
  return s.queue.length - s.requeued.length;
}

const FINAL = 's8-m';

export function LessonPlayer({ kind, id }: { kind: SessionKind; id: string }) {
  const { p, update, today } = useStore();
  const { t, tx, num, unit } = useT();
  const key = sessionKey(kind, id);
  const s = p.sessions[key] ?? null;
  const [result, setResult] = useState<CheckResult | null>(null);
  const [notice, setNotice] = useState('');
  const [hintOpen, setHintOpen] = useState(false);
  const [introOpen, setIntroOpen] = useState(false);
  const [term, setTerm] = useState<string | null>(null);
  const [attempt, setAttempt] = useState(0);
  const teleop = useRef<RunPart | null>(null);
  const hintRef = useRef<HTMLDivElement>(null);
  const taskRef = useRef<HTMLDivElement>(null);
  const barRef = useBarHeight<HTMLDivElement>();
  const allowed = kind === 'review' || kind === 'practice' || kind === 'daily' || isUnlocked(p, id);

  useEffect(() => {
    if (s || !allowed) return;
    const day = today();
    const q = kind === 'daily' && dailyDone(p, day) ? [] : sessionTasks(kind, id, p, day);
    if (!q.length) {
      go(kind === 'review' || kind === 'practice' ? 'review' : '', true);
      return;
    }
    update((prev) => (prev.sessions[key] ? prev : putSession(kind === 'daily' ? withDaily(prev, day) : prev, newSession(kind, id, q, day))));
  }, [s, allowed, kind, id, key, p, today, update]);

  // Открытие занятия делает его последним активным.
  useEffect(() => {
    if (s && p.last !== key) update((prev) => (prev.sessions[key] ? { ...prev, last: key } : prev));
  }, [s, p.last, key, update]);

  const taskId = s?.queue[s.pos];
  const entry = taskId ? findTask(taskId) : undefined;
  const task = entry?.task;
  const answer = taskId ? s?.drafts[taskId] : undefined;
  const base = s ? baseLength(s) : 0;
  const inConsolidation = !!s && s.pos >= base;

  // Поле TELEOP финала стартует там, где закончилась принятая AUTO-программа.
  const carry = kind === 'mission' && id === FINAL ? s?.carry : undefined;
  // сценарий зависит от содержимого carry, а не от ссылки: сохранение сессии не должно сбрасывать симулятор
  const carryKey = carry ? JSON.stringify(carry) : '';
  const teleopSc = useMemo(() => {
    if (task?.type !== 'drive') return undefined;
    const sc = getScenario(task.scenario);
    return carryKey ? scenarioFrom(sc, JSON.parse(carryKey)) : sc;
  }, [task, carryKey]);
  const needAuto = kind === 'mission' && id === FINAL && task?.type === 'drive' && !carry;
  const trainingStart = task?.type === 'drive' && task.scenario === 'final-teleop' && !carry;

  // При смене задания — восстановить фазу «ответ проверен» (после перезагрузки тоже).
  useEffect(() => {
    if (!s || !task || !taskId) return;
    const a = s.drafts[taskId];
    setResult(s.checkedPos === s.pos && a ? check(task, a) : null);
    setHintOpen(false);
    setNotice('');
    setAttempt(0);
    teleop.current = null;
    window.scrollTo({ top: 0 });
    // восстанавливаем только при смене позиции
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [taskId, s?.pos, !!s]);

  const title = useMemo(() => {
    if (kind === 'lesson') return tx(lessonById(id)?.title);
    if (kind === 'mission') return tx(missionById(id)?.title);
    return kind === 'review' ? t('reviewTitle') : kind === 'daily' ? t('dailyTitle') : t('freePractice');
  }, [kind, id, tx, t]);

  if (!allowed) return <Locked id={id} />;
  if (!s || !task || !taskId) return <div className="wrap" style={{ paddingTop: 40 }} aria-busy="true" />;

  const editSession = (fn: (sess: Session, prev: Progress) => Progress, soft = false) =>
    update(
      (prev) => {
        const cur = prev.sessions[key];
        return cur ? fn(structuredClone(cur), prev) : prev;
      },
      { soft },
    );

  const setAnswer = (a: Answer) => {
    if (result?.ok) return;
    if (result && !result.ok) setResult(null);
    setNotice('');
    editSession((sess, prev) => putSession(prev, { ...sess, drafts: { ...sess.drafts, [taskId]: a } }), true);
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
    const teleopPart = teleop.current;
    editSession((sess, prev) => {
      let np: Progress = prev;
      if (r.ok) {
        if (!sess.wrong.includes(taskId) && !sess.firstTryOk.includes(taskId)) sess.firstTryOk.push(taskId);
        sess.solved += 1;
        sess.drafts[taskId] = ans;
        sess.checkedPos = sess.pos;
        if (np.review[taskId]) np = recordReviewSuccess(np, taskId, day, kind === 'review' || kind === 'practice' || kind === 'daily');
        // исправленная ошибка вернётся ещё раз в конце урока — этап закрепления
        if (sess.wrong.includes(taskId) && !sess.requeued.includes(taskId)) {
          sess.requeued.push(taskId);
          sess.queue.push(taskId);
        }
        // Финал: принятая AUTO-программа задаёт поле для TELEOP и первую часть записи заезда.
        if (kind === 'mission' && id === FINAL && task.type === 'program' && ans.type === 'program') {
          const run = runProgram(getScenario(task.scenario), ans.blocks);
          sess.carry = carryOf(run.world);
          sess.run = { attempt: sess.attempt, auto: autoPart(run.frames), teleop: null, ok: false };
        }
        if (kind === 'mission' && id === FINAL && task.type === 'drive' && sess.carry && sess.run && sess.run.attempt === sess.attempt && teleopPart) {
          sess.run = { ...sess.run, teleop: teleopPart, ok: true };
        }
      } else {
        if (!sess.wrong.includes(taskId)) sess.wrong.push(taskId);
        np = recordMistake(np, taskId, day);
      }
      return putSession(np, sess);
    });
  };

  const next = () => {
    const day = today();
    const last = s.pos >= s.queue.length - 1;
    if (!last) {
      editSession((sess, prev) => {
        const drafts = { ...sess.drafts };
        if (sess.queue.indexOf(taskId, sess.pos + 1) > -1) delete drafts[taskId];
        return putSession(prev, { ...sess, pos: sess.pos + 1, drafts, checkedPos: null });
      });
      return;
    }
    // завершение: удаляется только черновик этого занятия
    const unique = Array.from(new Set(s.queue));
    const stats = { firstTry: s.firstTryOk.filter((x) => unique.includes(x)).length, total: unique.length, hints: s.hints };
    const meta = { wrong: s.wrong, attempt: s.attempt, stats };
    update((prev) => {
      const sess = prev.sessions[key] ?? s;
      if (kind === 'lesson') return completeLesson(prev, id, stats, day, meta).p;
      if (kind === 'mission') return completeMission(prev, id, day, sess.wrong.length, { ...meta, run: id === FINAL ? sess.run : undefined }).p;
      return completeReview(prev, day, sess.solved, { ...meta, kind: kind as 'review' | 'practice' | 'daily' }).p;
    });
    if (p.sound) sfx.stamp();
    go(`result/${kind}/${id}`, true);
  };

  /** Финал: вернуться к AUTO. Новая попытка — старая запись заезда не подхватывается. */
  const reprogram = () => {
    const autoPos = s.queue.findIndex((q) => findTask(q)?.task.type === 'program');
    if (autoPos < 0) return;
    editSession((sess, prev) => {
      const { carry: _c, run: _r, ...rest } = sess;
      void _c;
      void _r;
      return putSession(prev, { ...rest, pos: autoPos, checkedPos: null, attempt: newAttempt() });
    });
  };

  const useHint = () => {
    if (!hintOpen) {
      editSession((sess, prev) => putSession(prev, { ...sess, hints: sess.hints + 1 }));
      // подсказка видна даже на длинном экране
      requestAnimationFrame(() => hintRef.current?.scrollIntoView({ block: 'nearest', behavior: 'smooth' }));
    }
    setHintOpen(!hintOpen);
  };

  /** После «Попробовать ещё» поднимаем область ответа над нижней панелью, если она ушла под неё. */
  const revealTask = () =>
    // два кадра: сначала React убирает разбор и панель становится ниже
    requestAnimationFrame(() =>
      requestAnimationFrame(() => {
        const el = taskRef.current;
        const bar = document.querySelector('[data-actionbar]');
        if (!el || !bar) return;
        const r = el.getBoundingClientRect();
        const over = r.bottom - bar.getBoundingClientRect().top + 12;
        const room = r.top - 70;
        const calm = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
        if (over > 0 && room > 0) window.scrollBy({ top: Math.min(over, room), behavior: calm ? 'auto' : 'smooth' });
      }),
    );

  const pct = Math.round((Math.min(s.pos, base) / Math.max(1, base)) * 100);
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
  // Для альтернативного верного решения в финале не утверждаем, что эталон — единственный путь.
  const okText = result?.ok ? (task.type === 'program' && kind === 'mission' && id === FINAL ? t('finalAutoOk') : tx(task.explain)) : '';

  const lockedView = !!result?.ok;
  const isFirstOfLesson = kind === 'lesson' && s.pos === 0;
  const showIntroBtn = kind === 'lesson' && hasIntro(id);
  return (
    <div className="lesson">
      <div className="lesson-top">
        <button className="iconbtn" onClick={() => go('')} aria-label={t('exitSave')} title={t('exitSave')}>
          <svg viewBox="0 0 24 24" width="22" height="22" className="navicon">
            <path d="M6 6l12 12M18 6L6 18" />
          </svg>
        </button>
        <div className={'pbar' + (inConsolidation ? ' full' : '')} role="progressbar" aria-label={t('progressLabel')} aria-valuenow={pct} aria-valuemin={0} aria-valuemax={100}>
          <i style={{ width: `${Math.max(4, pct)}%` }} />
        </div>
        <LangSelect value={p.lang} onChange={(l) => update((prev) => ({ ...prev, lang: l }))} />
      </div>
      <main className="lesson-body" id="main" tabIndex={-1} data-task={task.id}>
        <div className="task-kicker">
          <span>{title}</span>
          <span aria-hidden="true">·</span>
          <span className="tnum">{inConsolidation ? t('consolidate', { i: s.pos - base + 1, n: s.queue.length - base }) : t('taskOf', { i: s.pos + 1, n: base })}</span>
        </div>
        {kind === 'lesson' && isFirstOfLesson && hasIntro(id) && !lockedView && <LessonIntro lessonId={id} compact />}
        <h1 className="prompt">{tx(task.prompt)}</h1>
        {entry?.owner === FINAL && (task.type === 'program' || task.type === 'drive') && (
          <div className={'mode-banner ' + (task.type === 'program' ? 'auto' : 'teleop')} role="status">
            {task.type === 'program' ? t('finalAuto') : t('finalTeleop')}
          </div>
        )}
        <div className="task-tools">
          <p className="ins">{task.type === 'place' && task.slots.length > 1 && task.slots.every((sl) => sl.accepts.join() === task.slots[0]!.accepts.join()) ? t('ins.placeWhole') : t(`ins.${task.type}` as 'ins.choice')}</p>
          {showIntroBtn && !isFirstOfLesson && (
            <button className="linklike small" onClick={() => setIntroOpen(true)}>
              {t('howItWorks')}
            </button>
          )}
        </div>
        {task.terms && task.terms.length > 0 && (
          <details className="terms">
            <summary>{t('termsCount', { n: task.terms.length })}</summary>
            <div className="term-list">
              {task.terms.map((tid) => (
                <button key={tid} className="term-chip" onClick={() => setTerm(tid)}>
                  <TermName id={tid} />
                </button>
              ))}
            </div>
          </details>
        )}
        {needAuto ? (
          <div className="panel" role="status">
            <p>{t('needAutoFirst')}</p>
            <button className="btn" style={{ marginTop: 10 }} onClick={reprogram}>
              {t('reprogramAuto')}
            </button>
          </div>
        ) : (
          <div key={`${taskId}-${s.pos}-${task.type === 'drive' ? attempt : 0}`} ref={taskRef}>
            <TaskView
              task={task}
              answer={answer}
              set={setAnswer}
              result={result}
              locked={lockedView}
              order={s.order[taskId]}
              scenario={teleopSc}
              startLabel={trainingStart ? t('trainingStart') : carry ? t('teleopFromAuto') : undefined}
              onTeleop={(part) => {
                teleop.current = part;
              }}
            />
          </div>
        )}
        {kind === 'mission' && id === FINAL && task.type === 'drive' && carry && !lockedView && (
          <p style={{ marginTop: 10 }}>
            <button className="linklike" onClick={reprogram}>
              {t('reprogramAuto')}
            </button>
          </p>
        )}
        <div ref={hintRef}>
          {hintOpen && (
            <div className="hintbox" role="note">
              <b>{t('hint')}: </b>
              {tx(task.hint)}
            </div>
          )}
        </div>
        {src && (
          <p className="source">
            {t('learnMore')}:{' '}
            <a href={src.url} target="_blank" rel="noopener noreferrer" onClick={(e) => !navigator.onLine && (e.preventDefault(), setNotice(t('offlineLink')))}>
              {src.title}
            </a>
          </p>
        )}
      </main>
      <div ref={barRef} className={'actionbar' + (result ? (result.ok ? ' ok' : ' bad') : '')} data-actionbar>
        {result && (
          <div className={'feedback ' + (result.ok ? 'ok' : 'bad')} role="status" aria-live="assertive">
            <div className={result.ok ? 'stamp-hit' : ''}>{result.ok ? <Stamp size={52} /> : <Swallow pose="tilt" size={56} />}</div>
            <div className="scroll">
              <div className="verdict">{result.ok ? t('correct') : t('wrong')}</div>
              <p>{result.ok ? okText : feedback}</p>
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
          {!result && !needAuto && (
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
                revealTask();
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
      {introOpen && <LessonIntro lessonId={id} dialog onClose={() => setIntroOpen(false)} />}
    </div>
  );
}

function Locked({ id }: { id: string }) {
  const { t, tx } = useT();
  const l = lessonById(id);
  const m = missionById(id);
  return (
    <div className="wrap" style={{ paddingTop: 40 }}>
      <h1>{tx(l?.title ?? m?.title) || t('notFound')}</h1>
      <p className="lead" style={{ marginTop: 8 }}>
        {l ? t('lockedLesson') : m ? t('lockedMission') : ''}
      </p>
      {l && hasIntro(l.id) && (
        <div style={{ marginTop: 16 }}>
          <LessonIntro lessonId={l.id} />
        </div>
      )}
      <button className="btn" style={{ marginTop: 16 }} onClick={() => go('')}>
        {t('toRoute')}
      </button>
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
