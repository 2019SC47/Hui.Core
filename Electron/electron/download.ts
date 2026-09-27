import path from 'node:path';

import { session } from 'electron';

import { IPC } from '../shared/bridge';
import { getConfig } from './store';
import { getMainWindow } from './window';

/**
 * 下载统一走 Chromium 下载管理器：配置了下载目录时直接落盘，
 * 未配置则弹系统保存对话框，完成后把路径回推给渲染进程。
 */
export function registerDownloadHandlers(): void {
  session.defaultSession.on('will-download', (_event, item) => {
    const dir = getConfig().downloadDir;
    if (dir) {
      item.setSavePath(path.join(dir, item.getFilename()));
    }

    item.on('done', (_e, state) => {
      if (state !== 'completed') {
        return;
      }
      const window = getMainWindow();
      if (window && !window.isDestroyed()) {
        window.webContents.send(IPC.fileDownloadDone, item.getSavePath());
      }
    });
  });
}
