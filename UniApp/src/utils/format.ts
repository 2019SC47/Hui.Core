function pad(value: number): string {
  return value < 10 ? `0${value}` : String(value);
}

function toDate(value?: string): Date | null {
  if (!value) {
    return null;
  }

  const timestamp = Date.parse(value);

  return Number.isNaN(timestamp) ? null : new Date(timestamp);
}

/** 完整时间，用于详情与评论。服务端返回 UTC，这里按设备时区展示。 */
export function formatTime(value?: string): string {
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

/** Core 的用户展示字段（昵称/头像）未提供，先用账号标识占位。 */
export function userLabel(userId: string): string {
  return userId ? `用户 ${userId.slice(0, 6)}` : '匿名用户';
}
