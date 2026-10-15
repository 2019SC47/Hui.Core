const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const assert = require('node:assert/strict');
const ts = require('typescript');

const vueFile = fs.readFileSync(path.join(__dirname, '../src/views/system/ai-platform/index.vue'), 'utf8');
const script = vueFile.match(/<script setup lang="ts">([\s\S]*?)<\/script>/)?.[1];
assert.ok(script, 'AI 治理页面缺少 script setup');
const code = ts.transpileModule(script + `
globalThis.__test = { activeTab, canManage, canAudit, previewDialog, previewing, previewQuestion,
  previewAnswer, previewMeta, allPublishedVersions, openPreview, runPreview, invalidatePreview, reloadActive, onTabChange,
  grantsDialog, activeAssistant, assistantGrants, openGrants, saveGrants, invalidateGrants,
  usageQuery, auditQuery, usage, audit, loading, loadUsage, loadAudit, searchUsage, searchAudit,
  openPromptVersions, closePromptVersions, promptVersions, versionPrompt, versionsDrawer,
  openProvider, saveProvider, submitting, publishVersion, publishingVersionId,
  handleTestProvider, testingProvider, loadingGrantsId };`,
  { compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 } }).outputText;

function setup(permissions) {
  const calls = [];
  const requests = [];
  const grantRequests = [];
  const savedGrants = [];
  const pendingGrantSaves = [];
  const usageRequests = [];
  const auditRequests = [];
  const versionRequests = [];
  const providerSaves = [];
  const published = [];
  const providerTests = [];
  let delayedUsage = false;
  let delayedAudit = false;
  let delayedVersions = false;
  let delayedGrantSave = false;
  let mounted;
  const ref = value => ({ value });
  const api = {};
  const names = ['getAiProviders', 'getAiModels', 'getAiRoutes', 'getAiPrompts', 'getAiAssistants'];
  for (const name of names) {
    api[name] = async () => {
      calls.push(name);
      if (name === 'getAiPrompts') return [{ id: 'prompt', name: '测试人设', publishedVersion: 2 }];
      return [];
    };
  }
  api.previewAiAssistant = (id, question) => {
    calls.push('preview:' + id + ':' + question);
    return new Promise((resolve, reject) => requests.push({ resolve, reject }));
  };
  api.getAiAssistantGrants = id => new Promise(resolve => grantRequests.push({ id, resolve }));
  api.getAiAssistantGrantOptions = async () => ({ roles: [], orgs: [] });
  api.saveAiAssistantGrants = (id, grants) => {
    savedGrants.push({ id, grants });
    return delayedGrantSave ? new Promise(resolve => pendingGrantSaves.push(resolve)) : Promise.resolve();
  };
  api.getAiUsage = params => {
    calls.push('getAiUsage');
    return delayedUsage
      ? new Promise(resolve => usageRequests.push({ params, resolve }))
      : Promise.resolve({ items: [], totalCount: 0 });
  };
  api.getAiAudit = params => {
    calls.push('getAiAudit');
    return delayedAudit
      ? new Promise(resolve => auditRequests.push({ params, resolve }))
      : Promise.resolve({ items: [], totalCount: 0 });
  };
  api.getAiPromptVersions = id => {
    calls.push('getAiPromptVersions');
    return delayedVersions
      ? new Promise(resolve => versionRequests.push({ id, resolve }))
      : Promise.resolve([
        { id: 'old', versionNo: 1, status: 'frozen' },
        { id: 'new', versionNo: 2, status: 'published' },
        { id: 'draft', versionNo: 3, status: 'draft' }
      ]);
  };
  api.createAiProvider = input => new Promise(resolve => providerSaves.push({ input, resolve }));
  api.publishAiPromptVersion = (promptId, versionId) =>
    new Promise(resolve => published.push({ promptId, versionId, resolve }));
  api.testAiProvider = id => new Promise(resolve => providerTests.push({ id, resolve }));
  const context = {
    exports: {},
    require(id) {
      if (id === 'vue') return { ref, reactive: value => value,
        computed: getter => ({ get value() { return getter(); } }), onMounted: fn => { mounted = fn; } };
      if (id === '@/stores/user') return { useUserStore: () => ({ hasPermission: name => permissions.includes(name) }) };
      if (id === '@/api/ai-platform') return api;
      if (id === 'element-plus') return { ElMessage: { success() {}, warning() {} }, ElMessageBox: { confirm: async () => {} } };
      if (id === '@element-plus/icons-vue') return { Plus: {}, Refresh: {} };
      throw new Error('未模拟的依赖：' + id);
    }
  };
  vm.runInNewContext(code, context);
  return { view: context.__test, calls, requests, grantRequests, savedGrants, pendingGrantSaves,
    usageRequests, auditRequests, versionRequests, providerSaves, published, providerTests,
    delayUsage: () => { delayedUsage = true; },
    delayAudit: () => { delayedAudit = true; },
    delayVersions: () => { delayedVersions = true; },
    delayGrantSave: () => { delayedGrantSave = true; },
    mounted: () => mounted() };
}

