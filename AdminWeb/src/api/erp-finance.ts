import { get, post } from '@/utils/request'
import type { PagedResult } from '@/types/api'

// ---------------- 应付 ----------------

export interface ErpPayableQuery {
  pageIndex: number
  pageSize: number
  supplierId?: string
  status?: string
  dueFrom?: string
  dueTo?: string
}

/** 应付余额（ErpPayableDto）；未付余额与可申请余额均由 Core 计算返回 */
export interface ErpPayableRow {
  id: string
  supplierId: string
  supplierName: string
  sourceType: string
  sourceId: string
  currencyCode: string
  originalAmount: number
  adjustedAmount: number
  paidAmount: number
  reservedPaymentAmount: number
  outstandingAmount: number
  availablePaymentAmount: number
  dueDate?: string | null
  status: string
  revision: number
  createdAt: string
}

export function getPayablesApi(query: ErpPayableQuery): Promise<PagedResult<ErpPayableRow>> {
  return get('/admin/erp/payables', query as unknown as Record<string, unknown>)
}

// ---------------- 付款申请 ----------------

export interface ErpPaymentRequestQuery {
  pageIndex: number
  pageSize: number
  supplierId?: string
  status?: string
  executionStatus?: string
}

export interface ErpPaymentRequestItemInput {
  payableId: string
  amount: number
}

export interface SaveErpPaymentRequestInput {
  id?: string | null
  supplierId: string
  currencyCode: string
  documentDate: string
  expectedRevision: number
  items: ErpPaymentRequestItemInput[]
}

export interface ErpPaymentRequestItem {
  id: string
  lineNo: number
  payableId: string
  sourceType: string
  sourceId: string
  amount: number
  dueDate?: string | null
}

export interface ErpPaymentRequestRow {
  id: string
  documentNo: string
  documentDate: string
  supplierId: string
  supplierName: string
  currencyCode: string
  totalAmount: number
  status: string
  executionStatus: string
  workflowInstanceId?: string | null
  submittedAt?: string | null
  approvedAt?: string | null
  revision: number
  createdAt: string
  items?: ErpPaymentRequestItem[]
}

export function getPaymentRequestsApi(query: ErpPaymentRequestQuery): Promise<PagedResult<ErpPaymentRequestRow>> {
  return get('/admin/erp/payment-requests', query as unknown as Record<string, unknown>)
}

export function getPaymentRequestApi(id: string): Promise<ErpPaymentRequestRow> {
  return get(`/admin/erp/payment-requests/${id}`)
}

export function savePaymentRequestApi(input: SaveErpPaymentRequestInput): Promise<string> {
  return post('/admin/erp/payment-requests/save', input)
}

export function submitPaymentRequestApi(id: string, input: { commandId: string; expectedRevision: number }): Promise<unknown> {
  return post(`/admin/erp/payment-requests/${id}/submit`, input)
}

export function cancelPaymentRequestApi(id: string, expectedRevision: number, comment?: string | null): Promise<void> {
  return post(`/admin/erp/payment-requests/${id}/cancel`, { expectedRevision, comment: comment?.trim() || null })
}

// ---------------- 付款 ----------------

export interface ErpPaymentQuery {
  pageIndex: number
  pageSize: number
  supplierId?: string
  requestId?: string
  paidFrom?: string
  paidTo?: string
}

export interface ErpPaymentAllocationInput {
  payableId: string
  amount: number
}

export interface PostErpPaymentInput {
  requestId?: string | null
  supplierId: string
  currencyCode: string
  amount: number
  paidAt: string
  channel: string
  referenceNo: string
  commandId: string
  allocations: ErpPaymentAllocationInput[]
}

export interface ErpPaymentAllocation {
  payableId: string
  sourceType: string
  sourceId: string
  amount: number
}

export interface ErpPaymentRow {
  id: string
  paymentNo: string
  requestId?: string | null
  supplierId: string
  supplierName: string
  currencyCode: string
  amount: number
  paidAt: string
  channel: string
  referenceNo: string
  status: string
  createdBy: string
  createdAt: string
  allocations?: ErpPaymentAllocation[]
}

export function getPaymentsApi(query: ErpPaymentQuery): Promise<PagedResult<ErpPaymentRow>> {
  return get('/admin/erp/payments', query as unknown as Record<string, unknown>)
}

export function getPaymentApi(id: string): Promise<ErpPaymentRow> {
  return get(`/admin/erp/payments/${id}`)
}

export function postPaymentApi(input: PostErpPaymentInput): Promise<string> {
  return post('/admin/erp/payments', input)
}
