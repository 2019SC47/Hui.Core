import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import ts from 'typescript';

function load(relativePath) {
  const source = readFileSync(new URL(relativePath, import.meta.url), 'utf8');
  const code = ts.transpileModule(source, {
    compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 },
  }).outputText;
  const module = { exports: {} };
  new Function('module', 'exports', code)(module, module.exports);
  return module.exports;
}

const {
  orderPayDeadline,
  resolveOrderPayWindow,
  orderPayClosedTip,
  orderPayActionText,
} = load('../src/utils/mall.ts');

const NOW = Date.parse('2026-10-21T12:00:00Z');
const FUTURE = '2026-10-21T12:10:00Z';
const PAST = '2026-10-21T11:59:59Z';

function order(overrides) {
  return {
    orderStatus: 0,
    expireAt: null,
    finalPayStartAt: null,
    finalPayEndAt: null,
    ...overrides,
  };
}

test('deadline only applies to pending payment and pending final payment', () => {
  assert.equal(orderPayDeadline({ orderStatus: 0, expireAt: FUTURE }), FUTURE);
  assert.equal(orderPayDeadline({ orderStatus: 1, expireAt: FUTURE }), FUTURE);
  assert.equal(orderPayDeadline({ orderStatus: 2, expireAt: FUTURE }), null);
  assert.equal(orderPayDeadline({ orderStatus: 3, expireAt: PAST }), null);
  assert.equal(orderPayDeadline({ orderStatus: 4, expireAt: PAST }), null);
  assert.equal(orderPayDeadline({ orderStatus: 5, expireAt: PAST }), null);
  assert.equal(orderPayDeadline({ orderStatus: 6, expireAt: PAST }), null);
});

test('unpaid order closes exactly at expireAt and stays usable without a deadline', () => {
  assert.deepEqual(resolveOrderPayWindow(order({ expireAt: FUTURE }), NOW), {
    closed: false,
    notStarted: false,
  });
  assert.deepEqual(resolveOrderPayWindow(order({ expireAt: '2026-10-21T12:00:00Z' }), NOW), {
    closed: true,
    notStarted: false,
  });
  assert.deepEqual(resolveOrderPayWindow(order({ expireAt: PAST }), NOW), {
    closed: true,
    notStarted: false,
  });
  assert.deepEqual(resolveOrderPayWindow(order({ expireAt: null }), NOW), {
    closed: false,
    notStarted: false,
  });
});

test('terminal orders never report a closed pay window', () => {
  for (const orderStatus of [2, 3, 4, 5, 6]) {
    assert.deepEqual(resolveOrderPayWindow(order({ orderStatus, expireAt: PAST }), NOW), {
      closed: false,
      notStarted: false,
    });
  }
});

test('final payment uses expireAt then finalPayEndAt and exposes the opening window', () => {
  assert.deepEqual(
    resolveOrderPayWindow(order({ orderStatus: 1, expireAt: PAST, finalPayStartAt: PAST }), NOW),
    { closed: true, notStarted: false },
  );
  assert.deepEqual(
    resolveOrderPayWindow(
      order({ orderStatus: 1, expireAt: null, finalPayStartAt: PAST, finalPayEndAt: PAST }),
      NOW,
    ),
    { closed: true, notStarted: false },
  );
  assert.deepEqual(
    resolveOrderPayWindow(
      order({ orderStatus: 1, expireAt: FUTURE, finalPayStartAt: '2026-10-21T12:30:00Z' }),
      NOW,
    ),
    { closed: false, notStarted: true },
  );
  assert.deepEqual(
    resolveOrderPayWindow(
      order({ orderStatus: 1, expireAt: FUTURE, finalPayStartAt: '2026-10-21T12:00:00Z' }),
      NOW,
    ),
    { closed: false, notStarted: false },
  );
});

