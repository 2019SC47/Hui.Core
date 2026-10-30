import http from './http'

export interface MyCompanyDto {
  companyId: string
  companyName: string
  unifiedCreditCode?: string
  status: string
  isOwner: boolean
  roles: string[]
  joinedAt: string
}

export interface PartnerBindingSummaryDto {
  id: string
  orgId: string
  bindingType: string
  businessId: string
  status: string
}

export interface PartnerContextDto {
  companyId: string
  companyName: string
  status: string
  isOwner: boolean
  roles: string[]
  bindings: PartnerBindingSummaryDto[]
  allowedModules: string[]
}

export interface PartnerCompanyDto {
  id: string
  name: string
  unifiedCreditCode?: string
  countryCode?: string
  contactName?: string
  phone?: string
  email?: string
  address?: string
  status: string
  createdAt: string
}

export interface UpdatePartnerCompanyInput {
  contactName?: string
  phone?: string
  email?: string
  address?: string
}

export interface PartnerMemberDto {
  id: string
  userId: string
  account: string
  displayName: string
  title?: string
  mobile?: string
  email?: string
  isOwner: boolean
  status: string
  roleCodes: string[]
  joinedAt: string
}

export interface CreateMemberInvitationInput {
  roleCodes: string[]
  inviteeEmail?: string
  inviteeMobile?: string
}

export interface PartnerInvitationResultDto {
  invitationId: string
  token: string
  expiresAt: string
}

export interface UpdateMemberRolesInput {
  roleCodes: string[]
}

export function getMyCompaniesApi(): Promise<MyCompanyDto[]> {
  return http.get('/api/v1/partner/me/companies', { skipCompanyScope: true })
}

export function getContextApi(): Promise<PartnerContextDto> {
  return http.get('/api/v1/partner/context')
}

export function getCompanyApi(): Promise<PartnerCompanyDto> {
  return http.get('/api/v1/partner/company')
}

export function updateCompanyApi(input: UpdatePartnerCompanyInput): Promise<void> {
  return http.put('/api/v1/partner/company', input)
}

export function getMembersApi(): Promise<PartnerMemberDto[]> {
  return http.get('/api/v1/partner/members')
}

export function createInvitationApi(input: CreateMemberInvitationInput): Promise<PartnerInvitationResultDto> {
  return http.post('/api/v1/partner/invitations', input)
}

export function revokeInvitationApi(invitationId: string): Promise<void> {
  return http.post(`/api/v1/partner/invitations/${invitationId}/revoke`)
}

export function updateMemberRolesApi(memberId: string, input: UpdateMemberRolesInput): Promise<void> {
  return http.put(`/api/v1/partner/members/${memberId}/roles`, input)
}

export function disableMemberApi(memberId: string): Promise<void> {
  return http.post(`/api/v1/partner/members/${memberId}/disable`)
}
