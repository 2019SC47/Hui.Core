import { formatDateTime } from '@/utils/format';

import type { DiskEntryDto, DiskShareDto } from '@/api/modules/disk';

/** 字节数按 1024 进制折算：<1KB 显示整数 B，其余保留一位小数 */
export function formatBytes(bytes: number): string {
  if (!Number.isFinite(bytes) || bytes < 0) {
    return '0 B';
  }
  const units = ['B', 'KB', 'MB', 'GB', 'TB'];
  let value = bytes;
  let unit = 0;
  while (value >= 1024 && unit < units.length - 1) {
    value /= 1024;
    unit += 1;
  }
  if (unit === 0) {
    return `${Math.round(value)} ${units[unit]}`;
  }
  return `${value.toFixed(1)} ${units[unit]}`;
}

/** 用量百分比只用于进度条宽度，夹在 0~100 防止脏数据撑破布局 */
export function usagePercent(used: number, quota: number): number {
  if (!Number.isFinite(quota) || quota <= 0 || !Number.isFinite(used)) {
    return 0;
  }
  return Math.min(100, Math.max(0, (used / quota) * 100));
}

/**
 * ShareUrl 在 Core 侧只有配置了 cloud_disk.public_base_url 才是绝对地址，
 * 否则是站内相对路径；这里按当前源补齐，不伪造外部域名。
 */
export function resolveShareHref(shareUrl: string, origin: string): string {
  if (/^https?:\/\//i.test(shareUrl)) {
    return shareUrl;
  }
  const path = shareUrl.startsWith('/') ? shareUrl : `/${shareUrl}`;
  return `${origin.replace(/\/+$/, '')}${path}`;
}

/** 分享有效期文案：过期的条目要能看出来，不是简单显示时间 */
export function shareExpiryLabel(share: DiskShareDto, now: number): string {
  if (!share.expiresAt) {
    return '永久有效';
  }
  const expire = new Date(share.expiresAt).getTime();
  if (Number.isNaN(expire)) {
    return '永久有效';
  }
  if (expire <= now) {
    return `已过期（${formatDateTime(share.expiresAt)}）`;
  }
  return `${formatDateTime(share.expiresAt)} 到期`;
}

export function isExpired(share: DiskShareDto, now: number): boolean {
  if (!share.expiresAt) {
    return false;
  }
  const expire = new Date(share.expiresAt).getTime();
  return !Number.isNaN(expire) && expire <= now;
}

/**
 * 删除确认文案必须区分「进回收站可恢复」与「彻底删除不可恢复」，
 * 两个动作在 Core 是不同端点，误删代价完全不同。
 */
export function deleteConfirmText(entry: DiskEntryDto): { title: string; message: string } {
  return entry.entryType === 'folder'
    ? { title: '删除目录', message: `确定删除“${entry.name}”？目录及其内容会移入回收站，可在回收站恢复。` }
    : { title: '删除文件', message: `确定删除“${entry.name}”？文件会移入回收站，可在回收站恢复。` };
}

/** 按扩展名给文件行选一个 Vant 内置图标，网盘没有逐类型缩略图能力 */
export function fileIconOf(entry: DiskEntryDto): string {
  if (entry.entryType === 'folder') {
    return 'manager-o';
  }
  const extension = entry.name.split('.').pop()?.toLowerCase() ?? '';
  if (['jpg', 'jpeg', 'png', 'gif', 'webp', 'bmp', 'svg'].includes(extension)) {
    return 'photo-o';
  }
  if (['mp4', 'avi', 'mkv', 'mov', 'wmv', 'flv'].includes(extension)) {
    return 'video-o';
  }
  if (['mp3', 'wav', 'flac', 'aac', 'ogg'].includes(extension)) {
    return 'music-o';
  }
  if (['zip', 'rar', '7z', 'tar', 'gz'].includes(extension)) {
    return 'label-o';
  }
  return 'description-o';
}
