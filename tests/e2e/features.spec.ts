import { expect, test } from '@playwright/test';
import { readFileSync } from 'node:fs';
import { LESSONS, MISSIONS } from '../../src/content/course';
import { completeLesson, completeMission, emptyProgress, type Progress } from '../../src/engine/progress';
import { answerCorrectly, check, fresh, next, progress, solveUntilResult, ui } from './helpers';

const DAY = '2026-01-10';

/** Профиль, где пройдено всё до указанного места маршрута. */
function doneUpTo(stopBefore?: string): Progress {
  let p = emptyProgress();
  for (const s of ['s1', 's2', 's3', 's4', 's5', 's6', 's7', 's8']) {
    for (const l of LESSONS.filter((x) => x.id.startsWith(s + '-'))) {
      if (l.id === stopBefore) return p;
      p = completeLesson(p, l.id, { firstTry: 5, total: 5, hints: 0 }, DAY).p;
    }
    const m = MISSIONS.find((x) => x.id === s + '-m')!;
    if (m.id === stopBefore) return p;
    p = completeMission(p, m.id, DAY).p;
  }
  return p;
}

test('повторение: задание к сроку решается, бонус +5 XP один раз за день', async ({ page }) => {
  const p = doneUpTo('s1-l2');
  p.review['s1-l1-t2'] = { stage: 1, due: '2026-01-11', lapses: 1, done: false };
  await fresh(page, p);
  await page.goto('./#/review');
  await page.getByRole('button', { name: /Начать тренировку/ }).click();
  await solveUntilResult(page);
  await expect.poll(async () => (await progress(page)).xp).toBe(p.xp + 5);
  expect((await progress(page)).review['s1-l1-t2'].stage).toBe(2);
  // свободная тренировка в тот же день бонус не даёт
  await page.goto('./#/practice');
  await solveUntilResult(page);
  await expect.poll(async () => (await progress(page)).activity).toBeTruthy();
  await page.waitForTimeout(300);
  expect((await progress(page)).xp).toBe(p.xp + 5);
});

test('профиль: экспорт, сброс только после подтверждения, импорт', async ({ page }) => {
  const p = doneUpTo('s2-l1');
  await fresh(page, p);
  await page.goto('./#/profile');
  const [dl] = await Promise.all([page.waitForEvent('download'), page.getByRole('button', { name: ui('exportBtn') }).click()]);
  const file = await dl.path();
  const json = JSON.parse(readFileSync(file, 'utf8'));
  expect(json.format).toBe('haikustudy-progress');
  expect(json.v).toBe(2);
  expect(json.xp).toBe(p.xp);

  // сброс: отмена ничего не удаляет
  await page.getByRole('button', { name: ui('resetBtn') }).click();
  await page.getByRole('dialog').getByRole('button', { name: ui('cancel') }).click();
  expect((await progress(page)).xp).toBe(p.xp);
  await page.getByRole('button', { name: ui('resetBtn') }).click();
  await page.getByRole('dialog').getByRole('button', { name: ui('confirmReset') }).click();
  await expect.poll(async () => (await progress(page))?.xp ?? 0).toBe(0);
  const cleared = await progress(page);
  expect(cleared.results).toEqual({});
  expect(cleared.sessions).toEqual({});
  expect(cleared.final).toBeNull();

  // импорт обратно
  await page.goto('./#/profile');
  await page.getByTestId('import-file').setInputFiles(file);
  await page.getByRole('dialog').getByRole('button', { name: ui('confirm') }).click();
  await expect(page.getByText(ui('importOk'))).toBeVisible();
  expect((await progress(page)).xp).toBe(p.xp);

  // битый файл отклоняется и ничего не портит
  await page.getByTestId('import-file').setInputFiles({ name: 'bad.json', mimeType: 'application/json', buffer: Buffer.from('{"format":"haikustudy-progress","v":7}') });
  await expect(page.getByText(ui('importBad'))).toBeVisible();
  expect((await progress(page)).xp).toBe(p.xp);

  // старый экспорт v1: предупреждение о меньшем прогрессе, после подтверждения — миграция
  await page.getByTestId('import-file').setInputFiles(new URL('../fixtures/v1-export.json', import.meta.url).pathname);
  const dlg = page.getByRole('dialog');
  await expect(dlg.getByText(ui('importLess'))).toHaveCount(p.xp > 415 ? 1 : 0);
  await dlg.getByRole('button', { name: ui('confirm') }).click();
  await expect.poll(async () => (await progress(page)).v).toBe(2);
  expect((await progress(page)).xp).toBe(415);
  expect(Object.keys((await progress(page)).sessions)).toEqual(['lesson:s2-l2']);
});

