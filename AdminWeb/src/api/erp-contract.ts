import { get, post } from '@/utils/request'
import type { PagedResult } from '@/types/api'

// ---------------- 合同 ----------------

export interface ErpContractQuery {
  pageIndex: number
  pageSize: number
  keyword?: string
  contractType?: string
  counterpartyType?: string
  counterpartyId?: string
  status?: string
}

export interface ErpContractVersion {
  id: string
  contractId: string
  versionNo: number
  terms: string
  amount: number
  checksum: string
  createdBy: string
  createdAt: string
}

export interface ErpContractRow {
  id: string
  documentNo: string
  contractType: string
  counterpartyType: string
  counterpartyId: string
  counterpartyCode: string
  counterpartyName: string
  projectId?: string | null
  projectNo?: string | null
  projectName?: string | null
  title: string
  currentVersionId?: string | null
  signedVersionId?: string | null
  startDate?: string | null
  endDate?: string | null
  totalAmount: number
  currencyCode: string
  status: string
  revision: number
  signedAt?: string | null
  createdAt: string
  currentVersion?: ErpContractVersion | null
}

export function getContractsApi(query: ErpContractQuery): Promise<PagedResult<ErpContractRow>> {
  return get('/admin/erp/contracts', query as unknown as Record<string, unknown>)
}

export function getContractApi(id: string): Promise<ErpContractRow> {
  return get(`/admin/erp/contracts/${id}`)
}

export function getContractVersionsApi(id: string): Promise<ErpContractVersion[]> {
  return get(`/admin/erp/contracts/${id}/versions`)
}

export function createContractApi(input: {
  contractType: string
  counterpartyType: string
  counterpartyId: string
  projectId?: string | null
  title: string
  startDate?: string | null
  endDate?: string | null
  totalAmount: number
  currencyCode: string
}): Promise<string> {
  return post('/admin/erp/contracts', input)
}

/** 已签署合同不能新增版本（Core 限定 DRAFT） */
export function createContractVersionApi(id: string, input: { expectedRevision: number; terms: string; amount: number }): Promise<ErpContractVersion> {
  return post(`/admin/erp/contracts/${id}/versions`, input)
}

export function signContractApi(id: string, input: { versionId: string; commandId: string; expectedRevision: number }): Promise<void> {
  return post(`/admin/erp/contracts/${id}/sign`, input)
}
