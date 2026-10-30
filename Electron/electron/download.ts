import path from 'node:path';

import { session, type DownloadItem } from 'electron';

import {
  IPC,
  type DesktopDownloadProgress,
  type DesktopDownloadResult,
  type DesktopDownloadStatus,
} from '../shared/bridge';
import {
  checksumFromServerHash,
  commitPartialDownload,
  nextAvailablePath,
  partialPathFor,
  removeOrphanPartialFiles,
  removePartialFiles,
  sanitizeDownloadFileName,
} from './downloadFile';
import { getConfig } from './store';
import { getMainWindow } from './window';

interface PendingDownload {
  id: string;
  fileName: string;
  /** 服务端声明的 SHA-256 摘要（DiskEntry.fileHash），完成时用于内容校验 */
  expectedSha256: string;
}

/** 渲染进程已发起、will-download 尚未到达的传输，按 URL 与 DownloadItem 对上 */
const pending = new Map<string, PendingDownload>();
/** 进行中的下载，key 为渲染进程传输标识 */
const active = new Map<string, DownloadItem>();
/** 未进入传输队列（无标识）的下载也要能按 .part 规则收尾 */
const fileTargets = new WeakMap<DownloadItem, { finalPath: string; partialPath: string; expectedSha256: string }>();
/** 正在写入的 .part，避免同名并发下载互相删除对方的临时文件 */
const activePartials = new Set<string>();
/** 在 will-download 之前就被取消的传输 */
const cancelled = new Set<string>();

/** Chromium updated 触发频率远高于界面需要的刷新率，回推前按时间窗口与字节增量节流 */
const THROTTLE_MS = 200;
const THROTTLE_BYTES = 512 * 1024;
const progressState = new Map<string, { lastAt: number; lastBytes: number }>();

export function registerPendingDownload(id: string, url: string, fileName: string, expectedSha256 = ''): void {
  pending.set(url, { id, fileName, expectedSha256 });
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
  // 启动时没有任何在途下载，上次被杀进程遗留的孤儿 .part 在这里统一清掉
  const downloadDir = getConfig().downloadDir;
  if (downloadDir) {
    removeOrphanPartialFiles(downloadDir);
  }

  session.defaultSession.on('will-download', (event, item) => {
    const url = item.getURL();
    const request = pending.get(url);
    pending.delete(url);
    const transferId = request?.id ?? '';

    // 鉴权头（Bearer）只允许跟随 Core API 同源下载，陌生站点的下载请求直接取消
    let allowedOrigin = '';
    let downloadOrigin = '';
    try {
      allowedOrigin = new URL(getConfig().apiOrigin).origin;
      downloadOrigin = new URL(url).origin;
    } catch {
      // origin 解析失败按不信任处理
    }
    if (!allowedOrigin || downloadOrigin !== allowedOrigin) {
      event.preventDefault();
      cancelled.delete(transferId);
      // 渲染进程发起的传输必须回推终态，否则界面会永远停在下载中
      if (transferId) {
        emitFinished({
          id: transferId,
          status: 'interrupted',
          path: '',
          reason: '下载源不在允许范围内，已取消',
        });
      }
      return;
    }

    if (transferId && cancelled.delete(transferId)) {
      event.preventDefault();
      emitFinished({ id: transferId, status: 'cancelled', path: '', reason: '已取消' });
      return;
    }

    // 文件名来自响应头，剥离路径成分防止写到下载目录之外
    const rawName = request?.fileName || item.getFilename();
    const safeName = sanitizeDownloadFileName(rawName);
    const dir = getConfig().downloadDir;
    if (dir) {
      // 先写 .part，完成且字节数校验通过后再改名；重下时顺延文件名，不覆盖已有文件
      const finalPath = nextAvailablePath(path.join(dir, safeName), (candidate) =>
        activePartials.has(partialPathFor(candidate)),
      );
      const partialPath = partialPathFor(finalPath);
      activePartials.add(partialPath);
      // 上次异常退出可能留下同目标名的 .part，重下前清掉，避免续写旧内容
      removePartialFiles(partialPath);
      item.setSavePath(partialPath);
      fileTargets.set(item, { finalPath, partialPath, expectedSha256: request?.expectedSha256 ?? '' });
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
      const target = fileTargets.get(item);
      let status: DesktopDownloadStatus =
        state === 'completed' ? 'completed' : state === 'cancelled' ? 'cancelled' : 'interrupted';
      let reason =
        status === 'interrupted' ? '下载中断，请检查网络或服务端' : status === 'cancelled' ? '已取消' : '';
      let finalPath = item.getSavePath();

      if (status === 'completed' && target) {
        // Chromium 报完成不等于内容可信：size 三比一对齐后，再按服务端声明的 SHA-256 核对内容（有摘要才验）
        const commit = commitPartialDownload(
          target.partialPath,
          target.finalPath,
          item.getReceivedBytes(),
          item.getTotalBytes(),
          checksumFromServerHash(target.expectedSha256),
        );
        if (commit.ok) {
          finalPath = commit.path;
        } else {
          status = 'interrupted';
          reason = commit.reason;
        }
      } else if (target) {
        // 中断或取消都无法跨进程续传，保留 .part 只会污染下载目录
        removePartialFiles(target.partialPath);
      }
      // 占用必须等收尾决策做完再释放：过早释放会让并发同名下载删掉本笔尚未改名的 .part
      if (target) {
        activePartials.delete(target.partialPath);
      }

      if (transferId && status === 'completed') {
        // 最后一次进度可能落在节流窗口内，完成前补发一次，避免界面停在非终态百分比
        emitProgress({
          id: transferId,
          receivedBytes: item.getTotalBytes(),
          totalBytes: item.getTotalBytes(),
        });
      }
      emitFinished({ id: transferId, status, path: finalPath, reason });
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
