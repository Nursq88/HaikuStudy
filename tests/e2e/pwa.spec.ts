import { expect, test, type Page } from '@playwright/test';
import { spawn, type ChildProcess } from 'node:child_process';
import { cpSync, readFileSync, renameSync, writeFileSync } from 'node:fs';
import { answerCorrectly, check, currentTask, next, progress, ui } from './helpers';

/* Обновление PWA A→B на отдельном сервере с копией сборки: так можно подменить sw.js и index.html,
 * не трогая общий сервер остальных тестов. */
const PORT = 4191;
const BASE = `http://127.0.0.1:${PORT}/HaikuStudy/`;

let server: ChildProcess | undefined;
let dir = '';

test.describe.configure({ mode: 'serial' });

test.beforeAll(async ({ browserName }, info) => {
  if (browserName !== 'chromium') return;
  dir = info.outputPath('site');
  cpSync('dist', dir, { recursive: true });
  server = spawn(process.execPath, ['scripts/serve.mjs', dir, String(PORT), '/HaikuStudy/'], { stdio: 'ignore' });
  for (let i = 0; i < 50; i++) {
    const ok = await fetch(BASE)
      .then((r) => r.ok)
      .catch(() => false);
    if (ok) return;
    await new Promise((r) => setTimeout(r, 100));
  }
  throw new Error('сервер копии не поднялся');
});

test.afterAll(() => {
  server?.kill();
});

const cacheKeys = (page: Page) => page.evaluate(() => caches.keys());

test('PWA: обновление A→B посреди урока сохраняет позицию, чистит только свои кэши, ошибки не кэширует', async ({ page, context, browserName }) => {
  test.skip(browserName !== 'chromium', 'service worker проверяем в Chromium');
  await page.addInitScript(() => {
    if (!sessionStorage.getItem('hs-init')) {
      localStorage.clear();
      sessionStorage.setItem('hs-init', '1');
    }
  });
  await page.goto(BASE);
  await page.evaluate(() => navigator.serviceWorker.ready);
  await expect.poll(() => page.evaluate(() => !!navigator.serviceWorker.controller)).toBe(true);

  // чужой кэш на том же домене: обновление не должно его трогать
  await page.evaluate(async () => {
    const c = await caches.open('other-app-v1');
    await c.put('/other/x', new Response('x'));
  });
  const keysA = await cacheKeys(page);
  const mine = keysA.filter((k) => k.startsWith('haikustudy:/HaikuStudy/:'));
  expect(mine).toHaveLength(1);
  const verA = mine[0]!;

  // незаконченный урок: два задания решены, третье открыто
  await page.goto(BASE + '#/lesson/s1-l1');
  for (let i = 0; i < 2; i++) {
    await answerCorrectly(page);
    await check(page);
    await next(page);
  }
  const before = await currentTask(page);

  // версия B: другой хэш в sw.js
  const swPath = `${dir}/sw.js`;
  const sw = readFileSync(swPath, 'utf8');
  const verHash = verA.split(':').pop()!;
  expect(sw).toContain(verHash);
  writeFileSync(swPath, sw.replace(verHash, 'b0b0b0b0b0b0b0b0'));

  await page.evaluate(async () => {
    const reg = await navigator.serviceWorker.getRegistration();
    await reg?.update();
  });
  // игроку предлагают обновиться, а не перезагружают страницу посреди задания
  const updateBtn = page.getByRole('button', { name: ui('updateNow'), exact: true });
  await expect(updateBtn).toBeVisible({ timeout: 15_000 });
  await expect(page.locator(`main[data-task="${before.id}"]`)).toBeVisible();
  await Promise.all([page.waitForEvent('load'), updateBtn.click()]);

  await expect(page.locator(`main[data-task="${before.id}"]`)).toBeVisible();
  await expect(page.getByText(/3\s*\/\s*5|3 из 5/)).toBeVisible();
  const p = await progress(page);
  expect(p.lessons['s1-l1']?.done ?? false).toBe(false);

  await expect
    .poll(async () => (await cacheKeys(page)).sort())
    .toEqual(['haikustudy:/HaikuStudy/:b0b0b0b0b0b0b0b0', 'other-app-v1'].sort());

  // страница ошибки сервера не подменяет оболочку и не попадает в кэш
  renameSync(`${dir}/index.html`, `${dir}/index.html.off`);
  await page.reload();
  await expect(page.locator(`main[data-task="${before.id}"]`)).toBeVisible();
  const cached = await page.evaluate(async () => {
    const r = await caches.match('./index.html', { ignoreSearch: true });
    return r ? (await r.text()).includes('id="root"') : false;
  });
  expect(cached).toBe(true);
  renameSync(`${dir}/index.html.off`, `${dir}/index.html`);

  // офлайн из подпапки после обновления
  await context.setOffline(true);
  await page.goto(BASE + '#/glossary');
  await expect(page.getByRole('searchbox').or(page.getByRole('textbox')).first()).toBeVisible();
  await page.goto(BASE + '#/lesson/s1-l1');
  await expect(page.locator(`main[data-task="${before.id}"]`)).toBeVisible();
  await context.setOffline(false);
});
