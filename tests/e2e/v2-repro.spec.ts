/* Воспроизведения ошибок аудита V2 в браузере. До исправления каждый тест падал. */
import { expect, test, type Page } from '@playwright/test';
import { LESSONS, MISSIONS } from '../../src/content/course';
import { UI } from '../../src/i18n/ui';
import { completeLesson, completeMission, emptyProgress, type Progress } from '../../src/engine/progress';
import { answerCorrectly, check, fresh, next, progress, solveUntilResult, ui } from './helpers';

function doneUpTo(stopBefore?: string): Progress {
  let p = emptyProgress();
  for (const s of ['s1', 's2', 's3', 's4', 's5', 's6', 's7', 's8']) {
    for (const l of LESSONS.filter((x) => x.id.startsWith(s + '-'))) {
      if (l.id === stopBefore) return p;
      p = completeLesson(p, l.id, { firstTry: 5, total: 5, hints: 0 }, '2026-01-05').p;
    }
    const m = MISSIONS.find((x) => x.id === s + '-m')!;
    if (m.id === stopBefore) return p;
    p = completeMission(p, m.id, '2026-01-05').p;
  }
  return p;
}

async function kicker(page: Page) {
  return (await page.locator('.task-kicker').innerText()).replace(/\s+/g, ' ');
}

test('1.1 повторение ошибки не стирает позицию в уроке', async ({ page }) => {
  await fresh(page);
  await page.goto('./#/lesson/s1-l1');
  await answerCorrectly(page);
  await check(page);
  await next(page);
  // второе задание: «гонка готовых машин» — неверно
  await page.getByRole('radio', { name: /Гонка готовых/ }).click();
  await check(page);
  await expect(page.getByText(ui('wrong'))).toBeVisible();
  await page.getByRole('button', { name: ui('exitSave') }).click();
  await page.goto('./#/review');
  await page.getByRole('button', { name: /Начать тренировку/ }).click();
  await solveUntilResult(page);
  await page.goto('./#/lesson/s1-l1');
  await expect(page.locator('main[data-task]')).toHaveAttribute('data-task', 's1-l1-t2');
  expect(await kicker(page)).toContain('Задание 2 из 5');
});

test('1.1 перезагрузка после верного ответа возвращает разбор и «Дальше»', async ({ page }) => {
  await fresh(page);
  await page.goto('./#/lesson/s1-l1');
  await answerCorrectly(page);
  await check(page);
  await expect(page.getByRole('button', { name: ui('next'), exact: true })).toBeVisible();
  await page.reload();
  await expect(page.getByRole('button', { name: ui('next'), exact: true })).toBeVisible();
  await expect(page.locator('.feedback.ok')).toBeVisible();
});

test('1.3 адрес итога финала без прохождения не показывает победу', async ({ page }) => {
  await fresh(page);
  await page.goto('./#/result/mission/s8-m');
  await page.waitForTimeout(400);
  await expect(page.getByText(UI.finalWin.ru)).toHaveCount(0);
  await expect(page.getByRole('button', { name: UI.savePng.ru })).toHaveCount(0);
});

test('1.3 итог урока переживает перезагрузку без повторного XP', async ({ page }) => {
  await fresh(page);
  await page.goto('./#/lesson/s1-l1');
  await solveUntilResult(page);
  await expect(page.getByText('+10 XP')).toBeVisible();
  await page.reload();
  await expect(page.getByText('+10 XP')).toBeVisible();
  expect((await progress(page)).xp).toBe(10);
});

test('1.4 TELEOP начинается там, где закончился AUTO', async ({ page }) => {
  await fresh(page, doneUpTo('s8-m'));
  await page.goto('./#/mission/s8-m');
  await answerCorrectly(page); // сопоставление периодов
  await check(page);
  await next(page);
  // альтернативная верная программа: заканчивается около (120, 83, 0°)
  const main = page.locator('main[data-task]');
  while ((await main.locator('.prog li').count()) > 0) await main.locator('.prog li').first().getByRole('button', { name: ui('remove') }).click();
  for (const [k, v] of [
    ['turn', 90],
    ['drive', 70],
    ['turn', -90],
    ['drive', 53],
    ['grab', undefined],
  ] as const) {
    await main.locator('.palette').getByRole('button', { name: `+ ${UI[`blk.${k}`].ru}`, exact: true }).click();
    if (v !== undefined) await main.locator('.prog li').last().locator('input').fill(String(v));
  }
  await check(page);
  await next(page);
  await expect(page.locator('main[data-task]')).toHaveAttribute('data-task', 's8-m-t3');
  const status = await page.locator('.sim-status').innerText();
  expect(status).toMatch(/x 120 см, y 8[23] см/);
});

