import { expect, test, type Page } from '@playwright/test';
import { fresh, progress, ui } from './helpers';

/** Нажимает Tab, пока фокус не окажется на элементе, текст или подпись которого подходит под re. */
async function tabTo(page: Page, re: RegExp, max = 60) {
  for (let i = 0; i < max; i++) {
    await page.keyboard.press('Tab');
    const name = await page.evaluate(() => {
      const a = document.activeElement as HTMLElement | null;
      return a ? (a.getAttribute('aria-label') ?? '') + ' ' + (a.innerText ?? '') : '';
    });
    if (re.test(name)) return;
  }
  throw new Error('фокус не дошёл до ' + re);
}

test('клавиатура: пропуск навигации, первое задание и переход дальше без мыши', async ({ page, browserName, isMobile }) => {
  test.skip(isMobile || browserName !== 'chromium', 'клавиатуру проверяем на десктопе');
  await fresh(page);
  await page.goto('./');
  await expect(page.locator('[data-testid=main-cta]:visible')).toBeVisible();

  // первая остановка Tab — ссылка «к содержимому», она переносит фокус в main
  await page.keyboard.press('Tab');
  await expect(page.locator('a.skip')).toBeFocused();
  await page.keyboard.press('Enter');
  await expect(page.locator('#main')).toBeFocused();

  await tabTo(page, /Собрать раму/);
  // у фокуса есть видимая обводка
  const outline = await page.evaluate(() => getComputedStyle(document.activeElement!).outlineStyle);
  expect(outline).not.toBe('none');
  await page.keyboard.press('Enter');
  await expect(page.locator('main[data-task="s1-l1-t1"]')).toBeVisible();

  await tabTo(page, /Пара поперечин/);
  await page.keyboard.press('Space');
  await expect(page.locator('.tray [role=radio][aria-checked=true]')).toContainText('поперечин');
  await tabTo(page, new RegExp('^\\s*' + ui('check') + '\\s*$'));
  await page.keyboard.press('Enter');
  await expect(page.locator('.feedback.ok')).toBeVisible();
  // после проверки фокус можно сразу перевести на «Дальше»
  await tabTo(page, new RegExp('^\\s*' + ui('next') + '\\s*$'), 20);
  await page.keyboard.press('Enter');
  await expect(page.locator('main[data-task="s1-l1-t2"]')).toBeVisible();
  expect((await progress(page)).sessions).toBeTruthy();
});

test('касания: первое задание решается тапами', async ({ page, isMobile }) => {
  test.skip(!isMobile, 'касания проверяем на мобильных профилях');
  await fresh(page);
  await page.goto('./');
  await page.locator('[data-testid=main-cta]:visible').tap();
  const main = page.locator('main[data-task="s1-l1-t1"]');
  await expect(main).toBeVisible();
  await main.locator('.tray [role=radio]').filter({ hasText: 'поперечин' }).tap();
  await page.getByRole('button', { name: ui('check'), exact: true }).tap();
  await expect(page.locator('.feedback.ok')).toBeVisible();
  // кнопка «Дальше» не закрыта ничем и принимает касание
  await page.getByRole('button', { name: ui('next'), exact: true }).tap();
  await expect(page.locator('main[data-task="s1-l1-t2"]')).toBeVisible();
});
