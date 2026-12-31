// Render only reviewed, repository-owned migrations. Pipe output to psql -v ON_ERROR_STOP=1.
import { readFileSync } from 'node:fs';
const scripts = [
  ['006-access', process.argv[2] ?? 'db/access.sql'],
  ['007-auth', 'db/auth.sql'],
];
const statements = scripts.map(([name, file]) => {
  const source = readFileSync(file, 'utf8')
    .replace(/^--[^\n]*\n/gm, '')
    .trim();
  if (!source.startsWith('BEGIN;') || !source.endsWith('COMMIT;') || source.includes('$migration$'))
    throw Error('Formato inesperado em ' + file);
  return `DO $migration$
BEGIN
 IF NOT EXISTS(SELECT FROM qa_environment WHERE environment='preview') THEN RAISE EXCEPTION 'wrong environment'; END IF;
 PERFORM pg_advisory_xact_lock(639827);
 CREATE TABLE IF NOT EXISTS preview_migrations(name text PRIMARY KEY, applied_at timestamptz DEFAULT now());
 IF NOT EXISTS(SELECT FROM preview_migrations WHERE name='${name}') THEN
 ${source.slice(6, -7)}
 INSERT INTO preview_migrations(name) VALUES ('${name}');
 END IF;
END $migration$;`;
});
console.log(statements.join('\n'));
