import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

function read(relativePath) {
  return readFileSync(new URL(relativePath, import.meta.url), 'utf8');
}

function section(source, startMarker, endMarker) {
  const start = source.indexOf(startMarker);
  const end = source.indexOf(endMarker, start + startMarker.length);
  assert.ok(start >= 0, `missing ${startMarker}`);
  return source.slice(start, end >= 0 ? end : undefined);
}

test('评论草稿只在父级确认成功后清空，且在途提交不可重复', () => {
  const source = read('../src/components/CommentList.vue');

  assert.match(source, /if \(submitting\.value\) return;/);
  assert.match(source, /const succeeded = await new Promise<boolean>\(\(resolve\) => \{/);
  assert.match(source, /emit\(\s*'add',[\s\S]*?resolve,\s*\)/);

  const guardIndex = source.indexOf('if (!succeeded) return;');
  const clearIndex = source.indexOf("content.value = '';");
  assert.ok(guardIndex > 0, 'must check the parent result before clearing');
  assert.ok(clearIndex > guardIndex, 'draft must not be cleared before the request succeeds');
});

test('博客与动态评论提交把失败/未登录和成功分别回传给评论组件', () => {
  for (const path of ['../src/views/blog/BlogDetailView.vue', '../src/views/space/SpaceView.vue']) {
    const source = read(path);
    assert.match(source, /handleCommentAdd\([^)]*done: \(succeeded: boolean\) => void/);

    const apiIndex = source.indexOf('await addComment(');
    const failedIndex = source.indexOf('done(false);', apiIndex);
    const succeededIndex = source.indexOf('done(true);');
    assert.ok(apiIndex > 0, `${path} must call addComment`);
    assert.ok(failedIndex > apiIndex, `${path} must report request failure`);
    assert.ok(succeededIndex > failedIndex, `${path} must report success after the request`);
  }

  // 动态页通过内联箭头转发事件，必须把 done 继续传给 handler
  const spaceView = read('../src/views/space/SpaceView.vue');
  assert.match(spaceView, /@add="\(payload, done\) => handleCommentAdd\(post\.id, payload, done\)"/);
});

test('动态流评论加载失败不再显示为「暂无评论」，提供重试且防止并发', () => {
  const source = read('../src/views/DynamicView.vue');
  const loadComments = section(source, 'async function loadComments', 'async function handleAddComment');

  assert.match(loadComments, /if \(commentsLoading\.value\[postId\]\) return;/);
  assert.match(loadComments, /commentsError\.value\[postId\] = '评论加载失败，请重试'/);
  assert.ok(!loadComments.includes('commentsMap.value[postId] = []'), 'failure must not overwrite comments with an empty list');

  assert.match(source, /v-else-if="commentsError\[post\.id\]"/);
  assert.match(source, /@click="loadComments\(post\.id\)"/);
});

test('动态流发布、点赞、评论写操作都有在途锁且不重复提示错误', () => {
  const source = read('../src/views/DynamicView.vue');

  assert.match(source, /if \(publishing\.value\) return;/);
  assert.match(source, /if \(likingMap\.value\[item\.id\]\) return;/);
  assert.match(source, /if \(commentSubmitting\.value\[item\.id\]\) return;/);
  assert.match(source, /:disabled="likingMap\[post\.id\]"/);
  assert.ok(!source.includes('ElMessage.error'), 'http interceptor already reports request errors');
});

test('个人空间点赞按动态 ID 加锁，避免连点把 toggle 结果打反', () => {
  const source = read('../src/views/space/SpaceView.vue');

  assert.match(source, /const likingIds = ref\(new Set<string>\(\)\)/);
  assert.match(source, /if \(!requireLogin\(\) \|\| likingIds\.value\.has\(post\.id\)\) return;/);
  assert.match(source, /likingIds\.value\.add\(post\.id\)/);
  assert.match(source, /likingIds\.value\.delete\(post\.id\)/);
  assert.match(source, /:disabled="likingIds\.has\(post\.id\)"/);
});

test('关注写操作成功但状态刷新失败时保持正确的关注按钮方向', () => {
  const source = read('../src/views/space/SpaceView.vue');
  const handleFollow = section(source, 'async function handleFollow', 'async function handleBlock');

  assert.match(handleFollow, /const shouldFollow = !following\.value;/);
  assert.match(handleFollow, /await loadFollowInfo\(\);/);
  assert.match(handleFollow, /if \(!followState\.value && auth\.isLogin && routeUserId\.value === targetUserId\)/);
  assert.match(handleFollow, /isFollowing: shouldFollow/);
  assert.match(handleFollow, /followSubmitting\.value = false/);
});

test('社区删除确认框取消只 return，未与请求失败共用 catch', () => {
  const blog = read('../src/views/blog/BlogDetailView.vue');
  assert.match(blog, /\} catch \{\s*return;\s*\}\s*await deletePost\(/);

  const forum = read('../src/views/forum/ForumTopicView.vue');
  assert.match(forum, /\} catch \{\s*return;\s*\}\s*await deleteTopic\(/);
  assert.match(forum, /\} catch \{\s*return;\s*\}\s*await deleteReply\(/);
});
