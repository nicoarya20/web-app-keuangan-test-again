/**
 * Database migrations for Web-App Keuangan (replaces Prisma).
 *
 * Applies numbered SQL files from backend/sql/ (NNNN_name.sql, in order)
 * that have not been recorded in the _migrations tracker table.
 * Each file runs in a transaction; a failure rolls it back and stops.
 *
 * Usage:
 *   node scripts/db-migrate.mjs                      # apply pending migrations
 *   node scripts/db-migrate.mjs --baseline 0001_init.sql [more files...]
 *                                                    # mark files as already applied without running them
 *   node scripts/db-migrate.mjs --baseline all       # mark every migration file as applied
 *
 * Connection: MIGRATE_URL (direct/unpooled, preferred for DDL) falling back
 * to DATABASE_URL (pooled). Env is loaded from the project-root .env.
 */
import { readdir, readFile } from 'node:fs/promises';
import { resolve4 } from 'node:dns/promises';
import net from 'node:net';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import dotenv from 'dotenv';
import pg from 'pg';

const rootDir = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const sqlDir = path.join(rootDir, 'backend', 'sql');

dotenv.config({ path: path.join(rootDir, '.env') });

// Nilai env kadang ter-paste dengan tanda kutip/prefix dari snippet Neon
// (DATABASE_URL="postgresql://...") — tanpa sanitasi ini pg mengurai host
// secara keliru menjadi "base" (ENOTFOUND getaddrinfo).
function normalizeConnectionString(raw) {
  if (!raw) return raw;
  let v = String(raw).trim();
  v = v.replace(/^(?:DATABASE_URL|MIGRATE_URL)\s*=\s*/, '');
  if ((v.startsWith('"') && v.endsWith('"')) || (v.startsWith("'") && v.endsWith("'"))) {
    v = v.slice(1, -1).trim();
  }
  return v;
}

const connectionString = normalizeConnectionString(process.env.MIGRATE_URL || process.env.DATABASE_URL);
if (!connectionString) {
  console.error('DATABASE_URL / MIGRATE_URL is not set (checked project-root .env)');
  process.exit(1);
}

// Jaringan lokal tanpa rute IPv6 membuat koneksi pg menggantung (DNS Neon
// mengembalikan AAAA lebih dulu). Paksa IPv4: konek ke A record dengan SNI
// hostname asli. Fallback ke connectionString bila resolusi gagal.
async function resolveClientConfig() {
  let url;
  try {
    url = new URL(connectionString);
  } catch {
    return { connectionString };
  }
  const hostname = url.hostname;
  if (!hostname || hostname === 'localhost' || net.isIP(hostname)) {
    return { connectionString };
  }
  try {
    const [ipv4] = await resolve4(hostname);
    if (!ipv4) return { connectionString };
    const sslmode = url.searchParams.get('sslmode');
    return {
      host: ipv4,
      port: url.port ? Number(url.port) : 5432,
      user: decodeURIComponent(url.username),
      password: decodeURIComponent(url.password),
      database: decodeURIComponent(url.pathname.replace(/^\//, '')),
      ...(sslmode && sslmode !== 'disable' ? { ssl: { servername: hostname } } : {}),
    };
  } catch {
    return { connectionString };
  }
}

const MIGRATION_FILE = /^\d{4}_.+\.sql$/;
const files = (await readdir(sqlDir)).filter((f) => MIGRATION_FILE.test(f)).sort();

const args = process.argv.slice(2);
const baselineIdx = args.indexOf('--baseline');
const baseline =
  baselineIdx >= 0
    ? args.slice(baselineIdx + 1).flatMap((a) => (a === 'all' ? files : [a]))
    : null;

const client = new pg.Client({ ...(await resolveClientConfig()), connectionTimeoutMillis: 20_000 });
await client.connect();

try {
  await client.query(`
    CREATE TABLE IF NOT EXISTS _migrations (
      id TEXT PRIMARY KEY,
      applied_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    )
  `);
  const { rows } = await client.query('SELECT id FROM _migrations');
  const applied = new Set(rows.map((r) => r.id));

  if (baseline) {
    const unknown = baseline.filter((f) => !files.includes(f));
    if (unknown.length) {
      console.error(`Unknown migration file(s): ${unknown.join(', ')}`);
      console.error(`Available: ${files.join(', ')}`);
      process.exit(1);
    }
    for (const file of baseline) {
      if (applied.has(file)) {
        console.log(`= already applied  ${file}`);
      } else {
        await client.query('INSERT INTO _migrations (id) VALUES ($1) ON CONFLICT DO NOTHING', [file]);
        console.log(`B baselined       ${file}`);
      }
    }
    process.exit(0);
  }

  for (const file of files) {
    if (applied.has(file)) {
      console.log(`= skip (applied)   ${file}`);
      continue;
    }
    const sql = await readFile(path.join(sqlDir, file), 'utf8');
    try {
      await client.query('BEGIN');
      await client.query(sql);
      await client.query('INSERT INTO _migrations (id) VALUES ($1)', [file]);
      await client.query('COMMIT');
      console.log(`+ applied          ${file}`);
    } catch (err) {
      await client.query('ROLLBACK').catch(() => {});
      console.error(`! FAILED ${file}: ${err.message}`);
      process.exit(1);
    }
  }
  console.log('Migrations done.');
} finally {
  await client.end();
}
