import { get } from '@/utils/request'

/**
 * ERP 单据关系图谱，对齐 Core ErpDocumentRelationDtos。
 * 由 Core 统一解析来源（upstream）与下游（downstream），客户端不复制单据状态机。
 */
export const ERP_DOCUMENT_TYPES = {
  PURCHASE_REQUEST: 'PURCHASE_REQUEST',
  INQUIRY: 'INQUIRY',
  SUPPLIER_QUOTATION: 'SUPPLIER_QUOTATION',
  PURCHASE_ORDER: 'PURCHASE_ORDER',
  GOODS_RECEIPT: 'GOODS_RECEIPT',
  STOCK_RECEIPT: 'STOCK_RECEIPT',
  SALES_ORDER: 'SALES_ORDER',
  DELIVERY: 'DELIVERY',
  STOCK_TRANSFER: 'STOCK_TRANSFER',
  PAYABLE: 'PAYABLE',
  PAYMENT_REQUEST: 'PAYMENT_REQUEST',
  PAYMENT: 'PAYMENT',
  CONTRACT: 'CONTRACT',
  INVENTORY_FLOW: 'INVENTORY_FLOW'
} as const

export type ErpDocumentType = typeof ERP_DOCUMENT_TYPES[keyof typeof ERP_DOCUMENT_TYPES]

/** 单据类型中文名，未登记类型原样透出 */
export const ERP_DOCUMENT_TYPE_TEXT: Record<string, string> = {
  PURCHASE_REQUEST: '请购单',
  INQUIRY: '询价单',
  SUPPLIER_QUOTATION: '供应商报价',
  PURCHASE_ORDER: '采购订单',
  GOODS_RECEIPT: '收货单',
  STOCK_RECEIPT: '入库单',
  SALES_ORDER: '销售订单',
  DELIVERY: '发货单',
  STOCK_TRANSFER: '仓间调拨',
  PAYABLE: '应付单',
  PAYMENT_REQUEST: '付款申请',
  PAYMENT: '付款单',
  CONTRACT: '合同',
  INVENTORY_FLOW: '库存流水'
}

/**
 * 已具备独立详情路由、可从关系图直接跳转的类型 → 路由前缀。
 * 其余类型只在面板内展示，不做无效跳转。
 */
export const ERP_DOCUMENT_DETAIL_ROUTE: Partial<Record<ErpDocumentType, string>> = {
  [ERP_DOCUMENT_TYPES.INQUIRY]: 'erp/purchase/inquiry',
  [ERP_DOCUMENT_TYPES.PURCHASE_ORDER]: 'erp/purchase/order',
  [ERP_DOCUMENT_TYPES.GOODS_RECEIPT]: 'erp/goods-receipts',
  [ERP_DOCUMENT_TYPES.STOCK_RECEIPT]: 'erp/stock-receipts',
  [ERP_DOCUMENT_TYPES.SALES_ORDER]: 'erp/sales-orders',
  [ERP_DOCUMENT_TYPES.DELIVERY]: 'erp/deliveries',
  [ERP_DOCUMENT_TYPES.STOCK_TRANSFER]: 'erp/stock-transfers',
  [ERP_DOCUMENT_TYPES.PAYMENT_REQUEST]: 'erp/payment-requests',
  [ERP_DOCUMENT_TYPES.PAYMENT]: 'erp/payments'
}

export interface ErpDocumentRelationQuery {
  /** upstream / downstream / both，缺省 both */
  direction?: 'upstream' | 'downstream' | 'both'
  /** 1-5，缺省 3 */
  depth?: number
  /** 20-1000，缺省 300 */
  maxNodes?: number
  includePlanned?: boolean
  includeVoided?: boolean
  includeLedger?: boolean
}

export interface ErpDocumentRelationNode {
  type: string
  id: string
  documentNo: string
  status: string
  title?: string | null
  documentDate?: string | null
  level: number
  directions: string[]
  route?: string | null
}

export interface ErpDocumentRelationEdge {
  sourceType: string
  sourceId: string
  sourceDocumentNo: string
  sourceNodeType?: string | null
  sourceNodeId?: string | null
  sourceLineNo?: number | null
  targetType: string
  targetId: string
  targetDocumentNo: string
  targetNodeType?: string | null
  targetNodeId?: string | null
  targetLineNo?: number | null
  linkType: string
  relatedQty?: number | null
  relatedAmount?: number | null
  currencyId?: string | null
  state: string
  origin: string
}

export interface ErpDocumentRelationGroup {
  direction: string
  type: string
  count: number
}

export interface ErpDocumentRelationGraph {
  root: ErpDocumentRelationNode
  nodes: ErpDocumentRelationNode[]
  edges: ErpDocumentRelationEdge[]
  groups: ErpDocumentRelationGroup[]
  truncated: boolean
  maxDepth: number
}

export function getDocumentRelationsApi(
  type: ErpDocumentType,
  id: string,
  query?: ErpDocumentRelationQuery
): Promise<ErpDocumentRelationGraph> {
  return get(`/admin/erp/documents/${type}/${id}/relations`, { ...query })
}