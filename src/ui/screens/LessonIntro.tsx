import { INTROS } from '../../content/intros';
import { lessonById } from '../../content/course';
import { useT } from '../../i18n';
import { Dialog, TaskFigure } from '../common';

export const hasIntro = (id: string) => !!INTROS[id];

/**
 * Короткая вводная урока. compact — внутри первого задания: одна мысль сразу видна,
 * пример и рисунок раскрываются, чтобы действие оставалось на первом экране телефона.
 */
export function LessonIntro({ lessonId, compact, dialog, onClose }: { lessonId: string; compact?: boolean; dialog?: boolean; onClose?: () => void }) {
  const { t, tx } = useT();
  const it = INTROS[lessonId];
  if (!it) return null;
  const full = (
    <>
      <p className="intro-idea">{tx(it.idea)}</p>
      <div className="intro-fig">
        <TaskFigure spec={it.fig} label={tx(lessonById(lessonId)?.title)} grid={false} />
      </div>
      <p className="intro-example">{tx(it.example)}</p>
    </>
  );
  if (dialog) {
    return (
      <Dialog title={t('howItWorks')} onClose={onClose ?? (() => {})} wide>
        <div className="intro intro-dialog">{full}</div>
      </Dialog>
    );
  }
  if (compact) {
    return (
      <details className="intro intro-compact">
        <summary>
          <span className="intro-tag">{t('howItWorks')}</span>
          <span className="intro-idea">{tx(it.idea)}</span>
        </summary>
        <div className="intro-fig">
          <TaskFigure spec={it.fig} label={tx(lessonById(lessonId)?.title)} grid={false} />
        </div>
        <p className="intro-example">{tx(it.example)}</p>
      </details>
    );
  }
  return (
    <div className="intro">
      <div className="intro-tag">{t('howItWorks')}</div>
      {full}
    </div>
  );
}
