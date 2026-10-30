const fs = require('node:fs');
const path = require('node:path');
const assert = require('node:assert/strict');

const read = relative => fs.readFileSync(path.join(__dirname, '..', relative), 'utf8');
const templateOf = relative => read(relative).split('<script')[0];

let tests = 0;

// 工作台共用壳：公告读取失败不得落回「暂无系统公告」，详情失败需可重试
const domainHome = read('src/components/common/DomainHome.vue');
assert.match(domainHome, /error\?: boolean/, 'DomainHome 缺少统计失败入参');
assert.match(domainHome, /v-if="error"/, 'DomainHome 未渲染统计失败提示');
assert.match(domainHome, /const noticesError = ref\(false\)/, 'DomainHome 缺少公告错误状态');
assert.match(
  domainHome,
  /catch \{[\s\S]{0,120}?noticesError\.value = true/,
  'DomainHome 公告失败未进入错误态'
);
assert.match(domainHome, /v-else-if="noticesError"[\s\S]{0,200}?@click="loadNotices"/, 'DomainHome 公告失败缺少重试');
assert.match(domainHome, /const noticeDetailError = ref\(false\)/, 'DomainHome 缺少公告详情错误状态');
assert.match(
  domainHome,
  /catch \{[\s\S]{0,80}?noticeDetailError\.value = true/,
  'DomainHome 公告详情失败未进入错误态'
);
assert.match(domainHome, /v-else-if="noticeDetailError"[\s\S]{0,200}?@click="retryNotice"/, 'DomainHome 公告详情缺少重试');
tests++;

// 五张业务工作台：任一计数加载失败要可见（图表会显示 0 或「无查看权限」）
const dashboards = [
  'src/views/oa/dashboard/index.vue',
  'src/views/mall/dashboard/index.vue',
  'src/views/community/dashboard/index.vue',
  'src/views/platform/dashboard/index.vue',
  'src/views/erp/home/index.vue'
];
for (const file of dashboards) {
  const source = read(file);
  assert.match(source, /:error="partialError"/, `${file} 未接入统计失败提示`);
  assert.match(
    source,
    /const partialError = computed\(\(\) => Object\.values\(counts\)\.some\(item => item\.denied\)\)/,
    `${file} 缺少统计失败判定`
  );
  assert.match(source, /onMounted\(loadAll\)/, `${file} 缺少加载入口`);
  tests++;
}

// AI 角色配置弹窗：失败提示可重试、保存单飞、无模型时说明空态
const aiDialog = read('src/views/system/user/AiUserConfigDialog.vue');
assert.match(aiDialog, /const error = ref\(''\)/, 'AI 角色弹窗缺少错误状态');
assert.match(
  aiDialog,
  /catch \{[\s\S]{0,120}?error\.value = '加载配置失败，请重试。'/,
  'AI 角色弹窗加载失败未提示'
);
assert.match(aiDialog, /v-if="error" type="error"|v-if="error"[\s\S]{0,80}?type="error"/, 'AI 角色弹窗错误提示不可见');
assert.match(aiDialog, /v-if="!config && !loading" @click="load"/, 'AI 角色弹窗缺少重新加载');
assert.match(aiDialog, /catch \{[\s\S]{0,120}?error\.value = '保存失败/, 'AI 角色弹窗保存失败未提示');
assert.match(aiDialog, /:loading="saving"/, 'AI 角色弹窗保存按钮缺少加载反馈');
assert.match(aiDialog, /:disabled="!config \|\| loading \|\| !config\.persona\.trim\(\)"/, 'AI 角色弹窗保存按钮缺少禁用态');
assert.match(aiDialog, /v-if="!models\.length"/, 'AI 角色弹窗缺少无模型空态说明');
assert.doesNotMatch(templateOf('src/views/system/user/AiUserConfigDialog.vue'), /userId/, 'AI 角色弹窗不得展示内部 GUID');
tests++;

// 表单设计器为纯本地编辑组件，无接口调用与提交动作，不需要错误态/并发闸门
const formDesigner = read('src/views/workflow/designer/FormDesigner.vue');
assert.doesNotMatch(formDesigner, /@\/api/, 'FormDesigner 不应引入接口');
assert.doesNotMatch(formDesigner, /\bawait\b/, 'FormDesigner 不应有异步请求');
assert.match(formDesigner, /将左侧字段拖到这里开始设计表单/, 'FormDesigner 缺少本地空画布提示');
assert.match(formDesigner, /选择画布中的字段以编辑属性/, 'FormDesigner 缺少属性面板空态');
tests++;

// 平台默认工作台由菜单驱动，无接口加载
const rootDashboard = read('src/views/dashboard/index.vue');
assert.doesNotMatch(rootDashboard, /@\/api/, '默认工作台不应引入接口');
assert.match(rootDashboard, /当前平台暂无可访问页面/, '默认工作台缺少空态');
tests++;

console.log(`PASS: ${tests} round-3 workspace / dashboard / dialog scenarios (static assertions).`);
