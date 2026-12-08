import { Component, lazy, Suspense, useEffect, useState, type ReactNode } from 'react';
import { LangCtx, daysWord, useT } from '../i18n';
import { StoreProvider, useStore } from './store';
import { useRoute, href, go } from './router';
import { LangSelect, NavIcon } from './common';
import { SwallowMark } from '../art/Swallow';
import { Home } from './screens/Home';
import { LessonPlayer } from './screens/LessonPlayer';
import { Result } from './screens/Result';
import { Glossary } from './screens/Glossary';
import { currentStreak } from '../engine/progress';
import type { SessionKind } from '../engine/progress';

const Workshop = lazy(() => import('./screens/Workshop'));
const Review = lazy(() => import('./screens/Review'));
const Profile = lazy(() => import('./screens/Profile'));
const Challenge = lazy(() => import('./screens/Challenge'));
const MyRobot = lazy(() => import('./screens/MyRobot'));
const DevGallery = import.meta.env.DEV ? lazy(() => import('./screens/DevGallery')) : null;

class Boundary extends Component<{ children: ReactNode; reset: string }, { err: boolean; key: string }> {
  state = { err: false, key: this.props.reset };
  static getDerivedStateFromError() {
    return { err: true };
  }
  static getDerivedStateFromProps(p: { reset: string }, s: { err: boolean; key: string }) {
    return p.reset !== s.key ? { err: false, key: p.reset } : null;
  }
  componentDidCatch(e: unknown) {
    console.error('HaikuStudy screen error', e);
  }
  render() {
    return this.state.err ? <Crash /> : this.props.children;
  }
}

function Crash() {
  const { t } = useT();
  return (
    <div className="wrap" style={{ paddingTop: 40 }}>
      <h1>{t('crashTitle')}</h1>
      <p className="lead">{t('crashText')}</p>
      <button className="btn" style={{ marginTop: 18 }} onClick={() => go('')}>
        {t('crashHome')}
      </button>
    </div>
  );
}

function TopBar() {
  const { p, update, today } = useStore();
  const { t, lang } = useT();
  const streak = currentStreak(p, today());
  const active = !!p.activity[today()];
  const label = `${t('streakDays', { n: streak, d: daysWord(streak, lang) })} · ${t('xp', { n: p.xp })}`;
  return (
    <header className="topbar">
      <a className="brand" href={href('')} aria-label="HaikuStudy — Haiku Robotics">
        <SwallowMark size={40} tile={false} className="brand-mark" />
        <span>
          <span className="wordmark">
            Haiku<b>Study</b>
          </span>
          <small>{t('byline')}</small>
        </span>
      </a>
      <span className="spacer" />
      <a className={'streak' + (active ? ' on' : '')} href={href('profile')} aria-label={label} title={label}>
        <svg viewBox="0 0 20 20" width="18" height="18" aria-hidden="true">
          {/* серия: листок календаря с отметкой */}
          <rect x="3" y="4" width="14" height="13" rx="2" fill="none" stroke="currentColor" strokeWidth="1.8" />
          <path d="M3 8h14M7 2.5v3M13 2.5v3" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />
          <path d="M7 12.5l2 2 4-4" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
        {streak > 0 && (
          <span className="tnum streak-days">
            {streak} {daysWord(streak, lang)}
          </span>
        )}
        <span className={'tnum' + (streak > 0 ? ' xp-chip' : '')}>{p.xp} XP</span>
      </a>
      <LangSelect value={p.lang} onChange={(l) => update((prev) => ({ ...prev, lang: l }))} />
    </header>
  );
}

/** Переход к содержимому без смены маршрута: фокус на <main>, hash не трогаем. */
function SkipLink() {
  return (
    <a
      className="skip"
      href="#main"
      onClick={(e) => {
        e.preventDefault();
        const m = document.getElementById('main');
        m?.focus();
        m?.scrollIntoView({ block: 'start' });
      }}
    >
      <SkipText />
    </a>
  );
}

