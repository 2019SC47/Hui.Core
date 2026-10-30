import fs from 'node:fs';
import path from 'node:path';
import assert from 'node:assert/strict';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const root = path.resolve(__dirname, '..');

const configSource = fs.readFileSync(path.join(root, 'src/config/index.ts'), 'utf8');
const apiSource = fs.readFileSync(path.join(root, 'src/api/circle.ts'), 'utf8');
const detailSource = fs.readFileSync(path.join(root, 'src/pages/circle/detail.vue'), 'utf8');
const listSource = fs.readFileSync(path.join(root, 'src/pages/circle/list.vue'), 'utf8');
const pollCardSource = fs.readFileSync(path.join(root, 'src/components/poll-card/poll-card.vue'), 'utf8');
const appSource = fs.readFileSync(path.join(root, 'src/App.vue'), 'utf8');

const controllerPath = path.join(
  root,
  '..',
  'Core/modules/Circle/Hui.Core.Circle.HttpApi/Controllers/CircleController.cs'
);
const controllerSource = fs.readFileSync(controllerPath, 'utf8');

console.log('>>> [UniApp] 运行圈子治理与样式令牌回归测试...');

function normalize(route) {
  return route.replace(/\{[^}]*\}/g, '{}').replace(/\/+$/, '');
}

function coreRoutes() {
  const prefix = controllerSource.match(/\[Route\("([^"]+)"\)\]/)?.[1];
  assert.ok(prefix, 'Core 圈子控制器应声明类级 Route');
  const routes = new Set();
  for (const match of controllerSource.matchAll(/\[Http(?:Get|Post|Put|Delete)\("([^"]*)"\)/g)) {
    routes.add(normalize(`/${prefix}/${match[1]}`));
  }
  return routes;
}

const routes = coreRoutes();

// 1. 逆向校验：治理端点必须真实存在于 Core，客户端配置里也必须有对应模板
const covered = [
  { core: '/api/v2/circles/{}/close', snippet: 'close: (id: string) => `/api/v2/circles/${id}/close`' },
  {
    core: '/api/v2/circles/{}/owner/transfer',
    snippet: 'transferOwner: (id: string) => `/api/v2/circles/${id}/owner/transfer`',
  },
  { core: '/api/v2/circles/{}/polls/latest', snippet: 'latestPoll: (id: string) => `/api/v2/circles/${id}/polls/latest`' },
  {
    core: '/api/v2/circles/{}/polls/{}',
    snippet: 'bindPoll: (id: string, pollId: string) => `/api/v2/circles/${id}/polls/${pollId}`',
  },
];

for (const item of covered) {
  assert.ok(routes.has(item.core), `Core 缺少端点 ${item.core}`);
  assert.ok(configSource.includes(item.snippet), `config 缺少路径 ${item.core}`);
}

// 2. 接口函数
for (const fn of ['closeCircle', 'transferCircleOwner', 'getCircleLatestPoll', 'bindCirclePoll']) {
  assert.ok(apiSource.includes(`export function ${fn}`), `api/circle.ts 缺少 ${fn}`);
}

// 3. 详情页接线：治理入口、revision CAS、失败提示、投票卡
assert.ok(detailSource.includes('closeCircle'), 'detail.vue 未接关闭圈子');
assert.ok(detailSource.includes('transferCircleOwner'), 'detail.vue 未接转让圈主');
assert.ok(detailSource.includes('getCircleLatestPoll'), 'detail.vue 未取本圈投票');
assert.ok(detailSource.includes('poll-card'), 'detail.vue 未渲染投票卡');
assert.ok(
  detailSource.includes('await closeCircle(current.id, current.revision)'),
  '关闭圈子必须带当前 revision 做 CAS'
);
assert.ok(
  detailSource.includes('await transferCircleOwner(current.id, member.userId, current.revision)'),
  '转让圈主必须带当前 revision 做 CAS'
);
assert.ok(
  detailSource.includes("toastError(error, '关闭圈子失败，请稍后重试')"),
  '关闭圈子失败必须提示'
);
assert.ok(
  detailSource.includes("toastError(error, '转让圈主失败，请稍后重试')"),
  '转让圈主失败必须提示'
);
assert.ok(
  detailSource.includes("circle.value?.status === 'active'"),
  '已关闭的圈子不应再给治理入口'
);

// 4. 样式回归：该页曾经整篇没有 style 块，类名全部裸奔
assert.ok(detailSource.includes('<style scoped>'), 'detail.vue 缺少样式块');
for (const cls of ['.mask', '.panel', '.actions__btn', '.member__name', '.section__title', '.poll']) {
  assert.match(detailSource, new RegExp(`${cls.replace('.', '\\.')}\\s*[,{]`), `detail.vue 样式缺少 ${cls}`);
}

// 5. 令牌回归：src 里引用的每个 --hui-* 变量都必须在 App.vue 里定义
function walk(dir, out = []) {
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    if (['node_modules', 'dist', 'unpackage', '.git'].includes(entry.name)) continue;
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) walk(full, out);
    else if (/\.(vue|scss|css)$/.test(entry.name)) out.push(full);
  }
  return out;
}

const used = new Set();
for (const file of walk(path.join(root, 'src'))) {
  for (const match of fs.readFileSync(file, 'utf8').matchAll(/var\(--hui-([a-z-]+)/g)) {
    used.add(match[1]);
  }
}
const defined = new Set();
for (const match of appSource.matchAll(/--hui-([a-z-]+)\s*:/g)) {
  defined.add(match[1]);
}
const missing = [...used].filter((name) => !defined.has(name));
assert.deepEqual(missing, [], `App.vue 未定义的 CSS 变量: ${missing.join(', ')}`);
assert.ok(used.size > 0, '应至少扫描到一处 --hui-* 变量引用');

// 6. 列表页与投票卡同样依赖这些变量，不能再出现「取不到值」的裸样式
assert.ok(listSource.includes('var(--hui-card)'), '列表页应使用 --hui-card');
assert.ok(pollCardSource.includes('var(--hui-'), '投票卡应使用令牌变量');

console.log(`[PASS] UniApp 圈子治理 ${covered.length} 条端点对齐 Core，${used.size} 个样式令牌全部有定义。`);
