import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const read = (path) => readFileSync(new URL(path, import.meta.url), 'utf8');

const CORE_SPACE_DTOS = read(
  '../../Core/modules/Space/Hui.Core.Space.Application.Contracts/Posts/SpaceDtos.cs',
);
const CORE_TOPIC_CONSTANTS = read('../../Core/modules/Topic/Hui.Core.Topic.Domain.Shared/TopicConstants.cs');

test('Core 的动态保存与详情都带话题字段', () => {
  const saveInput = CORE_SPACE_DTOS.match(/class SaveSpacePostInput[\s\S]*?\n}/)?.[0] ?? '';
  assert.match(saveInput, /List<Guid> TopicIds/);

  const detailDto = CORE_SPACE_DTOS.match(/class SpacePostDetailDto[\s\S]*?\n}/)?.[0] ?? '';
  assert.match(detailDto, /List<Guid> TopicIds/);
  assert.match(detailDto, /List<TopicBriefDto> Topics/);
});

test('H5 动态类型对齐 Core：保存传 topicIds，详情读 topics', () => {
  const types = read('../src/types/space.ts');
  const saveInput = types.match(/interface SaveSpacePostInput \{[\s\S]*?\n}/)?.[0] ?? '';
  assert.match(saveInput, /topicIds: string\[\]/);

  const detailDto = types.match(/interface SpacePostDetailDto[\s\S]*?\n}/)?.[0] ?? '';
  assert.match(detailDto, /topics: TopicBriefDto\[\]/);
});

test('发动态页把选中的话题 Id 一起提交', () => {
  const view = read('../src/views/FeedEditView.vue');
  assert.match(view, /<HashtagPicker v-model="topics" \/>/);
  assert.match(view, /topicIds: topics\.value\.map\(\(item\) => item\.id\)/);
});

test('话题选择器上限跟 Core TopicLimits.MaxTopicsPerTarget 一致', () => {
  const limit = Number(CORE_TOPIC_CONSTANTS.match(/MaxTopicsPerTarget\s*=\s*(\d+)/)?.[1]);
  assert.ok(limit > 0, 'Core 未给出话题绑定上限');

  const picker = read('../src/components/HashtagPicker.vue');
  const local = Number(picker.match(/const MAX_TOPICS = (\d+)/)?.[1]);
  assert.equal(local, limit);
});

test('动态详情把已绑定话题链回话题页', () => {
  const view = read('../src/views/FeedDetailView.vue');
  assert.match(view, /v-for="topic in post\.topics"/);
  assert.match(view, /name: 'hashtag-detail', params: \{ id: topic\.id \}/);
});

test('话题选择器用到的设计令牌都在全局样式里定义过', () => {
  const picker = read('../src/components/HashtagPicker.vue');
  const tokens = new Set([...read('../src/styles/global.css').matchAll(/(--h5-[a-z0-9-]+)\s*:/g)].map((m) => m[1]));
  const used = [...new Set([...picker.matchAll(/var\((--h5-[a-z0-9-]+)\)/g)].map((m) => m[1]))];
  const missing = used.filter((token) => !tokens.has(token));
  assert.deepEqual(missing, [], `未定义的令牌: ${missing.join(', ')}`);
});

test('文章同样绑定话题：保存传 topicIds，编辑回填，详情链回话题页', () => {
  const coreBlogDtos = read('../../Core/modules/Blog/Hui.Core.Blog.Application.Contracts/Posts/BlogDtos.cs');
  assert.match(coreBlogDtos.match(/class SaveBlogPostInput[\s\S]*?\n}/)?.[0] ?? '', /List<Guid> TopicIds/);

  const types = read('../src/types/blog.ts');
  assert.match(types.match(/interface SaveBlogPostInput \{[\s\S]*?\n}/)?.[0] ?? '', /topicIds: string\[\]/);
  assert.match(types.match(/interface BlogPostDetailDto[\s\S]*?\n}/)?.[0] ?? '', /topics: TopicBriefDto\[\]/);

  const edit = read('../src/views/BlogEditView.vue');
  assert.match(edit, /<HashtagPicker v-model="topics" \/>/);
  assert.match(edit, /topics\.value = post\.topics/);
  assert.match(edit, /topicIds: topics\.value\.map\(\(item\) => item\.id\)/);

  const detail = read('../src/views/BlogDetailView.vue');
  assert.match(detail, /v-for="topic in post\.topics"/);
});

test('视频同样绑定话题：保存传 topicIds，编辑回填，详情链回话题页', () => {
  const coreVideoDtos = read('../../Core/modules/Video/Hui.Core.Video.Application.Contracts/VideoDtos.cs');
  assert.match(coreVideoDtos.match(/class SaveVideoInput[\s\S]*?\n}/)?.[0] ?? '', /List<Guid> TopicIds/);
  assert.match(coreVideoDtos.match(/class VideoDetailDto[\s\S]*?\n}/)?.[0] ?? '', /List<TopicBriefDto> Topics/);

  const types = read('../src/types/video.ts');
  assert.match(types.match(/interface SaveVideoInput \{[\s\S]*?\n}/)?.[0] ?? '', /topicIds: string\[\]/);
  assert.match(types.match(/interface VideoDetailDto[\s\S]*?\n}/)?.[0] ?? '', /topics: TopicBriefDto\[\]/);

  const edit = read('../src/views/VideoEditView.vue');
  assert.match(edit, /<HashtagPicker v-model="topics" \/>/);
  assert.match(edit, /topics\.value = item\.topics/);
  assert.match(edit, /topicIds: topics\.value\.map\(\(topic\) => topic\.id\)/);

  const detail = read('../src/views/VideoDetailView.vue');
  assert.match(detail, /v-for="topic in video\.topics"/);
});