function Nav({ where, side }: { where: string; side?: boolean }) {
  const { t } = useT();
  const items = [
    ['', 'course', t('nav.course')],
    ['workshop', 'workshop', t('nav.workshop')],
    ['review', 'review', t('nav.review')],
    ['profile', 'profile', t('nav.profile')],
    ...(side ? [['glossary', 'glossary', t('nav.glossary')]] : []),
  ] as const;
  return (
    <nav className={side ? 'sidenav' : 'bottomnav'} aria-label="HaikuStudy">
      {items.map(([path, icon, label]) => (
        <a key={path} href={href(path)} aria-current={where === path ? 'page' : undefined}>
          <NavIcon name={icon as 'course'} />
          <span>{label}</span>
        </a>
      ))}
    </nav>
  );
}

function Banners() {
  const { storageOk, corrupt } = useStore();
  const { t } = useT();
  const [upd, setUpd] = useState<ServiceWorker | null>(null);
  const [hideCorrupt, setHideCorrupt] = useState(false);
  useEffect(() => {
    const on = (e: Event) => setUpd((e as CustomEvent<ServiceWorker>).detail);
    window.addEventListener('hs-update', on);
    return () => window.removeEventListener('hs-update', on);
  }, []);
  return (
    <>
      {!storageOk && <div className="banner" role="alert">{t('storageFail')}</div>}
      {corrupt && !hideCorrupt && (
        <div className="banner" role="alert">
          <span>{t('corruptNote')}</span>
          <button className="btn small ghost" onClick={() => setHideCorrupt(true)}>
            {t('close')}
          </button>
        </div>
      )}
      {upd && (
        <div className="banner" role="status">
          <span>{t('updateReady')}</span>
          <button
            className="btn small"
            onClick={() => {
              upd.postMessage('skip-waiting');
            }}
          >
            {t('updateNow')}
          </button>
        </div>
      )}
    </>
  );
}

function Shell() {
  const { p } = useStore();
  const route = useRoute();
  const [head, a, b] = route;
  const full = head === 'lesson' || head === 'mission' || head === 'practice' || head === 'daily' || (head === 'review' && a === 'go') || head === 'result';
  let screen: ReactNode;
  let where = head ?? '';
  if (!head) screen = <Home />;
  else if (head === 'lesson' && a) screen = <LessonPlayer key={'l' + a} kind="lesson" id={a} />;
  else if (head === 'mission' && a) screen = <LessonPlayer key={'m' + a} kind="mission" id={a} />;
  else if (head === 'review' && a === 'go') screen = <LessonPlayer key="rv" kind="review" id="review" />;
  else if (head === 'practice') screen = <LessonPlayer key="pr" kind="practice" id="practice" />;
  else if (head === 'daily') screen = <LessonPlayer key="dl" kind="daily" id="daily" />;
  else if (head === 'robot') screen = <MyRobot node={a} />;
  else if (head === 'result' && a && b) screen = <Result kind={a as SessionKind} id={b} />;
  else if (head === 'workshop') screen = <Workshop bench={a} seed={b} />;
  else if (head === 'review') screen = <Review />;
  else if (head === 'profile') screen = <Profile />;
  else if (head === 'glossary') screen = <Glossary />;
  else if (head === 'c') screen = <Challenge key={route.join('/')} parts={route.slice(1)} />;
  else if (head === 'dev' && DevGallery) screen = <DevGallery section={a} solved={b === 'solved'} />;
  else {
    where = '';
    screen = <Home />;
  }
  return (
    <LangCtx.Provider value={p.lang}>
      <Banners />
      {full ? (
        <Boundary reset={route.join('/')}>
          <Suspense fallback={null}>{screen}</Suspense>
        </Boundary>
      ) : (
        <div className="app withnav">
          <SkipLink />
          <TopBar />
          <Nav where={where} side />
          <main className="main" id="main" tabIndex={-1}>
            <Boundary reset={route.join('/')}>
              <Suspense fallback={null}>{screen}</Suspense>
            </Boundary>
          </main>
          <Nav where={where} />
        </div>
      )}
    </LangCtx.Provider>
  );
}

function SkipText() {
  const { t } = useT();
  return <>{t('skip')}</>;
}

export function App() {
  return (
    <StoreProvider>
      <Shell />
    </StoreProvider>
  );
}
