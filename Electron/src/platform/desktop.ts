/**
 * 桌面能力门面：Electron 内走 preload 暴露的 window.aster，
 * 浏览器里直接打开（vite dev 调试）时用 localStorage 与空实现兜底。
 */
import type {
  DesktopAuthTokens,
  DesktopConfig,
  DesktopConfigPatch,
  DesktopDownloadInput,
  DesktopDownloadProgress,
  DesktopDownloadResult,
  DesktopNotificationInput,
  DesktopPlatform,
  DesktopUpdateState,
} from '@shared/bridge';

const BRIDGE = window.aster;
const FALLBACK_CONFIG_KEY = 'aster:desktop-config';
const FALLBACK_SECRET_KEY = 'aster:desktop-secrets';

export const isDesktop = BRIDGE !== undefined;
export const desktopPlatform: DesktopPlatform = BRIDGE?.platform ?? 'web';

function defaultConfig(): DesktopConfig {
  return {
    apiOrigin: import.meta.env.VITE_DEFAULT_API_ORIGIN || 'http://localhost:5000',
    lastAccount: '',
    downloadDir: '',
    theme: { isDark: false, primary: '#fb7299' },
    window: { width: 1280, height: 820, x: null, y: null, maximized: false },
    behavior: { closeToTray: true, startAtLogin: false, notifications: true },
  };
}

function readFallbackConfig(): DesktopConfig {
  const fallback = defaultConfig();
  try {
    const raw = localStorage.getItem(FALLBACK_CONFIG_KEY);
    if (!raw) {
      return fallback;
    }
    const stored = JSON.parse(raw) as Partial<DesktopConfig>;
    return {
      apiOrigin: stored.apiOrigin || fallback.apiOrigin,
      lastAccount: stored.lastAccount ?? '',
      downloadDir: stored.downloadDir ?? '',
      theme: { ...fallback.theme, ...stored.theme },
      window: { ...fallback.window, ...stored.window },
      behavior: { ...fallback.behavior, ...stored.behavior },
    };
  } catch {
    return fallback;
  }
}

export async function loadConfig(): Promise<DesktopConfig> {
  return BRIDGE ? await BRIDGE.config.get() : readFallbackConfig();
}

export async function patchConfig(patch: DesktopConfigPatch): Promise<DesktopConfig> {
  if (BRIDGE) {
    return await BRIDGE.config.patch(patch);
  }
  const current = readFallbackConfig();
  const next: DesktopConfig = {
    apiOrigin: patch.apiOrigin ? patch.apiOrigin.replace(/\/+$/, '') : current.apiOrigin,
    lastAccount: patch.lastAccount ?? current.lastAccount,
    downloadDir: patch.downloadDir ?? current.downloadDir,
    theme: { ...current.theme, ...patch.theme },
    window: { ...current.window, ...patch.window },
    behavior: { ...current.behavior, ...patch.behavior },
  };
  localStorage.setItem(FALLBACK_CONFIG_KEY, JSON.stringify(next));
  return next;
}

export async function loadTokens(): Promise<DesktopAuthTokens | null> {
  if (BRIDGE) {
    return await BRIDGE.auth.get();
  }
  const raw = localStorage.getItem(FALLBACK_SECRET_KEY);
  if (!raw) {
    return null;
  }
  try {
    return JSON.parse(raw) as DesktopAuthTokens;
  } catch {
    return null;
  }
}

export async function saveTokens(tokens: DesktopAuthTokens | null): Promise<void> {
  if (BRIDGE) {
    if (tokens) {
      await BRIDGE.auth.save(tokens);
    } else {
      await BRIDGE.auth.clear();
    }
    return;
  }
  if (tokens) {
    localStorage.setItem(FALLBACK_SECRET_KEY, JSON.stringify(tokens));
  } else {
    localStorage.removeItem(FALLBACK_SECRET_KEY);
  }
}

export const appWindow = {
  minimize: () => BRIDGE?.window.minimize(),
  toggleMaximize: () => BRIDGE?.window.toggleMaximize(),
  close: () => BRIDGE?.window.close(),
  /** 浏览器下没有窗口控制，返回 null 表示不渲染自定义标题栏按钮 */
  isMaximized: async () => (BRIDGE ? await BRIDGE.window.isMaximized() : false),
  onStateChanged: (handler: (maximized: boolean) => void) => BRIDGE?.window.onStateChanged(handler) ?? (() => {}),
};

