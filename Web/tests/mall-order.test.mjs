import { test } from 'node:test';
import assert from 'node:assert/strict';

/**
 * AT05: Web 端商城订单履约、支付与售后契约测试
 */

test('AT05: Mall order status and user action permissions', () => {
  const ORDER_STATUS = {
    pendingPayment: 0,
    pendingFinal: 1,
    pendingShipment: 2,
    shipped: 3,
    completed: 4,
    cancelled: 5,
    refunded: 6,
  };

  // Helper determining if user can cancel order
  const canUserCancel = (status) => status === ORDER_STATUS.pendingPayment || status === ORDER_STATUS.pendingFinal;
  assert.equal(canUserCancel(0), true, '待付款单允许取消');
  assert.equal(canUserCancel(1), true, '待付尾款单允许取消');
  assert.equal(canUserCancel(2), false, '待发货单不可直接取消');
  assert.equal(canUserCancel(3), false, '已发货单不可取消');
  assert.equal(canUserCancel(4), false, '已完成单不可取消');
  assert.equal(canUserCancel(5), false, '已取消单不可再次取消');

  // Helper determining if user can confirm completion / receipt
  const canUserComplete = (status) => status === ORDER_STATUS.shipped;
  assert.equal(canUserComplete(3), true, '已发货单允许确认收货/完成');
  assert.equal(canUserComplete(2), false, '未发货单禁止确认收货');
  assert.equal(canUserComplete(4), false, '已完成单不可重复确认');

  // Helper determining if user can initiate payment
  const canUserPay = (status) => status === ORDER_STATUS.pendingPayment || status === ORDER_STATUS.pendingFinal;
  assert.equal(canUserPay(0), true, '待付款单可支付');
  assert.equal(canUserPay(1), true, '待付尾款单可支付');
  assert.equal(canUserPay(2), false, '待发货单不可重复支付');
});

test('AT05: Mall order calculation and amount invariants', () => {
  const calcPayable = (order) => {
    const raw = (order.originalAmount || 0) - (order.memberDiscountAmount || 0);
    return Math.max(0, Math.round(raw * 100) / 100);
  };

  assert.equal(calcPayable({ originalAmount: 199.9, memberDiscountAmount: 20 }), 179.9);
  assert.equal(calcPayable({ originalAmount: 50, memberDiscountAmount: 60 }), 0, '应付金额不产生负数');
  assert.equal(calcPayable({ originalAmount: 100, memberDiscountAmount: 0 }), 100);

  // Refundable amount calculation
  const calcRefundable = (order) => {
    return Math.max(0, (order.paidAmount || 0) - (order.refundedAmount || 0));
  };
  assert.equal(calcRefundable({ paidAmount: 200, refundedAmount: 50 }), 150);
  assert.equal(calcRefundable({ paidAmount: 200, refundedAmount: 200 }), 0);
  assert.equal(calcRefundable({ paidAmount: 0, refundedAmount: 0 }), 0);
});

test('AT05: After-sale status machine and user cancellation guard', () => {
  const AFTER_SALE_STATUS = {
    pending: 0,
    approved: 1,
    refunded: 2,
    rejected: 3,
    canceled: 4,
  };

  // Only pending (0) after-sale request can be cancelled by user
  const canUserCancelAfterSale = (status) => status === AFTER_SALE_STATUS.pending;
  assert.equal(canUserCancelAfterSale(0), true, '待审核售后可由用户主动取消');
  assert.equal(canUserCancelAfterSale(1), false, '审核通过后不可取消');
  assert.equal(canUserCancelAfterSale(2), false, '已退款后不可取消');
  assert.equal(canUserCancelAfterSale(3), false, '已拒绝后不可取消');
  assert.equal(canUserCancelAfterSale(4), false, '已取消不可重复取消');
});

test('AT05: Address form input validation', () => {
  const validateAddress = (input) => {
    if (!input.receiverName || !input.receiverName.trim()) return '收货人姓名不能为空';
    if (!input.phone || !input.phone.trim()) return '手机号不能为空';
    const cleanPhone = input.phone.trim();
    if (!/^1\d{10}$/.test(cleanPhone)) return '手机号格式不正确';
    if (!input.province || !input.city) return '省市区不能为空';
    if (!input.detail || !input.detail.trim()) return '详细地址不能为空';
    return null;
  };

  assert.equal(validateAddress({ receiverName: '', phone: '13800000000', province: '广东省', city: '广州市', detail: '天河路' }), '收货人姓名不能为空');
  assert.equal(validateAddress({ receiverName: '李四', phone: '13800', province: '广东省', city: '广州市', detail: '天河路' }), '手机号格式不正确');
  assert.equal(validateAddress({ receiverName: '李四', phone: '13800000000', province: '', city: '', detail: '天河路' }), '省市区不能为空');
  assert.equal(validateAddress({ receiverName: '李四', phone: '13800000000', province: '广东省', city: '广州市', detail: '   ' }), '详细地址不能为空');
  assert.equal(validateAddress({ receiverName: '李四', phone: ' 13800000000 ', province: '广东省', city: '广州市', detail: '天河区科学大道1号' }), null);
});
