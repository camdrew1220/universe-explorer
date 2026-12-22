// `node --test tests/` runs this file, which loads every *.test.js below it.
// Add tests as tests/<area>/<name>.test.js; nothing here needs editing.
import { readdirSync } from 'node:fs';

const names = readdirSync(new URL('.', import.meta.url), { recursive: true })
  .map((name) => String(name).replaceAll('\\', '/'))
  .filter((name) => name.endsWith('.test.js'))
  .sort();

for (const name of names) await import(new URL(name, import.meta.url));
