// The site's own Postgres. It has the tables ready before the first question.
import { Pool, type PoolClient } from 'pg';

const TABLES = `
CREATE TABLE IF NOT EXISTS saved (key text PRIMARY KEY, t bigint NOT NULL, v json NOT NULL);
CREATE TABLE IF NOT EXISTS saved_before (day date NOT NULL, key text NOT NULL, t bigint NOT NULL, v json NOT NULL, PRIMARY KEY (day, key));
CREATE TABLE IF NOT EXISTS lines (id uuid PRIMARY KEY DEFAULT gen_random_uuid(), n bigserial, list text NOT NULL, text text NOT NULL, by text NOT NULL, done boolean NOT NULL DEFAULT false, options json, removed timestamptz);
CREATE UNIQUE INDEX IF NOT EXISTS lines_once ON lines (list, lower(text)) WHERE removed IS NULL;
CREATE TABLE IF NOT EXISTS rooms (code text PRIMARY KEY, seats json NOT NULL, v integer NOT NULL DEFAULT 0, state text NOT NULL, at timestamptz NOT NULL DEFAULT now());
CREATE TABLE IF NOT EXISTS voices (month smallint PRIMARY KEY CHECK (month BETWEEN 0 AND 11), type text NOT NULL, audio bytea NOT NULL, at timestamptz NOT NULL DEFAULT now(), before bytea, before_type text);`;
const all = globalThis as unknown as { newyear?: { pool: Pool; ready?: Promise<unknown> } };
function db() {
  all.newyear ??= (() => { const pool = new Pool({ connectionString: process.env.DATABASE_URL, max: 4, idleTimeoutMillis: 60_000, connectionTimeoutMillis: 5000 }); pool.on('error', (e) => console.error('Database:', e.message)); return { pool }; })();
  const d = all.newyear; d.ready ??= d.pool.query(`BEGIN; SELECT pg_advisory_xact_lock(2027); ${TABLES} COMMIT;`).catch((e) => { d.ready = undefined; throw e; }); return d;
}
export async function q<T = any>(sql: string, args: unknown[] = []): Promise<T[]> { const d = db(); await d.ready; return (await d.pool.query(sql, args)).rows as T[]; }
/** All of it, or none of it. */
export async function together<T>(f: (q: <R = any>(sql: string, args?: unknown[]) => Promise<R[]>) => Promise<T>): Promise<T> {
  const d = db(); await d.ready; const c: PoolClient = await d.pool.connect();
  try { await c.query('BEGIN'); const out = await f(async (sql, args = []) => (await c.query(sql, args)).rows); await c.query('COMMIT'); return out; } catch (e) { await c.query('ROLLBACK').catch(() => {}); throw e; } finally { c.release(); }
}