const norm = (html: string) => html.replace(/_r_[0-9a-z]+_/g, '_id_');

for (const bench of ['auto', 'mecanum'] as const) {
  test(`1.5 по ссылке друг получает то же поле, что видел автор (${bench}), во втором чистом контексте`, async ({ page, browser }) => {
    await fresh(page, doneUpTo('s4-l2'));
    await page.goto(`./#/workshop/${bench}`);
    await expect(page).toHaveURL(new RegExp(`#/workshop/${bench}/\\d+$`));
    const authorField = norm(await page.locator('.field-svg').first().innerHTML());
    await page.reload();
    expect(norm(await page.locator('.field-svg').first().innerHTML())).toBe(authorField);
    await page.getByRole('button', { name: ui('challengeFriend') }).click();
    const url = (await page.locator('[role=dialog] .mono').innerText()).trim();
    const ctx = await browser.newContext();
    const guest = await ctx.newPage();
    await guest.goto(url);
    await guest.getByRole('button', { name: ui('challengeStart'), exact: true }).click();
    const guestField = norm(await guest.locator('.field-svg').first().innerHTML());
    await ctx.close();
    expect(guestField).toBe(authorField);
  });
}

test('1.5 стенд передач: у друга та же цель, что у автора', async ({ page, browser }) => {
  await fresh(page);
  await page.goto('./#/workshop/gear');
  await expect(page).toHaveURL(/#\/workshop\/gear\/\d+$/);
  const digits = (s: string) => (s.match(/\d+/g) ?? []).join(',');
  const author = digits(await page.locator('.goal-card').innerText());
  await page.getByRole('button', { name: ui('challengeFriend') }).click();
  const url = (await page.locator('[role=dialog] .mono').innerText()).trim();
  const ctx = await browser.newContext();
  const guest = await ctx.newPage();
  await guest.goto(url);
  await guest.getByRole('button', { name: ui('challengeStart'), exact: true }).click();
  const g = digits(await guest.locator('.sim-status').first().innerText());
  await ctx.close();
  expect(g).toBe(author);
});

test('1.5 «Скопировано» не появляется, если копирование не удалось', async ({ page }) => {
  await page.addInitScript(() => {
    Object.defineProperty(navigator, 'clipboard', { value: { writeText: () => Promise.reject(new Error('denied')) }, configurable: true });
    document.execCommand = () => false;
  });
  await fresh(page, doneUpTo('s4-l2'));
  await page.goto('./#/workshop/gear');
  await page.getByRole('button', { name: ui('challengeFriend') }).click();
  await page.getByRole('button', { name: ui('copyLink') }).click();
  await page.waitForTimeout(200);
  await expect(page.getByRole('dialog').getByText(ui('copied'), { exact: true })).toHaveCount(0);
});

async function pose(page: Page) {
  const s = await page.locator('.sim-status').first().innerText();
  const m = s.match(/x (-?\d+) см, y (-?\d+) см, курс (\d+)/);
  return m ? { x: Number(m[1]), y: Number(m[2]), th: Number(m[3]) } : null;
}

/** Короткие нажатия клавиши, пока условие не выполнится. */
async function pulse(page: Page, key: string, until: (p: { x: number; y: number; th: number }) => boolean, ms = 60, max = 80) {
  for (let i = 0; i < max; i++) {
    const p = await pose(page);
    if (!p || until(p)) return p;
    await page.keyboard.down(key);
    await page.waitForTimeout(ms);
    await page.keyboard.up(key);
    await page.waitForTimeout(80);
  }
  return pose(page);
}

test('1.4 финал до победы реальным управлением: AUTO → TELEOP с той же точки, повтор и открытка', async ({ page }) => {
  await fresh(page, doneUpTo('s8-m'));
  await page.goto('./#/mission/s8-m');
  await answerCorrectly(page);
  await check(page);
  await next(page);
  // альтернативная программа AUTO
  const main = page.locator('main[data-task]');
  while ((await main.locator('.prog li').count()) > 0) await main.locator('.prog li').first().getByRole('button', { name: ui('remove') }).click();
  for (const [k, v] of [
    ['turn', 90],
    ['drive', 70],
    ['turn', -90],
    ['drive', 53],
    ['grab', undefined],
  ] as const) {
    await main.locator('.palette').getByRole('button', { name: `+ ${UI[`blk.${k}`].ru}`, exact: true }).click();
    if (v !== undefined) await main.locator('.prog li').last().locator('input').fill(String(v));
  }
  await check(page);
  await expect(page.locator('.feedback.ok')).toContainText('одно возможное решение');
  // перезагрузка на границе фаз: разбор и «Дальше» на месте
  await page.reload();
  await expect(page.locator('.feedback.ok')).toBeVisible();
  await next(page);
  await expect(page.getByText(UI.teleopFromAuto.ru)).toBeVisible();
  expect(await pose(page)).toEqual({ x: 120, y: 83, th: 0 });
  // перезагрузка в TELEOP: старт тот же
  await page.reload();
  expect(await pose(page)).toEqual({ x: 120, y: 83, th: 0 });

  // подъём на высоту полки
  for (let i = 0; i < 5; i++) await page.getByRole('button', { name: ui('liftUp') }).click();
  await page.waitForTimeout(1500);
  // разворот на восток, вверх по полю, к полке
  await pulse(page, 'KeyE', (p) => p.th >= 86 && p.th <= 120, 50);
  await pulse(page, 'ArrowLeft', (p) => p.y >= 140, 60);
  // элемент на 27 см впереди центра: зона полки начинается с x 200; подходим короткими нажатиями, не задевая полку
  await pulse(page, 'ArrowUp', (p) => p.x >= 168, 50);
  await pulse(page, 'ArrowUp', (p) => p.x >= 176, 20);
  await page.getByRole('button', { name: ui('clawToggleOpen') }).click();
  await expect(page.locator('.sim-status.ok')).toBeVisible({ timeout: 4000 });
  await check(page);
  await expect(page.locator('.feedback.ok')).toBeVisible();
  await next(page);

  // итог: свой повтор, события, без «записи нет»
  await expect(page.getByText(UI.finalWin.ru)).toBeVisible();
  await expect(page.getByText(UI.noRunRecord.ru)).toHaveCount(0);
  await expect(page.locator('.events')).toContainText(UI['ev.grab'].ru);
  await expect(page.locator('.events')).toContainText(UI['ev.release'].ru);
  const fin = (await progress(page)).final;
  expect(fin.ok).toBe(true);
  expect(fin.teleop.samples[0]).toMatchObject({ x: 120, y: 83 });
  expect(fin.auto.samples[0]).toMatchObject({ x: 50, y: 30 });
  const xp = (await progress(page)).xp;
  await page.reload();
  await expect(page.locator('.events')).toContainText(UI['ev.release'].ru);
  expect((await progress(page)).xp).toBe(xp);
  const [dl] = await Promise.all([page.waitForEvent('download'), page.getByRole('button', { name: UI.savePng.ru }).click()]);
  expect(dl.suggestedFilename()).toMatch(/\.png$/);
});

test('1.4 «Перепрограммировать AUTO» начинает новую попытку без старых кусков', async ({ page }) => {
  await fresh(page, doneUpTo('s8-m'));
  await page.goto('./#/mission/s8-m');
  await answerCorrectly(page);
  await check(page);
  await next(page);
  await answerCorrectly(page);
  await check(page);
  await next(page);
  const before = (await progress(page)).sessions['mission:s8-m'];
  expect(before.carry).toBeTruthy();
  await page.getByRole('button', { name: UI.reprogramAuto.ru }).click();
  await expect(page.locator('main[data-task]')).toHaveAttribute('data-task', 's8-m-t2');
  const after = (await progress(page)).sessions['mission:s8-m'];
  expect(after.carry).toBeUndefined();
  expect(after.run).toBeUndefined();
  expect(after.attempt).not.toBe(before.attempt);
});

test('1.4 финал, пройденный в старой версии: честное сообщение и отдельная демонстрация', async ({ page }) => {
  await fresh(page, doneUpTo());
  await page.goto('./#/result/mission/s8-m');
  await expect(page.getByText(UI.noRunRecord.ru)).toBeVisible();
  await page.getByRole('button', { name: UI.showReference.ru }).click();
  await expect(page.getByText(UI.replayRef.ru)).toBeVisible();
});
