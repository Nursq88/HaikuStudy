import { expect, test } from '@playwright/test';
import { fresh, ui } from './helpers';

test('главная открывается из подпапки, без ошибок в консоли', async ({ page }) => {
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  page.on('console', (m) => m.type() === 'error' && errors.push(m.text()));
  await fresh(page);
  await page.goto('./');
  await expect(page.locator('[data-testid=main-cta]:visible')).toBeVisible();
  await expect(page).toHaveTitle(/HaikuStudy/);
  for (const href of ['manifest.webmanifest', 'icons/icon-192.png', 'og-image.png', 'sw.js']) {
    const r = await page.request.get(href);
    expect(r.status(), href).toBe(200);
  }
  expect(errors).toEqual([]);
});

test('первое задание: кнопка «Собрать раму» ведёт в урок 1', async ({ page }) => {
  await fresh(page);
  await page.goto('./');
  await page.locator('[data-testid=main-cta]:visible').click();
  await expect(page.locator('main[data-task="s1-l1-t1"]')).toBeVisible();
  await expect(page.getByRole('button', { name: ui('check'), exact: true })).toBeVisible();
});

