import { get, post } from '@/utils/request'
import type { PagedResult } from '@/types/api'

// ---------------- 预算版本 ----------------

export interface ErpBudgetQuery {
  pageIndex: number
  pageSize: number
  projectId?: string
  year?: number
  status?: string
}

export interface ErpBudgetLineInput {
  subjectCode: string
  period: string
  approvedAmount: number
}

export interface SaveErpBudgetInput {
  id?: string | null
  projectId?: string | null
  year: number
  currencyCode: string
  documentDate: string
  expectedRevision: number
  lines: ErpBudgetLineInput[]
}

/** 预算额度行（ErpBudgetLineDto），可用额度由 Core 计算返回 */
export interface ErpBudgetLine {
  id: string
  lineNo: number
  subjectCode: string
  period: string
  approvedAmount: number
  reservedAmount: number
  executedAmount: number
  availableAmount: number
  revision: number
}

export interface ErpBudgetRow {
  id: string
  documentNo: string
  documentDate: string
  projectId?: string | null
  projectNo?: string | null
  projectName?: string | null
  year: number
  versionNo: number
  currencyCode: string
  status: string
  approvedAmount: number
  reservedAmount: number
  executedAmount: number
  availableAmount: number
  revision: number
  createdAt: string
  publishedAt?: string | null
  closedAt?: string | null
  lines: ErpBudgetLine[]
}

export function getBudgetsApi(query: ErpBudgetQuery): Promise<PagedResult<ErpBudgetRow>> {
  return get('/admin/erp/budgets', query as unknown as Record<string, unknown>)
}

export function getBudgetApi(id: string): Promise<ErpBudgetRow> {
  return get(`/admin/erp/budgets/${id}`)
}

export function saveBudgetApi(input: SaveErpBudgetInput): Promise<string> {
  return post('/admin/erp/budgets/save', input)
}

export function publishBudgetApi(id: string, expectedRevision: number): Promise<unknown> {
  return post(`/admin/erp/budgets/${id}/publish`, { expectedRevision })
}

export function closeBudgetApi(id: string, expectedRevision: number): Promise<unknown> {
  return post(`/admin/erp/budgets/${id}/close`, { expectedRevision })
}

// ---------------- 业务占用 ----------------

export interface ReserveErpBudgetInput {
  commandId: string
  bizType: string
  bizItemId: string
  amount: number
}

export interface ErpBudgetCommitmentQuery {
  pageIndex: number
  pageSize: number
  bizType?: string
  status?: string
}

export interface ErpBudgetCommitmentRow {
  id: string
  budgetLineId: string
  bizType: string
  bizItemId: string
  amount: number
  executedAmount: number
  releasedAmount: number
  remainingAmount: number
  status: string
  revision: number
  createdAt: string
}

export interface ChangeErpBudgetCommitmentInput {
  commandId: string
  amount: number
}

export interface AdjustErpBudgetCommitmentInput {
  commandId: string
  deltaAmount: number
}

export function reserveBudgetApi(lineId: string, input: ReserveErpBudgetInput): Promise<string> {
  return post(`/admin/erp/budget-lines/${lineId}/reserve`, input)
}

export function getBudgetCommitmentsApi(lineId: string, query: ErpBudgetCommitmentQuery): Promise<PagedResult<ErpBudgetCommitmentRow>> {
  return get(`/admin/erp/budget-lines/${lineId}/commitments`, query as unknown as Record<string, unknown>)
}

export function executeBudgetCommitmentApi(id: string, input: ChangeErpBudgetCommitmentInput): Promise<unknown> {
  return post(`/admin/erp/budget-commitments/${id}/execute`, input)
}

export function releaseBudgetCommitmentApi(id: string, input: ChangeErpBudgetCommitmentInput): Promise<unknown> {
  return post(`/admin/erp/budget-commitments/${id}/release`, input)
}

export function adjustBudgetCommitmentApi(id: string, input: AdjustErpBudgetCommitmentInput): Promise<unknown> {
  return post(`/admin/erp/budget-commitments/${id}/adjust`, input)
}

// ---------------- 只追加流水 ----------------

export interface ErpBudgetFlowQuery {
  pageIndex: number
  pageSize: number
  eventType?: string
}

export interface ErpBudgetFlowRow {
  id: string
  budgetLineId: string
  commitmentId?: string | null
  commandId: string
  eventType: string
  amount: number
  operatorUserId: string
  occurredAt: string
}

export function getBudgetFlowsApi(lineId: string, query: ErpBudgetFlowQuery): Promise<PagedResult<ErpBudgetFlowRow>> {
  return get(`/admin/erp/budget-lines/${lineId}/flows`, query as unknown as Record<string, unknown>)
}