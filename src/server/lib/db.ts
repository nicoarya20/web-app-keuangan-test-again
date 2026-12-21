import pg from 'pg'
import dns from 'node:dns/promises'
import net from 'node:net'
const { Pool, types } = pg

// BIGINT (OID 20) dikembalikan sebagai string oleh pg — parse manual ke number
types.setTypeParser(20, (val: string) => parseInt(val, 10))

// Beberapa jaringan lokal tidak punya rute IPv6, padahal DNS Neon mengembalikan
// record AAAA lebih dulu — koneksi pg lalu menggantung sampai timeout.
// Paksa jalur IPv4: resolve hostname ke A record, konek ke IP dengan SNI
// hostname asli agar sertifikat TLS tetap terverifikasi. Fallback ke
// connectionString apa adanya bila resolusi tidak tersedia.
// Nilai env di dashboard (mis. Vercel) kadang ter-paste lengkap dengan tanda
// kutip/prefix dari snippet Neon (DATABASE_URL="postgresql://..."). Tanpa
// sanitasi ini pg mengurai host secara keliru menjadi "base" (ENOTFOUND).
function normalizeConnectionString(raw?: string): string | undefined {
  if (!raw) return raw
  let v = raw.trim()
  v = v.replace(/^(?:DATABASE_URL|MIGRATE_URL)\s*=\s*/, '')
  if ((v.startsWith('"') && v.endsWith('"')) || (v.startsWith("'") && v.endsWith("'"))) {
    v = v.slice(1, -1).trim()
  }
  return v
}

async function resolvePoolConfig(): Promise<pg.PoolConfig> {
  const connectionString = normalizeConnectionString(process.env.DATABASE_URL)
  const base: pg.PoolConfig = {
    connectionString,
    max: 1,
    connectionTimeoutMillis: 5000, // fail fast if DB unreachable, don't hang forever
    idleTimeoutMillis: 10000,
  }
  if (!connectionString) return base

  let url: URL
  try {
    url = new URL(connectionString)
  } catch {
    return base
  }
  const hostname = url.hostname
  if (!hostname || hostname === 'localhost' || net.isIP(hostname)) return base

  try {
    const [ipv4] = await dns.resolve4(hostname)
    if (!ipv4) return base
    const sslmode = url.searchParams.get('sslmode')
    return {
      ...base,
      connectionString: undefined,
      host: ipv4,
      port: url.port ? Number(url.port) : 5432,
      user: decodeURIComponent(url.username),
      password: decodeURIComponent(url.password),
      database: decodeURIComponent(url.pathname.replace(/^\//, '')),
      ...(sslmode && sslmode !== 'disable' ? { ssl: { servername: hostname } } : {}),
    }
  } catch {
    return base
  }
}

const globalForDb = globalThis as unknown as { _db: pg.Pool }
export const db = globalForDb._db ?? new Pool(await resolvePoolConfig())
if (process.env.NODE_ENV !== 'production') globalForDb._db = db
