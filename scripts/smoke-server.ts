// Smoke test binary hasil build:binary. Boot binary di PORT acak
// (bebas dari dev server yang mungkin sedang jalan), probe endpoint,
// matikan HANYA PID yang di-spawn script ini. Exit ≠ 0 bila gagal.
//
// Pakai: bun scripts/smoke-server.ts [path-binary]
// Default path: ./<nama dari package.json> (lihat ./pkg.ts).
import { createServer } from 'node:net'
import path from 'node:path'

import { PKG_NAME } from './pkg'

const ROOT = path.resolve(import.meta.dir, '..')
const binaryArg = process.argv[2] ?? `./${PKG_NAME}`
const binaryPath = path.resolve(ROOT, binaryArg)

function freePort(): Promise<number> {
  return new Promise((resolve, reject) => {
    const srv = createServer()
    srv.once('error', reject)
    srv.listen(0, '127.0.0.1', () => {
      const addr = srv.address()
      const port = typeof addr === 'object' && addr ? addr.port : 0
      srv.close(() => resolve(port))
    })
  })
}

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms))

let failures = 0
function check(label: string, ok: boolean, detail = ''): void {
  console.log(`${ok ? 'PASS' : 'FAIL'}  ${label}${detail ? ` — ${detail}` : ''}`)
  if (!ok) failures++
}

if (!(await Bun.file(binaryPath).exists())) {
  console.error(`[smoke] binary tidak ditemukan: ${binaryPath}`)
  process.exit(1)
}

const port = await freePort()
const base = `http://127.0.0.1:${port}`
console.log(`[smoke] boot ${binaryPath} di ${base} (NODE_ENV=production)`)

const proc = Bun.spawn([binaryPath], {
  cwd: ROOT,
  env: { ...process.env, PORT: String(port), NODE_ENV: 'production' },
  stdout: 'inherit',
  stderr: 'inherit',
})

let exitCode: number | null = null
proc.exited.then((c) => {
  exitCode = c
})

async function waitReady(timeoutMs = 20_000): Promise<boolean> {
  const deadline = Date.now() + timeoutMs
  while (Date.now() < deadline) {
    if (exitCode !== null) return false
    try {
      const res = await fetch(base, { signal: AbortSignal.timeout(2000) })
      await res.arrayBuffer().catch(() => {})
      return true
    } catch {
      await sleep(300)
    }
  }
  return false
}

try {
  const ready = await waitReady()
  check('server ready', ready, exitCode !== null ? `proses exit ${exitCode}` : '')
  if (!ready) throw new Error('server tidak merespons dalam 20s')

  const home = await fetch(`${base}/`)
  const homeBody = await home.text()
  check(
    'GET / → 200 HTML (SPA)',
    home.status === 200 &&
      (home.headers.get('content-type') ?? '').includes('text/html') &&
      homeBody.includes('<div id="root"'),
    `status=${home.status}`,
  )

  const assetMatch = homeBody.match(/\/(assets\/[\w.\-]+\.(?:js|css))/)
  if (assetMatch) {
    const asset = await fetch(`${base}/${assetMatch[1]}`)
    await asset.arrayBuffer().catch(() => {})
    check(`GET /${assetMatch[1]} → 200`, asset.status === 200, `status=${asset.status}`)
    const cc = asset.headers.get('cache-control') ?? ''
    check('cache immutable untuk /assets/', cc.includes('immutable'), cc)
  } else {
    check('aset /assets/* ditemukan di HTML', false, 'regex tidak match')
  }

  const favicon = await fetch(`${base}/favicon.svg`)
  await favicon.arrayBuffer().catch(() => {})
  check('GET /favicon.svg → 200', favicon.status === 200, `status=${favicon.status}`)

  const spa = await fetch(`${base}/some/client/route`)
  const spaBody = await spa.text()
  check(
    'GET route client → 200 HTML (SPA fallback)',
    spa.status === 200 && spaBody.includes('<div id="root"'),
    `status=${spa.status}`,
  )

  const session = await fetch(`${base}/api/auth/get-session`)
  const sessionType = session.headers.get('content-type') ?? ''
  await session.text().catch(() => {})
  check(
    'GET /api/auth/get-session → respons JSON API',
    (session.status === 200 || session.status === 401) &&
      sessionType.includes('application/json'),
    `status=${session.status} content-type=${sessionType}`,
  )
} catch (err) {
  check(`probe exception: ${err instanceof Error ? err.message : String(err)}`, false)
} finally {
  proc.kill()
  const exited = await Promise.race([
    proc.exited.then(() => true),
    sleep(5000).then(() => false),
  ])
  if (!exited) {
    proc.kill('SIGKILL')
    await proc.exited.catch(() => {})
  }
}

if (failures > 0) {
  console.error(`[smoke] ${failures} probe gagal`)
  process.exit(1)
}
console.log('[smoke] semua probe PASS')
