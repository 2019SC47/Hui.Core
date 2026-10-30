import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import ts from 'typescript';

function loadMallPay() {
  const source = readFileSync(new URL('../src/utils/mallPay.ts', import.meta.url), 'utf-8');
  const code = ts.transpileModule(source, {
    compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 },
  }).outputText;
  const module = { exports: {} };
  new Function('require', 'module', 'exports', code)(() => ({}), module, module.exports);
  return module.exports;
}

const { orderPayDeadline, isPayClosed, payClosedTip, payActionText } = loadMallPay();

const at = (iso) => new Date(iso).getTime();

test('PAY21-01 只有待付款与待付尾款有支付截止时间', () => {
  const expireAt = '2026-10-21T12:00:00Z';
  assert.equal(orderPayDeadline({ orderStatus: 0, expireAt }), expireAt);
  assert.equal(orderPayDeadline({ orderStatus: 1, expireAt }), expireAt);
  assert.equal(orderPayDeadline({ orderStatus: 2, expireAt }), null, '待发货不应再用支付截止时间');
  assert.equal(orderPayDeadline({ orderStatus: 5, expireAt }), null);
});

test('PAY21-02 截止判定随传入的 now 变化，非法时间不把订单卡死', () => {
  const order = { orderStatus: 0, expireAt: '2026-10-21T12:00:00Z' };
  const deadline = at('2026-10-21T12:00:00Z');

  assert.equal(isPayClosed(order, deadline - 1000), false);
  assert.equal(isPayClosed(order, deadline), true, '到点即视为截止');
  assert.equal(isPayClosed(order, deadline + 60_000), true);

  assert.equal(isPayClosed({ orderStatus: 0, expireAt: null }, deadline), false);
  assert.equal(isPayClosed({ orderStatus: 1, expireAt: 'not-a-date' }, deadline), false, '时间串非法时按未截止处理');
});

test('PAY21-03 截止文案区分待付款与尾款，且不谎称已关闭', () => {
  assert.equal(payClosedTip(0), '支付已超时，等待系统关闭');
  assert.equal(payClosedTip(1), '尾款支付已截止，等待系统关闭');
  assert.equal(payClosedTip(2), '');

  for (const status of [0, 1]) {
    assert.match(payClosedTip(status), /等待系统关闭/, '文案不能承诺前端已关单');
  }
});

test('PAY21-04 按钮文案在截止后必须显式说明，不能继续显示去支付', () => {
  assert.equal(payActionText(0, false), '余额支付');
  assert.equal(payActionText(0, true), '支付已截止');
  assert.equal(payActionText(1, false), '支付尾款');
  assert.equal(payActionText(1, true), '尾款已截止');
});

test('PAY21-05 订单页把窗口接入按钮与计时器，并区分取消与请求失败', () => {
  const view = readFileSync(
    new URL('../src/views/mall/MallOrderListView.vue', import.meta.url),
    'utf-8',
  );

  assert.match(view, /isPayClosed\(order, now\)/, '按钮态没有接入支付截止判定');
  assert.match(view, /payClosedTip\(order\.orderStatus\)/, '截止后没有行内提示');
  assert.match(view, /payActionText\(order\.orderStatus, isPayClosed\(order, now\)\)/);

  // 停留跨过截止点要重算：计时器必须启动并清理
  assert.match(view, /clockTimer = window\.setInterval/);
  assert.match(view, /window\.clearInterval\(clockTimer\)/);
  assert.match(view, /onBeforeUnmount\(\(\) => \{/);

  // 确认框取消不能吞掉真实请求失败：catch 里必须有 error 提示
  assert.match(view, /ElMessage\.error\(\(error as Error\)\?\.message \|\| '余额支付失败'\)/);
  assert.match(view, /ElMessage\.error\(\(error as Error\)\?\.message \|\| '取消订单失败'\)/);
  assert.match(view, /ElMessage\.error\(\(error as Error\)\?\.message \|\| '确认收货失败'\)/);
  assert.match(view, /ElMessage\.error\(\(error as Error\)\?\.message \|\| '撤销售后失败'\)/);

  // 并发：任一动作在途时不再发第二个写请求
  assert.match(view, /if \(actionLoadingId\.value\) \{\s*return;\s*\}/);
  assert.match(view, /afterSaleCancelingId/);
});