test('invalid timestamps fall back to no constraint instead of locking the order', () => {
  assert.deepEqual(
    resolveOrderPayWindow(order({ expireAt: 'not-a-date', finalPayStartAt: 'not-a-date' }), NOW),
    { closed: false, notStarted: false },
  );
  assert.deepEqual(
    resolveOrderPayWindow(order({ orderStatus: 1, expireAt: 'not-a-date', finalPayEndAt: 'not-a-date' }), NOW),
    { closed: false, notStarted: false },
  );
});

test('expired hint and button text never claim the order is still payable', () => {
  assert.equal(orderPayClosedTip(0), '支付已超时，等待系统关闭');
  assert.match(orderPayClosedTip(1), /尾款支付已截止/);
  assert.equal(orderPayClosedTip(2), '', '非待付款状态不显示超时提示');

  assert.equal(orderPayActionText(0, { closed: false, notStarted: false }), '去支付');
  assert.equal(orderPayActionText(0, { closed: true, notStarted: false }), '支付已截止');
  assert.equal(orderPayActionText(1, { closed: false, notStarted: true }), '尾款未开放');
  assert.equal(orderPayActionText(1, { closed: false, notStarted: false }), '支付尾款');
  assert.equal(
    orderPayActionText(1, { closed: true, notStarted: true }),
    '尾款已截止',
    '截止优先于未开放，异常快照也不能提示还能支付',
  );
});

test('order card and detail rebuild pay state from the ticking now ref', () => {
  const card = readFileSync(new URL('../src/components/MallOrderCard.vue', import.meta.url), 'utf8');
  const detail = readFileSync(new URL('../src/views/MallOrderDetailView.vue', import.meta.url), 'utf8');
  const countdown = readFileSync(new URL('../src/composables/useCountdown.ts', import.meta.url), 'utf8');

  assert.match(countdown, /expired\.value = true/, '倒计时归零必须留下到期标记');
  assert.match(countdown, /expired\.value = false/, '重新拿到有效截止时间后必须复位');
  assert.match(card, /orderPayDeadline\(props\.order\)/);
  assert.match(card, /orderPayClosedTip\(props\.order\.orderStatus\)/);
  assert.match(card, /v-else-if="closedTip"/, '卡片归零后渲染超时提示，而不是继续显示下单时间');

  assert.match(detail, /resolveOrderPayWindow\(order\.value, now\.value\)/, '窗口按 now ref 重建');
  assert.doesNotMatch(detail, /Date\.now\(\) < new Date/, '不在计算属性里直接读 Date.now()');
  assert.match(detail, /orderPayActionText\(/, '按钮文案由纯函数决定');
  assert.match(detail, /payWindow\.closed/, '截止态驱动文案与按钮禁用');
  assert.match(detail, /刷新订单状态/, '截止后提供状态刷新入口');
  assert.doesNotMatch(detail, /finalWaitingStart|finalExpired/, '旧的静态窗口判断必须移除');
});

test('detail failure and duplicate-submit paths stay honest', () => {
  const detail = readFileSync(new URL('../src/views/MallOrderDetailView.vue', import.meta.url), 'utf8');
  const afterSaleDetail = readFileSync(
    new URL('../src/views/MallAfterSaleDetailView.vue', import.meta.url),
    'utf8',
  );

  assert.match(detail, /balanceFailed/, '余额读取失败不能按 0 元继续渲染余额不足');
  assert.match(detail, /余额读取失败/);
  assert.match(detail, /:loading="acting" :disabled="acting"/, '售后提交期间必须禁用按钮');
  assert.match(detail, /await mallApi\.cancelOrder\(target\.id\)[\s\S]{0,120}catch[\s\S]{0,80}await load\(\)/);
  assert.match(detail, /await mallApi\.completeOrder\(target\.id\)[\s\S]{0,120}catch[\s\S]{0,80}await load\(\)/);
  assert.match(afterSaleDetail, /await mallApi\.cancelAfterSale\(target\.id\)[\s\S]{0,120}catch[\s\S]{0,80}await load\(\)/);
  assert.match(afterSaleDetail, /:loading="canceling" :disabled="canceling"/);
});
