import { useRef, useState } from 'react';
import { LESSONS, SECTIONS } from '../../content/course';
import { DAILY_GOAL_XP, STAMPS, currentStreak, emptyProgress, exportJson, longestStreak } from '../../engine/progress';
import { lastNDays } from '../../engine/dates';
import { installedCount } from '../../engine/unlock';
import { clearAll, parseImportReport, type ImportReport } from '../../engine/storage';
import { useT } from '../../i18n';
import type { UiKey } from '../../i18n/ui';
import { Robot } from '../../art/Robot';
import { Stamp } from '../../art/Stamp';
import { Dialog } from '../common';
import { useStore } from '../store';
import { href } from '../router';

export default function Profile() {
  const { p, update, replace, today } = useStore();
  const { t, tx, num, lang } = useT();
  const day = today();
  const inst = installedCount(p);
  const week = lastNDays(day, 7);
  const maxXp = Math.max(10, ...week.map((d) => p.activity[d]?.xp ?? 0));
  const todayXp = p.activity[day]?.xp ?? 0;
  const fileRef = useRef<HTMLInputElement>(null);
  const [pending, setPending] = useState<ImportReport | null>(null);
  const [msg, setMsg] = useState('');
  const [askReset, setAskReset] = useState(false);
  const doExport = () => {
    const blob = new Blob([exportJson(p)], { type: 'application/json' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = `haikustudy-progress-${day}.json`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(a.href), 1000);
  };
  const onFile = async (f: File | undefined) => {
    if (!f) return;
    if (f.size > 1_000_000) {
      setMsg(t('importBad'));
      return;
    }
    const parsed = parseImportReport(await f.text());
    if (!parsed) setMsg(t('importBad'));
    else setPending(parsed);
    if (fileRef.current) fileRef.current.value = '';
  };
  const dayName = (d: string) => {
    const [y, m, dd] = d.split('-').map(Number) as [number, number, number];
    return new Intl.DateTimeFormat(lang === 'en' ? 'en-GB' : lang === 'kk' ? 'kk-KZ' : 'ru-RU', { weekday: 'short' }).format(new Date(y, m - 1, dd));
  };
  const doneLessons = LESSONS.filter((l) => p.lessons[l.id]?.done);
  return (
    <div className="wrap">
      <div className="page-title">
        <h1>{t('profileTitle')}</h1>
      </div>
      <Robot installed={inst} className="robot" title={t('robotAlt', { n: inst })} />
      <div className="stats">
        <div>
          <b>{num(p.xp)}</b>
          <span>{t('totalXp')}</span>
        </div>
        <div>
          <b>{currentStreak(p, day)}</b>
          <span>{t('streakNow')}</span>
        </div>
        <div>
          <b>{Math.max(p.bestStreak, longestStreak(p))}</b>
          <span>{t('streakBest')}</span>
        </div>
      </div>
      <section className="panel">
        <p style={{ fontWeight: 650 }} className="tnum">
          {t('todayGoal', { a: Math.min(todayXp, DAILY_GOAL_XP), b: DAILY_GOAL_XP })}
        </p>
        <div className="meter" style={{ marginTop: 6 }}>
          <i style={{ width: `${Math.min(100, (todayXp / DAILY_GOAL_XP) * 100)}%` }} />
        </div>
        <h2 style={{ marginTop: 14 }}>{t('week')}</h2>
        <div className="weekbars" role="img" aria-label={week.map((d) => `${dayName(d)}: ${p.activity[d]?.xp ?? 0} XP`).join(', ')}>
          {week.map((d) => {
            const xp = p.activity[d]?.xp ?? 0;
            const active = !!p.activity[d];
            return (
              <div key={d}>
                <span className="tnum">{xp || ''}</span>
                <i className={active ? '' : 'zero'} style={{ height: `${active ? Math.max(6, (xp / maxXp) * 70) : 2}px` }} />
                <span>{dayName(d)}</span>
              </div>
            );
          })}
        </div>
      </section>
      <section className="panel">
        <h2>{t('sections')}</h2>
        <ul className="secprog">
          {SECTIONS.map((s) => {
            const n = s.lessons.filter((l) => p.lessons[l.id]?.done).length + (p.missions[s.mission.id]?.done ? 1 : 0);
            return (
              <li key={s.id}>
                <span>
                  {s.n}. {tx(s.title)}
                </span>
                <span className="meter" aria-label={`${n}/4`}>
                  <i style={{ width: `${(n / 4) * 100}%` }} />
                </span>
              </li>
            );
          })}
        </ul>
      </section>
      <section className="panel">
        <h2>{t('skills')}</h2>
        {doneLessons.length === 0 ? (
          <p className="note">{t('noSkills')}</p>
        ) : (
          <ul style={{ paddingLeft: 18, margin: '6px 0 0' }}>
            {doneLessons.map((l) => (
              <li key={l.id}>{tx(l.learn)}</li>
            ))}
          </ul>
        )}
      </section>
      <section className="panel">
        <h2>{t('stamps')}</h2>
        <div className="stampgrid" style={{ marginTop: 8 }}>
          {STAMPS.map((s) => (
            <div key={s} className="item">
              <Stamp size={50} faded={!p.stamps[s]} label={t(`stamp.${s}` as UiKey)} />
              <span>
                <b>{t(`stamp.${s}` as UiKey)}</b>
                {p.stamps[s] ? <span className="tnum">{p.stamps[s]}</span> : <span className="note">{t(`stampc.${s}` as UiKey)}</span>}
              </span>
            </div>
          ))}
        </div>
      </section>
      <section className="panel">
        <h2>{t('data')}</h2>
        <p className="note">{t('storageLocal')}</p>
        <div className="toolbar">
          <button className="btn small" onClick={doExport}>
            {t('exportBtn')}
          </button>
          <button className="btn quiet" onClick={() => fileRef.current?.click()}>
            {t('importBtn')}
          </button>
          <input ref={fileRef} type="file" accept="application/json,.json" hidden onChange={(e) => onFile(e.target.files?.[0])} data-testid="import-file" />
          <button className="btn quiet" onClick={() => setAskReset(true)}>
            {t('resetBtn')}
          </button>
        </div>
        {msg && (
          <p role="status" className="note">
            {msg}
          </p>
        )}
        <label style={{ display: 'flex', gap: 10, alignItems: 'center', minHeight: 44, marginTop: 6 }}>
          <input type="checkbox" checked={p.sound} onChange={(e) => update((prev) => ({ ...prev, sound: e.target.checked }))} style={{ width: 22, height: 22 }} />
          {t('sound')}
        </label>
      </section>
      <section className="panel">
        <h2>{t('about')}</h2>
        <p className="note" style={{ marginTop: 6 }}>
          {t('independent')}
        </p>
        <p className="note" style={{ marginTop: 6 }}>
          {t('sourcesNote')} <a href={href('glossary')}>{t('nav.glossary')}</a>
        </p>
      </section>
      {pending && (
        <Dialog title={t('importBtn')} onClose={() => setPending(null)}>
          <p>{t('importConfirm')}</p>
          <table className="cmp">
            <thead>
              <tr>
                <th />
                <th>{t('importNow')}</th>
                <th>{t('importFile')}</th>
              </tr>
            </thead>
            <tbody>
              <tr>
                <th>{t('statLessons')}</th>
                <td className="tnum">{Object.keys(p.lessons).length}</td>
                <td className="tnum">{Object.keys(pending.p.lessons).length}</td>
              </tr>
              <tr>
                <th>{t('statMissions')}</th>
                <td className="tnum">{Object.keys(p.missions).length}</td>
                <td className="tnum">{Object.keys(pending.p.missions).length}</td>
              </tr>
              <tr>
                <th>XP</th>
                <td className="tnum">{p.xp}</td>
                <td className="tnum">{pending.p.xp}</td>
              </tr>
            </tbody>
          </table>
          {pending.p.xp < p.xp && (
            <p className="why" role="alert">
              {t('importLess')}
            </p>
          )}
          {pending.dropped && (
            <p className="why" role="alert">
              {t('importDropped')}
            </p>
          )}
          <div className="toolbar" style={{ marginTop: 12 }}>
            <button
              className="btn small"
              onClick={() => {
                replace(pending.p);
                setPending(null);
                setMsg(t('importOk'));
              }}
            >
              {t('confirm')}
            </button>
            <button className="btn quiet" onClick={() => setPending(null)}>
              {t('cancel')}
            </button>
          </div>
        </Dialog>
      )}
      {askReset && (
        <Dialog title={t('resetBtn')} onClose={() => setAskReset(false)}>
          <p>{t('resetConfirm')}</p>
          <div className="toolbar" style={{ marginTop: 12 }}>
            <button
              className="btn small"
              onClick={() => {
                clearAll();
                try {
                  for (const k of Object.keys(sessionStorage)) if (k.startsWith('hs-anim:')) sessionStorage.removeItem(k);
                } catch {
                  /* нет sessionStorage */
                }
                replace(emptyProgress(p.lang));
                setAskReset(false);
              }}
            >
              {t('confirmReset')}
            </button>
            <button className="btn quiet" onClick={doExport}>
              {t('exportBtn')}
            </button>
            <button className="btn quiet" onClick={() => setAskReset(false)}>
              {t('cancel')}
            </button>
          </div>
        </Dialog>
      )}
    </div>
  );
}
