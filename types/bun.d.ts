// Deklarasi minimal global Bun untuk typecheck tanpa @types/bun.
// Project ini tidak memakai React Router SSR, jadi tidak ada stub
// '*build/server/index.js*' — bundler Bun mengikuti import statis biasa.
export {}

interface BunFile extends Blob {
  name: string
  exists(): Promise<boolean>
}

interface BunSpawnOptions {
  stdout?: 'inherit' | 'pipe' | 'ignore'
  stderr?: 'inherit' | 'pipe' | 'ignore'
  cwd?: string
  env?: Record<string, string | undefined>
}

interface BunSubprocess {
  exited: Promise<number>
  kill(signal?: string): void
}

interface BunCryptoHasher {
  update(data: Uint8Array | ArrayBuffer | string): BunCryptoHasher
  digest(encoding: 'hex'): string
  digest(): Uint8Array
}

interface BunServeOptions {
  port: number
  fetch(req: Request): Response | Promise<Response>
}

declare global {
  const Bun: {
    isStandaloneExecutable: boolean
    file(path: string): BunFile
    serve(options: BunServeOptions): { port: number; stop(): void }
    spawn(cmd: string[], options?: BunSpawnOptions): BunSubprocess
    CryptoHasher: new (algorithm: string) => BunCryptoHasher
  }

  interface ImportMeta {
    dir: string
    main: boolean
  }
}
