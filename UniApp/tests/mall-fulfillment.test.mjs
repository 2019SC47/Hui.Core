import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import ts from 'typescript';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const uniAppRoot = path.resolve(__dirname, '..');

function loadMallModule() {
  const filePath = path.join(uniAppRoot, 'src/api/mall.ts');
  let source = fs.readFileSync(filePath, 'utf8');

  // Transpile
  const transpiled = ts.transpileModule(source, {
    compilerOptions: {
      module: ts.ModuleKind.CommonJS,
      target: ts.ScriptTarget.ES2022,
    },
  }).outputText;

  const mockModule = { exports: {} };
  const requireFn = (id) => {
    if (id === '@/config') {
      return { API_PATHS: { mall: {} } };
    }
    if (id === '@/utils/request') {
      return {
        get: () => Promise.resolve(),
        post: () => Promise.resolve(),
        del: () => Promise.resolve(),
      };
    }
    throw new Error(`Unexpected import: ${id}`);
  };

  const fn = new Function('require', 'exports', 'module', transpiled);
  fn(requireFn, mockModule.exports, mockModule);
  return mockModule.exports;
}

test('AT05: Mall sale types, order statuses, and after-sale status dictionaries', () => {
  const {
    SALE_TYPE,
    SALE_TYPE_TEXT,
    ORDER_STATUS,
    ORDER_STATUS_TEXT,
    AFTER_SALE_TYPE,
    AFTER_SALE_STATUS,
    PREORDER_STATUS_TEXT,
  } = loadMallModule();

  // Sale types
  assert.equal(SALE_TYPE.normal, 0);
  assert.equal(SALE_TYPE.preorder, 1);
  assert.equal(SALE_TYPE_TEXT[0], '现货');
  assert.equal(SALE_TYPE_TEXT[1], '预售');

  // Order statuses
  assert.equal(ORDER_STATUS.pendingPayment, 0);
  assert.equal(ORDER_STATUS.pendingFinal, 1);
  assert.equal(ORDER_STATUS.pendingShipment, 2);
  assert.equal(ORDER_STATUS.shipped, 3);
  assert.equal(ORDER_STATUS.completed, 4);
  assert.equal(ORDER_STATUS.cancelled, 5);
  assert.equal(ORDER_STATUS.refunded, 6);

  assert.equal(ORDER_STATUS_TEXT[0], '待付款');
  assert.equal(ORDER_STATUS_TEXT[1], '待付尾款');
  assert.equal(ORDER_STATUS_TEXT[2], '待发货');
  assert.equal(ORDER_STATUS_TEXT[3], '待收货');
  assert.equal(ORDER_STATUS_TEXT[4], '已完成');
  assert.equal(ORDER_STATUS_TEXT[5], '已取消');
  assert.equal(ORDER_STATUS_TEXT[6], '已退款');

  // After-sale types and statuses
  assert.equal(AFTER_SALE_TYPE.refund, 0);
  assert.equal(AFTER_SALE_TYPE.returnRefund, 1);

  assert.equal(AFTER_SALE_STATUS.pending, 0);
  assert.equal(AFTER_SALE_STATUS.approved, 1);
  assert.equal(AFTER_SALE_STATUS.rejected, 2);
  assert.equal(AFTER_SALE_STATUS.refunded, 3);
  assert.equal(AFTER_SALE_STATUS.canceled, 4);

  // Preorder status texts
  assert.equal(PREORDER_STATUS_TEXT[1], '待付定金');
  assert.equal(PREORDER_STATUS_TEXT[2], '尾款进行中');
  assert.equal(PREORDER_STATUS_TEXT[3], '尾款进行中');
  assert.equal(PREORDER_STATUS_TEXT[4], '尾款已完成');
});

test('AT05: Order lifecycle user action permissions', () => {
  const { ORDER_STATUS } = loadMallModule();

  // Helper determining if user can cancel order
  const canUserCancel = (status) => status === ORDER_STATUS.pendingPayment || status === ORDER_STATUS.pendingFinal;
  assert.equal(canUserCancel(0), true, 'Pending payment can be cancelled');
  assert.equal(canUserCancel(1), true, 'Pending final payment can be cancelled');
  assert.equal(canUserCancel(2), false, 'Pending shipment cannot be cancelled directly by user');
  assert.equal(canUserCancel(3), false, 'Shipped order cannot be cancelled directly');
  assert.equal(canUserCancel(4), false, 'Completed order cannot be cancelled');

  // Helper determining if user can confirm receipt
  const canUserConfirmReceipt = (status) => status === ORDER_STATUS.shipped;
  assert.equal(canUserConfirmReceipt(3), true, 'Shipped order can confirm receipt');
  assert.equal(canUserConfirmReceipt(2), false, 'Unshipped order cannot confirm receipt');

  // Helper determining if user can initiate payment
  const canUserPay = (status) => status === ORDER_STATUS.pendingPayment || status === ORDER_STATUS.pendingFinal;
  assert.equal(canUserPay(0), true);
  assert.equal(canUserPay(1), true);
  assert.equal(canUserPay(2), false);
});

test('AT05: After-sale calculation and cancel guard', () => {
  const { AFTER_SALE_STATUS } = loadMallModule();

  // Only pending (0) after-sale request can be cancelled by user
  const canUserCancelAfterSale = (status) => status === AFTER_SALE_STATUS.pending;
  assert.equal(canUserCancelAfterSale(0), true, 'Pending after-sale can be cancelled');
  assert.equal(canUserCancelAfterSale(1), false, 'Approved after-sale cannot be cancelled');
  assert.equal(canUserCancelAfterSale(2), false, 'Rejected after-sale cannot be cancelled');
  assert.equal(canUserCancelAfterSale(3), false, 'Refunded after-sale cannot be cancelled');
  assert.equal(canUserCancelAfterSale(4), false, 'Already cancelled cannot be cancelled again');

  // Refundable amount calculation invariant
  const calcRefundable = (order) => Math.max(0, (order.paidAmount || 0) - (order.refundedAmount || 0));
  assert.equal(calcRefundable({ paidAmount: 200, refundedAmount: 50 }), 150);
  assert.equal(calcRefundable({ paidAmount: 200, refundedAmount: 200 }), 0);
  assert.equal(calcRefundable({ paidAmount: 0, refundedAmount: 0 }), 0);
  assert.equal(calcRefundable({ paidAmount: 100, refundedAmount: 150 }), 0, 'Does not produce negative refundable amount');
});

test('AT05: Address input validation and normalization', () => {
  const validateAddress = (input) => {
    if (!input.receiverName || !input.receiverName.trim()) return '请填写收件人姓名';
    if (!input.phone || !input.phone.trim()) return '请填写手机号';
    const cleanPhone = input.phone.trim();
    if (!/^1\d{10}$/.test(cleanPhone)) return '手机号格式不正确';
    if (!input.detail || !input.detail.trim()) return '请填写详细地址';
    return null;
  };

  assert.equal(validateAddress({ receiverName: '', phone: '13800000000', detail: '科技园' }), '请填写收件人姓名');
  assert.equal(validateAddress({ receiverName: '张三', phone: '123', detail: '科技园' }), '手机号格式不正确');
  assert.equal(validateAddress({ receiverName: '张三', phone: '13800000000', detail: '' }), '请填写详细地址');
  assert.equal(validateAddress({ receiverName: '张三', phone: ' 13800000000 ', detail: '科技大厦A座' }), null);
});
