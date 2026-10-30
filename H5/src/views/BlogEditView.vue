<script setup lang="ts">
import { onMounted, ref } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import { showToast, type UploaderFileListItem } from 'vant';

import * as blogApi from '@/api/modules/blog';
import * as storageApi from '@/api/modules/storage';
import HashtagPicker from '@/components/HashtagPicker.vue';
import { useNavBack } from '@/composables/useNavBack';
import type { BlogTagDto } from '@/types/blog';
import type { TopicBriefDto } from '@/types/topic';

const route = useRoute();
const router = useRouter();
const goBack = useNavBack();

const postId = typeof route.params.id === 'string' ? route.params.id : '';
const title = ref('');
const summary = ref('');
const content = ref('');
const cover = ref('');
const tags = ref<BlogTagDto[]>([]);
const picked = ref<string[]>([]);
/** 绑定的话题；只提交 Id，标题编码由 Core 按绑定关系回填 */
const topics = ref<TopicBriefDto[]>([]);
const saving = ref(false);
const loading = ref(false);

const coverItems = ref<UploaderFileListItem[]>([]);

onMounted(async () => {
  loading.value = true;
  try {
    tags.value = await blogApi.getTags().catch(() => []);
    if (postId) {
      const post = await blogApi.getPost(postId);
      title.value = post.title;
      summary.value = post.summary ?? '';
      content.value = post.content;
      cover.value = post.cover ?? '';
      picked.value = post.tags.map((tag) => tag.id);
      topics.value = post.topics;
      if (cover.value) {
        coverItems.value = [{ url: cover.value, status: 'done', message: '' }];
      }
    }
  } catch {
    showToast('文章读取失败，请返回重试');
  } finally {
    loading.value = false;
  }
});

function toggleTag(id: string) {
  picked.value = picked.value.includes(id) ? picked.value.filter((item) => item !== id) : [...picked.value, id];
}

/** 封面走公开 Storage 文件，列表页直接用 contentUrl 展示 */
async function afterRead(item: UploaderFileListItem | UploaderFileListItem[]) {
  const target = (Array.isArray(item) ? item : [item])[0];
  if (!target?.file) {
    return;
  }
  target.status = 'uploading';
  target.message = '上传中';
  try {
    const result = await storageApi.uploadImage(target.file);
    target.status = 'done';
    target.message = '';
    target.url = result.contentUrl;
    cover.value = result.contentUrl;
  } catch {
    target.status = 'failed';
    target.message = '上传失败';
  }
}

function clearCover() {
  cover.value = '';
  coverItems.value = [];
}

async function save(status: number) {
  if (!title.value.trim()) {
    showToast('先给文章起个标题');
    return;
  }
  if (!content.value.trim()) {
    showToast('正文还空着');
    return;
  }
  if (coverItems.value.some((item) => item.status === 'uploading')) {
    showToast('封面还在上传');
    return;
  }
  saving.value = true;
  try {
    await blogApi.savePost({
      id: postId || null,
      title: title.value.trim(),
      summary: summary.value.trim() || null,
      content: content.value,
      cover: cover.value || null,
      status,
      tagIds: picked.value,
      topicIds: topics.value.map((item) => item.id),
    });
    showToast(status === 1 ? '已发布' : '已存进草稿');
    void router.replace({ name: 'blog', query: status === 1 ? {} : { scope: 'mine' } });
  } finally {
    saving.value = false;
  }
}
</script>

<template>
  <div class="write-page">
    <van-nav-bar :title="postId ? '编辑文章' : '写文章'" left-arrow fixed placeholder @click-left="goBack" />

    <div class="write-body">
      <van-field v-model="title" label="标题" placeholder="一句话说清这篇" maxlength="120" show-word-limit />
      <van-field
        v-model="summary"
        label="摘要"
        type="textarea"
        rows="2"
        autosize
        placeholder="列表里展示的那两行"
        maxlength="200"
        show-word-limit
      />
      <van-field
        v-model="content"
        label="正文"
        type="textarea"
        rows="10"
        autosize
        placeholder="按纯文本保存，换行会保留"
        maxlength="20000"
        show-word-limit
      />

      <div class="write-block">
        <p class="write-label">封面</p>
        <div class="write-cover-row">
          <van-uploader v-model="coverItems" :max-count="1" :after-read="afterRead" @removed="clearCover" />
          <span v-if="loading" class="write-hint">文章读取中…</span>
        </div>
      </div>

      <div v-if="tags.length" class="write-block">
        <p class="write-label">标签</p>
        <div class="write-tags">
          <button
            v-for="tag in tags"
            :key="tag.id"
            type="button"
            class="chip write-tag"
            :class="{ 'chip--accent': picked.includes(tag.id) }"
            @click="toggleTag(tag.id)"
          >
            {{ tag.name }}
          </button>
        </div>
      </div>

      <HashtagPicker v-model="topics" />

      <div class="write-actions">
        <van-button round type="default" :loading="saving" @click="save(0)">存草稿</van-button>
        <van-button round type="primary" :loading="saving" @click="save(1)">发布</van-button>
      </div>
    </div>
  </div>
</template>

<style scoped>
.write-page {
  min-height: 100%;
  padding-bottom: var(--h5-page-bottom);
  background: var(--h5-bg);
}

.write-body {
  margin: var(--h5-gap-md) var(--h5-gap-lg) 0;
  overflow: hidden;
  background: var(--h5-card);
  border-radius: var(--h5-radius-card);
}

.write-block {
  padding: var(--h5-gap-md);
  border-top: 1px solid var(--h5-hairline);
}

.write-label {
  margin: 0 0 var(--h5-gap-sm);
  color: var(--h5-text-secondary);
  font-size: 13px;
}

.write-cover-row {
  display: flex;
  align-items: center;
  gap: var(--h5-gap-md);
}

.write-hint {
  color: var(--h5-text-tertiary);
  font-size: 12px;
}

.write-tags {
  display: flex;
  flex-wrap: wrap;
  gap: var(--h5-gap-sm);
}

.write-tag {
  min-height: 32px;
  padding: 0 var(--h5-gap-md);
  border: 0;
  font-size: 13px;
}

.write-actions {
  display: flex;
  gap: var(--h5-gap-md);
  padding: var(--h5-gap-md);
  border-top: 1px solid var(--h5-hairline);
}

.write-actions .van-button {
  flex: 1;
  height: 40px;
}
</style>
