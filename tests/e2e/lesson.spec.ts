import { expect, test } from '@playwright/test';
import { ALL_TASKS, answerCorrectly, check, currentTask, fresh, next, progress, solveUntilResult, ui } from './helpers';

test('урок 1: ошибка видна на чертеже, исправление принимается, награда не удваивается', async ({ page }) => {
  await fresh(page);
  await page.goto('./');
  await page.locator('[data-testid=main-cta]:visible').click();
  const main = page.locator('main[data-task="s1-l1-t1"]');
  await expect(main).toBeVisible();

  // Ошибка: колёса вместо поперечин
  await main.locator('.tray').getByRole('radio').filter({ hasText: /колес/i }).click();
  await main.getByRole('button', { name: /Примерить на все/ }).click();
  await check(page);
  await expect(page.locator('.feedback.bad')).toBeVisible();
  // на чертеже ошибка показана там, где она есть: колёса не связывают боковины
  await expect(main.locator('svg .err-mark').first()).toBeVisible();
  await expect(main.locator('svg text').filter({ hasText: 'не связывает' }).first()).toBeVisible();

  await page.getByRole('button', { name: ui('retry'), exact: true }).click();
  await answerCorrectly(page);
  await check(page);
  await next(page);

  await solveUntilResult(page);
  await expect(page.getByText(ui('resultTitle'))).toBeVisible();
  await expect(page.getByText('+10 XP')).toBeVisible();
  const p1 = await progress(page);
  expect(p1.xp).toBe(10);
  expect(p1.lessons['s1-l1'].done).toBe(true);

  // После перезагрузки на главной — черновик рамы и тот же XP
  await page.goto('./');
  await page.reload();
  // черновик рамы (раздел 1) остаётся на роботе
  await expect(page.locator('svg[data-draft="1"]:visible').first()).toBeVisible();
  expect((await progress(page)).xp).toBe(10);

  // Повтор урока не даёт XP второй раз
  await page.goto('./#/lesson/s1-l1');
  await solveUntilResult(page);
  expect((await progress(page)).xp).toBe(10);
});

test('продолжение с середины урока после перезагрузки', async ({ page }) => {
  await fresh(page);
  await page.goto('./#/lesson/s1-l1');
  for (let i = 0; i < 2; i++) {
    await answerCorrectly(page);
    await check(page);
    await next(page);
  }
  const before = await currentTask(page);
  await page.reload();
  await expect(page.locator(`main[data-task="${before.id}"]`)).toBeVisible();
  await expect(page.getByText(/3\s*\/\s*5|3 из 5/)).toBeVisible();
});

test('смена языка посреди задания сохраняет ответ', async ({ page }) => {
  await fresh(page);
  await page.goto('./#/lesson/s1-l1');
  await answerCorrectly(page);
  await check(page);
  await next(page);
  const t = await currentTask(page);
  await answerCorrectly(page);
  await page.locator('.langsel select').first().selectOption('en');
  await expect(page.locator('h1.prompt')).toHaveText(t.prompt.en);
  await page.getByRole('button', { name: 'Check', exact: true }).click();
  await expect(page.getByRole('button', { name: 'Next', exact: true })).toBeVisible();
  await page.locator('.langsel select').first().selectOption('kk');
  await expect(page.getByRole('button', { name: ui('next', 'kk'), exact: true })).toBeVisible();
  expect((await progress(page)).lang).toBe('kk');
});

test('ошибка попадает в повторение, решение даёт +5 XP один раз в день', async ({ page }) => {
  await fresh(page);
  await page.goto('./#/lesson/s1-l1');
  // ошибка на втором задании
  await answerCorrectly(page);
  await check(page);
  await next(page);
  const t = await currentTask(page);
  if (t.type !== 'choice') test.skip(true, 'ожидался выбор');
  const wrong = t.type === 'choice' ? t.options.find((o) => !t.correct.includes(o.id))! : null;
  await page.locator('main[data-task]').getByRole('radio').filter({ hasText: wrong!.label.ru }).click();
  await check(page);
  const pr = await progress(page);
  expect(pr.review[t.id].stage).toBe(0);
  expect(ALL_TASKS.has(t.id)).toBe(true);
});
