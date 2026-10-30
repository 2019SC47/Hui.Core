import fs from 'node:fs';
import path from 'node:path';
import assert from 'node:assert/strict';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const root = path.resolve(__dirname, '..');

const apiSource = fs.readFileSync(path.join(root, 'src/api/modules/circle.ts'), 'utf8');
const detailSource = fs.readFileSync(path.join(root, 'src/views/CircleDetailView.vue'), 'utf8');

const controllerPath = path.join(
  root,
  '..',
  'Core/modules/Circle/Hui.Core.Circle.HttpApi/Controllers/CircleController.cs'
);
const controllerSource = fs.readFileSync(controllerPath, 'utf8');

console.log('>>> [H5] 运行圈子治理与投票卡回归测试...');

function normalize(route) {
  return route.replace(/\{[^}]*\}/g, '{}').replace(/\/+$/, '');
}

const prefix = controllerSource.match(/\[Route\("([^"]+)"\)\]/)?.[1];
assert.ok(prefix, 'Core 圈子控制器应声明类级 Route');
const routes = new Set();
for (const match of controllerSource.matchAll(/\[Http(?:Get|Post|Put|Delete)\("([^"]*)"\)/g)) {
  routes.add(normalize(`/${prefix}/${match[1]}`));
}

// 1. 端点必须真实存在于 Core，且客户端调用路径与之一致
const covered = [
  { core: '/api/v2/circles/{}/close', snippet: '`/v2/circles/${id}/close`' },
  { core: '/api/v2/circles/{}/owner/transfer', snippet: '`/v2/circles/${id}/owner/transfer`' },
  { core: '/api/v2/circles/{}/polls/latest', snippet: '`/v2/circles/${id}/polls/latest`' },
  { core: '/api/v2/circles/{}/polls/{}', snippet: '`/v2/circles/${id}/polls/${pollId}`' },
];

for (const item of covered) {
  assert.ok(routes.has(item.core), `Core 缺少端点 ${item.core}`);
  assert.ok(apiSource.includes(item.snippet), `circle.ts 缺少路径 ${item.core}`);
}

// 2. 接口函数
for (const fn of ['closeCircle', 'transferCircleOwner', 'getCircleLatestPoll', 'bindCirclePoll']) {
  assert.ok(apiSource.includes(`export async function ${fn}`), `circle.ts 缺少 ${fn}`);
}

// 3. 详情页接线
assert.ok(detailSource.includes('closeCircle'), '未接关闭圈子');
assert.ok(detailSource.includes('transferCircleOwner'), '未接转让圈主');
assert.ok(detailSource.includes('getCircleLatestPoll'), '未取本圈投票');
assert.ok(detailSource.includes('PollCard'), '未渲染投票卡');
assert.ok(detailSource.includes('<PollCard :poll-id="pollId"'), '投票卡应显式传 poll-id');
assert.ok(
  detailSource.includes('await closeCircle(current.id, current.revision)'),
  '关闭圈子必须带当前 revision 做 CAS'
);
assert.ok(
  detailSource.includes('await transferCircleOwner(current.id, action.userId, current.revision)'),
  '转让圈主必须带当前 revision 做 CAS'
);
assert.ok(detailSource.includes('confirmButtonColor'), '关闭圈子需要二次确认且突出危险操作');
assert.ok(
  detailSource.includes("circle.value?.status !== 'active'"),
  '已关闭的圈子不应再给治理入口'
);
assert.ok(detailSource.includes('governanceActions.length'), '治理入口需按圈主与状态门禁');
assert.ok(
  detailSource.includes("pollId.value = await getCircleLatestPoll(circleId).catch(() => null)"),
  '投票读取失败应降级为不渲染，而不是拖垮详情页'
);

console.log(`[PASS] H5 圈子治理 ${covered.length} 条端点对齐 Core，投票卡与 revision CAS 门禁齐备。`);
