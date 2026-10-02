import { get, post } from '@/utils/request'
import type { PagedResult } from '@/types/api'

/** 四张采购单通用列表行（ErpDocumentListDto），报价/订单带供应商 */
export interface ErpDocumentRow {
  id: string
  documentNo: string
  status: string
  projectId?: string | null
  supplierId?: string | null
  supplierName?: string | null
  createdAt: string
  revision: number
}

export interface ErpDocumentQuery {
  pageIndex: number
  pageSize: number
  keyword?: string
  status?: string
}

/** 请购来源候选（ErpRequestSourceCandidateDto），Core 已按 APPROVED 过滤并扣掉占用 */
export interface RequestSourceCandidate {
  requestId: string
  requestNo: string
  requestItemId: string
  lineNo: number
  materialId: string
  materialName: string
  uomId: string
  quantity: number
  availableQuantity: number
}

/** 报价来源候选（ErpQuotationSourceCandidateDto） */
export interface QuotationSourceCandidate {
  quotationId: string
  quotationNo: string
  quotationItemId: string
  supplierId: string
  currencyId: string
  materialId: string
  uomId: string
  quantity: number
  availableQuantity: number
  unitPrice: number
  taxRate: number
}

export interface RequestAllocationInput {
  requestItemId: string
  quantity: number
}

// ---------------- 请购单 ----------------

export interface PurchaseRequestItem {
  id?: string
  lineNo?: number
  materialId: string
  materialName?: string
  specification?: string | null
  uomId?: string
  quantity: number
  requiredDate: string
  remark?: string | null
}

export interface PurchaseRequestDetail {
  id: string
  requestNo: string
  projectId?: string | null
  applicantUserId: string
  departmentId?: string | null
  requestDate: string
  reason: string
  status: string
  revision: number
  items: PurchaseRequestItem[]
}

export interface SavePurchaseRequestInput {
  id?: string | null
  revision?: number | null
  projectId?: string | null
  departmentId?: string | null
  reason: string
  items: PurchaseRequestItem[]
}

export function getPurchaseRequestsApi(query: ErpDocumentQuery): Promise<PagedResult<ErpDocumentRow>> {
  return get('/admin/erp/purchase-requests', { ...query, keyword: query.keyword?.trim() || undefined })
}

export function getPurchaseRequestApi(id: string): Promise<PurchaseRequestDetail> {
  return get(`/admin/erp/purchase-requests/${id}`)
}

export function savePurchaseRequestApi(input: SavePurchaseRequestInput): Promise<string> {
  return post('/admin/erp/purchase-requests/save', input)
}

export function submitPurchaseRequestApi(id: string, revision: number): Promise<void> {
  return post(`/admin/erp/purchase-requests/${id}/submit`, { revision })
}

export function getRequestSourceCandidatesApi(materialId: string): Promise<RequestSourceCandidate[]> {
  return get('/admin/erp/purchase-requests/source-candidates', { materialId })
}

// ---------------- 询价单 ----------------

export interface InquiryItem {
  id?: string
  lineNo?: number
  materialId: string
  uomId?: string
  quantity: number
  requiredDate?: string | null
  remark?: string | null
  requestAllocations: RequestAllocationInput[]
}

export interface InquiryDetail {
  id: string
  inquiryNo: string
  projectId?: string | null
  title: string
  quoteDeadlineAt?: string | null
  status: string
  items: InquiryItem[]
}

export interface SaveInquiryInput {
  id?: string | null
  projectId?: string | null
  title: string
  quoteDeadlineAt?: string | null
  items: InquiryItem[]
}

export function getInquiriesApi(query: ErpDocumentQuery): Promise<PagedResult<ErpDocumentRow>> {
  return get('/admin/erp/inquiries', { ...query, keyword: query.keyword?.trim() || undefined })
}

export function getInquiryApi(id: string): Promise<InquiryDetail> {
  return get(`/admin/erp/inquiries/${id}`)
}

export function saveInquiryApi(input: SaveInquiryInput): Promise<string> {
  return post('/admin/erp/inquiries/save', input)
}

export function publishInquiryApi(id: string): Promise<void> {
  return post(`/admin/erp/inquiries/${id}/publish`)
}

export function getInquiryQuotationsApi(inquiryId: string): Promise<ErpDocumentRow[]> {
  return get(`/admin/erp/inquiries/${inquiryId}/quotations`)
}

// ---------------- 供应商报价 ----------------

export interface QuotationItem {
  id?: string
  inquiryItemId: string
  quantity: number
  unitPrice: number
  taxRate: number
  deliveryDate?: string | null
  remark?: string | null
}

