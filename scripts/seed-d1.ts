import fs from 'node:fs';

// Turns the existing local JSON data into one SQL file for `wrangler d1 execute`.
const escape = (value: string) => value.replace(/'/g, "''");
const rows = ['content', 'admin-store'].map((key) => {
  const value = fs.readFileSync(`data/${key}.json`, 'utf8').trim();
  return `INSERT INTO store (key, value) VALUES ('${key}', '${escape(value)}') ON CONFLICT(key) DO UPDATE SET value = excluded.value;`;
});
fs.writeFileSync('data/seed.sql', `${rows.join('\n')}\n`);
console.log('Wrote data/seed.sql');
