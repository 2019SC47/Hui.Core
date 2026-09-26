import { API_BASE_URL } from '@/config';

/** Core 返回的文件地址是站内相对路径，小程序 image 组件只认绝对地址。 */
export function toFileUrl(url?: string): string {
  if (!url) {
    return '';
  }

  return /^https?:\/\//i.test(url) ? url : `${API_BASE_URL}${url}`;
}

function pad(value: number): string {
  return value < 10 ? `0${value}` : String(value);
}

/** 网盘用的字节数展示：10 以下保留一位小数，其余取整，单位按需进阶。 */
export function formatBytes(bytes?: number): string {
  if (!bytes || bytes <= 0) {
    return '0 B';
  }

  const units = ['B', 'KB', 'MB', 'GB', 'TB'];
  const level = Math.min(Math.floor(Math.log(bytes) / Math.log(1024)), units.length - 1);
  const value = bytes / 1024 ** level;

  return `${value < 10 && level > 0 ? value.toFixed(1) : Math.round(value)} ${units[level]}`;
}
function toDate(value?: string): Date | null {
  if (!value) {
    return null;
  }

  const timestamp = Date.parse(value);

  return Number.isNaN(timestamp) ? null : new Date(timestamp);
}

/** 完整时间，用于详情与评论。服务端返回 UTC，这里按设备时区展示。 */export function formatTime(value?: string): string {
  const date = toDate(value);

  if (!date) {
    return '';
  }

  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())} ${pad(date.getHours())}:${pad(date.getMinutes())}`;
}

/** 列表用的相对时间，超过一周退回日期。 */
export function timeAgo(value?: string): string {
  const date = toDate(value);

  if (!date) {
    return '';
  }

  const elapsed = Date.now() - date.getTime();

  if (elapsed < 60_000) {
    return '刚刚';
  }

  if (elapsed < 3_600_000) {
    return `${Math.floor(elapsed / 60_000)} 分钟前`;
  }

  if (elapsed < 86_400_000) {
    return `${Math.floor(elapsed / 3_600_000)} 小时前`;
  }

  if (elapsed < 604_800_000) {
    return `${Math.floor(elapsed / 86_400_000)} 天前`;
  }

  return `${date.getMonth() + 1}-${pad(date.getDate())}`;
}
