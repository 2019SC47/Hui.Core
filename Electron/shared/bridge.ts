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
  shellShowInFolder: 'aster:shell:show-in-folder',
  fileDownload: 'aster:file:download',
  fileDownloadCancel: 'aster:file:download-cancel',
  fileDownloadProgress: 'aster:file:download-progress',
  fileDownloadDone: 'aster:file:download-done',
  deepLinkOpen: 'aster:deep-link:open',
  deepLinkTake: 'aster:deep-link:take',
  updateCheck: 'aster:update:check',
  updateInstall: 'aster:update:install',
  updateStateChanged: 'aster:update:state-changed',
  clipboardWriteText: 'aster:clipboard:write-text',
  clipboardReadImage: 'aster:clipboard:read-image',
  clipboardWriteImage: 'aster:clipboard:write-image',
  dialogSelectDirectory: 'aster:dialog:select-directory',
  dialogSelectFile: 'aster:dialog:select-file',
  notificationShow: 'aster:notification:show',
  notificationClicked: 'aster:notification:clicked',
  traySetBadge: 'aster:tray:set-badge',
  systemResume: 'aster:system:resume',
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
  /** 下载默认目录，为空时由下载管理器弹出保存对话框 */
  downloadDir: string;
  theme: DesktopThemeConfig;
  window: DesktopWindowConfig;
  behavior: DesktopBehaviorConfig;
}

export interface DesktopConfigPatch {
  apiOrigin?: string;
  lastAccount?: string;
  downloadDir?: string;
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
  /** false 时 token 只保留在主进程内存，重启需重新登录 */
  secretStorageAvailable: boolean;
}

export interface DesktopNotificationInput {
  title: string;
  body: string;
  silent?: boolean;
}

export interface DesktopDownloadInput {
  /** 渲染进程生成的传输标识，用于把进度 / 结束 / 取消回调对上同一笔传输 */
  id: string;
  url: string;
  /** 需要鉴权的下载地址由此带 Authorization 头 */
  headers?: Record<string, string>;
  /** 期望文件名，主进程仍会做路径清洗 */
  fileName?: string;
  /** 服务端声明的 SHA-256 hex 摘要（如 DiskEntryDto.fileHash），完成时主进程据此校验内容 */
  expectedSha256?: string;
}

export type DesktopDownloadStatus = 'completed' | 'cancelled' | 'interrupted';

/** 下载进度，由主进程 download 事件回推 */
export interface DesktopDownloadProgress {
  id: string;
  receivedBytes: number;
  totalBytes: number;
}

export interface DesktopDownloadResult {
  id: string;
  status: DesktopDownloadStatus;
  path: string;
  /** 非 completed 时的可读原因 */
  reason: string;
}

export type DesktopUpdateStatus =
  | 'idle'
  | 'checking'
  | 'available'
  | 'downloading'
  | 'downloaded'
  | 'latest'
  | 'error';

export interface DesktopUpdateState {
  status: DesktopUpdateStatus;
  version?: string | null;
  /** 下载进度百分比，仅 downloading 阶段有值 */
  percent?: number;
  message?: string;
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
    /** 取走冷启动时缓存的深链；渲染进程就绪后主动拉取一次 */
    takeDeepLink(): Promise<string | null>;
    onDeepLink(handler: (url: string) => void): () => void;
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
    /** 系统从休眠/睡眠恢复后由主进程推送，渲染进程据此续期并重连 */
    onResume(handler: () => void): () => void;
  };
  shell: {
    openExternal(url: string): Promise<boolean>;
    showInFolder(fullPath: string): Promise<void>;
  };
  file: {
    download(input: DesktopDownloadInput): Promise<void>;
    cancelDownload(id: string): Promise<void>;
    onProgress(handler: (progress: DesktopDownloadProgress) => void): () => void;
    onFinished(handler: (result: DesktopDownloadResult) => void): () => void;
  };
  update: {
    check(): Promise<DesktopUpdateState>;
    install(): Promise<void>;
    onStateChanged(handler: (state: DesktopUpdateState) => void): () => void;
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
