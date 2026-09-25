/// <reference types="vite/client" />

import type { DesktopBridge } from '@shared/bridge';

interface ImportMetaEnv {
  readonly VITE_API_BASE: string;
  readonly VITE_PROXY_TARGET: string;
  readonly VITE_DEV_SERVER_PORT: string;
  readonly VITE_DEFAULT_API_ORIGIN: string;
}

interface ImportMeta {
  readonly env: ImportMetaEnv;
}

declare global {
  /** 由 electron/preload.ts 注入；浏览器里直接打开时不存在 */
  interface Window {
    aster?: DesktopBridge;
  }
}
