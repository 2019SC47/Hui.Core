const MINUTE = 60 * 1000;
const DAY = 24 * 60 * MINUTE;

function pad(value: number): string {
  return value < 10 ? `0${value}` : `${value}`;
}

/** 移动端列表时间：近期用相对时间，超过一周退回日期 */
export function formatTime(value: string | null): string {
  if (!value) {
    return '';
  }
  const time = new Date(value).getTime();
  if (Number.isNaN(time)) {
    return '';
  }
  const now = Date.now();
  const diff = now - time;
  if (diff < MINUTE) {
    return '刚刚';
  }
  if (diff < 60 * MINUTE) {
    return `${Math.floor(diff / MINUTE)} 分钟前`;
  }
  const date = new Date(time);
  const clock = `${pad(date.getHours())}:${pad(date.getMinutes())}`;
  const sameDay = date.toDateString() === new Date(now).toDateString();
  if (sameDay) {
    return clock;
  }
  if (diff < 2 * DAY) {
    return '昨天';
  }
  if (diff < 7 * DAY) {
    return `${Math.floor(diff / DAY)} 天前`;
  }
  const md = `${date.getMonth() + 1}-${pad(date.getDate())}`;
  return date.getFullYear() === new Date(now).getFullYear() ? md : `${date.getFullYear()}-${md}`;
}
