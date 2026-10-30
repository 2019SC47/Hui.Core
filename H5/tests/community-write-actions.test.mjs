import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

function read(relativePath) {
  return readFileSync(new URL(`../${relativePath}`, import.meta.url), 'utf-8');
}

const feedDetail = read('src/views/FeedDetailView.vue');
const blogDetail = read('src/views/BlogDetailView.vue');
const topicDetail = read('src/views/TopicDetailView.vue');
const forumView = read('src/views/ForumView.vue');
const subscribedBoards = read('src/views/SubscribedBoardsView.vue');
const pagedList = read('src/composables/usePagedList.ts');
const cursorList = read('src/composables/useCursorList.ts');

function body(source, header) {
  const match = source.match(new RegExp(`async function ${header}\\([^)]*\\)[^{]*\\{([\\s\\S]*?)\\n\\}`));
  assert.ok(match, `缺少 ${header}`);
  return match[1];
}

// 评论/回复输入框的 @enter 与发送按钮走同一个函数，按钮 loading 拦不住键盘连续回车
test('COMM21-01 动态评论发送在途拒绝第二次提交，成功后才清草稿', () => {
  const submit = body(feedDetail, 'submitComment');
  assert.match(submit, /if \(submitting\.value \|\| !requireLogin\(\)\)/, '缺少在途守卫');
  assert.match(submit, /await spaceApi\.addComment\([\s\S]*?draft\.value = '';/, '草稿必须在请求成功后才清空');
  assert.match(submit, /finally \{\s*submitting\.value = false;\s*\}/, '守卫必须在 finally 中复位');
  assert.match(feedDetail, /@enter="submitComment"/);
});

test('COMM21-02 文章评论发送在途拒绝第二次提交', () => {
  const submit = body(blogDetail, 'submitComment');
  assert.match(submit, /if \(submitting\.value \|\| !requireLogin\(\)\)/, '缺少在途守卫');
  assert.match(submit, /await blogApi\.addComment\([\s\S]*?draft\.value = '';/, '草稿必须在请求成功后才清空');
  assert.match(submit, /finally \{\s*submitting\.value = false;\s*\}/, '守卫必须在 finally 中复位');
  assert.match(blogDetail, /@enter="submitComment"/);
});

test('COMM21-03 文章作者关注/取关有在途锁，关系只在成功后刷新', () => {
  const toggle = body(blogDetail, 'toggleFollow');
  assert.match(blogDetail, /const followBusy = ref\(false\)/);
  assert.match(toggle, /if \(!post\.value \|\| followBusy\.value \|\| !requireLogin\(\)\)/, '缺少在途守卫');
  assert.match(toggle, /await socialApi\.(un)?follow\(target\);\s*\}\s*followState\.value = await socialApi\.getFollowState\(target\)/, '关注关系应在写成功后刷新');
  assert.match(toggle, /finally \{\s*followBusy\.value = false;\s*\}/);
});

test('COMM21-04 主题回复与收藏都有在途锁', () => {
  const submit = body(topicDetail, 'submitReply');
  assert.match(submit, /if \(submitting\.value\) \{\s*return;\s*\}/, '回复缺少在途守卫');
  assert.match(submit, /await forumApi\.addReply\([\s\S]*?draft\.value = '';/, '草稿必须在请求成功后才清空');

  const favorite = body(topicDetail, 'toggleFavorite');
  assert.match(topicDetail, /const favoriting = ref\(false\)/);
  assert.match(favorite, /if \(!topic\.value \|\| favoriting\.value \|\| !requireLogin\(\)\)/, '收藏缺少在途守卫');
  assert.match(favorite, /finally \{\s*favoriting\.value = false;\s*\}/);
  assert.match(favorite, /await forumApi\.toggleFavorite\(topicId\);[\s\S]*?topic\.value\.favorited = result\.active;/, '收藏态应在成功后覆写');
});

test('COMM21-05 论坛订阅/取消订阅在途拒绝反向第二次提交', () => {
  const toggle = body(forumView, 'toggleSubscribe');
  assert.match(forumView, /const subscribeBusy = ref\(false\)/);
  assert.match(toggle, /if \(!board \|\| subscribeBusy\.value \|\| !requireLogin\(\)\)/, '缺少在途守卫');
  assert.match(
    toggle,
    /await forumApi\.(un)?subscribeBoard\(board\.id\);[\s\S]*?board\.subscribed = !wasSubscribed;/,
    '订阅态应在本行请求成功后才翻转',
  );
  assert.match(toggle, /finally \{\s*subscribeBusy\.value = false;\s*\}/);
});

test('COMM21-06 订阅列表取消订阅行级在途锁，失败保留该行', () => {
  const unsubscribe = body(subscribedBoards, 'unsubscribe');
  assert.match(subscribedBoards, /const busyId = ref\(''\)/);
  assert.match(unsubscribe, /if \(busyId\.value\) \{\s*return;\s*\}/, '缺少在途守卫');
  assert.match(unsubscribe, /busyId\.value = board\.id;/);
  assert.match(unsubscribe, /await forumApi\.unsubscribeBoard\(board\.id\);\s*boards\.value = boards\.value\.filter/, '移除行必须在请求成功之后');
  assert.match(unsubscribe, /catch \{\s*\/\/[^\n]*\n\s*\} finally \{\s*busyId\.value = '';\s*\}/, '失败要吞住 rejection 并复位');
  assert.match(subscribedBoards, /:disabled="busyId === board\.id"/);
});

// 复核后确认不成立的候选，防止后续改回：取消确认与写请求不得共用一个 catch；分页失败不得锁死 finished
test('COMM21-07 取消确认与写请求分离，分页失败不按「没有更多」收尾', () => {
  const removePost = body(feedDetail, 'removePost');
  assert.match(removePost, /catch \{\s*return;\s*\}\s*await spaceApi\.deletePost/, '确认框取消不能继续发删除请求');
  for (const header of ['removeComment', 'removeReply', 'removeTopic']) {
    const source = header === 'removeComment' ? feedDetail : topicDetail;
    assert.match(body(source, header), /catch \{\s*return;\s*\}\s*await (spaceApi|forumApi)\.delete/, `${header} 的确认与请求应分离`);
  }

  for (const source of [pagedList, cursorList]) {
    const catchBody = source.match(/catch \{([\s\S]*?)\n\s*\} finally/)[1];
    assert.match(catchBody, /error\.value = true;/);
    assert.doesNotMatch(catchBody, /finished\.value = true/, '分页失败置 finished 会让重试失效');
  }
});
