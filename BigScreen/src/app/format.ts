/**
 * 大屏数值显示规则集中在这里：金额与计数必须同口径，避免各页面自行拼格式。
 * 金额到万才压缩单位；万元以下保留千分位，否则 9500 会显示成没有分隔的裸数字。
 */
const compactMoney = new Intl.NumberFormat('zh-CN', { notation: 'compact', maximumFractionDigits: 1 })
const plainMoney = new Intl.NumberFormat('zh-CN', { maximumFractionDigits: 1 })
const count = new Intl.NumberFormat('zh-CN')

export function formatMoney(value: number): string {
  return value < 10000 ? plainMoney.format(value) : compactMoney.format(value)
}

export function formatCount(value: number): string {
  return count.format(value)
}
