export interface SnapshotMeta {
  generatedAt: string
  dataAsOf: string
  timezone: string
  period: string
  isDemo: boolean
  refreshAfterSec: number
}

export interface Availability { available: boolean; reason?: string | null }
export interface CurrencyAmount { currencyCode: string; amount: number }
export interface StatusCount { status: string; count: number }
export interface DashboardRisk { code: string; level: string; title: string; description: string; count: number }
export interface DashboardEvent { type: string; title: string; description?: string | null; occurredAt: string }

export interface ExecutiveSnapshot {
  meta: SnapshotMeta
  procurement: { orderCount: number; openOrderCount: number; orderedAmount: number; receivedAmount: number; statuses: StatusCount[] }
  sales: { orderCount: number; openOrderCount: number; orderedAmount: number; deliveredAmount: number; statuses: StatusCount[] }
  inventory: { materialCount: number; onHandQty: number; reservedQty: number; inventoryAmount: number; lowStockMaterialCount: number }
  finance: { canView: boolean; unavailableReason?: string | null; outstandingPayables: CurrencyAmount[]; paidAmounts: CurrencyAmount[] }
  receivable: Availability
  contracts: { contractCount: number; signedCount: number; signedAmounts: CurrencyAmount[] }
  budget: Availability
  projects: { projectCount: number; activeCount: number; overdueCount: number }
  risks: DashboardRisk[]
  recentEvents: DashboardEvent[]
}

export interface SupplyChainSnapshot {
  meta: SnapshotMeta
  rfq: { totalCount: number; publishedCount: number; overdueCount: number }
  quotations: { totalCount: number; submittedCount: number }
  purchaseOrders: { totalCount: number; pendingCount: number; overdueCount: number; orderedQty: number; receivedQty: number; orderedAmount: number }
  supplierResponses: Availability
  asn: Availability
  receipts: { receiptCount: number; arrivedQty: number; acceptedQty: number; rejectedQty: number }
  finance: { canView: boolean; unavailableReason?: string | null; outstandingPayables: CurrencyAmount[]; paidAmounts: CurrencyAmount[] }
  supplierRanking: { supplierId: string; supplierName: string; orderCount: number; orderedAmount: number; receivedQty: number }[]
  risks: DashboardRisk[]
}
