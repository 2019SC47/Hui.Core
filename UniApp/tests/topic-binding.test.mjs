import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const read = (path) => readFileSync(new URL(path, import.meta.url), 'utf8');

const CORE_SPACE = read('../../Core/modules/Space/Hui.Core.Space.Application.Contracts/Posts/SpaceDtos.cs');
const CORE_BLOG = read('../../Core/modules/Blog/Hui.Core.Blog.Application.Contracts/Posts/BlogDtos.cs');
const CORE_FORUM = read('../../Core/modules/Forum/Hui.Core.Forum.Application.Contracts/Topics/ForumDtos.cs');
const CORE_TOPIC_LIMITS = read('../../Core/modules/Topic/Hui.Core.Topic.Domain.Shared/TopicConstants.cs');

const bodyOf = (text, name) => text.match(new RegExp(`(?:class|interface) ${name}[\\s\\S]*?\\n}`))?.[0] ?? '';

test('Core 三类内容保存都收 TopicIds，详情都回 Topics', () => {
  for (const [text, save, detail] of [
    [CORE_SPACE, 'SaveSpacePostInput', 'SpacePostDetailDto'],
    [CORE_BLOG, 'SaveBlogPostInput', 'BlogPostDetailDto'],
    [CORE_FORUM, 'SaveForumTopicInput', 'ForumTopicDetailDto'],
  ]) {
    assert.match(bodyOf(text, save), /List<Guid> TopicIds/, `${save} 未收 TopicIds`);
    assert.match(bodyOf(text, detail), /List<TopicBriefDto> Topics/, `${detail} 未回 Topics`);
  }
});

test('UniApp 三个保存输入都带 topicIds，三个详情都带 topics', () => {
  const cases = [
    ['../src/api/space.ts', 'SaveSpacePostInput', 'SpacePostDetail'],
    ['../src/api/blog.ts', 'SaveBlogPostInput', 'BlogPostDetail'],
    ['../src/api/forum.ts', 'SaveForumTopicInput', 'ForumTopicDetail'],
  ];
  for (const [path, save, detail] of cases) {
    const text = read(path);
    assert.match(bodyOf(text, save), /topicIds: string\[\]/, `${save} 缺 topicIds`);
    assert.match(bodyOf(text, detail), /topics: TopicBrief\[\]/, `${detail} 缺 topics`);
  }
});

test('三个发布页都把选中话题 Id 交给保存接口', () => {
  for (const path of ['../src/pages/space/post.vue', '../src/pages/blog/editor.vue', '../src/pages/forum/post.vue']) {
    const view = read(path);
    assert.match(view, /<hashtag-picker v-model="topics"/, `${path} 未挂选择器`);
    assert.match(view, /topicIds: topics\.value\.map\(\(topic\) => topic\.id\)/, `${path} 未提交 topicIds`);
  }
});

test('编辑态按详情回填话题，详情页回显话题', () => {
  assert.match(read('../src/pages/space/post.vue'), /topics\.value = post\.topics/);
  assert.match(read('../src/pages/blog/editor.vue'), /topics\.value = detail\.topics/);
  assert.match(read('../src/pages/forum/post.vue'), /topics\.value = detail\.topics/);

  assert.match(read('../src/pages/space/detail.vue'), /<topic-chips :topics="post\.topics" \/>/);
  assert.match(read('../src/pages/blog/detail.vue'), /<topic-chips :topics="post\.topics" \/>/);
  assert.match(read('../src/pages/forum/detail.vue'), /<topic-chips :topics="topic\.topics" \/>/);
});

test('话题选择器上限与 Core TopicLimits.MaxTopicsPerTarget 一致', () => {
  const limit = Number(CORE_TOPIC_LIMITS.match(/MaxTopicsPerTarget\s*=\s*(\d+)/)?.[1]);
  assert.ok(limit > 0, 'Core 未给出话题绑定上限');
  const picker = read('../src/components/hashtag-picker/hashtag-picker.vue');
  assert.equal(Number(picker.match(/const MAX_TOPICS = (\d+)/)?.[1]), limit);
});

test('话题 chip 跳的是话题详情页，不是论坛主题页', () => {
  const chips = read('../src/components/topic-chips/topic-chips.vue');
  assert.match(chips, /\/pages\/hashtag\/detail\?id=/);
  assert.doesNotMatch(chips, /\/pages\/forum\/detail/);
});

test('选择器搜索走 /api/v2/topics 且不回传页码', () => {
  const picker = read('../src/components/hashtag-picker/hashtag-picker.vue');
  assert.match(picker, /listTopics\(/);
  assert.doesNotMatch(picker, /pageIndex/);
});
