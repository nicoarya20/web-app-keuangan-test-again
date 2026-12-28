// @types/react-dom tidak terpasang di project ini; deklarasi minimal
// untuk satu-satunya pemakaian (src/main.tsx).
declare module 'react-dom/client' {
  export function createRoot(
    container: Element | DocumentFragment,
    options?: unknown,
  ): { render(node: unknown): void; unmount(): void }
}
