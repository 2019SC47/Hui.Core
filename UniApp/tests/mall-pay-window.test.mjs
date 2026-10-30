import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import ts from 'typescript';

function load(relativePath, stubs = {}) {
  const source = readFileSync(new URL(relativePath, import.meta.url), 'utf8');
  const code = ts.transpileModule(source, {
    compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 },
  }).outputText;
  const module = { exports: {} };
  const requireFn = (id) => {
    if (id in stubs) {
      return stubs[id];
    }
    throw new Error(`Unexpected import: ${id}`);
  };
  new Function('require', 'module', 'exports', code)(requireFn, module, module.exports);
  return module.exports;
}

const ORDER_STATUS = {
  pendingPayment: 0,
  pendingFinal: 1,
  pendingShipment: 2,
  shipped: 3,
  completed: 4,
  cancelled: 5,
  refunded: 6,
};

const {
  orderPayRemainingSeconds,
  resolveOrderPayWindow,
  orderPayClosedTip,
  orderPayActionText,
} = load('../src/utils/mall-pay.ts', { '@/api/mall': { ORDER_STATUS } });

const NOW = Date.parse('2026-10-21T10:00:00.000Z');
const order = (patch) => ({
  orderStatus: ORDER_STATUS.pendingPayment,
  expireAt: null,
  finalPayStartAt: null,
  finalPayEndAt: null,
  ...patch,
});

test('remaining seconds only applies to payable stages and valid deadlines', () => {
  assert.equal(orderPayRemainingSeconds(order({ expireAt: '2026-10-21T10:00:30.000Z' }), NOW), 30);
  assert.equal(orderPayRemainingSeconds(order({ expireAt: '2026-10-21T09:59:00.000Z' }), NOW), -60);
  assert.equal(orderPayRemainingSeconds(order({ orderStatus: ORDER_STATUS.pendingShipment }), NOW), null);
  assert.equal(orderPayRemainingSeconds(order({ expireAt: null }), NOW), null);
  assert.equal(orderPayRemainingSeconds(order({ expireAt: 'not-a-date' }), NOW), null);
});

test('pending final falls back to the order-level final window when expireAt is missing', () => {
  const finalOrder = (patch) =>
    order({ orderStatus: ORDER_STATUS.pendingFinal, expireAt: null, finalPayEndAt: '2026-10-21T11:00:00.000Z', ...patch });

  assert.equal(orderPayRemainingSeconds(finalOrder({}), NOW), 3600);
  assert.equal(
    orderPayRemainingSeconds(finalOrder({ expireAt: '2026-10-21T10:10:00.000Z' }), NOW),
    600,
    'expireAt 存在时优先使用它'
  );
});

test('pay window closes at the deadline and ignores invalid timestamps', () => {
  assert.deepEqual(resolveOrderPayWindow(order({ expireAt: '2026-10-21T10:00:01.000Z' }), NOW), {
    closed: false,
    notStarted: false,
  });
  assert.deepEqual(resolveOrderPayWindow(order({ expireAt: '2026-10-21T10:00:00.000Z' }), NOW), {
    closed: true,
    notStarted: false,
  });
  assert.deepEqual(resolveOrderPayWindow(order({ expireAt: '2026-10-21T09:00:00.000Z' }), NOW), {
    closed: true,
    notStarted: false,
  });
  assert.deepEqual(resolveOrderPayWindow(order({ expireAt: 'bad-date' }), NOW), {
    closed: false,
    notStarted: false,
  });
  assert.deepEqual(resolveOrderPayWindow(order({ orderStatus: ORDER_STATUS.completed, expireAt: '2026-10-21T09:00:00.000Z' }), NOW), {
    closed: false,
    notStarted: false,
  });
});

