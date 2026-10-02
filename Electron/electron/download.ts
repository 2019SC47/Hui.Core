import path from 'node:path';

import { session, type DownloadItem } from 'electron';

import {
  IPC,
  type DesktopDownloadProgress,
  type DesktopDownloadResult,
  type DesktopDownloadStatus,
} from '../shared/bridge';
import { getConfig } from './store';
import { getMainWindow } from './window';

interface PendingDownload {
  id: string;
  fileName: string;
}

/** 渲染进程已发起、will-download 尚未到达的传输，按 URL 与 DownloadItem 对上 */
const pending = new Map<string, PendingDownload>();
/** 进行中的下载，key 为渲染进程传输标识 */
const active = new Map<string, DownloadItem>();
/** 在 will-download 之前就被取消的传输 */
const cancelled = new Set<string>();

/** Chromium updated 触发频率远高于界面需要的刷新率，回推前按时间窗口与字节增量节流 */
const THROTTLE_MS = 200;
const THROTTLE_BYTES = 512 * 1024;
const progressState = new Map<string, { lastAt: number; lastBytes: number }>();

export function registerPendingDownload(id: string, url: string, fileName: string): void {
  pending.set(url, { id, fileName });
}

export function cancelDownload(id: string): void {
  const item = active.get(id);
  if (item) {
    item.cancel();
    return;
  }
  cancelled.add(id);
}

/**
 * 下载统一走 Chromium 下载管理器：配置了下载目录时直接落盘，
 * 未配置则弹系统保存对话框；进行中回推进度，结束回推结果与失败原因。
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

    const url = item.getURL();
    const request = pending.get(url);
    pending.delete(url);
    const transferId = request?.id ?? '';
    if (transferId && cancelled.delete(transferId)) {
      event.preventDefault();
      emitFinished({ id: transferId, status: 'cancelled', path: '', reason: '已取消' });
      return;
    }

    // 文件名来自响应头，剥离路径成分防止写到下载目录之外
    const rawName = request?.fileName || item.getFilename();
    const safeName = path.basename(rawName).replace(/^[\s.\\/:]+/, '') || `download-${Date.now()}`;
    const dir = getConfig().downloadDir;
    if (dir) {
      item.setSavePath(path.join(dir, safeName));
    }

    if (transferId) {
      active.set(transferId, item);
    }

    item.on('updated', (_e, state) => {
      if (!transferId || state !== 'progressing') {
        return;
      }
      const received = item.getReceivedBytes();
      if (!shouldEmitProgress(transferId, received)) {
        return;
      }
      emitProgress({
        id: transferId,
        receivedBytes: received,
        totalBytes: item.getTotalBytes(),
      });
    });

    item.on('done', (_e, state) => {
      if (transferId) {
        active.delete(transferId);
        progressState.delete(transferId);
      }
      const status: DesktopDownloadStatus =
        state === 'completed' ? 'completed' : state === 'cancelled' ? 'cancelled' : 'interrupted';
      if (transferId && status === 'completed') {
        // 最后一次进度可能落在节流窗口内，完成前补发一次，避免界面停在非终态百分比
        emitProgress({
          id: transferId,
          receivedBytes: item.getTotalBytes(),
          totalBytes: item.getTotalBytes(),
        });
      }
      emitFinished({
        id: transferId,
        status,
        path: item.getSavePath(),
        reason: status === 'interrupted' ? '下载中断，请检查网络或服务端' : status === 'cancelled' ? '已取消' : '',
      });
    });
  });
}

function shouldEmitProgress(id: string, received: number): boolean {
  const now = Date.now();
  const state = progressState.get(id);
  if (!state) {
    progressState.set(id, { lastAt: now, lastBytes: received });
    return true;
  }
  if (now - state.lastAt < THROTTLE_MS && received - state.lastBytes < THROTTLE_BYTES) {
    return false;
  }
  state.lastAt = now;
  state.lastBytes = received;
  return true;
}

function emitProgress(progress: DesktopDownloadProgress): void {
  const window = getMainWindow();
  if (window && !window.isDestroyed()) {
    window.webContents.send(IPC.fileDownloadProgress, progress);
  }
}

function emitFinished(result: DesktopDownloadResult): void {
  const window = getMainWindow();
  if (window && !window.isDestroyed()) {
    window.webContents.send(IPC.fileDownloadDone, result);
  }
}
