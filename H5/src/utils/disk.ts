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
 * ShareUrl 在 Core 侧只有配置了 cloud_disk.public_base_url 才是绝对地址，否则是站内相对路径；
 * 而它始终指向 /api/v1/disk/public/{token} 这个 JSON 接口：收件人需要的是可打开的提取页。
 * 因此只有指向外部页面基址的绝对地址才沿用，其余一律换成本站提取页。
 */
export function shareLinkFor(share: { token: string; shareUrl: string }, origin: string): string {
  const url = (share.shareUrl ?? '').trim();
  if (/^https?:\/\//i.test(url) && !url.includes('/api/')) {
    return url;
  }
  return sharePageHref(share.token, origin);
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

/** 缺失或非法时间按未过期处理，避免把后端数据问题误报成过期 */
export function isShareExpired(expiresAt: string | null, now: number): boolean {
  if (!expiresAt) {
    return false;
  }
  const expire = new Date(expiresAt).getTime();
  return !Number.isNaN(expire) && expire <= now;
}

export function isExpired(share: DiskShareDto, now: number): boolean {
  return isShareExpired(share.expiresAt, now);
}

/** 公开分享的有效期文案：读取端只有 expiresAt，没有完整 DiskShareDto */
export function shareExpireText(expiresAt: string | null, now: number): string {
  if (!expiresAt) {
    return '永久有效';
  }
  const expire = new Date(expiresAt).getTime();
  if (Number.isNaN(expire)) {
    return '永久有效';
  }
  return expire <= now ? '已过期' : `${formatDateTime(expiresAt)} 到期`;
}

/**
 * 从粘贴内容里取分享 token：接受裸 token，也接受 Core 的 /api/v1/disk/public/{token}
 * 与本页 /disk/share/{token} 两种链接；token 服务端按小写比对。
 */
export function extractShareToken(input: string): string {
  const path = input.trim().split(/[?#]/)[0];
  const segment = path.split('/').filter(Boolean).pop() ?? '';
  return segment.toLowerCase();
}

/** Core 的 ShareUrl 指向 JSON 接口，收件人需要的是可打开的提取页地址 */
export function sharePagePath(token: string): string {
  return `/disk/share/${token}`;
}

/** 分享链接的展示与复制统一用本站提取页，绝对地址交给调用方按 origin 补齐 */
export function sharePageHref(token: string, origin: string): string {
  return `${origin.replace(/\/+$/, '')}${sharePagePath(token)}`;
}

/**
 * 公开文件的下载路径：Core 返回的 contentUrl 带 /api 前缀，剥掉后交给 http 的 baseURL，
 * 避免拼成 /api/api/...；配置了公网基址时返回绝对地址，axios 会直接使用。
 */
export function publicShareContentPath(entry: DiskEntryDto): string {
  const url = (entry.contentUrl ?? '').trim();
  if (!url) {
    return '';
  }
  if (/^https?:\/\//i.test(url)) {
    return url;
  }
  const withSlash = url.startsWith('/') ? url : `/${url}`;
  return withSlash.startsWith('/api/') ? withSlash.slice(4) : withSlash;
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
