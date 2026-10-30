import { createHash } from 'node:crypto';
import {
  closeSync,
  existsSync,
  openSync,
  readdirSync,
  readSync,
  renameSync,
  statSync,
  unlinkSync,
  type Dirent,
} from 'node:fs';
import path from 'node:path';

/** 只保留文件名本身，避免响应头里的路径成分把文件写到下载目录之外 */
export function sanitizeDownloadFileName(rawName: string, fallback = `download-${Date.now()}`): string {
  return path.basename(rawName).replace(/^[\s.\\/:]+/, '') || fallback;
}

/** 下载中的文件统一用 .part 后缀，进程被杀或断电时不会被当成完整文件 */
export function partialPathFor(finalPath: string): string {
  return `${finalPath}.part`;
}

/**
 * 目标已存在时顺延文件名，与浏览器重复下载行为一致，不覆盖用户已有文件。
 * 只看已完成的最终文件：遗留的 .part 属于未完成下载，同名重下时会被清理而不是另起名字；
 * isTaken 用于避开同名文件正在下载中的情况，否则后来者会把前一笔的 .part 删掉。
 */
export function nextAvailablePath(finalPath: string, isTaken?: (candidate: string) => boolean): string {
  if (!existsSync(finalPath) && !isTaken?.(finalPath)) {
    return finalPath;
  }
  const ext = path.extname(finalPath);
  const base = finalPath.slice(0, finalPath.length - ext.length);
  for (let index = 1; index < 1000; index += 1) {
    const candidate = `${base} (${index})${ext}`;
    if (!existsSync(candidate) && !isTaken?.(candidate)) {
      return candidate;
    }
  }
  return `${base}-${Date.now()}${ext}`;
}

/** 同时清掉 Chromium 可能追加的 .crdownload 中间文件 */
export function removePartialFiles(partialPath: string): void {
  for (const file of [partialPath, `${partialPath}.crdownload`]) {
    try {
      unlinkSync(file);
    } catch {
      // 文件不存在或仍被占用；下载已结束，无需因清理失败阻断结果回推
    }
  }
}

/**
 * 进程被杀或断电时来不及执行 done 清理，孤儿 .part 会留在下载目录。
 * 启动时统一扫一遍：此刻没有任何下载在途，目录里的残件全部可以删；
 * 只动 .part / .part.crdownload 两种后缀，用户的正常文件不受影响。
 */
export function removeOrphanPartialFiles(dir: string): void {
  let entries: Dirent[];
  try {
    entries = readdirSync(dir, { withFileTypes: true });
  } catch {
    // 目录不存在或不可读就没有残件，静默返回
    return;
  }
  for (const entry of entries) {
    if (!entry.isFile() || (!entry.name.endsWith('.part') && !entry.name.endsWith('.part.crdownload'))) {
      continue;
    }
    try {
      unlinkSync(path.join(dir, entry.name));
    } catch {
      // 个别文件被占用则留给下次启动，不因清扫失败阻断启动
    }
  }
}

export interface DownloadChecksum {
  algorithm: 'md5' | 'sha256';
  /** 期望摘要已还原成字节，比较不依赖文本格式 */
  expected: Buffer;
}

/**
 * 把服务端声明的文件摘要转成校验目标。Core 存储层上传时计算 SHA-256 hex 小写
 * （FtpStorageClient.IncrementalHash），只认 64 位 hex 的 SHA-256；
 * 手工建条目的 FileHash 格式不受控，无法确认算法时返回 null 回退 size 校验，不猜格式。
 */
export function checksumFromServerHash(rawHash: string | null | undefined): DownloadChecksum | null {
  const hash = rawHash?.trim().toLowerCase();
  if (!hash || !/^[0-9a-f]{64}$/.test(hash)) {
    return null;
  }
  return { algorithm: 'sha256', expected: Buffer.from(hash, 'hex') };
}

/** 分块读取计算摘要，避免大文件整块进内存；文件不可读时返回 null，交调用方按校验失败处理 */
export function hashFileSync(filePath: string, algorithm: 'md5' | 'sha256'): Buffer | null {
  let fd: number;
  try {
    fd = openSync(filePath, 'r');
  } catch {
    return null;
  }
  try {
    const hash = createHash(algorithm);
    const chunk = Buffer.alloc(1024 * 1024);
    for (;;) {
      const read = readSync(fd, chunk, 0, chunk.length, null);
      if (read <= 0) {
        break;
      }
      hash.update(read === chunk.length ? chunk : chunk.subarray(0, read));
    }
    return hash.digest();
  } catch {
    return null;
  } finally {
    closeSync(fd);
  }
}

export interface PartialCommitResult {
  ok: boolean;
  reason: string;
  path: string;
}

/**
 * 只有字节数与服务端声明一致才把 .part 改名成最终文件。
 * 服务端还声明了内容摘要时同时核对，不一致说明连接提前结束或内容被篡改，
 * 直接清理，避免用户把半截文件当成完整下载。
 */
export function commitPartialDownload(
  partialPath: string,
  finalPath: string,
  receivedBytes: number,
  totalBytes: number,
  checksum?: DownloadChecksum | null,
): PartialCommitResult {
  let size = 0;
  try {
    size = statSync(partialPath).size;
  } catch {
    return { ok: false, reason: '下载文件未落盘', path: '' };
  }
  if (totalBytes > 0 && (receivedBytes !== totalBytes || size !== totalBytes)) {
    removePartialFiles(partialPath);
    return { ok: false, reason: '下载数据不完整，已清理临时文件', path: '' };
  }
  if (checksum) {
    const digest = hashFileSync(partialPath, checksum.algorithm);
    // 算不出摘要与摘要不等同样按失败处理：宁可重下，也不交付核对不了或对不上的文件
    if (!digest || !digest.equals(checksum.expected)) {
      removePartialFiles(partialPath);
      return { ok: false, reason: '下载文件校验失败，已清理临时文件', path: '' };
    }
  }
  const target = nextAvailablePath(finalPath);
  try {
    renameSync(partialPath, target);
    return { ok: true, reason: '', path: target };
  } catch {
    // 数据已下全，不因改名失败丢弃；重试时会先清掉同名 .part 再重新下载
    return { ok: false, reason: '文件写入失败，请重试下载', path: '' };
  }
}
