const { chromium } = require('playwright');
const assert = require('node:assert/strict');

// 对真实 Web 页面拦截 API；只验证客户端交互，不代表 Host/JWT 验收。
(async () => {
  const browser = await chromium.launch({ channel: 'msedge', headless: true });
  try {
    const context = await browser.newContext({ viewport: { width: 1280, height: 900 } });
    await context.addInitScript(() => {
      localStorage.setItem('aster:token', 'fixture-token');
      localStorage.setItem('aster:user-id', 'author');
    });
    const page = await context.newPage();
    const errors = [];
    page.on('pageerror', error => { errors.push(error.message); console.error('Page error:', error.message); });
    const reads = [];
    const saves = [];
    let rejectRead = false;
    let rejectSave = false;
    const chapters = [{ id: 'published', title: '已发布章节', status: 1 }, { id: 'hidden', title: '下架章节', status: 2 }];
    const drafts = Object.fromEntries(chapters.map(chapter => [chapter.id, {
      title: chapter.title, draftContent: '尚未发布的修改稿', sortOrder: 1, revision: 7,
    }]));
    await page.route('**/api/v1/**', async route => {
      const request = route.request();
      const path = new URL(request.url()).pathname;
      let data = [];
      let status = 200;
      if (path === '/api/v1/literature/works/work') {
        data = { id: 'work', authorId: 'author', title: '测试小说', summary: '作者草稿测试', categoryName: '测试', status: 1,
          volumes: [{ id: 'volume', title: '正文卷', chapters }] };
      } else if (path.endsWith('/draft')) {
        const id = path.split('/').at(-2);
        if (request.method() === 'GET') {
          reads.push(path);
          if (rejectRead) { status = 403; rejectRead = false; }
          else data = drafts[id];
        } else {
          const input = request.postDataJSON();
          saves.push({ id, ...input });
          if (rejectSave) { status = 409; rejectSave = false; }
          else {
            assert.equal(input.expectedRevision, drafts[id].revision);
            drafts[id] = { title: input.title, sortOrder: input.sortOrder, draftContent: input.content, revision: input.expectedRevision + 1 };
            data = null;
          }
        }
      }
      await route.fulfill({ status, json: { success: status === 200, code: status === 200 ? 0 : 1300001,
        msg: status === 200 ? '' : '测试请求被拒绝', data } });
    });
    await page.goto((process.env.LITERATURE_WEB_URL || 'http://127.0.0.1:5187') + '/literature/studio/work');
    await page.waitForLoadState('networkidle');
    await page.getByRole('heading', { name: '小说创作台', exact: true }).waitFor();
    await page.getByRole('button', { name: '已发布章节 已发布', exact: true }).click();
    const content = page.getByPlaceholder('章节正文');
    await content.waitFor();
    assert.equal(await content.inputValue(), '尚未发布的修改稿');
    await content.fill('再次编辑的私有草稿');
    await page.getByRole('button', { name: '保存草稿', exact: true }).click();
    await page.getByText('章节草稿已保存', { exact: true }).waitFor();
    assert.equal(saves[0].expectedRevision, 7);
    assert.equal(saves[0].content, '再次编辑的私有草稿');
    await page.reload();
    await page.waitForLoadState('networkidle');
    await page.getByRole('button', { name: '已发布章节 已发布', exact: true }).click();
    await content.waitFor();
    assert.equal(await content.inputValue(), '再次编辑的私有草稿');
    rejectSave = true;
    await content.fill('保存失败后仍在的草稿');
    await page.getByRole('button', { name: '保存草稿', exact: true }).click();
    await page.getByText('测试请求被拒绝', { exact: true }).waitFor();
    assert.equal(await content.inputValue(), '保存失败后仍在的草稿');
    await page.getByText(/未保存/, { exact: false }).waitFor();
    await page.getByRole('button', { name: '保存草稿', exact: true }).click();
    await page.getByText(/字 · 已保存/).waitFor();
    rejectRead = true;
    await page.getByRole('button', { name: '下架章节 已下架', exact: true }).click();
    await page.getByText('章节草稿加载失败，请重试', { exact: true }).waitFor();
    assert.equal(await content.count(), 0);
    await page.getByRole('button', { name: '重试', exact: true }).click();
    await content.waitFor();
    assert.equal(await content.inputValue(), '尚未发布的修改稿');
    assert.equal(await page.getByRole('button', { name: '发布章节', exact: true }).isDisabled(), true);
    await page.setViewportSize({ width: 1024, height: 900 });
    assert.equal(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth), true);
    if (process.env.LITERATURE_SCREENSHOT) await page.screenshot({ path: process.env.LITERATURE_SCREENSHOT, fullPage: true });
    assert.ok(reads.every(path => path.endsWith('/draft')));
    assert.deepEqual(errors, []);
    console.log('PASS browser: private draft reload, revision, failed-save retention, failed-read retry, hidden publish guard, 1024px layout, no page errors');
    await context.close();
  } finally {
    await browser.close();
  }
})().catch(error => { console.error(error); process.exitCode = 1; });
