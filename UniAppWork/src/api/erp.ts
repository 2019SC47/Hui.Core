import { API_PATHS } from '@/config';
import { get } from '@/utils/request';
import type { PageResult } from '@/api/types';

/** 员工侧 ERP 查询（CoreAgent UW3 首批契约）：仅查询，收货确认/调拨等动作待 Core 补齐后接入。 */

export interface ErpWarehouse {
  id: string;
  code: string;
  name: string;
  address?: string | null;
}

export interface ErpInventoryQuery {
  warehouseId: string;
  keyword?: string;
  pageIndex: number;
  pageSize: number;
}

export interface ErpInventoryItem {
  warehouseId: string;
  warehouseCode: string;
  warehouseName: string;
  materialId: string;
  materialCode: string;
  materialName: string;
  specification?: string | null;
  uomCode: string;
  uomName: string;
  onHandQty: number;
  reservedQty: number;
  availableQty: number;
  inventoryAmount: number;
  updatedAt: string;
}

export interface ErpMaterial {
  id: string;
  code: string;
  name: string;
  specification?: string | null;
  model?: string | null;
  uomCode: string;
  uomName: string;
  stockManaged: boolean;
}

export interface ErpGoodsReceiptQuery {
  warehouseId?: string;
  status?: string;
  pageIndex: number;
  pageSize: number;
}

export interface ErpGoodsReceiptLine {
  id: string;
  lineNo: number;
  orderItemId: string;
  materialId: string;
  materialCode: string;
  materialName: string;
  specification?: string | null;
  arrivedQty: number;
  acceptedQty: number;
  rejectedQty: number;
  stockedQty: number;
}

export interface ErpGoodsReceipt {
  id: string;
  receiptNo: string;
  purchaseOrderId: string;
  orderNo: string;
  warehouseId: string;
  warehouseCode: string;
  warehouseName: string;
  receiptDate: string;
  status: string;
  revision: number;
  createdAt: string;
  items: ErpGoodsReceiptLine[];
}

export function listWarehouses(): Promise<ErpWarehouse[]> {
  return get<ErpWarehouse[]>(API_PATHS.erp.warehouses);
}

export function listInventory(query: ErpInventoryQuery): Promise<PageResult<ErpInventoryItem>> {
  return get<PageResult<ErpInventoryItem>>(API_PATHS.erp.inventory, { ...query });
}

/** 未命中返回空对象时由调用方判空提示，不弹错误。 */
export function getMaterialByCode(code: string): Promise<ErpMaterial | null> {
  return get<ErpMaterial | null>(API_PATHS.erp.materialByCode, { code });
}

export function listGoodsReceipts(query: ErpGoodsReceiptQuery): Promise<PageResult<ErpGoodsReceipt>> {
  return get<PageResult<ErpGoodsReceipt>>(API_PATHS.erp.goodsReceipts, { ...query });
}

export function getGoodsReceipt(id: string): Promise<ErpGoodsReceipt> {
  return get<ErpGoodsReceipt>(API_PATHS.erp.goodsReceipt(id));
}
