/** 主题与色彩辅助工具，混色口径对齐 AdminWeb/src/utils/theme.ts */

export const DEFAULT_PRIMARY = '#fb7299';

export const THEME_PRESET_COLORS = [
  { name: '哔哩粉 (默认)', value: DEFAULT_PRIMARY },
  { name: '科技蓝', value: '#409eff' },
  { name: '翡翠绿', value: '#10b981' },
  { name: '罗兰紫', value: '#8b5cf6' },
  { name: '落霞橙', value: '#f59e0b' },
  { name: '中国红', value: '#ef4444' },
  { name: '极光青', value: '#06b6d4' },
];

function mixColor(color1: string, color2: string, weight: number): string {
  const w = Math.max(Math.min(weight, 1), 0);
  const r1 = parseInt(color1.substring(1, 3), 16);
  const g1 = parseInt(color1.substring(3, 5), 16);
  const b1 = parseInt(color1.substring(5, 7), 16);
  const r2 = parseInt(color2.substring(1, 3), 16);
  const g2 = parseInt(color2.substring(3, 5), 16);
  const b2 = parseInt(color2.substring(5, 7), 16);
  const toHex = (n: number) => n.toString(16).padStart(2, '0');
  return `#${toHex(Math.round(r1 * (1 - w) + r2 * w))}${toHex(Math.round(g1 * (1 - w) + g2 * w))}${toHex(
    Math.round(b1 * (1 - w) + b2 * w),
  )}`;
}

/** 运行时写入 Element Plus 主色与衍生色阶 */
export function applyThemeColor(primaryHex: string, isDark: boolean): void {
  const el = document.documentElement;
  el.style.setProperty('--el-color-primary', primaryHex);
  const mixBase = isDark ? '#141414' : '#ffffff';
  [0.3, 0.5, 0.7, 0.8, 0.9].forEach((weight) => {
    el.style.setProperty(`--el-color-primary-light-${Math.round(weight * 10)}`, mixColor(primaryHex, mixBase, weight));
  });
  el.style.setProperty('--el-color-primary-dark-2', mixColor(primaryHex, '#000000', 0.2));
}

export function applyDarkMode(isDark: boolean): void {
  document.documentElement.classList.toggle('dark', isDark);
}
