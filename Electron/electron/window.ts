import { BrowserWindow, app, protocol, screen, shell } from 'electron';
import { readFileSync } from 'node:fs';
import path from 'node:path';

import { IPC } from '../shared/bridge';
import { getConfig, patchConfig } from './store';
import { isIgnorableLoadFailure, shouldReloadAfterCrash } from './windowRecovery';

/** 打包态渲染进程地址；开发态由 scripts/dev.mjs 传入 Vite 开发服务器地址 */
export const RENDERER_SCHEME = 'aster';
export const RENDERER_URL = `${RENDERER_SCHEME}://app/index.html`;
export const DEV_SERVER_URL = process.env.ASTER_DEV_SERVER_URL ?? '';

const MIME_TYPES: Record<string, string> = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.mjs': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.gif': 'image/gif',
  '.webp': 'image/webp',
  '.ico': 'image/x-icon',
  '.woff': 'font/woff',
  '.woff2': 'font/woff2',
  '.ttf': 'font/ttf',
  '.map': 'application/json; charset=utf-8',
};

let mainWindow: BrowserWindow | null = null;
let quitting = false;

export function getMainWindow(): BrowserWindow | null {
  return mainWindow;
}

/** 托盘退出时需要区分“关闭到托盘”和真正退出 */
export function markQuitting(): void {
  quitting = true;
}

export function isQuitting(): boolean {
  return quitting;
}

/** 生产环境用自定义协议加载 dist，渲染进程才有稳定 origin（aster://app）供 CORS 识别 */
export function registerRendererProtocol(): void {
  const distDir = path.join(app.getAppPath(), 'dist');
  protocol.handle(RENDERER_SCHEME, (request) => {
    const url = new URL(request.url);
    if (url.host !== 'app') {
      return new Response('Not Found', { status: 404 });
    }
    const relativePath = decodeURIComponent(url.pathname).replace(/^\/+/, '') || 'index.html';
    const filePath = path.resolve(distDir, relativePath);
    // 包含关系必须带目录分隔符判断，否则 dist 同级的 dist-x 等相似前缀目录会被放行
    const distRoot = distDir.endsWith(path.sep) ? distDir : distDir + path.sep;
    if (!filePath.startsWith(distRoot)) {
      return new Response('Forbidden', { status: 403 });
    }
    try {
      const body = readFileSync(filePath);
      return new Response(body, {
        status: 200,
        headers: { 'content-type': MIME_TYPES[path.extname(filePath).toLowerCase()] ?? 'application/octet-stream' },
      });
    } catch {
      return new Response('Not Found', { status: 404 });
    }
  });
}

function openExternal(url: string): void {
  if (/^https?:\/\//i.test(url)) {
    void shell.openExternal(url);
  }
}

function restoreBounds(): { width: number; height: number; x?: number; y?: number } {
  const { window } = getConfig();
  const bounds: { width: number; height: number; x?: number; y?: number } = {
    width: Math.max(window.width, 1000),
    height: Math.max(window.height, 660),
  };
  if (window.x === null || window.y === null) {
    return bounds;
  }
  const visible = screen.getAllDisplays().some((display) => {
    const area = display.workArea;
    const x = window.x as number;
    const y = window.y as number;
    return (
      x >= area.x - 50 && y >= area.y - 50 && x < area.x + area.width - 50 && y < area.y + area.height - 50
    );
  });
  if (visible) {
    bounds.x = window.x;
    bounds.y = window.y;
  }
  return bounds;
}

function rendererUrl(): string {
  return DEV_SERVER_URL || RENDERER_URL;
}