(async () => {
  let tests = 0;
  {
    const s = setup([]);
    await s.mounted();
    assert.equal(s.view.canManage.value, false);
    assert.equal(s.view.canAudit.value, false);
    assert.equal(s.calls.length, 0);
    tests++;
  }
  {
    const s = setup(['ai.platform.audit']);
    await s.mounted();
    assert.equal(s.view.canManage.value, false);
    assert.equal(s.view.activeTab.value, 'usage');
    assert.equal(s.calls.join(','), 'getAiUsage');
    await s.view.onTabChange('audit');
    assert.equal(s.calls.join(','), 'getAiUsage,getAiAudit');
    tests++;
  }
  {
    const s = setup(['ai.platform.manage']);
    await s.mounted();
    assert.equal(s.view.canAudit.value, false);
    assert.equal(s.calls.includes('getAiUsage'), false);
    assert.equal(s.view.allPublishedVersions.value.map(v => v.id).join(','), 'old,new');
    assert.match(s.view.allPublishedVersions.value[0].label, /历史冻结/);
    tests++;
  }
  {
    const s = setup(['ai.platform.manage']);
    s.view.openPreview({ id: 'assistant-a', name: 'A' });
    s.view.previewQuestion.value = '问题一';
    const first = s.view.runPreview();
    assert.equal(s.view.previewing.value, true);
    s.view.openPreview({ id: 'assistant-b', name: 'B' });
    s.view.previewQuestion.value = '问题二';
    const second = s.view.runPreview();
    const repeated = s.view.runPreview();
    assert.equal(s.requests.length, 2);
    await repeated;
    s.requests[0].resolve({ content: '旧答案', modelCode: 'old', durationMs: 1 });
    await first;
    assert.equal(s.view.previewAnswer.value, '');
    assert.equal(s.view.previewing.value, true);
    s.requests[1].resolve({ content: '新答案', modelCode: 'new', durationMs: 2 });
    await second;
    assert.equal(s.view.previewAnswer.value, '新答案');
    assert.equal(s.view.previewing.value, false);
    tests++;
  }
  {
    const s = setup(['ai.platform.manage']);
    s.view.openPreview({ id: 'assistant-a', name: 'A' });
    s.view.previewQuestion.value = '关闭窗口';
    const request = s.view.runPreview();
    s.view.previewDialog.value = false;
    s.view.invalidatePreview();
    s.requests[0].resolve({ content: '迟到答案', modelCode: 'old', durationMs: 5 });
    await request;
    assert.equal(s.view.previewAnswer.value, '');
    tests++;
  }
  assert.match(vueFile, /@closed="providerForm.secretValue = ''"/);
  {
    const s = setup(['ai.platform.manage']);
    const first = s.view.openGrants({ id: 'assistant-a', name: 'A' });
    assert.equal(s.view.loadingGrantsId.value, 'assistant-a');
    const second = s.view.openGrants({ id: 'assistant-b', name: 'B' });
    assert.equal(s.view.loadingGrantsId.value, 'assistant-b');
    s.grantRequests[1].resolve([{ roleId: 'role-b', orgId: null }]);
    await second;
    assert.equal(s.view.loadingGrantsId.value, '');
    s.grantRequests[0].resolve([{ roleId: 'role-a', orgId: null }]);
    await first;
    assert.equal(s.view.activeAssistant.value.id, 'assistant-b');
    assert.equal(s.view.assistantGrants.value[0].roleId, 'role-b');
    await s.view.saveGrants();
    assert.equal(s.savedGrants[0].id, 'assistant-b');
    assert.equal(s.savedGrants[0].grants[0].roleId, 'role-b');
    tests++;
  }
  {
    const s = setup(['ai.platform.manage']);
    const pending = s.view.openGrants({ id: 'assistant-a', name: 'A' });
    s.view.invalidateGrants();
    assert.equal(s.view.loadingGrantsId.value, '');
    s.grantRequests[0].resolve([{ roleId: 'role-a', orgId: null }]);
    await pending;
    assert.equal(s.view.grantsDialog.value, false);
    assert.equal(s.view.activeAssistant.value, null);
    tests++;
  }
  {
    const s = setup(['ai.platform.manage']);
    s.delayGrantSave();
    const openA = s.view.openGrants({ id: 'assistant-a', name: 'A' });
    s.grantRequests[0].resolve([{ roleId: 'role-a', orgId: null }]);
    await openA;
    const savingA = s.view.saveGrants();
    const openB = s.view.openGrants({ id: 'assistant-b', name: 'B' });
    s.grantRequests[1].resolve([{ roleId: 'role-b', orgId: null }]);
    await openB;
    s.pendingGrantSaves[0]();
    await savingA;
    assert.equal(s.savedGrants[0].id, 'assistant-a');
    assert.equal(s.view.activeAssistant.value.id, 'assistant-b');
    assert.equal(s.view.grantsDialog.value, true);
    tests++;
  }
  assert.match(vueFile, /v-if="canManage" label="Assistant"/);
  assert.match(vueFile, /v-if="canAudit" label="Audit"/);
  {
    const s = setup(['ai.platform.audit']);
    await s.mounted();
    s.delayUsage();
    s.view.usageQuery.pageIndex = 3;
    s.view.usageQuery.modelCode = 'old';
    const old = s.view.loadUsage();
    s.view.usageQuery.modelCode = 'new';
    const latest = s.view.searchUsage();
    assert.equal(s.view.usageQuery.pageIndex, 1);
    assert.equal(s.usageRequests[1].params.pageIndex, 1);
    s.usageRequests[1].resolve({ items: [{ modelCode: 'new' }], totalCount: 1 });
    await latest;
    s.usageRequests[0].resolve({ items: [{ modelCode: 'old' }], totalCount: 3 });
    await old;
    assert.equal(s.view.usage.items[0].modelCode, 'new');
    assert.equal(s.view.usage.total, 1);
    assert.equal(s.view.loading.usage, false);
    tests++;
  }
  {
    const s = setup(['ai.platform.audit']);
    await s.mounted();
    s.delayAudit();
    s.view.auditQuery.pageIndex = 4;
    s.view.auditQuery.toolCode = 'old';
    const old = s.view.loadAudit();
    s.view.auditQuery.toolCode = 'new';
    const latest = s.view.searchAudit();
    assert.equal(s.view.auditQuery.pageIndex, 1);
    s.auditRequests[1].resolve({ items: [{ toolCode: 'new' }], totalCount: 1 });
    await latest;
    s.auditRequests[0].resolve({ items: [{ toolCode: 'old' }], totalCount: 2 });
    await old;
    assert.equal(s.view.audit.items[0].toolCode, 'new');
    tests++;
  }
  {
    const s = setup(['ai.platform.manage']);
    await s.mounted();
    s.delayVersions();
    const first = s.view.openPromptVersions({ id: 'prompt-a', name: 'A' });
    const second = s.view.openPromptVersions({ id: 'prompt-b', name: 'B' });
    s.versionRequests[1].resolve([{ id: 'b', versionNo: 2 }]);
    await second;
    s.versionRequests[0].resolve([{ id: 'a', versionNo: 1 }]);
    await first;
    assert.equal(s.view.versionPrompt.value.id, 'prompt-b');
    assert.equal(s.view.promptVersions.value[0].id, 'b');
    const third = s.view.openPromptVersions({ id: 'prompt-c', name: 'C' });
    s.view.closePromptVersions();
    s.versionRequests[2].resolve([{ id: 'c', versionNo: 3 }]);
    await third;
    assert.equal(s.view.promptVersions.value.length, 0);
    tests++;
  }
  {
    const s = setup(['ai.platform.manage']);
    s.view.openProvider();
    const first = s.view.saveProvider();
    const second = s.view.saveProvider();
    assert.equal(s.providerSaves.length, 1);
    s.providerSaves[0].resolve({});
    await Promise.all([first, second]);
    assert.equal(s.view.submitting.value, false);
    tests++;
  }
  {
    const s = setup(['ai.platform.manage']);
    await s.mounted();
    await s.view.openPromptVersions({ id: 'prompt', name: '测试人设' });
    const version = { id: 'draft', versionNo: 3, status: 'draft' };
    const first = s.view.publishVersion(version);
    const second = s.view.publishVersion(version);
    await new Promise(resolve => setImmediate(resolve));
    assert.equal(s.published.length, 1);
    assert.equal(s.view.publishingVersionId.value, 'draft');
    s.published[0].resolve({});
    await Promise.all([first, second]);
    assert.equal(s.view.publishingVersionId.value, '');
    tests++;
  }
  {
    const s = setup(['ai.platform.manage']);
    const first = s.view.handleTestProvider({ id: 'provider-a' });
    const second = s.view.handleTestProvider({ id: 'provider-b' });
    assert.equal(s.providerTests.length, 1);
    assert.equal(s.providerTests[0].id, 'provider-a');
    s.providerTests[0].resolve({ success: true, message: '成功', durationMs: 2 });
    await Promise.all([first, second]);
    assert.equal(s.view.testingProvider.value, '');
    tests++;
  }
  console.log(`PASS: ${tests} AI 治理权限/版本/Playground 合成场景（实际组件逻辑，模拟请求）。`);
})().catch(error => { console.error(error); process.exitCode = 1; });
