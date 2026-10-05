import { get, post } from '@/utils/request'
import type { PagedResult } from '@/types/api'
import type { MasterOption } from '@/api/procurement'

/** 库存单据 / 库存余额 / 库存流水 通用查询，仓储与物料为可选筛选 */
export interface ErpStockQuery {
  pageIndex: number
  pageSize: number
  warehouseId?: string
  materialId?: string
  status?: string
}

/** 收货单 / 入库单 列表行与单据头（ErpStockDocumentDto） */
export interface ErpStockDocumentRow {
  id: string
  documentNo: string
  /** 收货单为采购订单 Id，入库单为收货单 Id */
  sourceId: string
  warehouseId: string
  warehouseCode: string
  warehouseName: string
  status: string
  revision: number
  createdAt: string
  items?: ErpStockLine[]
}

/** 库存单据明细行（ErpStockLineDto）；收货行与入库行字段按单据类型各取一半 */
export interface ErpStockLine {
  id: string
  lineNo: number
  sourceItemId: string
  materialId: string
  materialCode: string
  materialName: string
  arrivedQty: number
  acceptedQty: number
  rejectedQty: number
  stockedQty: number
  quantity: number
  unitCost: number
  amount: number
}

/** 库存余额（ErpInventoryDto）；Core 无代理主键，行唯一键为仓储 + 物料 */
export interface ErpInventoryRow {
  warehouseId: string
  warehouseCode: string
  warehouseName: string
  materialId: string
  materialCode: string
  materialName: string
  onHandQty: number
  reservedQty: number
  availableQty: number
  inventoryAmount: number
  revision: number
}

/** 库存流水（ErpInventoryFlowDto）；FlowType 取值 PURCHASE_IN / SALE_OUT / TRANSFER_OUT / TRANSFER_IN */
export interface ErpInventoryFlowRow {
  id: string
  warehouseId: string
  warehouseCode: string
  warehouseName: string
  materialId: string
  materialCode: string
  materialName: string
  flowType: string
  sourceId: string
  sourceItemId: string
  quantity: number
  amount: number
  qtyAfter: number
  amountAfter: number
  postedAt: string
}

/** 幂等命令入参（PostErpStockDocumentInput），确认收货与入库过账共用 */
export interface PostErpStockDocumentInput {
  commandId: string
  expectedRevision: number
}

// ---------------- 收货单 ----------------

export interface ErpGoodsReceiptLineInput {
  orderItemId: string
  arrivedQty: number
  acceptedQty: number
  rejectedQty: number
}

export interface CreateErpGoodsReceiptInput {
  purchaseOrderId: string
  warehouseId: string
  receiptDate: string
  items: ErpGoodsReceiptLineInput[]
}

export function getGoodsReceiptsApi(query: ErpStockQuery): Promise<PagedResult<ErpStockDocumentRow>> {
  return get('/admin/erp/goods-receipts', query as unknown as Record<string, unknown>)
}

export function getGoodsReceiptApi(id: string): Promise<ErpStockDocumentRow> {
  return get(`/admin/erp/goods-receipts/${id}`)
}

export function createGoodsReceiptApi(input: CreateErpGoodsReceiptInput): Promise<string> {
  return post('/admin/erp/goods-receipts/save', input)
}

export function confirmGoodsReceiptApi(id: string, input: PostErpStockDocumentInput): Promise<void> {
  return post(`/admin/erp/goods-receipts/${id}/confirm`, input)
}

// ---------------- 入库单 ----------------

export interface ErpStockReceiptLineInput {
  sourceItemId: string
  quantity: number
}

export interface CreateErpStockReceiptInput {
  goodsReceiptId: string
  items: ErpStockReceiptLineInput[]
}

export function getStockReceiptsApi(query: ErpStockQuery): Promise<PagedResult<ErpStockDocumentRow>> {
  return get('/admin/erp/stock-receipts', query as unknown as Record<string, unknown>)
}

export function getStockReceiptApi(id: string): Promise<ErpStockDocumentRow> {
  return get(`/admin/erp/stock-receipts/${id}`)
}

export function createStockReceiptApi(input: CreateErpStockReceiptInput): Promise<string> {
  return post('/admin/erp/stock-receipts/save', input)
}

export function postStockReceiptApi(id: string, input: PostErpStockDocumentInput): Promise<void> {
  return post(`/admin/erp/stock-receipts/${id}/post`, input)
}

// ---------------- 库存余额 / 流水 ----------------

export function getInventoryApi(query: ErpStockQuery): Promise<PagedResult<ErpInventoryRow>> {
  return get('/admin/erp/inventory', query as unknown as Record<string, unknown>)
}

export function getInventoryFlowsApi(query: ErpStockQuery): Promise<PagedResult<ErpInventoryFlowRow>> {
  return get('/admin/erp/inventory/flows', query as unknown as Record<string, unknown>)
}

// ---------------- 仓间调拨 ----------------

export interface ErpStockTransferQuery {
  pageIndex: number
  pageSize: number
  fromWarehouseId?: string
  toWarehouseId?: string
  status?: string
}

export interface ErpStockTransferLineInput {
  materialId: string
  quantity: number
}

export interface CreateErpStockTransferInput {
  fromWarehouseId: string
  toWarehouseId: string
  remark?: string | null
  items: ErpStockTransferLineInput[]
}

export interface ErpStockTransferLine {
  id: string
  lineNo: number
  materialId: string
  materialCode: string
  materialName: string
  quantity: number
}

export interface ErpStockTransferRow {
  id: string
  transferNo: string
  fromWarehouseId: string
  fromWarehouseCode: string
  fromWarehouseName: string
  toWarehouseId: string
  toWarehouseCode: string
  toWarehouseName: string
  status: string
  revision: number
  remark?: string | null
  createdAt: string
  postedAt?: string | null
  items?: ErpStockTransferLine[]
}

export function getStockTransfersApi(query: ErpStockTransferQuery): Promise<PagedResult<ErpStockTransferRow>> {
  return get('/admin/erp/stock-transfers', query as unknown as Record<string, unknown>)
}

export function getStockTransferApi(id: string): Promise<ErpStockTransferRow> {
  return get(`/admin/erp/stock-transfers/${id}`)
}

export function createStockTransferApi(input: CreateErpStockTransferInput): Promise<string> {
  return post('/admin/erp/stock-transfers/save', input)
}

export function postStockTransferApi(id: string, input: PostErpStockDocumentInput): Promise<void> {
  return post(`/admin/erp/stock-transfers/${id}/post`, input)
}

export function cancelStockTransferApi(id: string, expectedRevision: number): Promise<void> {
  return post(`/admin/erp/stock-transfers/${id}/cancel`, { expectedRevision })
}

// ---------------- 仓储候选 ----------------

/** 库存类页面共用的启用仓储远程候选。 */
export function getWarehouseOptionsApi(query: { pageIndex: number; pageSize: number; id?: string; keyword?: string }): Promise<PagedResult<MasterOption>> {
  return get('/admin/erp/warehouses/options', query as unknown as Record<string, unknown>)
}
