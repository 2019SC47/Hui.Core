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
  orgId: string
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
  return post('/admin/partner/invitations', input)
}

export interface PartnerCompanyAdminItem {
  id: string
  name: string
  unifiedCreditCode?: string | null
  contactName?: string | null
  phone?: string | null
  email?: string | null
  status: string
  bindingCount: number
  memberCount: number
  createdAt: string
}

export interface PartnerBindingAdminItem {
  id: string
  orgId: string
  orgName: string
  bindingType: string
  businessId: string
  businessName: string
  status: string
  createdAt: string
}

export interface PartnerMemberAdminItem {
  memberId: string
  userId: string
  account: string
  displayName: string
  isOwner: boolean
  status: string
  roles: string[]
  createdAt: string
}

export interface PartnerCompanyAdminDetail extends PartnerCompanyAdminItem {
  address?: string | null
  bindings: PartnerBindingAdminItem[]
  members: PartnerMemberAdminItem[]
}

export interface PartnerCompanyQuery {
  pageIndex: number
  pageSize: number
  status?: string
  keyword?: string
}

export interface PartnerCompanyStatusInput {
  status: string
  reason?: string | null
}

export function getPartnerCompaniesApi(query: PartnerCompanyQuery): Promise<PagedResult<PartnerCompanyAdminItem>> {
  return get('/admin/partner/companies', { ...query, keyword: query.keyword?.trim() || undefined })
}

export function getPartnerCompanyDetailApi(id: string): Promise<PartnerCompanyAdminDetail> {
  return get(`/admin/partner/companies/${id}`)
}

export function changePartnerCompanyStatusApi(id: string, input: PartnerCompanyStatusInput): Promise<void> {
  return post(`/admin/partner/companies/${id}/status`, input)
}

