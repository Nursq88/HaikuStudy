// Генерирует иконки, favicon и og-image из SVG (Playwright, локально, без сети).
// Запуск: node scripts/make-assets.mjs  → public/icons/*, public/og-image.png
import { chromium } from '@playwright/test';
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { dirname, join } from 'node:path';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const pub = join(root, 'public');
mkdirSync(join(pub, 'icons'), { recursive: true });

import { SWALLOW, SWALLOW_W } from '../src/art/swallowPaths.ts';

// Цвета логотипа Haiku Robotics
const C = { night: '#0D0C0A', cream: '#EFE5D5', sw: '#E5D3BC', swMid: '#CDB79A', swDark: '#A59075', line: '#3A342C' };

/** Ласточка в координатах 0..SWALLOW_W × 0..100 */
const swallow = `<path d="${SWALLOW.sil}" fill="${C.sw}" fill-rule="evenodd"/><path d="${SWALLOW.mid}" fill="${C.swMid}" fill-rule="evenodd"/><path d="${SWALLOW.dark}" fill="${C.swDark}" fill-rule="evenodd"/>`;

/** Иконка: ласточка на чёрном, как логотип. maskable — без скругления, с запасом под маску. */
function iconSvg({ maskable = false, rounded = true } = {}) {
  const k = maskable ? 0.62 : 0.8; // доля стороны под знак
  const off = (100 - 100 * k) / 2;
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100">
  <rect width="100" height="100" rx="${rounded && !maskable ? 22 : 0}" fill="${C.night}"/>
  <g transform="translate(${off + ((100 - SWALLOW_W) * k) / 2} ${off}) scale(${k})">${swallow}</g>
</svg>`;
}

writeFileSync(join(pub, 'icons', 'favicon.svg'), iconSvg());
writeFileSync(join(pub, 'icons', 'icon-maskable.svg'), iconSvg({ maskable: true }));

const fontUrl = (p) => pathToFileURL(join(root, 'node_modules', p)).href;
const fontCss = `
@font-face { font-family: 'Geologica'; font-weight: 100 900; src: url('${fontUrl('@fontsource-variable/geologica/files/geologica-cyrillic-wght-normal.woff2')}') format('woff2'); unicode-range: U+0301,U+0400-045F,U+0490-0491,U+04B0-04B1,U+2116; }
@font-face { font-family: 'Geologica'; font-weight: 100 900; src: url('${fontUrl('@fontsource-variable/geologica/files/geologica-cyrillic-ext-wght-normal.woff2')}') format('woff2'); unicode-range: U+0460-052F,U+1C80-1C8A,U+20B4,U+2DE0-2DFF,U+A640-A69F,U+FE2E-FE2F; }
@font-face { font-family: 'Geologica'; font-weight: 100 900; src: url('${fontUrl('@fontsource-variable/geologica/files/geologica-latin-wght-normal.woff2')}') format('woff2'); unicode-range: U+0000-00FF,U+0131,U+0152-0153,U+02BB-02BC,U+02C6,U+02DA,U+02DC,U+0304,U+0308,U+0329,U+2000-206F,U+20AC,U+2122,U+2191,U+2193,U+2212,U+2215,U+FEFF,U+FFFD; }
@font-face { font-family: 'Golos Text'; font-weight: 500; src: url('${fontUrl('@fontsource/golos-text/files/golos-text-cyrillic-500-normal.woff2')}') format('woff2'); unicode-range: U+0301,U+0400-045F,U+0490-0491,U+04B0-04B1,U+2116; }
@font-face { font-family: 'Golos Text'; font-weight: 500; src: url('${fontUrl('@fontsource/golos-text/files/golos-text-latin-500-normal.woff2')}') format('woff2'); unicode-range: U+0000-00FF,U+2000-206F; }
`;

/** Обложка для ссылок: ласточка Haiku на чёрном и название курса. */
const og = `<!doctype html><html><head><meta charset="utf-8"><style>${fontCss}
html,body{margin:0;width:1200px;height:630px;background:${C.night};color:${C.cream};font-family:'Golos Text',sans-serif}
.sheet{position:absolute;inset:28px;border:2px solid ${C.line};border-radius:6px}
.txt{position:absolute;left:84px;top:110px;width:600px}
.k{font:600 20px/1 'Golos Text';letter-spacing:.14em;text-transform:uppercase;color:${C.swMid}}
h1{font:800 92px/1 Geologica;margin:22px 0 18px;letter-spacing:-.02em}
p{font:500 32px/1.25 'Golos Text';margin:0;max-width:600px}
.foot{position:absolute;left:84px;bottom:78px;font:500 22px/1 'Golos Text';color:${C.swDark};letter-spacing:.02em}
.foot b{color:${C.sw};font-weight:500}
svg.d{position:absolute;right:64px;top:70px}
</style></head><body><div class="sheet"></div>
<div class="txt"><div class="k">FIRST Tech Challenge · курс</div><h1>HaikuStudy</h1><p>Собери своего первого FTC&#8209;робота: механика, электроника, программы.</p></div>
<div class="foot">Бесплатно · Haiku Robotics · Алматы &nbsp;·&nbsp; <b>RU · KZ · EN</b></div>
<svg class="d" width="460" height="473" viewBox="0 0 ${SWALLOW_W} 100" xmlns="http://www.w3.org/2000/svg">${swallow}</svg>
</body></html>`;

const browser = await chromium.launch();
const page = await browser.newPage({ deviceScaleFactor: 1 });

async function png(svg, size, file) {
  await page.setViewportSize({ width: size, height: size });
  await page.setContent(`<html><body style="margin:0;background:transparent">${svg.replace('<svg ', `<svg width="${size}" height="${size}" `)}</body></html>`);
  await page.screenshot({ path: join(pub, 'icons', file), omitBackground: true });
}

await png(iconSvg(), 32, 'favicon-32.png');
await png(iconSvg(), 192, 'icon-192.png');
await png(iconSvg(), 512, 'icon-512.png');
await png(iconSvg({ maskable: true }), 512, 'icon-maskable-512.png');
await png(iconSvg({ rounded: false }), 180, 'apple-touch-icon.png');

await page.setViewportSize({ width: 1200, height: 630 });
// через файл, а не setContent: иначе локальные шрифты file:// не грузятся
const tmp = mkdtempSync(join(tmpdir(), 'hs-og-'));
writeFileSync(join(tmp, 'og.html'), og);
await page.goto(pathToFileURL(join(tmp, 'og.html')).href, { waitUntil: 'load' });
await page.evaluate(() => document.fonts.ready);
await page.screenshot({ path: join(pub, 'og-image.png') });
await browser.close();
rmSync(tmp, { recursive: true, force: true });
console.log('assets: icons/*.png, favicon.svg, og-image.png');
