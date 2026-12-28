// Server produksi single-binary. Diimpor secara DINAMIS oleh
// server/binary-entry.ts SETELAH NODE_ENV di-set, lalu semua import di
// sini bersifat statis sehingga `bun build --compile` mengikutinya ke
// dalam binary (tidak ada pembacaan bundle dari disk saat runtime).
//
// Adaptasi dari pola template React Router SSR: project ini Vite SPA
// (tanpa build/server SSR), jadi slot "SSR handler" menjadi SPA fallback
// yang menyajikan dist/index.html dari VFS.
import path from 'node:path'

import { Hono } from 'hono'
import { logger } from 'hono/logger'

import { errorHandler } from '../src/server/middleware/errorHandler'
import authRoutes from '../src/server/routes/auth'
import userRoutes from '../src/server/routes/user'
import incomeRoutes from '../src/server/routes/income'
import expenseRoutes from '../src/server/routes/expense'
import walletRoutes from '../src/server/routes/wallet'
import savingRoutes from '../src/server/routes/saving'
import wishlistRoutes from '../src/server/routes/wishlist'
import budgetRoutes from '../src/server/routes/budget'
import dashboardRoutes from '../src/server/routes/dashboard'
import notificationRoutes from '../src/server/routes/notifications'
import telegramRoutes from '../src/server/routes/telegram'
import cronRoutes from '../src/server/routes/cron'
import { db } from '../src/server/lib/db'

// Assembly aplikasi meniru api/_source.ts (jalur produksi Vercel):
// tree src/server yang dipakai binary, bukan backend/src (tree dev).
const apiApp = new Hono()

apiApp.use('*', logger())
apiApp.use('*', errorHandler)

apiApp.get('/', (c) => c.json({ message: '🚀 Backend Web-App Keuangan', version: '2.0.0' }))

apiApp.get('/api/health', async (c) => {
  try {
    const result = await db.query('SELECT NOW() as time')
    return c.json({ ok: true, db: 'connected', time: result.rows[0].time })
  } catch (err: any) {
    return c.json({ ok: false, error: err.message }, 500)
  }
})

apiApp.route('/api/auth', authRoutes)
apiApp.route('/api/users', userRoutes)
apiApp.route('/api/incomes', incomeRoutes)
apiApp.route('/api/expenses', expenseRoutes)
apiApp.route('/api/wallets', walletRoutes)
apiApp.route('/api/savings', savingRoutes)
apiApp.route('/api/wishlists', wishlistRoutes)
apiApp.route('/api/budgets', budgetRoutes)
apiApp.route('/api/dashboard', dashboardRoutes)
apiApp.route('/api/notifications', notificationRoutes)
apiApp.route('/api/telegram', telegramRoutes)
apiApp.route('/api/cron', cronRoutes)

// `--asset ./dist` tertanam sebagai 'dist/' di VFS; import.meta.dir di
// binary = /$bunfs/root. Di luar binary (bun server/prod.ts), dist/ ada
// di folder induk server/.
const CLIENT_DIR = Bun.isStandaloneExecutable
  ? `${path.join(import.meta.dir, 'dist')}/`
  : `${path.join(import.meta.dir, '../dist')}/`

const IMMUTABLE_CACHE = 'public, max-age=31536000, immutable'
const DEFAULT_CACHE = 'public, max-age=3600'

function cacheHeadersFor(pathname: string): HeadersInit {
  return {
    'Cache-Control': pathname.startsWith('/assets/')
      ? IMMUTABLE_CACHE
      : DEFAULT_CACHE,
  }
}

async function staticResponse(pathname: string): Promise<Response | null> {
  let rel: string
  try {
    rel = decodeURIComponent(pathname).replace(/^\/+/, '')
  } catch {
    return null
  }
  if (!rel) return null

  const base = path.normalize(CLIENT_DIR)
  const full = path.normalize(path.join(base, rel))
  // Tolak path traversal ('/../', '%2e%2e', dst.) keluar dari CLIENT_DIR.
  // path.relative dipakai (bukan startsWith) karena path.normalize Bun
  // mempertahankan trailing slash pada CLIENT_DIR.
  const relToBase = path.relative(base, full)
  if (
    relToBase === '..' ||
    relToBase.startsWith(`..${path.sep}`) ||
    path.isAbsolute(relToBase)
  ) {
    return null
  }

  const file = Bun.file(full)
  if (!(await file.exists())) return null
  return new Response(file, { headers: cacheHeadersFor(pathname) })
}

async function spaFallback(): Promise<Response | null> {
  const index = Bun.file(path.join(CLIENT_DIR, 'index.html'))
  if (!(await index.exists())) return null
  return new Response(index, {
    headers: {
      'Content-Type': 'text/html; charset=utf-8',
      'Cache-Control': DEFAULT_CACHE,
    },
  })
}

// Routing satu port: /api/* → API server, file statis → CLIENT_DIR
// (VFS), sisanya → SPA fallback. Tanpa static middleware berbasis cwd.
export async function handle(req: Request): Promise<Response> {
  const { pathname } = new URL(req.url)

  if (pathname === '/api' || pathname.startsWith('/api/')) {
    return apiApp.fetch(req)
  }

  if (req.method === 'GET' || req.method === 'HEAD') {
    const file = await staticResponse(pathname)
    if (file) return file

    const index = await spaFallback()
    if (index) return index
  }

  return new Response('Not Found', { status: 404 })
}

export function start(): { port: number } {
  const parsed = Number(process.env.PORT ?? 3000)
  const port = Number.isFinite(parsed) && parsed > 0 ? parsed : 3000
  const server = Bun.serve({ port, fetch: handle })
  console.log(`🚀 Server is running on port ${server.port}`)
  return server
}

if (import.meta.main) {
  start()
}
