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

/** 聊天时间分隔条：当天与昨天带上时分，更早退回日期 */
export function formatChatTime(value: string): string {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) {
    return '';
  }
  const now = new Date();
  const clock = `${pad(date.getHours())}:${pad(date.getMinutes())}`;
  if (date.toDateString() === now.toDateString()) {
    return `今天 ${clock}`;
  }
  if (date.toDateString() === new Date(now.getTime() - DAY).toDateString()) {
    return `昨天 ${clock}`;
  }
  const md = `${date.getMonth() + 1}月${date.getDate()}日`;
  return date.getFullYear() === now.getFullYear() ? md : `${date.getFullYear()}年${md}`;
}

/** 视频时长角标：不足一小时 mm:ss，超过补小时 */
export function formatDuration(seconds: number): string {
  const total = Math.max(0, Math.floor(seconds || 0));
  const hour = Math.floor(total / 3600);
  const minute = Math.floor((total % 3600) / 60);
  const second = total % 60;
  if (hour > 0) {
    return `${hour}:${pad(minute)}:${pad(second)}`;
  }
  return `${pad(minute)}:${pad(second)}`;
}

/** 播放 / 弹幕计数：列表列宽有限，过万折算 */
export function formatCount(value: number): string {
  if (value >= 10000) {
    return `${(value / 10000).toFixed(1)} 万`;
  }
  return String(value ?? 0);
}

/** 金额统一保留两位小数，配合 .num 等宽数字呈现 */
export function formatMoney(value: number): string {
  return (Number.isFinite(value) ? value : 0).toFixed(2);
}

/** 会员折扣徽章文案：rate 直接来自 Core，客户端不再计算折后价 */
export function formatDiscount(rate: number): string {
  if (!Number.isFinite(rate) || rate >= 1) {
    return '';
  }
  const tenths = Math.round(rate * 100) / 10;
  return `${Number.isInteger(tenths) ? tenths.toFixed(0) : tenths.toFixed(1)} 折`;
}

/** 精确截止场景（超级到期、尾款时间窗、发货时间）用绝对时间，相对时间不适合 */
export function formatDateTime(value: string | null, withClock = true): string {
  if (!value) {
    return '';
  }
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) {
    return '';
  }
  const ymd = `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
  return withClock ? `${ymd} ${pad(date.getHours())}:${pad(date.getMinutes())}` : ymd;
}
