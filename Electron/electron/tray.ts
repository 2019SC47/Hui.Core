import { Menu, Tray, app, nativeImage } from 'electron';
import path from 'node:path';

import { getMainWindow, markQuitting, showMainWindow, toggleMainWindow } from './window';

let tray: Tray | null = null;
let unreadCount = 0;

function trayIconPath(): string {
  return app.isPackaged
    ? path.join(process.resourcesPath, 'resources', 'tray.png')
    : path.join(app.getAppPath(), 'resources', 'tray.png');
}

function buildMenu(): Menu {
  const window = getMainWindow();
  const visible = !!window && !window.isDestroyed() && window.isVisible();
  return Menu.buildFromTemplate([
    { label: '打开 PEMS', click: () => showMainWindow() },
    { label: visible ? '隐藏到托盘' : '显示主窗口', click: () => toggleMainWindow() },
    { type: 'separator' },
    {
      label: '退出',
      click: () => {
        markQuitting();
        app.quit();
      },
    },
  ]);
}

export function initTray(): void {
  if (tray) {
    return;
  }
  const image = nativeImage.createFromPath(trayIconPath());
  tray = new Tray(image.isEmpty() ? nativeImage.createEmpty() : image);
  tray.setToolTip('PEMS');
  tray.setContextMenu(buildMenu());
  // 单击托盘切换主窗口显隐，符合 QQ / 网易云的桌面习惯
  tray.on('click', () => toggleMainWindow());
  tray.on('double-click', () => showMainWindow());
}

export function setTrayBadge(count: number): void {
  unreadCount = Number.isFinite(count) ? Math.max(0, Math.trunc(count)) : 0;
  if (!tray) {
    return;
  }
  tray.setToolTip(unreadCount > 0 ? `PEMS（${unreadCount} 条未读）` : 'PEMS');
  tray.setContextMenu(buildMenu());
}

export function destroyTray(): void {
  tray?.destroy();
  tray = null;
}
