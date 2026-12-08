import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import './styles/fonts.css';
import './styles/global.css';
import { App } from './ui/App';

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
);

// PWA: офлайн после первой загрузки и безопасное обновление (новая версия ждёт подтверждения игрока).
if ('serviceWorker' in navigator && import.meta.env.PROD) {
  window.addEventListener('load', () => {
    navigator.serviceWorker
      .register('./sw.js')
      .then((reg) => {
        const announce = (w: ServiceWorker | null) => {
          if (w && navigator.serviceWorker.controller) window.dispatchEvent(new CustomEvent('hs-update', { detail: w }));
        };
        if (reg.waiting) announce(reg.waiting);
        reg.addEventListener('updatefound', () => {
          const w = reg.installing;
          w?.addEventListener('statechange', () => {
            if (w.state === 'installed') announce(w);
          });
        });
      })
      .catch(() => {
        /* без SW игра просто работает онлайн */
      });
    let reloaded = false;
    // Перезагрузка нужна только при обновлении версии. При первом визите SW просто берёт страницу под контроль,
    // а следующая смена контроллера в этой же вкладке — уже обновление, и страницу нужно перезагрузить.
    let controlled = !!navigator.serviceWorker.controller;
    navigator.serviceWorker.addEventListener('controllerchange', () => {
      if (!controlled) {
        controlled = true;
        return;
      }
      if (reloaded) return;
      reloaded = true;
      window.location.reload();
    });
  });
}