export async function applyNativeTheme(isDark: boolean): Promise<void> {
  await BRIDGE?.theme.apply(isDark);
}

export async function setAutoStart(enabled: boolean): Promise<void> {
  await BRIDGE?.system.setAutoStart(enabled);
}

export async function openExternal(url: string): Promise<void> {
  if (BRIDGE) {
    await BRIDGE.shell.openExternal(url);
    return;
  }
  window.open(url, '_blank', 'noopener');
}

export async function showNotification(input: DesktopNotificationInput): Promise<void> {
  if (BRIDGE) {
    await BRIDGE.notification.show(input);
    return;
  }
  if (typeof Notification !== 'undefined' && Notification.permission === 'granted') {
    new Notification(input.title, { body: input.body });
  }
}

export function onNotificationClicked(handler: () => void): () => void {
  return BRIDGE?.notification.onClicked(handler) ?? (() => {});
}

/** 系统从休眠恢复；浏览器调试态没有该事件，返回空 disposer */
export function onSystemResume(handler: () => void): () => void {
  return BRIDGE?.system.onResume(handler) ?? (() => {});
}

export async function setTrayBadge(count: number): Promise<void> {
  await BRIDGE?.tray.setBadge(count);
}

/** 读取系统剪贴板图片（截图工具复制的位图），浏览器调试态返回 null */
export async function readClipboardImage(): Promise<string | null> {
  return BRIDGE ? await BRIDGE.clipboard.readImage() : null;
}

export const clipboard = {
  writeText: async (text: string) => {
    if (BRIDGE) {
      await BRIDGE.clipboard.writeText(text);
      return;
    }
    await navigator.clipboard.writeText(text);
  },
};

export async function pickDirectory(title?: string): Promise<string | null> {
  return BRIDGE ? await BRIDGE.dialog.selectDirectory(title) : null;
}

export async function appInfo() {
  return BRIDGE ? await BRIDGE.app.info() : null;
}

/** 深链唤起：冷启动时缓存的链接由渲染进程就绪后主动取走 */
export async function takeDeepLink(): Promise<string | null> {
  return BRIDGE ? await BRIDGE.app.takeDeepLink() : null;
}

/** 深链唤起：链接先由主进程缓存，这里收到唤醒后取走缓存，登录页期间到达的链接不会丢 */
export function onDeepLink(handler: (url: string) => void): () => void {
  return BRIDGE?.app.onDeepLink(() => {
    void takeDeepLink().then((url) => {
      if (url) {
        handler(url);
      }
    });
  }) ?? (() => {});
}

export async function showInFolder(fullPath: string): Promise<void> {
  await BRIDGE?.shell.showInFolder(fullPath);
}

/** 需要鉴权的下载走主进程下载管理器，浏览器调试态退化为直接打开链接 */
export async function downloadFile(input: DesktopDownloadInput): Promise<void> {
  if (BRIDGE) {
    await BRIDGE.file.download(input);
    return;
  }
  window.open(input.url, '_blank', 'noopener');
}

/** 取消进行中的下载；未进入下载管理器时无副作用 */
export async function cancelDownload(id: string): Promise<void> {
  await BRIDGE?.file.cancelDownload(id);
}

export function onFileDownloadProgress(handler: (progress: DesktopDownloadProgress) => void): () => void {
  return BRIDGE?.file.onProgress(handler) ?? (() => {});
}

export function onFileDownloadFinished(handler: (result: DesktopDownloadResult) => void): () => void {
  return BRIDGE?.file.onFinished(handler) ?? (() => {});
}

export async function checkForUpdates(): Promise<DesktopUpdateState | null> {
  return BRIDGE ? await BRIDGE.update.check() : null;
}

export async function installUpdate(): Promise<void> {
  await BRIDGE?.update.install();
}

export function onUpdateStateChanged(handler: (state: DesktopUpdateState) => void): () => void {
  return BRIDGE?.update.onStateChanged(handler) ?? (() => {});
}
