export const literatureStatuses = {
  draft: 0,
  published: 1,
  hidden: 2
} as const

const labels: Record<number, string> = {
  0: '草稿',
  1: '已发布',
  2: '已下架'
}

export function literatureStatusLabel(status: number): string {
  return labels[status] || '—'
}

/** 治理页只做下架和恢复发布，不把作者草稿直接改成发布。 */
export function literatureGovernanceAction(status: number): { toStatus: number; label: string } | null {
  if (status === literatureStatuses.published) return { toStatus: literatureStatuses.hidden, label: '下架' }
  if (status === literatureStatuses.hidden) return { toStatus: literatureStatuses.published, label: '恢复发布' }
  return null
}

export const literatureCommentStatuses = {
  normal: 1,
  hidden: 2
} as const

export function literatureCommentStatusLabel(status: number): string {
  if (status === 1) return '正常'
  if (status === 2) return '已隐藏'
  return '—'
}

export function literatureCommentGovernanceAction(status: number): { toStatus: number; label: string } | null {
  if (status === 1) return { toStatus: 2, label: '隐藏违规' }
  if (status === 2) return { toStatus: 1, label: '恢复展示' }
  return null
}

