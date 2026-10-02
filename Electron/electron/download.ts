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
  session.defaultSession.on('will-download', (event, item) => {
    // 鉴权头（Bearer）只允许跟随 Core API 同源下载，陌生站点的下载请求直接取消
    let allowedOrigin = '';
    let downloadOrigin = '';
    try {
      allowedOrigin = new URL(getConfig().apiOrigin).origin;
      downloadOrigin = new URL(item.getURL()).origin;
    } catch {
      // origin 解析失败按不信任处理
    }
    if (!allowedOrigin || downloadOrigin !== allowedOrigin) {
      event.preventDefault();
      return;
    }

    // 文件名来自响应头，剥离路径成分防止写到下载目录之外
    const safeName = path.basename(item.getFilename()).replace(/^[\s.\\/:]+/, '') || `download-${Date.now()}`;
    const dir = getConfig().downloadDir;
    if (dir) {
      item.setSavePath(path.join(dir, safeName));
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