export interface QuotationDetail {
  id: string
  quotationNo: string
  inquiryId: string
  supplierId: string
  currencyId: string
  validUntil?: string | null
  status: string
  items: QuotationItem[]
}

export interface SaveQuotationInput {
  id?: string | null
  inquiryId: string
  supplierId: string
  currencyId: string
  validUntil?: string | null
  items: QuotationItem[]
}

export function getQuotationApi(id: string): Promise<QuotationDetail> {
  return get(`/admin/erp/quotations/${id}`)
}

export function saveQuotationApi(input: SaveQuotationInput): Promise<string> {
  return post('/admin/erp/quotations/save', input)
}

export function submitQuotationApi(id: string, revision?: number): Promise<void> {
  return post(`/admin/erp/quotations/${id}/submit`, revision != null ? { revision } : {})
}

export function getQuotationSourceCandidatesApi(materialId: string): Promise<QuotationSourceCandidate[]> {
  return get('/admin/erp/quotations/source-candidates', { materialId })
}

// ---------------- 采购订单 ----------------

export interface PurchaseOrderItem {
  id?: string
  lineNo?: number
  materialId: string
  materialName?: string
  specification?: string | null
  uomId?: string
  orderedQty: number
  unitPrice: number
  taxRate: number
  expectedDate?: string | null
  remark?: string | null
  quotationItemId?: string | null
  requestAllocations: RequestAllocationInput[]
}

export interface PurchaseOrderDetail {
  id: string
  orderNo: string
  projectId?: string | null
  supplierId: string
  supplierName: string
  currencyId: string
  orderDate: string
  expectedDate?: string | null
  directPurchaseReason?: string | null
  status: string
  revision: number
  items: PurchaseOrderItem[]
}

export interface SavePurchaseOrderInput {
  id?: string | null
  revision?: number | null
  projectId?: string | null
  supplierId: string
  currencyId: string
  expectedDate?: string | null
  directPurchaseReason?: string | null
  items: PurchaseOrderItem[]
}

export function getPurchaseOrdersApi(query: ErpDocumentQuery): Promise<PagedResult<ErpDocumentRow>> {
  return get('/admin/erp/purchase-orders', { ...query, keyword: query.keyword?.trim() || undefined })
}

export function getPurchaseOrderApi(id: string): Promise<PurchaseOrderDetail> {
  return get(`/admin/erp/purchase-orders/${id}`)
}

export function savePurchaseOrderApi(input: SavePurchaseOrderInput): Promise<string> {
  return post('/admin/erp/purchase-orders/save', input)
}

export function submitPurchaseOrderApi(id: string, revision: number): Promise<void> {
  return post(`/admin/erp/purchase-orders/${id}/submit`, { revision })
}

// ---------------- 主数据候选（进页面拉一次） ----------------

export interface MasterOption {
  id: string
  name: string
  code?: string | null
  uomId?: string | null
  specification?: string | null
}

export interface MasterCandidates {
  projects: MasterOption[]
  departments: MasterOption[]
  materials: MasterOption[]
  suppliers: MasterOption[]
  currencies: MasterOption[]
}

/** 页面级候选一次拉齐；任一失败只影响对应下拉回显，不阻塞主表浏览 */
export async function loadMasterCandidates(): Promise<MasterCandidates> {
  const [projects, departments, materials, suppliers, currencies] = await Promise.allSettled([
    get<PagedResult<MasterOption>>('/admin/erp/projects', { enabled: true, pageIndex: 1, pageSize: 500 }),
    get<MasterOption[]>('/admin/system/departments'),
    get<PagedResult<MasterOption>>('/admin/erp/materials', { enabled: true, pageIndex: 1, pageSize: 500 }),
    get<PagedResult<MasterOption>>('/admin/erp/suppliers', { enabled: true, pageIndex: 1, pageSize: 500 }),
    get<MasterOption[]>('/admin/erp/currencies', { enabled: true })
  ])

  const toOptions = (list: MasterOption[] | undefined) => (list || []).map(item => ({ ...item }))
  return {
    projects: toOptions(projects.status === 'fulfilled' ? projects.value.items : undefined),
    departments: toOptions(departments.status === 'fulfilled' ? (departments.value as MasterOption[]) : undefined),
    materials: toOptions(materials.status === 'fulfilled' ? materials.value.items : undefined),
    suppliers: toOptions(suppliers.status === 'fulfilled' ? suppliers.value.items : undefined),
    currencies: toOptions(currencies.status === 'fulfilled' ? (currencies.value as MasterOption[]) : undefined)
  }
}
