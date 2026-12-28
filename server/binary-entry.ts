// Entry compile untuk `bun build --compile` (lihat scripts/build-binary.ts).
// NODE_ENV harus di-set SEBELUM modul server diimpor: binary-entry
// mengimpor prod.ts secara dinamis agar assignment ini berjalan lebih
// dulu (import statis dievaluasi sebelum body modul).
export {}

process.env.NODE_ENV ??= 'production'

if (process.env.NODE_ENV !== 'production') {
  console.warn(
    `[binary] NODE_ENV=${process.env.NODE_ENV} bukan 'production' — ` +
      'binary ini dimaksudkan untuk produksi; cookie auth & perilaku ' +
      'lain mengikuti NODE_ENV eksplisit dari environment/.env.',
  )
}

try {
  const { start } = await import('./prod')
  start()
  // Server sedang berjalan: jangan exit.
} catch (err) {
  console.error('[binary] gagal start:', err)
  process.exit(1)
}
