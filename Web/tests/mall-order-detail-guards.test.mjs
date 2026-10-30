import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const view = readFileSync(
  new URL('../src/views/mall/MallOrderListView.vue', import.meta.url),
  'utf-8',
);

test('WEB24-01 详情弹窗加载用票号丢弃迟到响应，覆盖取单与承运商两段', () => {
  assert.match(view, /let detailTicket = 0;/, '详情弹窗没有请求票号');
  assert.match(view, /async function handleViewDetail\(orderId: string\) \{\s*const ticket = \+\+detailTicket;/);

  // getOrder、getDeliveryCompanies 成功臂与失败臂都要判票号
  const guards = [...view.matchAll(/if \(ticket !== detailTicket\) return;/g)].length;
  assert.ok(guards >= 3, `详情弹窗迟到响应守卫不足，只有 ${guards} 处`);

  // loading 收尾也必须按票号，旧请求不能关掉新弹窗的 loading
  assert.match(view, /if \(ticket === detailTicket\) \{\s*detailLoading\.value = false;/);
});

test('WEB24-02 售后抽屉重拉用票号丢弃旧响应，失败态同样按票号收尾', () => {
  assert.match(view, /let afterSaleTicket = 0;/, '售后抽屉没有请求票号');
  assert.match(view, /async function loadAfterSales\(\) \{\s*const ticket = \+\+afterSaleTicket;/);
  assert.match(view, /if \(ticket !== afterSaleTicket\) return;/);
  assert.match(view, /if \(ticket === afterSaleTicket\) \{\s*afterSaleLoading\.value = false;/);
});

test('WEB24-03 详情弹窗状态带展示支付截止，跨过截止点给出与列表一致的提示', () => {
  assert.match(view, /import \{ isPayClosed, orderPayDeadline, payActionText, payClosedTip \} from '@\/utils\/mallPay';/);
  assert.match(view, /const detailPayClosed = computed\(\(\) =>\s*currentDetail\.value \? isPayClosed\(currentDetail\.value, now\.value\) : false,/);
  assert.match(view, /return orderPayDeadline\(detail\);/);

  assert.match(view, /v-if="detailPayDeadline"/, '截止前没有展示截止时间');
  assert.match(view, /支付截止：\{\{ formatTime\(detailPayDeadline\) \}\}/);
  assert.match(view, /v-else-if="detailPayClosed"/, '跨过截止点后没有提示');
  assert.match(view, /payClosedTip\(currentDetail\.orderStatus\)/, '截止提示没有沿用列表口径');
});

test('WEB24-04 页面注册可见性与联网恢复补拉，并在卸载时移除监听', () => {
  assert.match(view, /function handleResume\(\) \{/);
  assert.match(view, /if \(document\.visibilityState !== 'visible'\) return;/);
  // 回前台先推时钟再补拉，未登录不重拉
  assert.match(view, /now\.value = Date\.now\(\);\s*if \(auth\.isLogin\) \{\s*void loadData\(\);/);
  assert.match(
    view,
    /document\.addEventListener\('visibilitychange', handleResume\);\s*window\.addEventListener\('online', handleResume\);/,
  );
  assert.match(
    view,
    /document\.removeEventListener\('visibilitychange', handleResume\);\s*window\.removeEventListener\('online', handleResume\);/,
  );
  // 原 30 秒支付窗口时钟保持不变
  assert.match(view, /clockTimer = window\.setInterval/);
  assert.match(view, /window\.clearInterval\(clockTimer\)/);
});

test('WEB24-05 已发货卡片展示发货时间，且不引用列表 DTO 没有的物流字段', () => {
  assert.match(view, /order\.orderStatus === 3 && order\.shippedAt/);
  assert.match(view, /发货时间：\{\{ formatTime\(order\.shippedAt\) \}\}/);
  // MallOrderDto 没有 delivery 嵌套对象，列表卡片不得臆造字段
  assert.doesNotMatch(view, /order\.delivery/);
});

test('WEB24-06 详情加载失败不叠页面 toast，只关掉空弹窗', () => {
  assert.doesNotMatch(view, /获取订单详情失败/, '拦截器已统一提示，页面不再重复弹错');
  assert.match(view, /\/\/ 失败原因已由拦截器统一提示，这里只把空弹窗关掉\s*if \(ticket !== detailTicket\) return;\s*detailVisible\.value = false;/);
});
