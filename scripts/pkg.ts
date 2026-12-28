// env-free: nama aplikasi dibaca dari package.json, tidak pernah hardcode.
import pkg from '../package.json' with { type: 'json' }

export const PKG_FULL_NAME: string =
  (pkg as { name?: string }).name ?? 'app'

// Nama scoped ("@scope/name") tidak bisa jadi nama file binary — strip scope.
export const PKG_NAME: string =
  PKG_FULL_NAME.split('/').pop()?.replace(/[^a-zA-Z0-9._-]+/g, '-') || 'app'