test('pending final reports not started before the window and closed after it', () => {
  const finalOrder = (patch) =>
    order({
      orderStatus: ORDER_STATUS.pendingFinal,
      expireAt: '2026-10-21T11:00:00.000Z',
      finalPayStartAt: '2026-10-21T10:30:00.000Z',
      finalPayEndAt: '2026-10-21T11:00:00.000Z',
      ...patch,
    });

  assert.deepEqual(resolveOrderPayWindow(finalOrder({}), NOW), { closed: false, notStarted: true });
  assert.deepEqual(resolveOrderPayWindow(finalOrder({}), Date.parse('2026-10-21T10:30:00.000Z')), {
    closed: false,
    notStarted: false,
  });
  assert.deepEqual(resolveOrderPayWindow(finalOrder({}), Date.parse('2026-10-21T11:00:00.000Z')), {
    closed: true,
    notStarted: false,
  });
  assert.deepEqual(resolveOrderPayWindow(finalOrder({ finalPayStartAt: 'bad-date' }), NOW), {
    closed: false,
    notStarted: false,
  });
});

test('closed tips and action text differ for first payment and final payment', () => {
  assert.equal(orderPayClosedTip(ORDER_STATUS.pendingPayment), '支付已超时，等待系统关闭');
  assert.equal(orderPayClosedTip(ORDER_STATUS.pendingFinal), '尾款支付已截止，等待系统关闭');
  assert.equal(orderPayClosedTip(ORDER_STATUS.completed), '');

  assert.equal(orderPayActionText(ORDER_STATUS.pendingPayment, { closed: false, notStarted: false }), '支付');
  assert.equal(orderPayActionText(ORDER_STATUS.pendingPayment, { closed: true, notStarted: false }), '支付已截止');
  assert.equal(orderPayActionText(ORDER_STATUS.pendingFinal, { closed: false, notStarted: true }), '尾款未开放');
  assert.equal(orderPayActionText(ORDER_STATUS.pendingFinal, { closed: true, notStarted: false }), '尾款已截止');
  assert.equal(orderPayActionText(ORDER_STATUS.pendingFinal, { closed: false, notStarted: false }), '支付尾款');
  assert.equal(orderPayActionText(ORDER_STATUS.completed, { closed: false, notStarted: false }), '');
});

test('order detail blocks pay through the shared window and locks before async UI', () => {
  const source = readFileSync(new URL('../src/pages/mall/order.vue', import.meta.url), 'utf8');
  assert.match(source, /from '@\/utils\/mall-pay'/);
  assert.match(source, /:class="\{ 'is-off': payBlocked \}"/);
  assert.doesNotMatch(source, /finalWindowBlocked/);

  const payBody = source.slice(source.indexOf('async function pay'), source.indexOf('type PayMethod'));
  assert.ok(payBody.indexOf('busy.value = true') < payBody.indexOf('choosePayMethod()'), '支付锁必须在选择支付方式之前');
  assert.match(payBody, /orderPayClosedTip\(data\.orderStatus\)/);

  const cancelBody = source.slice(source.indexOf('async function cancel'), source.indexOf('async function complete'));
  assert.ok(cancelBody.indexOf('busy.value = true') < cancelBody.indexOf('showConfirm'), '取消锁必须在确认框之前');
});

test('orders list and after-sale page reuse the same deadline helpers', () => {
  const listSource = readFileSync(new URL('../src/pages/mall/orders.vue', import.meta.url), 'utf8');
  assert.match(listSource, /from '@\/utils\/mall-pay'/);
  assert.match(listSource, /orderPayRemainingSeconds\(order, nowTick\.value\)/);
  assert.doesNotMatch(listSource, /Date\.parse\(order\.expireAt\)/);

  const afterSaleSource = readFileSync(new URL('../src/pages/mall/after-sale.vue', import.meta.url), 'utf8');
  const cancelBody = afterSaleSource.slice(afterSaleSource.indexOf('async function cancel'));
  assert.ok(cancelBody.indexOf('busy.value = true') < cancelBody.indexOf('showConfirm'), '售后取消锁必须在确认框之前');
  assert.match(cancelBody, /if \(!confirmed\) \{\s*return;\s*\}/);
});
