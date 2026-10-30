import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

function read(relativePath) {
  return readFileSync(new URL(`../${relativePath}`, import.meta.url), 'utf-8');
}

const pollCard = read('src/components/PollCard.vue');
const topicDetail = read('src/views/TopicDetailView.vue');

function body(source, header) {
  const match = source.match(new RegExp(`async function ${header}\\([^)]*\\)[^{]*\\{([\\s\\S]*?)\\n\\}`));
  assert.ok(match, `缺少 ${header}`);
  return match[1];
}

test('ECO24-01 投票提交失败吞住 rejection，不再冒未处理异常', () => {
  const submit = body(pollCard, 'submit');
  assert.match(submit, /catch \{/, '提交失败必须有 catch');
  assert.match(submit, /finally \{\s*submitting\.value = false;\s*\}/, '在途锁必须在 finally 中复位');
});

test('ECO24-02 失败走静默恢复：刷新投票定义与我的票，不置整卡 loading', () => {
  const submit = body(pollCard, 'submit');
  assert.match(submit, /await refreshQuietly\(\);/, '失败分支应触发静默恢复');
  assert.match(submit, /await loadAll\(\);/, '成功分支仍走完整刷新');

  const refresh = body(pollCard, 'refreshQuietly');
  assert.match(refresh, /poll\.value = await getPoll\(props\.pollId\)/, '必须重拉投票定义刷新 revision 与窗口状态');
  assert.match(refresh, /getMyBallot\(props\.pollId\)/, '必须重拉我的票，响应丢失时让按钮回到「更新我的投票」');
  assert.match(refresh, /catch \{/, '静默刷新自身失败不能再冒 rejection');
  assert.doesNotMatch(refresh, /loading\.value = true/, '静默刷新不置整卡 loading');
  assert.doesNotMatch(refresh, /loadError\.value = true/, '静默刷新不改错误态');
});

test('ECO24-03 静默恢复不清用户已选项', () => {
  const refresh = body(pollCard, 'refreshQuietly');
  assert.doesNotMatch(refresh, /selected\.value =/, '票没写成时保留已选让用户直接重试');
  const loadAll = body(pollCard, 'loadAll');
  assert.match(loadAll, /selected\.value = nextBallot/, '整卡刷新重置已选的能力只保留在 loadAll 内');
});

test('ECO24-04 话题详情重试会重新拉投票绑定，mounted 不再单独拉一次', () => {
  const load = body(topicDetail, 'load');
  assert.match(load, /void loadPollBinding\(\);/, 'load 内应触发绑定查询');
  assert.match(
    topicDetail,
    /onMounted\(\(\) => \{\s*void load\(\);\s*\}\);/,
    'mounted 只走 load，避免绑定查询双份请求',
  );
  const binding = body(topicDetail, 'loadPollBinding');
  assert.match(binding, /catch\(\(\) => null\)/, '未绑定或查询失败按无投票处理');
});
