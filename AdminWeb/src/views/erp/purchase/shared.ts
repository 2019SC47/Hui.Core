import type { MasterOption } from '@/api/procurement'

type TagType = 'success' | 'warning' | 'info' | 'danger' | 'primary'

/** ERP 单据状态全集（各单据取子集），文案与 Core 迁移的状态约束对齐 */
export const DOC_STATUS: Record<string, { text: string; tag: TagType }> = {
  DRAFT: { text: '草稿', tag: 'warning' },
  PENDING_APPROVAL: { text: '待审批', tag: 'primary' },
  SUBMITTED: { text: '已提交', tag: 'primary' },
  PUBLISHED: { text: '已发布', tag: 'success' },
  APPROVED: { text: '已批准', tag: 'success' },
  OPEN: { text: '执行中', tag: 'success' },
  DELIVERING: { text: '发货中', tag: 'success' },
  COMPLETED: { text: '已完成', tag: 'success' },
  SIGNED: { text: '已签署', tag: 'success' },
  PARTIALLY_RECEIVED: { text: '部分收货', tag: 'success' },
  RECEIVED: { text: '已收货', tag: 'success' },
  CONFIRMED: { text: '已确认', tag: 'success' },
  POSTED: { text: '已过账', tag: 'success' },
  PAID: { text: '已付款', tag: 'success' },
  UNPAID: { text: '未付款', tag: 'warning' },
  RETURNED: { text: '已退回', tag: 'danger' },
  REJECTED: { text: '已驳回', tag: 'danger' },
  TERMINATED: { text: '已终止', tag: 'info' },
  CLOSED: { text: '已关闭', tag: 'info' },
  CANCELED: { text: '已取消', tag: 'info' }
}

export function statusText(status?: string): string {
  return (status && DOC_STATUS[status]?.text) || status || '—'
}

export function statusTag(status?: string): TagType {
  return (status && DOC_STATUS[status]?.tag) || 'info'
}

/** 自定义状态字典的文案/颜色，未知值原样透出、颜色回落 info */
export function statusTextIn(status?: string | null, map?: Record<string, string>): string {
  return (status && map?.[status]) || status || '—'
}

export function statusTagIn(status?: string | null, map?: Record<string, string>): TagType {
  if (!status) return 'info'
  return (TAG_BY_TEXT[map?.[status] ?? '']) ?? 'info'
}

const TAG_BY_TEXT: Record<string, TagType> = {
  草稿: 'warning', 待审批: 'primary', 未上课: 'info', 已完成: 'success',
  已取消: 'info', 正常: 'success', 迟到: 'warning', 早退: 'warning',
  缺勤: 'danger', 请假: 'info', 已批准: 'success', 已驳回: 'danger',
  已提交: 'primary', 已发布: 'success'
}

export function fmtDate(value?: string | null): string {
  if (!value) return '—'
  const date = new Date(value)
  return isNaN(date.getTime()) ? '—' : date.toLocaleDateString('zh-CN')
}

export function fmtDateTime(value?: string | null): string {
  if (!value) return '—'
  const date = new Date(value)
  return isNaN(date.getTime()) ? '—' : date.toLocaleString('zh-CN', { hour12: false })
}

/** 下拉/表格回显「名称（编码）」；找不到 id 时回落展示 short id 防止空串 */
export function optionLabel(options: MasterOption[], id?: string | null): string {
  if (!id) return '—'
  const found = options.find(item => item.id === id)
  if (!found) return '—'
  return found.code ? `${found.name}（${found.code}）` : found.name
}

/** Query 文档查询空串不上传，与 API 约定「可选筛选不传空串」一致 */
export function cleanQuery<T extends object>(query: T): T {
  const result = {} as Record<string, unknown>
  Object.entries(query).forEach(([key, value]) => {
    if (value !== '' && value != null) result[key] = value
  })
  return result as T
}
