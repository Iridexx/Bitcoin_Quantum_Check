/**
 * Minimal declarations for the web-standard globals the core is allowed to use.
 * They exist in browsers, Node >= 18, Deno, Bun and Workers. The core is
 * type-checked WITHOUT the DOM lib and WITHOUT Node types, so any other
 * platform API (document, window, Buffer, fs, ...) is a compile error here.
 */
declare global {
  interface AbortSignal {
    readonly aborted: boolean;
    addEventListener(type: 'abort', listener: () => void): void;
  }
  interface Response {
    readonly ok: boolean;
    readonly status: number;
    json(): Promise<unknown>;
    text(): Promise<string>;
    clone(): Response;
  }
  interface RequestInit {
    signal?: AbortSignal | null;
    headers?: Record<string, string>;
    referrerPolicy?: 'no-referrer';
    credentials?: 'omit';
    cache?: 'no-store';
  }
  function fetch(input: string, init?: RequestInit): Promise<Response>;
  function setTimeout(handler: () => void, ms?: number): unknown;
  function clearTimeout(id: unknown): void;
}
export {};
