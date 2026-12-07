import { useMemo, useState } from 'react';
import { GLOSSARY } from '../../content/glossary';
import { lessonById } from '../../content/course';
import { LANGS } from '../../content/types';
import { useT } from '../../i18n';
import { Dialog, MiniFigure } from '../common';
import { href } from '../router';
import { isUnlocked } from '../../engine/unlock';
import { useStore } from '../store';

export function TermDialog({ id, onClose }: { id: string; onClose: () => void }) {
  const { tx } = useT();
  const term = GLOSSARY.find((g) => g.id === id);
  if (!term) return null;
  return (
    <Dialog title={tx(term.term)} onClose={onClose}>
      <p className="note" lang="en">
        {term.en}
      </p>
      {term.fig && (
        <div style={{ maxWidth: 320, margin: '8px auto' }}>
          <MiniFigure spec={term.fig} />
        </div>
      )}
      <p>{tx(term.def)}</p>
    </Dialog>
  );
}

export function Glossary() {
  const { t, tx } = useT();
  const { p } = useStore();
  const [q, setQ] = useState('');
  const list = useMemo(() => {
    const s = q.trim().toLowerCase();
    if (!s) return GLOSSARY;
    return GLOSSARY.filter((g) => [g.en, ...LANGS.map((l) => g.term[l]), ...LANGS.map((l) => g.def[l])].some((x) => x.toLowerCase().includes(s)));
  }, [q]);
  return (
    <div className="wrap glossary">
      <div className="page-title">
        <h1>{t('glossaryTitle')}</h1>
      </div>
      <label>
        <span className="sr-only">{t('glossarySearch')}</span>
        <input type="search" placeholder={t('glossarySearch')} value={q} onChange={(e) => setQ(e.target.value)} />
      </label>
      <p className="note" style={{ marginTop: 6 }} aria-live="polite">
        {list.length} / {GLOSSARY.length}
      </p>
      {list.length === 0 && <p>{t('glossaryEmpty')}</p>}
      <ul className="gl-list">
        {list.map((g) => {
          const lesson = lessonById(g.lesson);
          return (
            <li key={g.id} id={'term-' + g.id}>
              <div>{g.fig ? <MiniFigure spec={g.fig} /> : null}</div>
              <div>
                <h2 style={{ fontSize: '1.02rem' }}>{tx(g.term)}</h2>
                <div className="en" lang="en">
                  {g.en}
                </div>
                <p style={{ marginTop: 4 }}>{tx(g.def)}</p>
                {lesson && isUnlocked(p, lesson.id) && (
                  <a href={href('lesson/' + lesson.id)} className="note">
                    {t('toLesson')}: {tx(lesson.title)}
                  </a>
                )}
                {lesson && !isUnlocked(p, lesson.id) && <span className="note">{tx(lesson.title)}</span>}
              </div>
            </li>
          );
        })}
      </ul>
    </div>
  );
}
