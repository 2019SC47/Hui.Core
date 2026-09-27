import { get, post, del } from '@/utils/request'
import type { PagedRequest, PagedResult } from '@/types/api'

export interface PartnerItem {
  id: string
  code: string
  name: string
  category: 'supplier' | 'customer' | 'logistics' | 'service'
  creditCode: string
  rating: 'AAA' | 'AA' | 'A' | 'B' | 'C'
  contactPerson: string
  contactPhone: string
  status: 'active' | 'pending' | 'suspended'
  remark?: string
  createdAt: string
}

export interface PartnerQueryRequest extends PagedRequest {
  category?: string
  status?: string
  keyword?: string
}

export interface PartnerSaveInput {
  id?: string | null
  code: string
  name: string
  category: 'supplier' | 'customer' | 'logistics' | 'service'
  creditCode: string
  rating: 'AAA' | 'AA' | 'A' | 'B' | 'C'
  contactPerson: string
  contactPhone: string
  status: 'active' | 'pending' | 'suspended'
  remark?: string
}

export async function getPartnersApi(params: PartnerQueryRequest): Promise<PagedResult<PartnerItem>> {
  return get<PagedResult<PartnerItem>>('/admin/erp/partners', params as Record<string, unknown>)
}

export async function savePartnerApi(data: PartnerSaveInput): Promise<string> {
  return post<string>('/admin/erp/partners/save', data)
}

export async function deletePartnerApi(id: string): Promise<void> {
  return del<void>(`/admin/erp/partners/${id}`)
}
