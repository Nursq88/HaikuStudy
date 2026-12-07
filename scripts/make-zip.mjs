// Собирает HaikuStudy-site.zip из dist/: index.html в корне архива, без зависимостей.
// Сначала: npm run build. Запуск: node scripts/make-zip.mjs [папка=dist] [архив=HaikuStudy-site.zip]
import { readdirSync, readFileSync, statSync, writeFileSync, existsSync } from 'node:fs';
import { join, relative, resolve, sep } from 'node:path';
import { crc32, deflateRawSync } from 'node:zlib';

const dir = resolve(process.argv[2] ?? 'dist');
const out = resolve(process.argv[3] ?? 'HaikuStudy-site.zip');
if (!existsSync(join(dir, 'index.html'))) {
  console.error(`Нет ${join(dir, 'index.html')} — сначала npm run build`);
  process.exit(1);
}

const files = [];
(function walk(d) {
  for (const name of readdirSync(d).sort()) {
    const p = join(d, name);
    if (name === '.DS_Store') continue;
    if (statSync(p).isDirectory()) walk(p);
    else files.push(p);
  }
})(dir);

// Фиксированная дата внутри архива — одинаковые сборки дают одинаковый ZIP
const DOS_TIME = 0;
const DOS_DATE = ((2026 - 1980) << 9) | (1 << 5) | 1;

const chunks = [];
const central = [];
let offset = 0;
for (const f of files) {
  const name = Buffer.from(relative(dir, f).split(sep).join('/'), 'utf8');
  const data = readFileSync(f);
  const crc = crc32(data) >>> 0;
  const packed = deflateRawSync(data, { level: 9 });
  const useDeflate = packed.length < data.length;
  const body = useDeflate ? packed : data;
  const method = useDeflate ? 8 : 0;

  const local = Buffer.alloc(30);
  local.writeUInt32LE(0x04034b50, 0);
  local.writeUInt16LE(20, 4);
  local.writeUInt16LE(0x0800, 6); // UTF-8 имена
  local.writeUInt16LE(method, 8);
  local.writeUInt16LE(DOS_TIME, 10);
  local.writeUInt16LE(DOS_DATE, 12);
  local.writeUInt32LE(crc, 14);
  local.writeUInt32LE(body.length, 18);
  local.writeUInt32LE(data.length, 22);
  local.writeUInt16LE(name.length, 26);
  local.writeUInt16LE(0, 28);
  chunks.push(local, name, body);

  const cen = Buffer.alloc(46);
  cen.writeUInt32LE(0x02014b50, 0);
  cen.writeUInt16LE(20, 4);
  cen.writeUInt16LE(20, 6);
  cen.writeUInt16LE(0x0800, 8);
  cen.writeUInt16LE(method, 10);
  cen.writeUInt16LE(DOS_TIME, 12);
  cen.writeUInt16LE(DOS_DATE, 14);
  cen.writeUInt32LE(crc, 16);
  cen.writeUInt32LE(body.length, 20);
  cen.writeUInt32LE(data.length, 24);
  cen.writeUInt16LE(name.length, 28);
  cen.writeUInt32LE((0o100644 << 16) >>> 0, 38); // права файла
  cen.writeUInt32LE(offset, 42);
  central.push(cen, name);
  offset += local.length + name.length + body.length;
}
const cenBuf = Buffer.concat(central);
const end = Buffer.alloc(22);
end.writeUInt32LE(0x06054b50, 0);
end.writeUInt16LE(files.length, 8);
end.writeUInt16LE(files.length, 10);
end.writeUInt32LE(cenBuf.length, 12);
end.writeUInt32LE(offset, 16);
writeFileSync(out, Buffer.concat([...chunks, cenBuf, end]));
console.log(`${relative(process.cwd(), out)}: ${files.length} файлов, ${(statSync(out).size / 1024).toFixed(0)} КБ`);
