import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const history = readFileSync(new URL('../src/views/HistoryView.vue', import.meta.url), 'utf8');
const favorites = readFileSync(new URL('../src/views/FavoritesView.vue', import.meta.url), 'utf8');
const recommend = readFileSync(
  new URL('../../Core/modules/Recommend/Hui.Core.Recommend.Application/RecommendService.cs', import.meta.url),
  'utf8',
);
const recommendConstants = readFileSync(
  new URL('../../Core/modules/Recommend/Hui.Core.Recommend.Domain.Shared/RecommendConstants.cs', import.meta.url),
  'utf8',
);

function section(source, startMarker, endMarker) {
  const start = source.indexOf(startMarker);
  assert.ok(start >= 0, `missing ${startMarker}`);
  const end = source.indexOf(endMarker, start);
  assert.ok(end > start, `missing ${endMarker}`);
  return source.slice(start, end);
}

test('活动聚合只有 blog/forum/space/video，space 的 contentId 是动态 id', () => {
  assert.match(recommendConstants, /public const string Blog = "blog";/, '内容类型常量已变化，跳转映射需重新核对');
  assert.match(recommendConstants, /public const string Video = "video";/, '内容类型常量已变化，跳转映射需重新核对');
  assert.match(
    recommend,
    /ContentType = RecommendContentTypes\.Space, ContentId = x\.PostId/,
    'space 记录的 ContentId 不是动态 id，收藏/历史跳转需重新核对',
  );
});

test('历史页按内容类型跳转，space 走作者空间且不再回退视频页', () => {
  const open = section(history, 'function openItem(', 'function clearAll(');

  assert.match(open, /if \(!item\.available\) \{[\s\S]{0,80}?return;/, '失效条目未拦截');
  assert.match(open, /router\.push\(`\/space\/\$\{item\.authorId\}`\)/, 'space 未按作者 id 跳转');
  assert.doesNotMatch(open, /\/space\/\$\{item\.contentId\}/, 'space 仍把动态 id 当 userId');
  assert.match(open, /ElMessage\.info\('该内容暂不支持在网页端打开'\)/, '未知类型缺少明确提示');

  const fallback = open.slice(open.lastIndexOf('} else {'));
  assert.doesNotMatch(fallback, /\/video\//, '未知类型仍回退到视频页');

  assert.match(history, /available: x\.available !== false/, '历史映射未透传 available');
  assert.match(history, /authorId: x\.authorId \|\| null/, '历史映射未透传 authorId');
  assert.match(history, /:class="\{ 'is-dead': !item\.available \}"/, '历史列表未标记失效条目');
  assert.match(history, /<span v-if="!item\.available" class="row-dead">已失效<\/span>/, '历史缺少失效标签');
});

test('收藏页 space 走作者空间，未知类型只提示不误跳', () => {
  const open = section(favorites, 'function openItem(', 'async function removeItem(');

  assert.match(open, /if \(!item\.available\) \{[\s\S]{0,80}?return;/, '失效条目未拦截');
  assert.match(open, /router\.push\(`\/space\/\$\{item\.authorId\}`\)/, 'space 未按作者 id 跳转');
  assert.doesNotMatch(open, /\/space\/\$\{item\.contentId\}/, 'space 仍把动态 id 当 userId');
  assert.match(open, /ElMessage\.info\('该内容暂不支持在网页端打开'\)/, '未知类型缺少明确提示');

  const fallback = open.slice(open.lastIndexOf('} else {'));
  assert.doesNotMatch(fallback, /\/video\//, '未知类型仍回退到视频页');

  assert.match(favorites, /available: x\.available !== false/, '收藏映射未透传 available');
  assert.match(favorites, /authorId: x\.authorId \|\| null/, '收藏映射未透传 authorId');
  assert.match(favorites, /<span v-if="!item\.available" class="item-dead">已失效<\/span>/, '收藏卡片缺少失效标签');
});

test('收藏夹切换按票号丢弃迟到响应，文件夹失败可见且可重试', () => {
  const loadItems = section(favorites, 'async function loadItems(', 'function openFolder(');

  assert.match(favorites, /let itemsTicket = 0/, '收藏内容缺少票号');
  assert.match(loadItems, /const ticket = \+\+itemsTicket;/, '收藏内容未生成票号');
  assert.match(loadItems, /const folderId = activeId\.value;/, '未在请求前固定收藏夹 id');
  assert.equal((loadItems.match(/if \(ticket !== itemsTicket\) return;/g) ?? []).length, 2, '两处请求未校验票号');
  assert.match(loadItems, /if \(ticket === itemsTicket\) \{[\s\S]{0,120}?error\.value = true;/, '失败态未按票号判定');
  assert.match(loadItems, /if \(ticket === itemsTicket\) loading\.value = false;/, 'loading 未按票号复位');
  assert.doesNotMatch(loadItems, /getFavoriteFolderItems\(activeId\.value/, '回写仍可能用切换后的收藏夹 id');

  const loadData = section(favorites, 'async function loadData(', 'let itemsTicket');
  assert.match(loadData, /folderError\.value = true;/, '收藏夹列表失败未置错误态');
  assert.match(favorites, /<p v-if="folderError" class="folder-error">/, '侧栏缺少收藏夹失败提示');
  assert.match(favorites, /class="folder-retry" @click="loadData"/, '收藏夹失败缺少重试');
});

test('「全部收藏」不再无端点提示成功', () => {
  const remove = section(favorites, 'async function removeItem(', 'async function createFolder(');

  assert.match(remove, /if \(activeId\.value === '0'\) \{[\s\S]{0,120}?return;/, '全部收藏分支未提前返回');
  assert.match(remove, /请到内容页取消收藏/, '全部收藏分支缺少明确提示');

  const guard = remove.slice(0, remove.indexOf('try {'));
  assert.doesNotMatch(guard, /ElMessage\.success/, '全部收藏分支仍提示成功');
  assert.doesNotMatch(guard, /removeFavoriteFolderItem/, '全部收藏分支仍调用收藏夹接口');
});
