export const modStatusOptions = [
  { value: 0, label: '草稿' },
  { value: 1, label: '正常运营' },
  { value: 2, label: '已下架/隐藏' }
]

export function modStatusLabel(status?: number): string {
  switch (status) {
    case 0:
      return '草稿'
    case 1:
      return '正常运营'
    case 2:
      return '已下架/隐藏'
    default:
      return '—'
  }
}

/**
 * 管理端治理动作：严格遵循服务端 ModStatuses.CanAdminTransition
 * 草稿不参与治理（由作者本人在用户端发布），只有 已发布(1) ↔ 已下架(2)
 */
export function modGovernanceAction(fromStatus: number): { toStatus: number; label: string } | null {
  if (fromStatus === 1) return { toStatus: 2, label: '下架' }
  if (fromStatus === 2) return { toStatus: 1, label: '恢复上架' }
  return null
}

export function modAuditActionLabel(action?: string): string {
  switch (action) {
    case 'hide':
      return '下架/隐藏'
    case 'unhide':
    case 'restore':
      return '恢复上架'
    default:
      return action || '—'
  }
}
