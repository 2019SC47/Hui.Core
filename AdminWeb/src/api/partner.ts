import { get, post, del } from '@/utils/request'
import type { PagedRequest, PagedResult } from '@/types/api'

const isMock = import.meta.env.VITE_USE_MOCK === 'true'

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

let mockPartners: PartnerItem[] = [
  {
    id: 'pt-1',
    code: 'VEN-2026-001',
    name: '中船重工重型设备制造有限公司',
    category: 'supplier',
    creditCode: '91310000714289001A',
    rating: 'AAA',
    contactPerson: '李长青',
    contactPhone: '13812345678',
    status: 'active',
    remark: '甲级核心结构件供货商',
    createdAt: '2026-01-10 09:00:00'
  },
  {
    id: 'pt-2',
    code: 'CUS-2026-002',
    name: '远洋能源科技股份有限公司',
    category: 'customer',
    creditCode: '91440300714289002B',
    rating: 'AA',
    contactPerson: '张建国',
    contactPhone: '13987654321',
    status: 'active',
    remark: '重点长期订购客户',
    createdAt: '2026-02-18 14:00:00'
  },
  {
    id: 'pt-3',
    code: 'LOG-2026-003',
    name: '中远海运极速物流供应链',
    category: 'logistics',
    creditCode: '91330100714289003C',
    rating: 'AAA',
    contactPerson: '王海滨',
    contactPhone: '13700112233',
    status: 'active',
    remark: '主要国际海运承运商',
    createdAt: '2026-03-05 11:30:00'
  },
  {
    id: 'pt-4',
    code: 'VEN-2026-004',
    name: '华东精密仪器仪表研制所',
    category: 'supplier',
    creditCode: '91320500714289004D',
    rating: 'A',
    contactPerson: '陈志远',
    contactPhone: '13611223344',
    status: 'pending',
    remark: '年度准入资质审核中',
    createdAt: '2026-04-12 16:20:00'
  }
]

export async function getPartnersApi(params: PartnerQueryRequest): Promise<PagedResult<PartnerItem>> {
  if (isMock) {
    let list = [...mockPartners]
    if (params.category) list = list.filter(p => p.category === params.category)
    if (params.status) list = list.filter(p => p.status === params.status)
    if (params.keyword) {
      const kw = params.keyword.toLowerCase()
      list = list.filter(p => p.name.toLowerCase().includes(kw) || p.code.toLowerCase().includes(kw) || p.contactPerson.includes(kw))
    }
    const pageIndex = params.pageIndex || 1
    const pageSize = params.pageSize || 20
    const start = (pageIndex - 1) * pageSize
    return Promise.resolve({
      totalCount: list.length,
      pageIndex,
      pageSize,
      items: list.slice(start, start + pageSize)
    })
  }
  return get<PagedResult<PartnerItem>>('/admin/erp/partners', params as Record<string, unknown>)
}

export async function savePartnerApi(data: PartnerSaveInput): Promise<string> {
  if (isMock) {
    if (data.id) {
      const idx = mockPartners.findIndex(p => p.id === data.id)
      if (idx !== -1) {
        mockPartners[idx] = { ...mockPartners[idx], ...data } as PartnerItem
        return Promise.resolve(data.id)
      }
    }
    const newId = `pt-${Date.now()}`
    mockPartners.push({
      id: newId,
      code: data.code,
      name: data.name,
      category: data.category,
      creditCode: data.creditCode,
      rating: data.rating,
      contactPerson: data.contactPerson,
      contactPhone: data.contactPhone,
      status: data.status,
      remark: data.remark,
      createdAt: new Date().toISOString()
    })
    return Promise.resolve(newId)
  }
  return post<string>('/admin/erp/partners/save', data)
}

export async function deletePartnerApi(id: string): Promise<void> {
  if (isMock) {
    mockPartners = mockPartners.filter(p => p.id !== id)
    return Promise.resolve()
  }
  return del<void>(`/admin/erp/partners/${id}`)
}
