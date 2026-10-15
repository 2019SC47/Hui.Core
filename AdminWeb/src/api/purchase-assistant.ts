import request, { post } from '@/utils/request'

export type PurchaseAssistantModel = string
export interface PurchaseAssistantModelState {
  code: string
  provider: string
  remoteModel: string
  enabled: boolean
  isExternal: boolean
  available: boolean | null
  reason: string | null
}

export interface PurchaseAssistantSource {
  sourceId: string
  businessType: string
  businessId: string
  orderNo: string
  revision: number
  readAt: string
  supplierName: string
  status: string
  orderDate: string
  expectedDate?: string | null
  items: { lineNo: number; materialName: string; orderedQty: number; expectedDate?: string | null }[]
}

export interface PurchaseAssistantResult {
  answer: string
  source: PurchaseAssistantSource
  modelCode: PurchaseAssistantModel
  promptVersion: string
  inputTokens?: number | null
  outputTokens?: number | null
  durationMs: number
  requestId: string
}

export function getPurchaseAssistantModelsApi(): Promise<PurchaseAssistantModelState[]> {
  return request.get('/api/v2/ai/models/state', { baseURL: '' }) as unknown as Promise<PurchaseAssistantModelState[]>
}

export function askPurchaseAssistantApi(id: string, question: string, modelCode: PurchaseAssistantModel, signal: AbortSignal): Promise<PurchaseAssistantResult> {
  return post(`/admin/erp/purchase-orders/${id}/assistant`, { question, modelCode }, { signal, timeout: 610000 })
}
