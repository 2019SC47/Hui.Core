import fs from 'node:fs';
import path from 'node:path';
import assert from 'node:assert/strict';
import { fileURLToPath } from 'node:url';
import ts from 'typescript';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const h5Root = path.resolve(__dirname, '..');

globalThis.formatMoney = function (value) {
  return (Number.isFinite(value) ? value : 0).toFixed(2);
};

globalThis.formatDiscount = function (rate) {
  if (!Number.isFinite(rate) || rate >= 1) {
    return '';
  }
  const tenths = Math.round(rate * 100) / 10;
  return `${Number.isInteger(tenths) ? tenths.toFixed(0) : tenths.toFixed(1)} 折`;
};

globalThis.skuSpecText = function (sku) {
  return sku?.skuName || '';
};

function loadTsModule(relativePath) {
  const filePath = path.join(h5Root, relativePath);
  let source = fs.readFileSync(filePath, 'utf8');
  // Strip import statements referencing other project aliases or modules
  source = source.replace(/import\s+[^;]+from\s+['"][^'"]+['"];?/g, '');
  source = source.replace(/export\s+type\s+[^;]+;/g, '');

  const transpiled = ts.transpileModule(source, {
    compilerOptions: {
      module: ts.ModuleKind.CommonJS,
      target: ts.ScriptTarget.ES2022,
    },
  }).outputText;

  const loaded = { exports: {} };
  const fn = new Function('exports', 'module', transpiled);
  fn(loaded.exports, loaded);
  return loaded.exports;
}


console.log('>>> [H5] 运行 AT04 聊天断线补拉同步与 AT05 商城试算售后契约测试...');

// --- 1. Chat 断线补拉与游标推进测试 (AT04) ---
const chatSyncModule = loadTsModule('src/utils/chatSync.ts');
const {
  SYNC_LIMIT,
  SYNC_MAX_ROUNDS,
  maxChangeSequence,
  hasSequenceGap,
  advanceCursor,
  mergeMessages,
  shouldContinueSync,
} = chatSyncModule;

assert.equal(SYNC_LIMIT, 100, 'Core Limit 上限必须为 100');
assert.equal(SYNC_MAX_ROUNDS, 10, '单次补拉防高频死拉最大 10 轮');

// maxChangeSequence: 撤回会把旧那条的 changeSequence 改写，末条不一定最大
const rows = [
  { id: '1', sequence: 10, changeSequence: 100 },
  { id: '2', sequence: 20, changeSequence: 300 }, // 比如撤回了第2条，其changeSequence为300
  { id: '3', sequence: 30, changeSequence: 150 }, // 末条是150
];
assert.equal(maxChangeSequence(rows), 300, '游标必须遍历全量记录取最大 changeSequence');

// hasSequenceGap: 游标为空时不报跳号；大于游标+1才判定跳号
assert.equal(hasSequenceGap(0, { changeSequence: 10 }), false);
assert.equal(hasSequenceGap(10, { changeSequence: 11 }), false);
assert.equal(hasSequenceGap(10, { changeSequence: 12 }), true, '跳过号必须触发空洞补拉');

// advanceCursor: 游标只进不退
assert.equal(advanceCursor(100, { nextChangeSequence: 80, nextSequence: 90 }), 100);
assert.equal(advanceCursor(100, { nextChangeSequence: 120, nextSequence: 110 }), 120);

// mergeMessages: 同 ID 就地更新状态/正文，新消息入列，最终必须按 sequence 升序排列
const currentMessages = [
  { id: 'm1', sequence: 1, content: '你好' },
  { id: 'm2', sequence: 3, content: '在吗' },
];
const syncedBatch = [
  { id: 'm1', sequence: 1, content: '[消息已撤回]' },
  { id: 'm3', sequence: 2, content: '稍等' },
];
const merged = mergeMessages(currentMessages, syncedBatch);
assert.equal(merged.length, 3);
assert.deepEqual(merged.map((m) => m.id), ['m1', 'm3', 'm2'], '合并后必须按 sequence 升序排序');
assert.equal(merged[0].content, '[消息已撤回]', '同 ID 撤回状态必须就地更新覆盖');

// shouldContinueSync: 游标推进且 hasMore 为 true 才继续翻页
assert.equal(shouldContinueSync(10, 20, { hasMore: true }), true);
assert.equal(shouldContinueSync(20, 20, { hasMore: true }), false, '游标未推进防死循环');
assert.equal(shouldContinueSync(10, 20, { hasMore: false }), false);
console.log('[PASS] AT04 聊天断线补拉、游标单调递增与防死循环断言全部通过');

// --- 2. 商城试算与确认订单模型测试 (AT05) ---
const mallCheckoutModule = loadTsModule('src/utils/mallCheckout.ts');
const {
  PREVIEW_DEBOUNCE_MS,
  buildPreviewItems,
  previewSignature,
  previewAmountRows,
  previewPayableLabel,
  previewSubmittable,
} = mallCheckoutModule;

