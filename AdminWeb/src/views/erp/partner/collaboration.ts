import type { PartnerCompanyAdminItem } from '@/api/partner'

type TagType = 'success' | 'warning' | 'info' | 'danger' | 'primary'

/** 外部企业状态与 Core PartnerCompanyStatuses 对齐 */
export const PARTNER_COMPANY_STATUS: Record<string, { text: string; tag: TagType }> = {
  pending: { text: '待接受', tag: 'warning' },
  active: { text: '合作中', tag: 'success' },
  suspended: { text: '已暂停', tag: 'info' },
  closed: { text: '已终止', tag: 'danger' }
}

export const PARTNER_BINDING_TYPE: Record<string, string> = {
  supplier: '供应商',
  customer: '客户',
  outsourcer: '委外'
}

export const PARTNER_MEMBER_STATUS: Record<string, { text: string; tag: TagType }> = {
  active: { text: '启用', tag: 'success' },
  disabled: { text: '停用', tag: 'info' }
}

export const PARTNER_ROLE: Record<string, string> = {
  owner: '企业主账号',
  admin: '管理员',
  commercial: '商务',
  logistics: '物流',
  finance: '财务',
  viewer: '只读'
}

export function partnerCompanyStatusText(status?: string | null): string {
  return (status && PARTNER_COMPANY_STATUS[status]?.text) || status || '—'
}

export function partnerCompanyStatusTag(status?: string | null): TagType {
  return (status && PARTNER_COMPANY_STATUS[status]?.tag) || 'info'
}

export function partnerBindingTypeText(type?: string | null): string {
  return (type && PARTNER_BINDING_TYPE[type]) || type || '—'
}

export function partnerMemberStatusText(status?: string | null): string {
  return (status && PARTNER_MEMBER_STATUS[status]?.text) || status || '—'
}

export function partnerMemberStatusTag(status?: string | null): TagType {
  return (status && PARTNER_MEMBER_STATUS[status]?.tag) || 'info'
}

export function partnerRoleText(role?: string | null): string {
  return (role && PARTNER_ROLE[role]) || role || '—'
}

/**
 * 可执行的状态动作。Core ChangeStatusAsync 只校验目标状态合法，不做流转图限制，
 * 因此除当前状态外的合法状态都可作为目标；已终止是终态，只允许恢复为待接受。
 */
export function partnerCompanyStatusActions(status?: string | null): Array<{ toStatus: string; label: string }> {
  if (!status || !PARTNER_COMPANY_STATUS[status]) return []
  if (status === 'closed') return [{ toStatus: 'pending', label: '重新发起' }]
  return Object.keys(PARTNER_COMPANY_STATUS)
    .filter(next => next !== status)
    .map(next => ({ toStatus: next, label: PARTNER_COMPANY_STATUS[next].text }))
}

/**
 * 邀请回看口径：绑定数或成员数任一为 0，说明外部企业尚未接受邀请或尚未建立业务绑定。
 */
export function partnerCompanyPendingReview(company: Pick<PartnerCompanyAdminItem, 'status' | 'bindingCount' | 'memberCount'>): boolean {
  return company.status === 'pending' || company.memberCount === 0
}
