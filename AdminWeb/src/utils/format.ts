/**
 * 金额显示：千分位 + 固定两位小数；空值显示占位符（列表默认 '—'，
 * 单据类需要显式 0.00 时传 empty 参数）。
 */
export function formatAmount(value?: number | null, empty = '—'): string {
  if (value == null) return empty;
  return value.toLocaleString('zh-CN', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
}

/** 文件大小显示：小于 1KB 保留整字节，其余按 KB/MB/GB 保留一位小数。 */
export function formatFileSize(bytes?: number | null): string {
  if (bytes == null || Number.isNaN(bytes) || bytes < 0) return '—';
  if (bytes < 1024) return `${bytes} B`;
  const units = ['KB', 'MB', 'GB', 'TB'];
  let value = bytes / 1024;
  let unitIndex = 0;
  while (value >= 1024 && unitIndex < units.length - 1) {
    value /= 1024;
    unitIndex += 1;
  }
  return `${value.toFixed(1)} ${units[unitIndex]}`;
}
