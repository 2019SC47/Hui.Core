/**
 * 主进程 / 预加载 / 渲染进程共用的 IPC 契约。
 * 修改本文件必须同时检查 electron/（实现方）与 src/（调用方）两侧。
 */

export const IPC = {
  windowMinimize: 'aster:window:minimize',
  windowToggleMaximize: 'aster:window:toggle-maximize',
  windowClose: 'aster:window:close',
  windowShow: 'aster:window:show',
  windowHide: 'aster:window:hide',
  windowIsMaximized: 'aster:window:is-maximized',
  windowStateChanged: 'aster:window:state-changed',
  appInfo: 'aster:app:info',
  configGet: 'aster:config:get',
  configPatch: 'aster:config:patch',
  authGet: 'aster:auth:get',
  authSave: 'aster:auth:save',
  authClear: 'aster:auth:clear',
  themeApply: 'aster:theme:apply',
  loginItemSet: 'aster:login-item:set',
  shellOpenExternal: 'aster:shell:open-external',
  clipboardWriteText: 'aster:clipboard:write-text',
  clipboardReadImage: 'aster:clipboard:read-image',
  clipboardWriteImage: 'aster:clipboard:write-image',
  dialogSelectDirectory: 'aster:dialog:select-directory',
  dialogSelectFile: 'aster:dialog:select-file',
  notificationShow: 'aster:notification:show',
  notificationClicked: 'aster:notification:clicked',
  traySetBadge: 'aster:tray:set-badge',
} as const;

export type DesktopPlatform = 'win32' | 'darwin' | 'linux' | string;

export interface DesktopThemeConfig {
  isDark: boolean;
  primary: string;
}

export interface DesktopWindowConfig {
  width: number;
  height: number;
  x: number | null;
  y: number | null;
  maximized: boolean;
}

export interface DesktopBehaviorConfig {
  closeToTray: boolean;
  startAtLogin: boolean;
  notifications: boolean;
}

export interface DesktopConfig {
  /** Core Host 源地址，打包态使用；开发态走 Vite 代理不读取 */
  apiOrigin: string;
  /** 上次登录账号，仅用于登录页回填 */
  lastAccount: string;
  theme: DesktopThemeConfig;
  window: DesktopWindowConfig;
  behavior: DesktopBehaviorConfig;
}

export interface DesktopConfigPatch {
  apiOrigin?: string;
  lastAccount?: string;
  theme?: Partial<DesktopThemeConfig>;
  window?: Partial<DesktopWindowConfig>;
  behavior?: Partial<DesktopBehaviorConfig>;
}

/** Token 落盘结构，主进程用 safeStorage 加密后保存 */
export interface DesktopAuthTokens {
  token: string;
  refreshToken: string;
  refreshTokenExpiresAt: string;
  userId: string;
  account: string;
}

export interface DesktopAppInfo {
  name: string;
  version: string;
  electron: string;
  chrome: string;
  node: string;
  platform: DesktopPlatform;
  arch: string;
  packaged: boolean;
}

export interface DesktopNotificationInput {
  title: string;
  body: string;
  silent?: boolean;
}

export interface DesktopBridge {
  platform: DesktopPlatform;
  window: {
    minimize(): void;
    toggleMaximize(): void;
    close(): void;
    show(): void;
    hide(): void;
    isMaximized(): Promise<boolean>;
    onStateChanged(handler: (maximized: boolean) => void): () => void;
  };
  app: {
    info(): Promise<DesktopAppInfo>;
  };
  config: {
    get(): Promise<DesktopConfig>;
    patch(patch: DesktopConfigPatch): Promise<DesktopConfig>;
  };
  auth: {
    get(): Promise<DesktopAuthTokens | null>;
    save(tokens: DesktopAuthTokens): Promise<void>;
    clear(): Promise<void>;
  };
  theme: {
    apply(isDark: boolean): Promise<void>;
  };
  system: {
    setAutoStart(enabled: boolean): Promise<void>;
  };
  shell: {
    openExternal(url: string): Promise<boolean>;
  };
  clipboard: {
    writeText(text: string): Promise<void>;
    readImage(): Promise<string | null>;
    writeImage(dataUrl: string): Promise<boolean>;
  };
  dialog: {
    selectDirectory(title?: string): Promise<string | null>;
    selectFile(title?: string): Promise<string | null>;
  };
  notification: {
    show(input: DesktopNotificationInput): Promise<void>;
    onClicked(handler: () => void): () => void;
  };
  tray: {
    setBadge(count: number): Promise<void>;
  };
}
