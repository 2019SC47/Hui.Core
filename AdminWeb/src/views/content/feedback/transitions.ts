export const feedbackStatuses = [
  'pending',
  'confirmed',
  'in_progress',
  'resolved',
  'closed',
  'rejected'
] as const

export type FeedbackStatus = (typeof feedbackStatuses)[number]

const nextStatusMap: Record<FeedbackStatus, FeedbackStatus[]> = {
  pending: ['confirmed', 'in_progress', 'rejected'],
  confirmed: ['in_progress', 'resolved', 'rejected'],
  in_progress: ['resolved', 'closed', 'rejected'],
  resolved: ['closed', 'in_progress'],
  rejected: ['pending'],
  closed: []
}

const statusLabels: Record<FeedbackStatus, string> = {
  pending: '待处理',
  confirmed: '已确认',
  in_progress: '处理中',
  resolved: '已解决',
  closed: '已关闭',
  rejected: '已驳回'
}

const productLabels: Record<string, string> = {
  web: '互联网 Web',
  adminweb: '管理端',
  app: '移动应用',
  game: '游戏',
  core_api: '平台接口',
  desktop: '桌面端'
}

const typeLabels: Record<string, string> = {
  bug: '缺陷',
  feature: '建议',
  experience: '体验'
}

export function isFeedbackStatus(value: string): value is FeedbackStatus {
  return (feedbackStatuses as readonly string[]).includes(value)
}

export function feedbackStatusLabel(status: string): string {
  return isFeedbackStatus(status) ? statusLabels[status] : status || '—'
}

export function feedbackProductLabel(product: string): string {
  return productLabels[product] || product || '—'
}

export function feedbackTypeLabel(type: string): string {
  return typeLabels[type] || type || '—'
}

/** 与 FeedbackStatuses.CanTransition 一致：同状态允许只补充回复，关闭后不能改状态。 */
export function feedbackStatusOptions(current: string): FeedbackStatus[] {
  if (!isFeedbackStatus(current)) return []
  return [current, ...nextStatusMap[current]]
}

export function feedbackRejectNeedsPublicMessage(toStatus: string): boolean {
  return toStatus === 'rejected'
}
