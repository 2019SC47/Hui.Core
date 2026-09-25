/**
 * 主题与色彩辅助工具
 */

export const THEME_PRESET_COLORS = [
  { name: '科技蓝 (默认)', value: '#409eff' },
  { name: '翡翠绿', value: '#10b981' },
  { name: '罗兰紫', value: '#8b5cf6' },
  { name: '落霞橙', value: '#f59e0b' },
  { name: '中国红', value: '#ef4444' },
  { name: '极光青', value: '#06b6d4' }
]

/**
 * 混色辅助函数 (hex 颜色与白/黑按比例混合)
 */
function mixColor(color1: string, color2: string, weight: number): string {
  weight = Math.max(Math.min(Number(weight), 1), 0)
  const r1 = parseInt(color1.substring(1, 3), 16)
  const g1 = parseInt(color1.substring(3, 5), 16)
  const b1 = parseInt(color1.substring(5, 7), 16)

  const r2 = parseInt(color2.substring(1, 3), 16)
  const g2 = parseInt(color2.substring(3, 5), 16)
  const b2 = parseInt(color2.substring(5, 7), 16)

  const r = Math.round(r1 * (1 - weight) + r2 * weight)
  const g = Math.round(g1 * (1 - weight) + g2 * weight)
  const b = Math.round(b1 * (1 - weight) + b2 * weight)

  const pad = (n: number) => n.toString(16).padStart(2, '0')
  return `#${pad(r)}${pad(g)}${pad(b)}`
}

/**
 * 动态应用 Element Plus 主题色及衍生色
 */
export function applyThemeColor(primaryHex: string, isDark: boolean = false) {
  const el = document.documentElement
  el.style.setProperty('--el-color-primary', primaryHex)

  const mixBase = isDark ? '#141414' : '#ffffff'

  // 生成 light-3, light-5, light-7, light-8, light-9
  const lightWeights = [0.3, 0.5, 0.7, 0.8, 0.9]
  lightWeights.forEach(weight => {
    const level = Math.round(weight * 10)
    el.style.setProperty(`--el-color-primary-light-${level}`, mixColor(primaryHex, mixBase, weight))
  })

  // 生成 dark-2
  const darkBase = '#000000'
  el.style.setProperty('--el-color-primary-dark-2', mixColor(primaryHex, darkBase, 0.2))
}

/**
 * 应用暗黑模式
 */
export function applyDarkMode(isDark: boolean) {
  const el = document.documentElement
  if (isDark) {
    el.classList.add('dark')
  } else {
    el.classList.remove('dark')
  }
}

/**
 * 应用紧凑模式
 */
export function applyCompactMode(isCompact: boolean) {
  const el = document.documentElement
  if (isCompact) {
    el.classList.add('compact-mode')
  } else {
    el.classList.remove('compact-mode')
  }
}