assert.equal(PREVIEW_DEBOUNCE_MS, 300, '试算防抖防打爆');

// 空集合保护
assert.equal(buildPreviewItems([]), null, '空商品集合必须返回 null 阻断无效请求');
assert.deepEqual(
  buildPreviewItems([{ skuId: 'sku-1', quantity: 2 }]),
  [{ skuId: 'sku-1', quantity: 2 }]
);

// 指纹计算
assert.equal(previewSignature([{ skuId: 's1', quantity: 1 }, { skuId: 's2', quantity: 3 }]), 's1:1|s2:3');

// 试算金额区与应付标签
const regularPreview = {
  saleType: 0,
  originalAmount: 200,
  memberDiscountAmount: 20,
  memberDiscountRate: 9,
  totalAmount: 180,
  payableAmount: 180,
  items: [],
};
const regularRows = previewAmountRows(regularPreview);
assert.equal(regularRows.length, 3);
assert.equal(regularRows[0].label, '商品原价合计');
assert.equal(regularRows[1].tone, 'cut');
assert.equal(regularRows[2].label, '应付金额');
assert.equal(previewPayableLabel(regularPreview), '应付');

const presalePreview = {
  saleType: 1,
  originalAmount: 500,
  memberDiscountAmount: 0,
  memberDiscountRate: 10,
  totalAmount: 500,
  payableAmount: 100, // 定金
  items: [],
};
const presaleRows = previewAmountRows(presalePreview);
assert.equal(presaleRows.some((r) => r.label === '应付定金'), true);
assert.equal(previewPayableLabel(presalePreview), '定金');

// 提交门禁
assert.equal(previewSubmittable(null, false, false), false, '无快照不可提交');
assert.equal(previewSubmittable(regularPreview, true, false), false, '试算加载中不可提交');
assert.equal(previewSubmittable(regularPreview, false, true), false, '试算失败态不可提交');
assert.equal(previewSubmittable(regularPreview, false, false), true, '仅正常就绪快照可提交');
console.log('[PASS] AT05 商城试算入参、定金现货拆分与防并发提交门禁断言全部通过');

// --- 3. 商城售后与全额退款口径测试 (AT05) ---
const mallAfterSaleModule = loadTsModule('src/utils/mallAfterSale.ts');
const {
  AFTER_SALE_REASON_MAX,
  afterSaleStatusText,
  afterSaleTypeText,
  deriveAfterSaleType,
  refundableAmount,
  canApplyAfterSale,
} = mallAfterSaleModule;

assert.equal(AFTER_SALE_REASON_MAX, 500, '售后原因上限 500 字符');
assert.equal(afterSaleStatusText(0), '待处理');
assert.equal(afterSaleStatusText(3), '已退款');
assert.equal(afterSaleStatusText(99), '未知状态');

assert.equal(afterSaleTypeText(0), '仅退款');
assert.equal(afterSaleTypeText(1), '退货退款');

// deriveAfterSaleType: 已发货(3) / 已完成(4) 走退货退款(1)，其余走仅退款(0)
assert.equal(deriveAfterSaleType(2), 0);
assert.equal(deriveAfterSaleType(3), 1);
assert.equal(deriveAfterSaleType(4), 1);

// refundableAmount: paid - refunded, >= 0
assert.equal(refundableAmount({ orderStatus: 2, paidAmount: 150, refundedAmount: 50 }), 100);
assert.equal(refundableAmount({ orderStatus: 2, paidAmount: 100, refundedAmount: 100 }), 0);
assert.equal(refundableAmount({ orderStatus: 2, paidAmount: null }), 0);

// canApplyAfterSale: 状态为 1/2/3/4 且还有剩余可退金额
assert.equal(canApplyAfterSale({ orderStatus: 0, paidAmount: 100 }), false, '待付款单禁止申请售后');
assert.equal(canApplyAfterSale({ orderStatus: 5, paidAmount: 100 }), false, '已取消单禁止申请售后');
assert.equal(canApplyAfterSale({ orderStatus: 2, paidAmount: 100, refundedAmount: 100 }), false, '已退完禁止重复申请售后');
assert.equal(canApplyAfterSale({ orderStatus: 2, paidAmount: 100, refundedAmount: 0 }), true, '待发货有实付允许申请');
assert.equal(canApplyAfterSale({ orderStatus: 3, paidAmount: 200, refundedAmount: 50 }), true, '已发货有差额允许申请');
console.log('[PASS] AT05 售后仅退款/退货退款推导、金额差额计算与重复退款拦截断言全部通过');

console.log('>>> [H5] AT04/AT05 专项断言 100% 全部通过！');
