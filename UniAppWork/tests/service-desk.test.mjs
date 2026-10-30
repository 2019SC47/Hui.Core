import fs from 'node:fs';
import path from 'node:path';
import assert from 'node:assert/strict';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const root = path.resolve(__dirname, '..');

const apiSource = fs.readFileSync(path.join(root, 'src/api/serviceDesk.ts'), 'utf8');
const configSource = fs.readFileSync(path.join(root, 'src/config/index.ts'), 'utf8');
const listSource = fs.readFileSync(path.join(root, 'src/pages/service-desk/index.vue'), 'utf8');
const formSource = fs.readFileSync(path.join(root, 'src/pages/service-desk/form.vue'), 'utf8');
const detailSource = fs.readFileSync(path.join(root, 'src/pages/service-desk/detail.vue'), 'utf8');
const benchSource = fs.readFileSync(path.join(root, 'src/pages/index/index.vue'), 'utf8');
const pagesJson = JSON.parse(fs.readFileSync(path.join(root, 'src/pages.json'), 'utf8'));

console.log('>>> [UniAppWork] 运行 ServiceDesk 工作端消费回归测试...');

/** 按函数名截取源码片段，避免整页正则跨到相邻逻辑。 */
function bodyOf(source, startMarker, endMarker) {
  const start = source.indexOf(startMarker);
  assert.ok(start >= 0, `找不到 ${startMarker}`);
  const end = source.indexOf(endMarker, start + startMarker.length);
  assert.ok(end > start, `找不到 ${startMarker} 之后的 ${endMarker}`);
  return source.slice(start, end);
}

// 1. 契约：只接用户线 api/v1/service-desk，端点与后端 Controller 一一对应，不臆造
for (const fn of ['listMyServiceDeskRequests', 'createServiceDeskRequest', 'getServiceDeskRequest', 'listServiceDeskNotes']) {
  assert.ok(apiSource.includes(`export function ${fn}`), `api/serviceDesk.ts 缺少 ${fn}`);
}
assert.ok(configSource.includes('serviceDesk: {'), 'config 缺少 serviceDesk 路径段');
const configDesk = bodyOf(configSource, 'serviceDesk: {', '},');
assert.match(configDesk, /requests: '\/api\/v1\/service-desk\/requests'/, '列表与创建共用 POST/GET requests 端点');
assert.match(configDesk, /request: \(id: string\) => `\/api\/v1\/service-desk\/requests\/\$\{id\}`/, '详情端点路径不正确');
assert.match(configDesk, /requestNotes: \(id: string\) => `\/api\/v1\/service-desk\/requests\/\$\{id\}\/notes`/, '处理记录端点路径不正确');
assert.ok(!apiSource.includes('/api/v1/admin'), '工作端不得调用 admin 线接口');
assert.equal((apiSource.match(/post</g) || []).length, 1, '用户线只有创建工单一个 POST，不得臆造补充说明等写端点');

// 2. 状态枚举与后端 ServiceDeskStatuses 对齐，处理记录 Kind 与 ServiceDeskNoteKinds 对齐
assert.match(apiSource, /open: 'OPEN'/, '状态枚举缺少 OPEN');
assert.match(apiSource, /assigned: 'ASSIGNED'/, '状态枚举缺少 ASSIGNED');
assert.match(apiSource, /processing: 'PROCESSING'/, '状态枚举缺少 PROCESSING');
assert.match(apiSource, /assign: '指派'/, '处理记录 Kind 缺少 assign 映射');
assert.match(apiSource, /handle: '处理记录'/, '处理记录 Kind 缺少 handle 映射');
assert.match(apiSource, /SERVICE_DESK_NOTE_KIND_TEXT\[kind\] \|\| kind/, '未知 Kind 应回退原值而不是臆造语义');

