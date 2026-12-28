// Build single-file binary: `bun build --compile` atas
// server/binary-entry.ts dengan dist/ (hasil `vite build`) tertanam
// sebagai asset VFS. Nama binary dibaca dari package.json via ./pkg.ts.
import { mkdir, readdir, writeFile } from 'node:fs/promises'
import path from 'node:path'
import { parseArgs } from 'node:util'

import { PKG_NAME } from './pkg'

const TARGETS = [
  'bun-linux-x64',
  'bun-linux-arm64',
  'bun-darwin-arm64',
  'bun-darwin-x64',
] as const

type Target = (typeof TARGETS)[number]

const ROOT = path.resolve(import.meta.dir, '..')

const { values } = parseArgs({
  options: {
    target: { type: 'string', multiple: true },
    all: { type: 'boolean', default: false },
  },
  strict: true,
})

const targets = (values.target ?? []) as string[]
for (const t of targets) {
  if (!(TARGETS as readonly string[]).includes(t)) {
    console.error(
      `[build-binary] target tidak dikenal: ${t}\n` +
        `Target valid: ${TARGETS.join(', ')}`,
    )
    process.exit(1)
  }
}

async function guardBuildOutput(): Promise<void> {
  // Padanan nama "build/server/index.js" dari template SSR: di project
  // ini hasil build adalah dist/index.html (Vite SPA).
  const indexHtml = Bun.file(path.join(ROOT, 'dist', 'index.html'))
  if (!(await indexHtml.exists())) {
    console.error(
      '[build-binary] dist/index.html belum ada — jalankan `vite build` dulu ' +
        '(bun run build), atau pakai `bun run build:binary`.',
    )
    process.exit(1)
  }
}

async function compile(target?: Target): Promise<string> {
  let outfile: string
  if (target) {
    const slug = target.replace(/^bun-/, '') // linux-x64, darwin-arm64, ...
    outfile = path.join('dist', `${PKG_NAME}-${slug}`)
  } else {
    outfile = `./${PKG_NAME}`
  }

  if (target) {
    await mkdir(path.join(ROOT, 'dist'), { recursive: true })
  }

  console.log(`[build-binary] compile ${target ?? 'host'} → ${outfile}`)
  const proc = Bun.spawn(
    [
      process.execPath,
      'build',
      '--compile',
      '--minify',
      ...(target ? [`--target=${target}`] : []),
      '--asset',
      './dist',
      'server/binary-entry.ts',
      '--outfile',
      outfile,
    ],
    {
      cwd: ROOT,
      stdout: 'inherit',
      stderr: 'inherit',
      // `bun build --compile` membakar process.env.NODE_ENV saat build
      // (default "development") dan mengabaikan env runtime untuk
      // variabel itu — paksa production agar binary berperilaku prod.
      env: { ...process.env, NODE_ENV: 'production' },
    },
  )
  const code = await proc.exited
  if (code !== 0) {
    console.error(
      `[build-binary] compile gagal (exit ${code}) untuk target ${target ?? 'host'}`,
    )
    process.exit(code)
  }
  return outfile
}

async function writeChecksums(): Promise<void> {
  const distDir = path.join(ROOT, 'dist')
  const files = (await readdir(distDir))
    .filter((f) => f.startsWith(`${PKG_NAME}-`))
    .sort()

  const lines: string[] = []
  for (const file of files) {
    const bytes = await Bun.file(path.join(distDir, file)).arrayBuffer()
    const hasher = new Bun.CryptoHasher('sha256')
    hasher.update(bytes)
    lines.push(`${hasher.digest('hex')}  ${file}`)
  }

  const out = path.join(distDir, 'checksums.txt')
  await writeFile(out, lines.join('\n') + '\n', 'utf8')
  console.log(
    `[build-binary] ${files.length} binary → ${path.relative(ROOT, out)}`,
  )
}

await guardBuildOutput()

if (values.all) {
  for (const t of TARGETS) {
    await compile(t)
  }
  await writeChecksums()
} else if (targets.length > 0) {
  for (const t of targets) {
    await compile(t as Target)
  }
} else {
  await compile()
}
