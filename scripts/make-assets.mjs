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

const C = { paper: '#F8F5EB', paper2: '#EFE9DA', ink: '#19282B', ink3: '#5A6A6C', red: '#C93C28', red2: '#A92F1F', steel: '#A8B7B6', teal: '#14665C', underside: '#F4E6D8' };

const hex = (cx, cy, r) =>
  Array.from({ length: 6 }, (_, i) => {
    const a = (Math.PI / 3) * i + Math.PI / 6;
    return `${(cx + r * Math.cos(a)).toFixed(2)},${(cy + r * Math.sin(a)).toFixed(2)}`;
  }).join(' ');

// Тот же силуэт, что SenMark в src/art/Sen.tsx (viewBox 0 0 32 32)
const crane = `
  <polygon points="4,10 13,21 9,22" fill="${C.red}"/>
  <polygon points="9,22 16,18 23,22 16,26" fill="${C.red}"/>
  <polygon points="16,26 23,22 9,22" fill="${C.red2}"/>
  <polygon points="20,21 23,22 27,7" fill="${C.red}"/>
  <polygon points="26,8 27.5,6 30,10.5" fill="${C.red}"/>
  <polygon points="13,20 19,20 10,4" fill="${C.red}"/>
  <polygon points="13,20 16,20 10,4" fill="${C.underside}"/>
  <polygon points="${hex(16, 20, 1.8)}" fill="${C.ink}"/>`;

/** Иконка: бумага, тонкая рамка чертежа, журавлик. maskable — без скругления, с запасом под маску. */
function iconSvg({ maskable = false, rounded = true } = {}) {
  const scale = maskable ? 0.62 : 0.8;
  const off = (32 - 32 * scale) / 2;
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 32 32">
  <rect width="32" height="32" rx="${rounded && !maskable ? 7 : 0}" fill="${C.paper}"/>
  ${maskable ? '' : `<rect x="1.4" y="1.4" width="29.2" height="29.2" rx="${rounded ? 6 : 0}" fill="none" stroke="${C.ink}" stroke-width="0.7" opacity="0.8"/>`}
  <g transform="translate(${off} ${off + 0.6}) scale(${scale})">${crane}</g>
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

/** Обложка для ссылок: чертёж рамы с пометками красным карандашом. */
const og = `<!doctype html><html><head><meta charset="utf-8"><style>${fontCss}
html,body{margin:0;width:1200px;height:630px;background:${C.paper};color:${C.ink};font-family:'Golos Text',sans-serif}
.dots{position:absolute;inset:0;background-image:radial-gradient(${C.ink}22 1px,transparent 1.2px);background-size:24px 24px}
.sheet{position:absolute;inset:28px;border:2px solid ${C.ink};border-radius:6px}
.txt{position:absolute;left:84px;top:96px;width:560px}
.k{font:600 20px/1 'Golos Text';letter-spacing:.14em;text-transform:uppercase;color:${C.red}}
h1{font:800 92px/1 Geologica;margin:22px 0 18px;letter-spacing:-.02em}
p{font:500 32px/1.25 'Golos Text';margin:0;max-width:560px}
.foot{position:absolute;left:84px;bottom:78px;font:500 22px/1 'Golos Text';color:${C.ink3};letter-spacing:.02em}
.foot b{color:${C.teal};font-weight:500}
svg.d{position:absolute;right:70px;top:70px}
</style></head><body><div class="dots"></div><div class="sheet"></div>
<div class="txt"><div class="k">FIRST Tech Challenge · курс</div><h1>HaikuStudy</h1><p>Собери своего первого FTC&#8209;робота: механика, электроника, программы.</p></div>
<div class="foot">Бесплатно · Haiku Robotics · Алматы &nbsp;·&nbsp; <b>RU · KZ · EN</b></div>
<svg class="d" width="470" height="490" viewBox="0 0 470 490" xmlns="http://www.w3.org/2000/svg">
  <g fill="none" stroke="${C.ink}" stroke-width="3">
    <rect x="70" y="120" width="300" height="250" rx="6" fill="${C.paper2}"/>
    <rect x="70" y="120" width="26" height="250" fill="${C.steel}"/>
    <rect x="344" y="120" width="26" height="250" fill="${C.steel}"/>
    <rect x="96" y="120" width="248" height="22" fill="${C.steel}"/>
    <rect x="96" y="348" width="248" height="22" fill="${C.steel}"/>
  </g>
  <g fill="${C.ink}">${[0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10].map((i) => `<circle cx="${110 + i * 22}" cy="131" r="3"/><circle cx="${110 + i * 22}" cy="359" r="3"/>`).join('')}</g>
  <g fill="${C.ink}" stroke="${C.ink}" stroke-width="3">
    <rect x="40" y="150" width="28" height="64" rx="6"/><rect x="372" y="150" width="28" height="64" rx="6"/>
    <rect x="40" y="276" width="28" height="64" rx="6"/><rect x="372" y="276" width="28" height="64" rx="6"/>
  </g>
  <g stroke="${C.red}" stroke-width="3" fill="none" stroke-linecap="round">
    <path d="M70 410 H370"/><path d="M70 398 V422 M370 398 V422"/>
    <path d="M404 120 V370"/><path d="M394 120 H414 M394 370 H414"/>
    <ellipse cx="357" cy="131" rx="30" ry="24" transform="rotate(-8 357 131)"/>
    <path d="M384 108 q34 -36 62 -40"/>
  </g>
  <text x="220" y="446" text-anchor="middle" font-family="Golos Text" font-size="24" fill="${C.red}">420 мм</text>
  <text x="446" y="250" text-anchor="middle" font-family="Golos Text" font-size="24" fill="${C.red}" transform="rotate(90 446 250)">356 мм</text>
  <g transform="translate(166 -6) scale(4.3)">${crane}</g>
</svg>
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
