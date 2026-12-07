import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { brotliDecompressSync } from 'node:zlib';
import { join } from 'node:path';

/* Проверяем по самим файлам шрифтов (таблица cmap внутри woff2), что все казахские буквы
 * действительно есть в подключённых наборах и не подменяются системным шрифтом. */

const KAZAKH = 'ӘәҒғҚқҢңӨөҰұҮүҺһІі';
const TAGS = ['cmap', 'head', 'hhea', 'hmtx', 'maxp', 'name', 'OS/2', 'post', 'cvt ', 'fpgm', 'glyf', 'loca', 'prep', 'CFF ', 'VORG', 'EBDT', 'EBLC', 'gasp', 'hdmx', 'kern', 'LTSH', 'PCLT', 'VDMX', 'vhea', 'vmtx', 'BASE', 'GDEF', 'GPOS', 'GSUB', 'EBSC', 'JSTF', 'MATH', 'CBDT', 'CBLC', 'COLR', 'CPAL', 'SVG ', 'sbix', 'acnt', 'avar', 'bdat', 'bloc', 'bsln', 'cvar', 'fdsc', 'feat', 'fmtx', 'fvar', 'gvar', 'hsty', 'just', 'lcar', 'mort', 'morx', 'opbd', 'prop', 'trak', 'Zapf', 'Silf', 'Glat', 'Gloc', 'Feat', 'Sill'];

function base128(buf: Buffer, pos: { i: number }) {
  let v = 0;
  for (let k = 0; k < 5; k++) {
    const b = buf[pos.i++]!;
    v = v * 128 + (b & 0x7f);
    if (!(b & 0x80)) return v;
  }
  throw new Error('bad base128');
}

/** Набор кодовых точек из cmap шрифта woff2. */
function codepoints(file: string): Set<number> {
  const buf = readFileSync(file);
  expect(buf.subarray(0, 4).toString('latin1')).toBe('wOF2');
  const numTables = buf.readUInt16BE(12);
  const compLen = buf.readUInt32BE(20);
  const pos = { i: 48 };
  let offset = 0;
  let cmap: { off: number; len: number } | null = null;
  for (let t = 0; t < numTables; t++) {
    const flags = buf[pos.i++]!;
    let tag = TAGS[flags & 0x3f];
    if ((flags & 0x3f) === 63) {
      tag = buf.subarray(pos.i, pos.i + 4).toString('latin1');
      pos.i += 4;
    }
    const ver = flags >> 6;
    const orig = base128(buf, pos);
    let len = orig;
    const transformed = tag === 'glyf' || tag === 'loca' ? ver === 0 : ver !== 0;
    if (transformed) len = base128(buf, pos);
    if (tag === 'cmap') cmap = { off: offset, len: orig };
    offset += len;
  }
  const data = brotliDecompressSync(buf.subarray(pos.i, pos.i + compLen));
  if (!cmap) throw new Error('нет cmap');
  const c = data.subarray(cmap.off, cmap.off + cmap.len);
  const out = new Set<number>();
  const n = c.readUInt16BE(2);
  for (let r = 0; r < n; r++) {
    const sub = c.subarray(c.readUInt32BE(4 + r * 8 + 4));
    const format = sub.readUInt16BE(0);
    if (format === 4) {
      const seg = sub.readUInt16BE(6) / 2;
      for (let s = 0; s < seg; s++) {
        const end = sub.readUInt16BE(14 + s * 2);
        const start = sub.readUInt16BE(16 + seg * 2 + s * 2);
        const delta = sub.readInt16BE(16 + seg * 4 + s * 2);
        const roPos = 16 + seg * 6 + s * 2;
        const ro = sub.readUInt16BE(roPos);
        for (let ch = start; ch <= end && ch !== 0xffff; ch++) {
          const g = ro === 0 ? (ch + delta) & 0xffff : sub.readUInt16BE(roPos + ro + (ch - start) * 2);
          if (g !== 0) out.add(ch);
        }
      }
    } else if (format === 12) {
      const groups = sub.readUInt32BE(12);
      for (let gi = 0; gi < groups; gi++) {
        const s = sub.readUInt32BE(16 + gi * 12);
        const e = sub.readUInt32BE(20 + gi * 12);
        for (let ch = s; ch <= e; ch++) out.add(ch);
      }
    }
  }
  return out;
}

const nm = (p: string) => join(process.cwd(), 'node_modules', p);
const families: Record<string, string[]> = {
  'Geologica (заголовки)': ['cyrillic', 'cyrillic-ext', 'latin'].map((s) => nm(`@fontsource-variable/geologica/files/geologica-${s}-wght-normal.woff2`)),
  ...Object.fromEntries([400, 500, 600, 700].map((w) => [`Golos Text ${w}`, ['cyrillic', 'cyrillic-ext', 'latin'].map((s) => nm(`@fontsource/golos-text/files/golos-text-${s}-${w}-normal.woff2`))])),
};

describe('шрифты', () => {
  it.each(Object.entries(families))('%s содержит все казахские буквы', (_name, files) => {
    const all = new Set<number>();
    for (const f of files) for (const cp of codepoints(f)) all.add(cp);
    const missing = [...KAZAKH].filter((ch) => !all.has(ch.codePointAt(0)!));
    expect(missing).toEqual([]);
    // проверка самой проверки: иероглифа в шрифте нет
    expect(all.has('中'.codePointAt(0)!)).toBe(false);
    expect(all.has('Ж'.codePointAt(0)!)).toBe(true);
  });

  it('fonts.css подключает ровно эти файлы', () => {
    const css = readFileSync(join(process.cwd(), 'src/styles/fonts.css'), 'utf8');
    for (const files of Object.values(families)) for (const f of files) expect(css).toContain(f.split('node_modules/')[1]);
  });
});
