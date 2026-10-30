import { app } from 'electron';
import { autoUpdater } from 'electron-updater';
import { readFileSync } from 'node:fs';
import path from 'node:path';

import { IPC, type DesktopUpdateState } from '../shared/bridge';
import { isUpdateFeedConfigured, parseUpdateFeedUrl } from './updateFeed';
import { getMainWindow } from './window';

let state: DesktopUpdateState = { status: 'idle' };

function packagedFeedUrl(): string | null {
  if (!app.isPackaged) {
    return null;
  }
  try {
    return parseUpdateFeedUrl(readFileSync(path.join(process.resourcesPath, 'app-update.yml'), 'utf8'));
  } catch {
    return null;
  }
}

function push(next: DesktopUpdateState): void {
  state = { ...state, ...next };
  const window = getMainWindow();
  if (window && !window.isDestroyed()) {
    window.webContents.send(IPC.updateStateChanged, state);
  }
}

export function registerUpdater(): void {
  autoUpdater.autoDownload = false;
  autoUpdater.autoInstallOnAppQuit = true;

  autoUpdater.on('checking-for-update', () => push({ status: 'checking', message: '' }));
  autoUpdater.on('update-available', (info) =>
    push({ status: 'available', version: info.version, message: `发现新版本 ${info.version}` }),
  );
  autoUpdater.on('update-not-available', () =>
    push({ status: 'latest', message: '当前已是最新版本' }),
  );
  autoUpdater.on('download-progress', (progress) =>
    push({ status: 'downloading', percent: Math.round(progress.percent) }),
  );
  autoUpdater.on('update-downloaded', (info) =>
    push({ status: 'downloaded', version: info.version, percent: 100, message: '更新已下载，重启后生效' }),
  );
  autoUpdater.on('error', (error) =>
    push({ status: 'error', message: error?.message ?? '检查更新失败' }),
  );

  // 占位 feed 指向本机时不自动检查，否则每个安装包启动都会产生一次失败状态
  if (app.isPackaged && isUpdateFeedConfigured(packagedFeedUrl())) {
    void autoUpdater.checkForUpdatesAndNotify();
  }
}

/** 开发态或未配置发布源时直接回报不可用，避免点击后无反馈 */
export async function checkForUpdates(): Promise<DesktopUpdateState> {
  if (!app.isPackaged) {
    push({ status: 'error', message: '开发态不支持检查更新，请使用打包版本' });
    return state;
  }
  if (!isUpdateFeedConfigured(packagedFeedUrl())) {
    push({ status: 'error', message: '未配置更新源，无法检查更新' });
    return state;
  }
  push({ status: 'checking' });
  try {
    await autoUpdater.checkForUpdates();
  } catch (error) {
    push({ status: 'error', message: error instanceof Error ? error.message : '检查更新失败' });
  }
  return state;
}

export async function downloadAndInstall(): Promise<void> {
  if (state.status === 'available') {
    await autoUpdater.downloadUpdate();
    return;
  }
  if (state.status === 'downloaded') {
    autoUpdater.quitAndInstall();
  }
}
