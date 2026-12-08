import { useEffect, useMemo, useRef, useState } from 'react';
import qrcode from 'qrcode-generator';
import { useT } from '../i18n';
import { Dialog } from './common';
import { isLocalHost } from '../engine/challenge';

export function qrPath(text: string) {
  const qr = qrcode(0, 'M');
  qr.addData(text);
  qr.make();
  const n = qr.getModuleCount();
  let d = '';
  for (let r = 0; r < n; r++) for (let c = 0; c < n; c++) if (qr.isDark(r, c)) d += `M${c + 4} ${r + 4}h1v1h-1z`;
  return { d, size: n + 8 };
}

export function QrSvg({ text, label }: { text: string; label: string }) {
  const { d, size } = useMemo(() => qrPath(text), [text]);
  return (
    <svg viewBox={`0 0 ${size} ${size}`} role="img" aria-label={label} shapeRendering="crispEdges">
      <rect width={size} height={size} fill="#fff" />
      <path d={d} fill="#19282B" />
    </svg>
  );
}

export function shareUrl(path: string) {
  const { origin, pathname } = window.location;
  return `${origin}${pathname}#/${path}`;
}

/** Копирование с честным результатом: true только если текст действительно попал в буфер. */
export async function copyText(text: string): Promise<boolean> {
  try {
    if (navigator.clipboard?.writeText) {
      await navigator.clipboard.writeText(text);
      return true;
    }
  } catch {
    /* ниже — запасной способ */
  }
  const ta = document.createElement('textarea');
  ta.value = text;
  ta.setAttribute('readonly', '');
  ta.style.position = 'fixed';
  ta.style.opacity = '0';
  document.body.appendChild(ta);
  ta.select();
  let ok: boolean;
  try {
    ok = document.execCommand('copy');
  } catch {
    ok = false;
  }
  ta.remove();
  return ok;
}

export function ShareDialog({ path, onClose, goalText }: { path: string; onClose: () => void; goalText: string }) {
  const { t } = useT();
  const url = shareUrl(path);
  const [copied, setCopied] = useState<'ok' | 'fail' | null>(null);
  const urlRef = useRef<HTMLParagraphElement>(null);
  const [big, setBig] = useState(false);
  const local = isLocalHost(window.location.hostname);
  useEffect(() => {
    if (!big) return;
    const k = (e: KeyboardEvent) => e.key === 'Escape' && setBig(false);
    window.addEventListener('keydown', k);
    return () => window.removeEventListener('keydown', k);
  }, [big]);
  const copy = async () => {
    const ok = await copyText(url);
    setCopied(ok ? 'ok' : 'fail');
    if (!ok && urlRef.current) {
      // выделяем ссылку, чтобы её можно было скопировать вручную
      const r = document.createRange();
      r.selectNodeContents(urlRef.current);
      const sel = window.getSelection();
      sel?.removeAllRanges();
      sel?.addRange(r);
    }
  };
  const share = async () => {
    try {
      await navigator.share({ title: 'HaikuStudy', text: goalText, url });
    } catch {
      /* отменено игроком */
    }
  };
  return (
    <Dialog title={t('shareTitle')} onClose={onClose}>
      <p className="note">{t('shareLead')}</p>
      <p style={{ marginTop: 8, fontWeight: 600 }}>{goalText}</p>
      {local && <p className="warn">{t('localhostWarn')}</p>}
      <div className="qr">
        <QrSvg text={url} label={url} />
      </div>
      <p className="mono note" ref={urlRef} style={{ wordBreak: 'break-all', fontSize: '0.8rem' }}>
        {url}
      </p>
      <div className="toolbar">
        <button className="btn small" onClick={copy}>
          {copied === 'ok' ? t('copied') : t('copyLink')}
        </button>
        {copied === 'fail' && (
          <span role="status" className="warn">
            {t('copyFailed')}
          </span>
        )}
        {typeof navigator.share === 'function' && (
          <button className="btn quiet" onClick={share}>
            {t('shareSystem')}
          </button>
        )}
        <button className="btn quiet" onClick={() => setBig(true)}>
          {t('bigQr')}
        </button>
      </div>
      {big && (
        <div className="qr-big" role="dialog" aria-modal="true" aria-label={t('bigQr')} onClick={() => setBig(false)}>
          <div style={{ textAlign: 'center' }}>
            <QrSvg text={url} label={url} />
            <p style={{ fontFamily: 'var(--font-head)', fontWeight: 800, fontSize: '1.6rem', marginTop: 10 }}>HaikuStudy · {goalText}</p>
            {local && <p className="warn">{t('localhostWarn')}</p>}
          </div>
        </div>
      )}
    </Dialog>
  );
}
