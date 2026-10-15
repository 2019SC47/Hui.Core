import http from './http'

export interface PartnerRfqListDto {
  inquiryId: string
  inquiryNo: string
  title: string
  quoteDeadlineAt?: string
  status: string
  publishedAt?: string
  supplierId: string
  supplierName: string
  responseStatus: string
  respondedAt?: string
  hasQuotation: boolean
  quotationStatus?: string
  quotationVersionNo?: number
}

export interface PartnerRfqItemDto {
  inquiryItemId: string
  lineNo: number
  materialId: string
  materialCode: string
  materialName: string
  specification?: string
  uomId: string
  uomName: string
  quantity: number
  requiredDate?: string
  remark?: string
}

export interface PartnerQuotationItemDto {
  id: string
  inquiryItemId: string
  quantity: number
  unitPrice: number
  taxRate: number
  taxAmount: number
  totalAmount: number
  deliveryDate?: string
  remark?: string
}

export interface PartnerQuotationDto {
  quotationId: string
  quotationNo: string
  inquiryId: string
  supplierId: string
  versionNo: number
  status: string
  revision: number
  currencyId: string
  validUntil?: string
  submittedAt?: string
  items: PartnerQuotationItemDto[]
}

export interface PartnerRfqDetailDto {
  inquiryId: string
  inquiryNo: string
  title: string
  quoteDeadlineAt?: string
  status: string
  publishedAt?: string
  supplierId: string
  supplierName: string
  responseStatus: string
  respondedAt?: string
  responseReason?: string
  items: PartnerRfqItemDto[]
  latestQuotation?: PartnerQuotationDto
}

export interface PartnerDeclineRfqInput {
  reason: string
}

export interface PartnerSaveQuotationItemInput {
  inquiryItemId: string
  unitPrice: number
  taxRate: number
  deliveryDate?: string
  remark?: string
}

export interface PartnerSaveQuotationInput {
  currencyId: string
  validUntil?: string
  expectedRevision: number
  items: PartnerSaveQuotationItemInput[]
}

export interface PartnerSubmitQuotationInput {
  currencyId: string
  validUntil?: string
  expectedRevision: number
  items: PartnerSaveQuotationItemInput[]
}

export function getRfqsApi(): Promise<PartnerRfqListDto[]> {
  return http.get('/api/v1/partner/supplier/rfqs')
}

export function getRfqDetailApi(inquiryId: string): Promise<PartnerRfqDetailDto> {
  return http.get(`/api/v1/partner/supplier/rfqs/${inquiryId}`)
}

export function declineRfqApi(inquiryId: string, input: PartnerDeclineRfqInput): Promise<void> {
  return http.post(`/api/v1/partner/supplier/rfqs/${inquiryId}/decline`, input)
}

export function saveQuotationDraftApi(inquiryId: string, input: PartnerSaveQuotationInput): Promise<PartnerQuotationDto> {
  return http.post(`/api/v1/partner/supplier/rfqs/${inquiryId}/quotation/draft`, input)
}

export function submitQuotationApi(inquiryId: string, input: PartnerSubmitQuotationInput): Promise<PartnerQuotationDto> {
  return http.post(`/api/v1/partner/supplier/rfqs/${inquiryId}/quotation/submit`, input)
}
