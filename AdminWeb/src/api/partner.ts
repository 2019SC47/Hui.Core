import { del, get, post } from '@/utils/request'
import type { PagedResult } from '@/types/api'

export type PartnerKind = 'supplier' | 'customer'

export interface PartnerItem {
  id: string
  code: string
  name: string
  contactName?: string | null
  phone?: string | null
  email?: string | null
  address?: string | null
  shortName?: string | null
  taxNo?: string | null
  paymentTerms?: string | null
  enabled: boolean
}

export interface PartnerSaveInput extends Omit<PartnerItem, 'id'> {
  id?: string | null
}

export interface PartnerQuery {
  pageIndex: number
  pageSize: number
  keyword?: string
}

const paths: Record<PartnerKind, string> = {
  supplier: '/admin/erp/suppliers',
  customer: '/admin/erp/customers'
}

export function getPartnersApi(kind: PartnerKind, query: PartnerQuery): Promise<PagedResult<PartnerItem>> {
  return get(paths[kind], { ...query, keyword: query.keyword?.trim() || undefined })
}

export function savePartnerApi(kind: PartnerKind, input: PartnerSaveInput): Promise<string> {
  const { shortName, taxNo, paymentTerms, ...common } = input
  return post(`${paths[kind]}/save`, kind === 'supplier'
    ? { ...common, shortName, taxNo, paymentTerms }
    : common)
}

export function deletePartnerApi(kind: PartnerKind, id: string): Promise<void> {
  return del(`${paths[kind]}/${id}`)
}

export interface AdminOpenSupplierCollaborationInput {
  orgId?: string | null
  supplierId: string
  companyName: string
  unifiedCreditCode?: string | null
  inviteeEmail?: string | null
  inviteeMobile?: string | null
}

export interface AdminOpenCollaborationResult {
  companyId: string
  invitationId: string
  invitationToken: string
  expiresAt: string
}

export function openSupplierCollaborationApi(input: AdminOpenSupplierCollaborationInput): Promise<AdminOpenCollaborationResult> {
  return post('/admin/partner/suppliers/open', input)
}

