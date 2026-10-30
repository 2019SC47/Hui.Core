import {
  ClipboardItem,
  Notification,
  app,
  clipboard,
  dialog,
  ipcMain,
  nativeTheme,
  safeStorage,
  shell,
} from 'electron';
import type { OpenDialogOptions } from 'electron';

import {
  IPC,
  type DesktopAppInfo,
  type DesktopAuthTokens,
  type DesktopConfig,
  type DesktopConfigPatch,
  type DesktopDownloadInput,
  type DesktopNotificationInput,
  type DesktopUpdateState,
} from '../shared/bridge';
import { takeDeepLink } from './deepLink';
import { cancelDownload, registerPendingDownload } from './download';
import { checkForUpdates, downloadAndInstall } from './update';
import { getConfig, patchConfig, readAuth, writeAuth } from './store';
import { setTrayBadge } from './tray';
import { getMainWindow, showMainWindow } from './window';

function appInfo(): DesktopAppInfo {
  return {
    name: app.getName(),
    version: app.getVersion(),
    electron: process.versions.electron,
    chrome: process.versions.chrome,
    node: process.versions.node,
    platform: process.platform,
    arch: process.arch,
    packaged: app.isPackaged,
    secretStorageAvailable: safeStorage.isEncryptionAvailable(),
  };
}

function applyNativeTheme(isDark: boolean): void {
  nativeTheme.themeSource = isDark ? 'dark' : 'light';
}

async function showOpenDialog(options: OpenDialogOptions) {
  const parent = getMainWindow();
  return parent ? await dialog.showOpenDialog(parent, options) : await dialog.showOpenDialog(options);
}

/** 统一入口注册 IPC；渲染进程只能通过白名单通道访问系统能力 */
export function registerIpcHandlers(): void {
  ipcMain.on(IPC.windowMinimize, () => getMainWindow()?.minimize());
  ipcMain.on(IPC.windowToggleMaximize, () => {
    const window = getMainWindow();
    if (!window) {
      return;
    }
    if (window.isMaximized()) {
      window.unmaximize();
    } else {
      window.maximize();
    }
  });
  ipcMain.on(IPC.windowClose, () => getMainWindow()?.close());
  ipcMain.on(IPC.windowShow, () => showMainWindow());
  ipcMain.on(IPC.windowHide, () => getMainWindow()?.hide());
  ipcMain.handle(IPC.windowIsMaximized, () => getMainWindow()?.isMaximized() ?? false);

  ipcMain.handle(IPC.appInfo, () => appInfo());
  ipcMain.handle(IPC.deepLinkTake, (): string | null => takeDeepLink());

  ipcMain.handle(IPC.configGet, (): DesktopConfig => getConfig());
  ipcMain.handle(IPC.configPatch, (_event, patch: DesktopConfigPatch): DesktopConfig => {
    const next = patchConfig(patch);
    if (patch.theme?.isDark !== undefined) {
      applyNativeTheme(next.theme.isDark);
    }
    if (patch.behavior?.startAtLogin !== undefined) {
      app.setLoginItemSettings({ openAtLogin: next.behavior.startAtLogin });
    }
    return next;
  });

  ipcMain.handle(IPC.authGet, (): DesktopAuthTokens | null => readAuth());
  ipcMain.handle(IPC.authSave, (_event, tokens: DesktopAuthTokens) => writeAuth(tokens));
  ipcMain.handle(IPC.authClear, () => writeAuth(null));

  ipcMain.handle(IPC.themeApply, (_event, isDark: boolean): void => {
    applyNativeTheme(isDark);
    patchConfig({ theme: { isDark } });
  });

  ipcMain.handle(IPC.loginItemSet, (_event, enabled: boolean): void => {
    app.setLoginItemSettings({ openAtLogin: enabled });
    patchConfig({ behavior: { startAtLogin: enabled } });
  });

  ipcMain.handle(IPC.shellOpenExternal, async (_event, url: string): Promise<boolean> => {
    // 只放行浏览器可处理的协议，避免渲染进程触发任意本地程序
    if (!/^(https?|mailto):\/\//i.test(url)) {
      return false;
    }
    await shell.openExternal(url);
    return true;
  });

  // Electron 44 的 clipboard 是异步 Web 标准风格 API，图片读写通过 ClipboardItem 完成
  ipcMain.handle(IPC.clipboardWriteText, async (_event, text: string) => {
    await clipboard.writeText(text);
  });

  ipcMain.handle(IPC.clipboardReadImage, async (): Promise<string | null> => {
    const items = await clipboard.read();
    for (const item of items) {
      const imageType = item.types.find((type) => type.startsWith('image/'));
      if (!imageType) {
        continue;
      }
      const payload = await item.getType(imageType);
      if (payload instanceof Blob) {
        const buffer = Buffer.from(await payload.arrayBuffer());
        return `data:${imageType};base64,${buffer.toString('base64')}`;
      }
    }
    return null;
  });

  ipcMain.handle(IPC.clipboardWriteImage, async (_event, dataUrl: string): Promise<boolean> => {
    const match = /^data:(image\/[a-z0-9.+-]+);base64,(.+)$/i.exec(dataUrl);
    if (!match) {
      return false;
    }
    const blob = new Blob([Buffer.from(match[2], 'base64')], { type: match[1] });
    await clipboard.write([new ClipboardItem({ [match[1]]: blob })]);
    return true;
  });

  ipcMain.handle(IPC.shellShowInFolder, (_event, fullPath: string): void => {
    shell.showItemInFolder(fullPath);
  });

  /** 带鉴权头的下载交给 Chromium 下载管理器，落盘位置与进度由 download.ts 决定 */
  ipcMain.handle(IPC.fileDownload, (_event, input: DesktopDownloadInput): void => {
    const window = getMainWindow();
    if (!window) {
      return;
    }
    registerPendingDownload(input.id, input.url, input.fileName ?? '', input.expectedSha256 ?? '');
    window.webContents.downloadURL(input.url, { headers: input.headers ?? {} });
  });

  ipcMain.handle(IPC.fileDownloadCancel, (_event, id: string): void => {
    cancelDownload(id);
  });

  ipcMain.handle(IPC.updateCheck, (): Promise<DesktopUpdateState> => checkForUpdates());
  ipcMain.handle(IPC.updateInstall, (): Promise<void> => downloadAndInstall());

  ipcMain.handle(IPC.dialogSelectDirectory, async (_event, title?: string): Promise<string | null> => {
    const result = await showOpenDialog({
      title: title ?? '选择目录',
      properties: ['openDirectory', 'createDirectory'],
    });
    return result.canceled || !result.filePaths.length ? null : result.filePaths[0];
  });

  ipcMain.handle(IPC.dialogSelectFile, async (_event, title?: string): Promise<string | null> => {
    const result = await showOpenDialog({
      title: title ?? '选择文件',
      properties: ['openFile'],
    });
    return result.canceled || !result.filePaths.length ? null : result.filePaths[0];
  });

  ipcMain.handle(IPC.notificationShow, (_event, input: DesktopNotificationInput): void => {
    if (!getConfig().behavior.notifications || !Notification.isSupported()) {
      return;
    }
    const notification = new Notification({
      title: input.title,
      body: input.body,
      silent: input.silent ?? false,
    });
    notification.on('click', () => {
      showMainWindow();
      getMainWindow()?.webContents.send(IPC.notificationClicked);
    });
    notification.show();
  });

  ipcMain.handle(IPC.traySetBadge, (_event, count: number) => setTrayBadge(count));
}
