import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');

function read(relPath) {
  return fs.readFileSync(path.join(root, relPath), 'utf8');
}

function sliceClass(source, className, nextClassName) {
  const start = source.indexOf(`class ${className}`);
  const end = source.indexOf(`class ${nextClassName}`, start + 1);
  assert.ok(start >= 0 && end > start, `${className} 必须能在移动端 DTO 中截取`);
  return source.slice(start, end);
}

const dto = read('../Core/modules/ERP/Hui.Core.ERP.Application.Contracts/ErpMobileDtos.cs');
const receiptQuery = sliceClass(dto, 'ErpMobileGoodsReceiptQuery', 'ErpMobileWarehouseDto');
assert.match(receiptQuery, /WarehouseId/);
assert.match(receiptQuery, /Status/);
assert.doesNotMatch(receiptQuery, /Keyword|ReceiptNo|Barcode/);

const materialDto = sliceClass(dto, 'ErpMobileMaterialDto', 'ErpMobileInventoryDto');
assert.doesNotMatch(materialDto, /Barcode/);

const api = read('src/api/erp.ts');
const receiptApi = api.slice(api.indexOf('interface ErpGoodsReceiptQuery'), api.indexOf('interface ErpGoodsReceiptLine'));
assert.match(receiptApi, /warehouseId\?: string/);
assert.match(receiptApi, /status\?: string/);
assert.doesNotMatch(receiptApi, /keyword|receiptNo|barcode/i);
assert.match(api, /function getMaterialByCode/);
assert.match(api, /function listGoodsReceipts/);
assert.match(api, /function getGoodsReceipt/);
assert.doesNotMatch(api, /confirmGoodsReceipt|saveGoodsReceipt|postGoodsReceipt/);

const material = read('src/pages/erp/material.vue');
assert.match(material, /#ifdef MP-WEIXIN[\s\S]{0,400}uni\.scanCode\(/);
assert.match(material, /getMaterialByCode/);
assert.match(material, /未找到物料/);
assert.doesNotMatch(material, /\/barcode/);

const inventory = read('src/pages/erp/inventory.vue');
assert.match(inventory, /#ifdef MP-WEIXIN[\s\S]{0,400}uni\.scanCode\(/);
assert.match(inventory, /listInventory/);
assert.match(inventory, /\$\{item\.code\} \$\{item\.name\}/);
assert.match(inventory, /该仓库暂无库存/);

const receipts = read('src/pages/erp/goods-receipts.vue');
const detail = read('src/pages/erp/goods-receipt.vue');
const receiptCall = receipts.slice(
  receipts.indexOf('listGoodsReceipts('),
  receipts.indexOf('})', receipts.indexOf('listGoodsReceipts(')) + 2,
);
assert.match(receiptCall, /warehouseId:/);
assert.match(receiptCall, /status:/);
assert.match(receiptCall, /pageIndex/);
assert.match(receiptCall, /pageSize/);
assert.doesNotMatch(receiptCall, /keyword|receiptNo|barcode/i);
assert.doesNotMatch(receipts, /uni\.scanCode\(/);
assert.doesNotMatch(detail, /uni\.scanCode\(/);
assert.match(receipts, /\{\{ row\.receiptNo \}\}/);
assert.match(detail, /\{\{ detail\.receiptNo \}\}/);
assert.doesNotMatch(receipts, /\{\{[^}]*warehouseId/);
assert.doesNotMatch(detail, /\{\{[^}]*warehouseId/);
assert.doesNotMatch(`${receipts}\n${detail}`, /confirmGoodsReceipt|saveGoodsReceipt|postGoodsReceipt/);

console.log('[PASS] UniAppWork 物料/仓库库存扫码查询与收货只读合同通过');