export function createMainWindow(): BrowserWindow {
  if (mainWindow && !mainWindow.isDestroyed()) {
    return mainWindow;
  }

  const config = getConfig();
  const isMac = process.platform === 'darwin';
  const window = new BrowserWindow({
    ...restoreBounds(),
    minWidth: 1000,
    minHeight: 660,
    show: false,
    frame: false,
    // macOS 无边框窗口仍保留交通灯，靠左侧留白避让
    trafficLightPosition: isMac ? { x: 14, y: 14 } : undefined,
    backgroundColor: config.theme.isDark ? '#111111' : '#f4f5f7',
    autoHideMenuBar: true,
    webPreferences: {
      preload: path.join(__dirname, 'preload.js'),
      contextIsolation: true,
      nodeIntegration: false,
      // 预加载脚本要引用 shared/ 契约模块，关闭沙箱；上下文隔离与禁用 Node 集成保持不变
      sandbox: false,
      spellcheck: false,
    },
  });

  window.once('ready-to-show', () => {
    if (config.window.maximized) {
      window.maximize();
    }
    window.show();
  });

  let crashReloads = 0;
  let loadFailures = 0;
  window.webContents.on('did-finish-load', () => {
    crashReloads = 0;
    loadFailures = 0;
  });
  window.webContents.on('render-process-gone', (_event, details) => {
    // 渲染进程崩溃时窗口会停在空白页，有限次重载把用户拉回可用状态
    if (!shouldReloadAfterCrash(details.reason, crashReloads)) {
      window.show();
      return;
    }
    crashReloads += 1;
    window.reload();
  });
  window.webContents.on('did-fail-load', (_event, errorCode, _errorDescription, _validatedUrl, isMainFrame) => {
    // 主框架加载失败时窗口一直 show:false 会像卡死；有限次重试后至少显示窗口
    if (!isMainFrame || isIgnorableLoadFailure(errorCode)) {
      return;
    }
    if (loadFailures >= 2) {
      window.show();
      return;
    }
    loadFailures += 1;
    setTimeout(() => {
      if (!window.isDestroyed()) {
        void window.loadURL(rendererUrl());
      }
    }, 1000);
  });

  window.webContents.setWindowOpenHandler(({ url }) => {
    openExternal(url);
    return { action: 'deny' };
  });

  window.webContents.on('will-navigate', (event, url) => {
    // 只放行本应用 origin，避免 http://localhost:5183.evil.com 这类相似前缀地址绕过 startsWith
    let allowed = false;
    if (DEV_SERVER_URL) {
      try {
        allowed = new URL(url).origin === new URL(DEV_SERVER_URL).origin;
      } catch {
        allowed = false;
      }
    } else {
      allowed = url === RENDERER_URL || url.startsWith(`${RENDERER_SCHEME}://app/`);
    }
    if (!allowed) {
      event.preventDefault();
      openExternal(url);
    }
  });

  window.on('maximize', () => sendWindowState(true));
  window.on('unmaximize', () => sendWindowState(false));

  window.on('close', (event) => {
    if (!quitting && getConfig().behavior.closeToTray) {
      event.preventDefault();
      window.hide();
    }
  });

  window.on('closed', () => {
    mainWindow = null;
  });

  let saveTimer: NodeJS.Timeout | null = null;
  const saveBounds = () => {
    if (saveTimer) {
      clearTimeout(saveTimer);
    }
    saveTimer = setTimeout(() => {
      if (!window || window.isDestroyed()) {
        return;
      }
      const bounds = window.getNormalBounds();
      patchConfig({
        window: {
          width: bounds.width,
          height: bounds.height,
          x: bounds.x,
          y: bounds.y,
          maximized: window.isMaximized(),
        },
      });
    }, 500);
  };
  window.on('resize', saveBounds);
  window.on('move', saveBounds);

  void window.loadURL(rendererUrl());

  mainWindow = window;
  return window;
}

function sendWindowState(maximized: boolean): void {
  if (mainWindow && !mainWindow.isDestroyed()) {
    mainWindow.webContents.send(IPC.windowStateChanged, maximized);
  }
}

export function showMainWindow(): void {
  const window = createMainWindow();
  if (window.isMinimized()) {
    window.restore();
  }
  window.show();
  window.focus();
}

export function toggleMainWindow(): void {
  const window = mainWindow;
  if (window && !window.isDestroyed() && window.isVisible() && !window.isMinimized()) {
    window.hide();
    return;
  }
  showMainWindow();
}