test('ссылка-вызов: верная открывает задачу, неверная — понятное сообщение', async ({ page }) => {
  await fresh(page);
  await page.goto('./#/c/1/gear/g-speed/7');
  await expect(page.getByRole('heading', { name: ui('challengeTitle') })).toBeVisible();
  await expect(page.getByText(ui('challengeNoProgress'))).toBeVisible();
  await page.goto('./#/c/1/gear/g-speed/999');
  await expect(page.getByText(ui('challengeBad'))).toBeVisible();
  await page.goto('./#/c/2/auto/a-fetch/1');
  await expect(page.getByText(ui('challengeBad'))).toBeVisible();
  expect((await progress(page))?.xp ?? 0).toBe(0);
});

test('мастерская: свободный режим, цель, сброс и QR с предупреждением про localhost', async ({ page }) => {
  await fresh(page);
  await page.goto('./#/workshop/gear');
  await expect(page.getByRole('button', { name: ui('freeMode'), exact: true }).first()).toBeVisible();
  await page.getByRole('button', { name: ui('goalMode'), exact: true }).first().click();
  await page.getByRole('button', { name: ui('reset'), exact: true }).first().click();
  await page.getByRole('button', { name: ui('challengeFriend') }).first().click();
  const dlg = page.getByRole('dialog');
  await expect(dlg.locator('svg, img, canvas').first()).toBeVisible();
  await expect(dlg.getByText(/127\.0\.0\.1|localhost/).first()).toBeVisible();
  await dlg.getByRole('button', { name: ui('bigQr') }).click();
});

test('финал: AUTO собирается в интерфейсе, дальше идёт TELEOP', async ({ page }) => {
  await fresh(page, doneUpTo('s8-m'));
  await page.goto('./#/mission/s8-m');
  // шаг 1 — сопоставление режимов
  await answerCorrectly(page);
  await check(page);
  await next(page);
  // шаг 2 — AUTO
  await expect(page.getByRole('status').filter({ hasText: 'AUTO' })).toBeVisible();
  await answerCorrectly(page);
  await check(page);
  await expect(page.locator('.feedback.ok')).toBeVisible();
  await next(page);
  await expect(page.getByRole('status').filter({ hasText: 'TELEOP' })).toBeVisible();
});

test('финал: поражение в AUTO объясняется, можно исправить', async ({ page }) => {
  await fresh(page, doneUpTo('s8-m'));
  await page.goto('./#/mission/s8-m');
  await answerCorrectly(page);
  await check(page);
  await next(page);
  // только захват без подъезда — пустой захват
  const main = page.locator('main[data-task]');
  while ((await main.locator('.prog li').count()) > 0) await main.locator('.prog li').first().getByRole('button', { name: ui('remove') }).click();
  await main.locator('.palette').getByRole('button', { name: `+ ${'захватить'}`, exact: true }).click();
  await check(page);
  await expect(page.locator('.feedback.bad')).toBeVisible();
  await page.getByRole('button', { name: ui('retry'), exact: true }).click();
  await answerCorrectly(page);
  await check(page);
  await expect(page.locator('.feedback.ok')).toBeVisible();
});

test('финальная открытка: повтор траектории и PNG', async ({ page }) => {
  await fresh(page, doneUpTo());
  await page.goto('./#/result/mission/s8-m');
  await expect(page.getByText(ui('replay')).first()).toBeVisible();
  const [dl] = await Promise.all([page.waitForEvent('download'), page.getByRole('button', { name: ui('savePng') }).click()]);
  const buf = readFileSync(await dl.path());
  expect(buf.subarray(1, 4).toString()).toBe('PNG');
  expect(buf.length).toBeGreaterThan(20_000);
  expect(dl.suggestedFilename()).toMatch(/^haikustudy-postcard-\d{4}-\d{2}-\d{2}\.png$/);
});

test('офлайн: после первого визита игра открывается без сети', async ({ page, context, browserName }) => {
  test.skip(browserName !== 'chromium', 'service worker проверяем в Chromium');
  await fresh(page);
  await page.goto('./');
  await page.evaluate(async () => {
    await navigator.serviceWorker.ready;
  });
  await expect.poll(() => page.evaluate(() => !!navigator.serviceWorker.controller)).toBe(true);
  await expect(page.locator('[data-testid=main-cta]:visible')).toBeVisible();
  await context.setOffline(true);
  await page.reload();
  await expect(page.locator('[data-testid=main-cta]:visible')).toBeVisible();
  await page.goto('./#/lesson/s1-l1');
  await expect(page.locator('main[data-task="s1-l1-t1"]')).toBeVisible();
  await page.goto('./#/glossary');
  await expect(page.getByRole('searchbox').or(page.getByRole('textbox')).first()).toBeVisible();
  await context.setOffline(false);
});

test('словарь ищет на трёх языках', async ({ page }) => {
  await fresh(page);
  await page.goto('./#/glossary');
  const box = page.getByRole('searchbox').or(page.getByRole('textbox')).first();
  for (const q of ['шестерня', 'тісті', 'gear']) {
    await box.fill(q);
    await expect(page.locator('main').getByText(/шестер|тіст|gear/i).first()).toBeVisible();
  }
});
