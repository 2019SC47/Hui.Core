export const creativeAssetStatuses = {
  draft: 0,
  published: 1,
  offline: 2
} as const

const statusLabels: Record<number, string> = {
  0: '草稿',
  1: '已发布',
  2: '已下架'
}

const categoryLabels: Record<string, string> = {
  image: '图片',
  audio: '音频',
  model: '模型',
  texture: '贴图',
  doc: '文档',
  other: '其他'
}

const licenseLabels: Record<string, string> = {
  proprietary: '专有授权',
  cc0: 'CC0',
  cc_by: 'CC BY',
  cc_by_nc: 'CC BY-NC',
  cc_by_sa: 'CC BY-SA'
}

const visibilityLabels: Record<string, string> = {
  private: '私有',
  public: '公开'
}

const actionLabels: Record<string, string> = {
  offline: '下架',
  restore: '恢复上架'
}

export function creativeAssetStatusLabel(status: number): string {
  return statusLabels[status] || '—'
}

export function creativeAssetCategoryLabel(category?: string | null): string {
  const key = category?.trim()
  if (!key) return '—'
  return categoryLabels[key] || key
}

export function creativeAssetLicenseLabel(license?: string | null): string {
  const key = license?.trim()
  if (!key) return '—'
  return licenseLabels[key] || key
}

export function creativeAssetVisibilityLabel(visibility?: string | null): string {
  const key = visibility?.trim()
  if (!key) return '—'
  return visibilityLabels[key] || key
}

export function creativeAssetActionLabel(action?: string | null): string {
  const key = action?.trim()
  if (!key) return '—'
  return actionLabels[key] || key
}

/** 治理页只做已发布↔下架；草稿由创作者本人发布，管理端不直接上线草稿。 */
export function creativeAssetGovernanceAction(status: number): { toStatus: number; label: string } | null {
  if (status === creativeAssetStatuses.published) return { toStatus: creativeAssetStatuses.offline, label: '下架' }
  if (status === creativeAssetStatuses.offline) return { toStatus: creativeAssetStatuses.published, label: '恢复上架' }
  return null
}
