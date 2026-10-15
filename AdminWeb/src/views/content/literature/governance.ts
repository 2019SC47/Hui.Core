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
