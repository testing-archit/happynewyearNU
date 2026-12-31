// What the site keeps: hers, what two people share, and open rooms. Plain files, copied once a day.
import fs from 'node:fs';
import path from 'node:path';

const DIR = process.env.DATA_DIR ?? path.join(import.meta.dirname, 'data'), KEEP = 14;
const day = () => new Date().toLocaleDateString('en-CA', { timeZone: 'Asia/Kolkata' });
export function load<T>(name: string, none: T): T { try { return JSON.parse(fs.readFileSync(path.join(DIR, `${name}.json`), 'utf8')); } catch (e) { if ((e as any).code === 'ENOENT') return none; fs.copyFileSync(path.join(DIR, `${name}.json`), path.join(DIR, `${name}.broken-${Date.now()}`)); return none; } }
/** The first change of each day keeps a copy of how things were. */
export function store(name: string, value: unknown) {
  fs.mkdirSync(DIR, { recursive: true }); const f = path.join(DIR, `${name}.json`), old = path.join(DIR, 'copies'), copy = path.join(old, `${day()}-${name}.json`);
  if (name !== 'rooms' && fs.existsSync(f) && !fs.existsSync(copy)) { fs.mkdirSync(old, { recursive: true }); fs.copyFileSync(f, copy); for (const x of fs.readdirSync(old).filter((x) => x.endsWith(`-${name}.json`)).sort().slice(0, -KEEP)) fs.rmSync(path.join(old, x)); }
  fs.writeFileSync(`${f}.new`, JSON.stringify(value)); fs.renameSync(`${f}.new`, f);
}
