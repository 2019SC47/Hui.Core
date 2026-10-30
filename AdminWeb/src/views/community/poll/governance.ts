type TagType = 'success' | 'warning' | 'info' | 'danger' | 'primary'

/** 投票状态：对齐 Core PollStatuses */
export const POLL_STATUS: Record<string, { text: string; tag: TagType }> = {
  draft: { text: '草稿', tag: 'info' },
  published: { text: '进行中', tag: 'success' },
  closed: { text: '已截止', tag: 'warning' },
  cancelled: { text: '已取消', tag: 'danger' }
}

/** 选择方式：对齐 Core PollChoiceModes */
export const POLL_CHOICE_MODE: Record<string, string> = {
  single: '单选',
  multiple: '多选'
}

/** 结果可见策略：对齐 Core PollResultPolicies */
export const POLL_RESULT_POLICY: Record<string, string> = {
  always: '始终公开',
  after_vote: '投票后可见',
  after_end: '截止后可见',
  admin_only: '仅管理员可见'
}

/** 治理动作审计编码：对齐 Core PollGovernanceActions */
export const POLL_AUDIT_ACTION: Record<string, string> = {
  admin_close: '管理员关闭',
  invalidate_ballot: '作废选票',
  recount: '重新计数'
}

/** 投票绑定目标类型：对齐 Core PollBindingTargetTypes */
export const POLL_BINDING_TARGET: Record<string, string> = {
  'forum.topic': '论坛主题',
  'space.post': '空间帖子',
  'blog.post': '博客文章',
  circle: '圈子',
  activity: '活动'
}

export function pollStatusText(status?: string | null): string {
  return (status && POLL_STATUS[status]?.text) || status || '—'
}

export function pollStatusTag(status?: string | null): TagType {
  return (status && POLL_STATUS[status]?.tag) || 'info'
}

export function pollChoiceModeText(mode?: string | null): string {
  return (mode && POLL_CHOICE_MODE[mode]) || mode || '—'
}

export function pollResultPolicyText(policy?: string | null): string {
  return (policy && POLL_RESULT_POLICY[policy]) || policy || '—'
}

export function pollAuditActionText(action?: string | null): string {
  return (action && POLL_AUDIT_ACTION[action]) || action || '—'
}

export function pollBindingTargetText(type?: string | null): string {
  return (type && POLL_BINDING_TARGET[type]) || type || '—'
}

/**
 * 关闭投票：Core 只允许 published → closed，且草稿本就没人能投，不给按钮。
 * 已 closed 时服务端幂等返回，但界面上不必再给入口。
 */
export function canClosePoll(status?: string | null): boolean {
  return status === 'published'
}

/**
 * 重新计数：Core 不校验状态，只要求理由。
 * 草稿没有任何选票，重算没有意义，界面上隐藏。
 */
export function canRecountPoll(status?: string | null): boolean {
  return status === 'published' || status === 'closed' || status === 'cancelled'
}

/** 治理动作必须填写原因（Core 的 [Required] StringLength(500)），空串直接拦在前端 */
export function normalizeGovernanceReason(reason: string | null | undefined): string {
  return (reason || '').trim()
}

export function isValidGovernanceReason(reason: string | null | undefined): boolean {
  const value = normalizeGovernanceReason(reason)
  return value.length > 0 && value.length <= 500
}
