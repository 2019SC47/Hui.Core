import { get, post } from '@/utils/request'
import type { PagedResult } from '@/types/api'

/** 四张采购单通用列表行（ErpDocumentListDto），报价/订单带供应商 */
export interface ErpDocumentRow {
  id: string
  documentNo: string
  status: string
  projectId?: string | null
  projectNo?: string | null
  projectName?: string | null
  supplierId?: string | null
  supplierCode?: string | null
  supplierName?: string | null
  versionNo?: number | null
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
  projectNo?: string | null
  projectName?: string | null
  applicantUserId: string
  departmentId?: string | null
  departmentName?: string | null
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
  materialCode?: string
  materialName?: string
  uomId?: string
  quantity: number
  requiredDate?: string | null
  remark?: string | null
  requestAllocations: RequestAllocationInput[]
}

/** 询价邀请的供应商（ErpInquirySupplierDto），ResponseStatus 为邀请响应状态 */
export interface InquirySupplier {
  supplierId: string
  supplierCode: string
  supplierName: string
  responseStatus: string
  invitedAt: string
  respondedAt?: string | null
  responseReason?: string | null
}

export interface InquiryDetail {
  id: string
  inquiryNo: string
  projectId?: string | null
  projectNo?: string | null
  projectName?: string | null
  title: string
  quoteDeadlineAt?: string | null
  status: string
  revision: number
  items: InquiryItem[]
  suppliers: InquirySupplier[]
}

export interface SaveInquiryInput {
  id?: string | null
  revision?: number | null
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

export function publishInquiryApi(id: string, revision?: number): Promise<void> {
  return post(`/admin/erp/inquiries/${id}/publish`, revision != null ? { revision } : {})
}

export interface SaveInquirySuppliersInput {
  revision?: number
  supplierIds: string[]
}

/** 覆盖询价邀请供应商名单（整单替换），revision 用于并发校验 */
export function saveInquirySuppliersApi(id: string, input: SaveInquirySuppliersInput): Promise<void> {
  return post(`/admin/erp/inquiries/${id}/suppliers`, input)
}

export function getInquiryQuotationsApi(inquiryId: string, query?: ErpDocumentQuery): Promise<PagedResult<ErpDocumentRow>> {
  return get(`/admin/erp/inquiries/${inquiryId}/quotations`, { ...query })
}

// ---------------- 询价比价 / 定标 ----------------

export interface ComparisonSupplier {
  supplierId: string
  supplierCode: string
  supplierName: string
  responseStatus: string
}

/** 比价矩阵单元：某供应商某版本对某询价行的报价（ErpInquiryComparisonQuoteDto） */
export interface ComparisonQuote {
  quotationId: string
  quotationItemId: string
  supplierId: string
  supplierName: string
  versionNo: number
  currencyId: string
  currencyCode: string
  quantity: number
  unitPrice: number
  taxRate: number
  deliveryDate?: string | null
  submittedAt?: string | null
  awardedQty: number
}

export interface ComparisonItem {
  inquiryItemId: string
  lineNo: number
  materialId: string
  materialCode: string
  materialName: string
  uomId: string
  quantity: number
  requiredDate?: string | null
  awardedQty: number
  quotes: ComparisonQuote[]
}

export interface GeneratedPurchaseOrder {
  id: string
  orderNo: string
  supplierId: string
  supplierName: string
  currencyId: string
  currencyCode: string
  status: string
  revision: number
  itemCount: number
  totalAmount: number
}

/** 比价视图（ErpInquiryComparisonDto），AllowedActions 决定可执行命令 */
export interface InquiryComparison {
  inquiryId: string
  inquiryNo: string
  revision: number
  status: string
  awardStatus: string
  awardStarted: boolean
  awardLocked: boolean
  allowedActions: string[]
  suppliers: ComparisonSupplier[]
  items: ComparisonItem[]
  generatedPurchaseOrders: GeneratedPurchaseOrder[]
}

export interface SaveInquiryAwardItemInput {
  inquiryItemId: string
  quotationItemId: string
  awardedQty: number
}

export interface SaveInquiryAwardsInput {
  commandId: string
  expectedRevision: number
  items: SaveInquiryAwardItemInput[]
}

export interface InquiryPurchaseOrderGenerationResult {
  inquiryId: string
  awardRevision: number
  replayed: boolean
  orders: GeneratedPurchaseOrder[]
}

export interface GeneratedPurchaseOrderSubmitItem {
  id: string
  orderNo: string
  status: string
  result: string
  message?: string | null
  workflowInstanceId?: string | null
  workflowInstanceNo?: string | null
}

export interface GeneratedPurchaseOrderBatchSubmitResult {
  inquiryId: string
  awardRevision: number
  submittedCount: number
  skippedCount: number
  failedCount: number
  orders: GeneratedPurchaseOrderSubmitItem[]
}

export function getInquiryComparisonApi(inquiryId: string): Promise<InquiryComparison> {
  return get(`/admin/erp/inquiries/${inquiryId}/comparison`)
}

/** 保存逐行定标；返回新的询价版本号 */
export function saveInquiryAwardsApi(inquiryId: string, input: SaveInquiryAwardsInput): Promise<number> {
  return post(`/admin/erp/inquiries/${inquiryId}/awards`, input)
}

export function generateInquiryPurchaseOrdersApi(
  inquiryId: string,
  input: { commandId: string; expectedRevision: number }
): Promise<InquiryPurchaseOrderGenerationResult> {
  return post(`/admin/erp/inquiries/${inquiryId}/generate-purchase-orders`, input)
}

export function submitGeneratedPurchaseOrdersApi(
  inquiryId: string,
  input: { commandId: string; expectedRevision: number }
): Promise<GeneratedPurchaseOrderBatchSubmitResult> {
  return post(`/admin/erp/inquiries/${inquiryId}/generated-purchase-orders/submit`, input)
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
  supplierCode: string
  supplierName: string
  versionNo: number
  source: string
  revision: number
  submittedAt?: string | null
  currencyId: string
  currencyCode: string
  currencyName: string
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
  projectNo?: string | null
  projectName?: string | null
  supplierId: string
  supplierCode: string
  supplierName: string
  currencyId: string
  currencyCode: string
  currencyName: string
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

export interface MasterOptionQuery {
  pageIndex: number
  pageSize: number
  id?: string
  keyword?: string
}

export function getProjectOptionsApi(query: MasterOptionQuery): Promise<PagedResult<MasterOption>> {
  return get('/admin/erp/projects/options', query as unknown as Record<string, unknown>)
}

export function getSupplierOptionsApi(query: MasterOptionQuery): Promise<PagedResult<MasterOption>> {
  return get('/admin/erp/suppliers/options', query as unknown as Record<string, unknown>)
}

export function getMaterialOptionsApi(query: MasterOptionQuery): Promise<PagedResult<MasterOption>> {
  return get('/admin/erp/materials/options', query as unknown as Record<string, unknown>)
}

export function loadCurrencyOptions(): Promise<MasterOption[]> {
  return get('/admin/erp/currencies', { enabled: true })
}

export function loadDepartmentOptions(): Promise<MasterOption[]> {
  return get('/admin/system/departments')
}

