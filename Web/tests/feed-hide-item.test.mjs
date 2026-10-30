import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const home = readFileSync(new URL('../src/views/HomeView.vue', import.meta.url), 'utf8');
const recommendApi = readFileSync(new URL('../src/api/modules/recommend.ts', import.meta.url), 'utf8');
const coreController = readFileSync(
  new URL('../../Core/modules/Recommend/Hui.Core.Recommend.HttpApi/Controllers/RecommendController.cs', import.meta.url),
  'utf8',
);

test('WEB24-ECO 隐藏推荐端点与 Core 一致，不自造路由', () => {
  assert.match(
    coreController,
    /\[HttpPost\("items\/\{contentType\}\/\{contentId:guid\}\/hide"\)\]/,
    'Core 缺少隐藏推荐端点',
  );
  assert.match(
    recommendApi,
    /export async function hideRecommendItem\(contentType: string, contentId: string\): Promise<void> \{\s*await http\.post<void, void>\(\s*`\/v1\/recommend\/items\/\$\{encodeURIComponent\(contentType\)\}\/\$\{encodeURIComponent\(contentId\)\}\/hide`/,
    '隐藏接口路径与 Core 不符',
  );
});

test('WEB24-ECO Feed 卡片提供「不感兴趣」入口，请求期按钮禁用', () => {
  assert.match(home, /import \{ getRecommendHome, hideRecommendItem, reportRecommendEvents \} from '@\/api\/modules\/recommend';/);
  assert.match(home, /class="meta-hide"/, 'Feed 卡片缺少不感兴趣入口');
  assert.match(home, /:disabled="hidingKeys\.has\(itemKey\(item\)\)"/, '在途请求未禁用按钮');
  assert.match(home, /@click="hideItem\(item\)"/);
});

test('WEB24-ECO 隐藏用行级锁防重复提交，成功才移出卡片', () => {
  const body = home.slice(home.indexOf('const hidingKeys'), home.indexOf('function getContentBadge'));
  assert.match(body, /if \(hidingKeys\.value\.has\(key\)\) return;/, '同一张卡在途时未早退');
  assert.match(body, /await hideRecommendItem\(item\.contentType, item\.contentId\);/);
  // 先请求成功，再从当前流移除，最后才提示成功
  assert.ok(
    body.indexOf('await hideRecommendItem') < body.indexOf('feedItems.value = feedItems.value.filter') &&
      body.indexOf('feedItems.value = feedItems.value.filter') < body.indexOf("ElMessage.success('已减少此类内容推荐')"),
    '成功提示与卡片移除顺序不符合「成功才移出」',
  );
  assert.match(body, /finally \{\s*hidingKeys\.value\.delete\(key\);\s*\}/, '行级锁未释放');
});

test('WEB24-ECO 隐藏失败不伪报成功，也不重复弹错', () => {
  const body = home.slice(home.indexOf('async function hideItem'), home.indexOf('function getContentBadge'));
  assert.match(body, /catch \{\s*\/\* 拦截器已统一提示 \*\/\s*\}/, '失败臂不应自行弹错');
  assert.doesNotMatch(body, /ElMessage\.error\(/, '失败提示应由统一拦截器给出');
  // 失败路径没有把卡片移出：移除语句只在 try 成功臂出现一次
  const removeCount = (body.match(/feedItems\.value = feedItems\.value\.filter/g) || []).length;
  assert.equal(removeCount, 1, '卡片移除必须只在成功臂发生');
});

test('WEB24-ECO 触屏端入口常显并可点击，桌面端悬停出现', () => {
  assert.match(home, /\.feed-card:hover \.meta-hide,\s*\.meta-hide:focus-visible \{\s*opacity: 1;/);
  assert.match(home, /@media \(pointer: coarse\) \{\s*\.load-more-btn, \.meta-author \{ min-height: 44px; \}\s*\.meta-hide \{ opacity: 1;/);
});
