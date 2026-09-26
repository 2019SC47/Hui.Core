import type { MallSku } from '@/api/mall';

/** 商城展示层纯函数：只做格式化与解析，不参与任何价格 / 折扣计算。 */

/** 金额展示统一 ¥ 前缀；固定两位小数再去掉多余的 0，避免 99.00 与 99.5 混排。 */
export function formatMoney(value: number): string {
  const text = value.toFixed(2).replace(/\.?0+$/, '');

  return `¥${text}`;
}

/**
 * 折扣率兼容 0.95 与 95 两种下发口径，统一成「9.5折」文案；
 * 数值本身来自 Core，客户端不重算折后价。
 */
export function discountText(rate: number): string {
  if (!rate || rate >= 1) {
    const fraction = rate > 10 ? rate / 100 : rate / 10;
    if (!fraction || fraction >= 1) {
      return '';
    }

    return `会员${trimZhe(fraction * 10)}折`;
  }

  return `会员${trimZhe(rate * 10)}折`;
}

function trimZhe(value: number): string {
  const rounded = Math.round(value * 10) / 10;

  return Number.isInteger(rounded) ? String(rounded) : rounded.toFixed(1);
}

/** 秒数转倒计时文案，超过一小时带小时。 */
export function formatCountdown(totalSeconds: number): string {
  const seconds = Math.max(0, Math.floor(totalSeconds));
  const pad = (value: number) => String(value).padStart(2, '0');
  const hours = Math.floor(seconds / 3600);
  const minutes = Math.floor((seconds % 3600) / 60);
  const rest = seconds % 60;

  return hours > 0 ? `${hours}:${pad(minutes)}:${pad(rest)}` : `${pad(minutes)}:${pad(rest)}`;
}

/**
 * specValuesJson 是服务端存的 JSON 字符串，解析失败或不是对象时返回 null，
 * 调用方退化为按 skuName 展示，不猜规格结构。
 */
export function parseSpecValues(sku: MallSku): Record<string, string> | null {
  if (!sku.specValuesJson) {
    return null;
  }

  try {
    const parsed: unknown = JSON.parse(sku.specValuesJson);
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
      return null;
    }

    const entries = Object.entries(parsed as Record<string, unknown>).filter(
      (entry): entry is [string, string] => typeof entry[1] === 'string'
    );

    return entries.length ? Object.fromEntries(entries) : null;
  } catch {
    return null;
  }
}

/** 规格摘要文案，例如「颜色 黑 尺码 L」，用于已选行与订单快照。 */
export function specSummary(sku: MallSku): string {
  const spec = parseSpecValues(sku);
  if (!spec) {
    return sku.skuName;
  }

  return Object.values(spec).join(' ') || sku.skuName;
}

/** 尾款时间窗文案：两个时间点都缺省时不展示。 */
export function finalPayWindowText(start: string | null, end: string | null): string {
  if (!start && !end) {
    return '';
  }

  const dateOnly = (value: string) => {
    const date = new Date(value);
    const pad = (num: number) => String(num).padStart(2, '0');
    return `${date.getMonth() + 1}-${pad(date.getDate())} ${pad(date.getHours())}:${pad(date.getMinutes())}`;
  };

  if (start && end) {
    return `${dateOnly(start)} 至 ${dateOnly(end)}`;
  }

  return start ? `${dateOnly(start)} 开始` : `截止 ${dateOnly(end!)}`;
}
