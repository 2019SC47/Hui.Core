import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const history = readFileSync(new URL('../src/views/ActivityListView.vue', import.meta.url), 'utf8');
const row = readFileSync(new URL('../src/components/ActivityRow.vue', import.meta.url), 'utf8');
const forum = readFileSync(new URL('../src/views/ForumFavoritesView.vue', import.meta.url), 'utf8');
const folder = readFileSync(new URL('../src/views/FavoriteFolderDetailView.vue', import.meta.url), 'utf8');

function bodyOf(source, signature) {
  const matched = source.match(new RegExp(`async function ${signature} \\{([\\s\\S]*?)\\n\\}`));
  assert.ok(matched, `缺少 ${signature}`);
  return matched[1];
}

test('H524-ECO 历史删除和清空失败不改列表，并挡住第二次提交', () => {
  const remove = bodyOf(history, 'removeHistoryRow\\(item: UserContentActivityDto\\)');
  const clear = bodyOf(history, 'clearAllHistory\\(\\)');
  assert.match(remove, /if \(historyBusy\.value \|\| removingKey\.value\) \{\s*return;\s*\}/);
  assert.match(clear, /if \(historyBusy\.value \|\| removingKey\.value\) \{\s*return;\s*\}/);
  assert.ok(remove.indexOf('await activityApi.removeHistory') < remove.indexOf('drop('));
  assert.match(remove, /\} catch \{[\s\S]*?失败保留这条记录/);
  assert.doesNotMatch(remove.slice(remove.lastIndexOf('} catch')), /drop\(/);
  assert.match(clear, /historyBusy\.value = true/);
  assert.ok(clear.indexOf('await activityApi.clearHistory') < clear.indexOf("contentType.value = ''"));
  assert.doesNotMatch(clear.slice(clear.lastIndexOf('} catch')), /contentType\.value|reload\(/);
  assert.match(history, /:disabled="historyBusy \|\| !!removingKey"/);
  assert.match(history, /historyBusy \? '正在清空' : '清空全部'/);
  assert.match(row, /:disabled="removing"/);
  assert.match(row, /removing \? '正在删除' : '删除'/);
});

test('H524-ECO 论坛取消收藏失败保留该行，成功提示在写入之后', () => {
  const unfavorite = bodyOf(forum, 'unfavorite\\(topic: ForumFavoriteDto\\)');
  assert.ok(unfavorite.indexOf('await forumApi.toggleFavorite') < unfavorite.indexOf("showToast('已取消收藏')"));
  assert.match(unfavorite, /\} catch \{[\s\S]*?失败保留这行收藏[\s\S]*?\} finally \{\s*busyId\.value = '';\s*\}/);
  assert.doesNotMatch(unfavorite.slice(unfavorite.lastIndexOf('} catch')), /drop\(|showToast/);
  assert.match(forum, /busyId === topic\.id \? '正在取消' : '取消收藏'/);
});

test('H524-ECO 收藏夹候选失败不是空列表，加入和移出失败不报成功', () => {
  assert.doesNotMatch(folder, /:error="false"/);
  assert.match(folder, /:error="candidateError"/);
  assert.match(folder, /@retry="openPicker"/);
  const openPicker = bodyOf(folder, 'openPicker\\(\\): Promise<void>');
  assert.match(openPicker, /catch \{[\s\S]*?candidateError\.value = true/);
  const add = bodyOf(folder, 'add\\(item: UserContentActivityDto\\): Promise<void>');
  const remove = bodyOf(folder, 'remove\\(item: UserContentActivityDto\\): Promise<void>');
  assert.ok(add.indexOf('await activityApi.addFavoriteFolderItem') < add.indexOf("showToast('已加入收藏夹')"));
  assert.ok(add.indexOf('await reload()') < add.indexOf('candidates.value = candidates.value.filter'));
  assert.doesNotMatch(add.slice(add.indexOf('catch')), /showToast|candidates\.value =/);
  assert.ok(remove.indexOf('await activityApi.removeFavoriteFolderItem') < remove.indexOf("showToast('已移出收藏夹')"));
  assert.doesNotMatch(remove.slice(remove.indexOf('catch')), /drop\(|showToast/);
  assert.match(folder, /actingKey === `\$\{item\.contentType\}-\$\{item\.contentId\}` \? '正在移出' : '移出收藏夹'/);
});