// 3. 录入页：commandId 幂等、在途锁、失败保留输入
const formSave = bodyOf(formSource, 'async function save()', 'onLoad(');
assert.match(formSource, /const saving = ref\(false\)/, '录入页缺少 saving 在途锁');
assert.match(formSource, /:disabled="saving"/, '提交按钮必须绑定 :disabled="saving"');
assert.match(formSave, /if \(saving\.value\) \{\s*return;\s*\}/, '提交前必须判断在途锁');
assert.match(formSave, /finally \{\s*saving\.value = false;\s*\}/, '提交必须在 finally 复位锁');
assert.match(formSave, /commandId,/, '提交必须携带 commandId 幂等命令');
assert.match(formSave, /result\.replayed/, '重放结果（replayed）必须按已提交确认而不是当作新建');
assert.match(formSave, /catch \(error\) \{\s*toastError\(error, '提交失败'\);\s*\}/, '提交失败必须 toastError');
assert.ok(!/catch \(error\) \{[\s\S]{0,120}(title\.value\s*=|description\.value\s*=)/.test(formSave), '提交失败不能清空用户已填内容');
assert.ok(!/catch \(error\) \{[\s\S]{0,120}newCommandId\(\)/.test(formSave), '提交失败必须保留同一 commandId，重试才走服务端幂等');
assert.match(formSource, /commandId = newCommandId\(\)/, '进入页面必须生成 commandId');
assert.match(formSource, /useFormGuard\(/, '录入页必须挂表单离开守卫');
assert.match(formSave, /if \(!title\.value\.trim\(\)\) \{\s*showToast\('请填写标题'\);\s*return;\s*\}/, '标题必填校验缺失');
assert.match(formSource, /:maxlength="TITLE_MAX"/, '标题必须限制 200 字');
assert.match(formSource, /:maxlength="DESCRIPTION_MAX"/, '说明必须限制 2000 字');

// 4. 列表页：usePagedList + 状态筛选 + 错误态重试，失败不弹未处理拒绝
const listScript = bodyOf(listSource, '<script setup', '</script>');
assert.match(listSource, /usePagedList\(/, '列表必须走 usePagedList 分页状态');
assert.match(listSource, /listMyServiceDeskRequests\(/, '列表必须调用工作端列表封装');
assert.match(listScript, /status\.value = value;\s*void reload\(\);/, '切换状态筛选后必须重载列表');
assert.match(listScript, /keyword: keyword\.value\.trim\(\) \|\| undefined/, '关键字为空时不得进入查询串');
assert.match(listScript, /function reload\(\): Promise<void> \{\s*return list\.loadQuiet\(true\);\s*\}/, '刷新必须走 loadQuiet，失败只留错误态');
assert.match(listSource, /@retry="reload"/, '错误态必须能原地重试');
assert.match(listSource, /:error-text="list\.errorText\.value"/, '错误态必须展示真实失败文案');
assert.match(listSource, /onReachBottom\(\(\) => \{\s*void list\.loadMore\(\);\s*\}\)/, '触底必须走 loadMore');
assert.match(listSource, /uni\.stopPullDownRefresh\(\)/, '下拉刷新必须收起刷新动画');
assert.match(listSource, /navigateTo\(`\/pages\/service-desk\/detail\?id=\$\{id\}`\)/, '卡片必须跳工单详情');
assert.match(listSource, /navigateTo\('\/pages\/service-desk\/form'\)/, '必须有新建入口');

// 5. 详情页：详情 + 处理记录分页、404 对象失效文案、记录失败可独立重试、无写操作
assert.match(detailSource, /getServiceDeskRequest\(requestId\.value\)/, '详情必须调用本人范围详情端点');
assert.match(detailSource, /listServiceDeskNotes\(requestId\.value, pageIndex, pageSize\)/, '处理记录必须走分页端点');
assert.match(detailSource, /error\.status === 404 \? '工单不存在或不在你的可见范围'/, '404 必须按对象失效提示且不断言删除原因');
assert.match(detailSource, /notes\.beginLoad\(true\)/, '处理记录重试必须走 beginLoad，不产生未处理拒绝');
assert.match(detailSource, /@tap="reloadNotes"/, '处理记录失败必须提供内联重试');
assert.match(detailSource, /void notes\.loadMore\(\)/, '触底必须加载更多处理记录');
assert.ok(!detailSource.includes('post('), '用户线无补充说明端点，详情页不得有写操作');
assert.ok(!/textarea[^>]*v-model/.test(detailSource), '详情页不得出现补充说明输入框');

// 6. 页面注册与工作台入口
const registered = pagesJson.pages.map((page) => page.path);
for (const pagePath of ['pages/service-desk/index', 'pages/service-desk/form', 'pages/service-desk/detail']) {
  assert.ok(registered.includes(pagePath), `pages.json 缺少 ${pagePath}`);
}
assert.match(benchSource, /label: '服务台', icon: 'doc', ready: true, url: '\/pages\/service-desk\/index'/, '工作台缺少服务台入口');

console.log('[PASS] UniAppWork ServiceDesk 用户线契约、在途锁、失败保留与页面注册回归通过');
