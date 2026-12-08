import { expect, type Page } from '@playwright/test';
import { LESSONS, MISSIONS } from '../../src/content/course';
import { UI } from '../../src/i18n/ui';
import type { L, Lang, Task } from '../../src/content/types';
import { formatNum } from '../../src/i18n';

export const ALL_TASKS = new Map<string, Task>([...LESSONS.flatMap((l) => l.tasks), ...MISSIONS.flatMap((m) => m.steps)].map((t) => [t.id, t]));

export const ui = (key: keyof typeof UI, lang: Lang = 'ru') => UI[key][lang];
const esc = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

/** Открывает игру с чистым профилем (или с заданным прогрессом). */
export async function fresh(page: Page, progress?: unknown) {
  await page.addInitScript((p) => {
    if (sessionStorage.getItem('hs-e2e-init')) return;
    sessionStorage.setItem('hs-e2e-init', '1');
    localStorage.clear();
    if (p) localStorage.setItem('haikustudy:progress', JSON.stringify(p));
  }, progress ?? null);
}

export async function currentTask(page: Page): Promise<Task> {
  const id = await page.locator('main[data-task]').getAttribute('data-task');
  const t = id ? ALL_TASKS.get(id) : undefined;
  if (!t) throw new Error('нет задания на экране: ' + id);
  return t;
}

/** Вводит верный ответ на текущее задание через интерфейс. */
export async function answerCorrectly(page: Page, lang: Lang = 'ru') {
  const task = await currentTask(page);
  const tx = (l: L) => l[lang];
  const main = page.locator('main[data-task]');
  switch (task.type) {
    case 'choice':
    case 'diagnose':
      for (const id of task.correct.slice(0, 1)) await main.getByRole('radio').filter({ hasText: tx(task.options.find((o) => o.id === id)!.label) }).click();
      break;
    case 'hotspot':
      await main.locator('.slots').getByRole('button', { name: tx(task.spots.find((s) => s.id === task.correct[0])!.label), exact: true }).click();
      break;
    case 'match':
      for (const [l, r] of Object.entries(task.pairs)) {
        const left = main.locator('.match .col').first().getByRole('button').filter({ hasText: tx(task.left.find((x) => x.id === l)!.label) });
        // после выбора пары игра сама переходит к следующему пункту слева
        if ((await left.getAttribute('aria-pressed')) !== 'true') await left.click();
        await main.locator('.match .col').nth(1).getByRole('button', { name: new RegExp('^' + esc(tx(task.right.find((x) => x.id === r)!.label))) }).click();
      }
      break;
    case 'order':
      for (const id of task.correct) await main.locator('.options').getByRole('button', { name: tx(task.items.find((x) => x.id === id)!.label), exact: true }).click();
      break;
    case 'numeric':
      await main.locator('.numeric input').fill(formatNum(task.answer, lang, 4));
      break;
    case 'tune': {
      let range = 0;
      for (const p of task.params) {
        const v = task.solution[p.key]!;
        if (p.values) {
          await main.locator('fieldset').filter({ hasText: tx(p.label) }).getByRole('button', { name: formatNum(v, lang, 2), exact: true }).click();
        } else {
          await main
            .locator('.tune input[type=range]')
            .nth(range++)
            .evaluate((el, val) => {
              const input = el as HTMLInputElement;
              Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')!.set!.call(input, String(val));
              input.dispatchEvent(new Event('input', { bubbles: true }));
            }, v);
        }
      }
      break;
    }
    case 'place': {
      const want: Record<string, string> = {};
      for (const s of task.slots) want[s.id] = s.accepts[0]!;
      // простая сборка (все места принимают одно и то же): выбор пары примеряет её целиком
      const whole = task.slots.length > 1 && task.slots.every((s) => s.accepts.join() === task.slots[0]!.accepts.join());
      if (whole) {
        const part = main.locator('.tray').getByRole('radio').filter({ hasText: tx(task.tray.find((x) => x.id === want[task.slots[0]!.id])!.label) });
        if ((await part.getAttribute('aria-checked')) !== 'true') await part.click();
        break;
      }
      for (const s of task.slots) {
        const part = main.locator('.tray').getByRole('radio').filter({ hasText: tx(task.tray.find((x) => x.id === want[s.id])!.label) });
        // выбранная деталь остаётся выбранной — повторный клик снял бы выбор
        if ((await part.getAttribute('aria-checked')) !== 'true') await part.click();
        await main.locator('.slots').getByRole('button', { name: new RegExp('^' + esc(tx(s.label))) }).click();
      }
      break;
    }
    case 'program': {
      // убрать стартовые блоки и собрать эталон
      while ((await main.locator('.prog li').count()) > 0) await main.locator('.prog li').first().getByRole('button', { name: ui('remove', lang) }).click();
      for (const b of task.solution) {
        await main.locator('.palette').getByRole('button', { name: `+ ${UI[`blk.${b.kind}` as keyof typeof UI][lang]}`, exact: true }).click();
        if (b.value !== undefined) await main.locator('.prog li').last().locator('input').fill(String(b.value));
      }
      break;
    }
    case 'drive':
      throw new Error('drive решается вручную, см. тест финала');
  }
}

export async function check(page: Page, lang: Lang = 'ru') {
  await page.getByRole('button', { name: ui('check', lang), exact: true }).click();
}

export async function next(page: Page, lang: Lang = 'ru') {
  await page.getByRole('button', { name: ui('next', lang), exact: true }).click();
}

/** Решает задания, пока не появится экран итога. */
export async function solveUntilResult(page: Page, lang: Lang = 'ru', max = 30) {
  // сессия начинается с задания: ждём, пока экран сменится после клика
  await page.locator('main[data-task]').waitFor();
  const nextBtn = page.getByRole('button', { name: ui('next', lang), exact: true });
  for (let i = 0; i < max; i++) {
    if (await page.locator('main[data-task]').count()) {
      await answerCorrectly(page, lang);
      await check(page, lang);
      await expect(nextBtn).toBeVisible();
      await next(page, lang);
      // кнопка «Дальше» пропадает, когда открылось следующее задание или итог
      await expect(nextBtn).toHaveCount(0);
    } else return;
  }
  throw new Error('урок не закончился');
}

export async function progress(page: Page) {
  return page.evaluate(() => JSON.parse(localStorage.getItem('haikustudy:progress') ?? 'null'));
}
