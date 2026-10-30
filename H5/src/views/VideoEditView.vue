<script setup lang="ts">
import { onBeforeUnmount, onMounted, ref } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import { showToast, type UploaderFileListItem } from 'vant';

import * as storageApi from '@/api/modules/storage';
import * as videoApi from '@/api/modules/video';
import { useNavBack } from '@/composables/useNavBack';
import HashtagPicker from '@/components/HashtagPicker.vue';
import type { TopicBriefDto } from '@/types/topic';
import type { VideoCategoryDto } from '@/types/video';
import { formatDuration } from '@/utils/format';

const route = useRoute();
const router = useRouter();
const goBack = useNavBack();

const videoId = typeof route.params.id === 'string' ? route.params.id : '';
const title = ref('');
const description = ref('');
const videoUrl = ref('');
const videoName = ref('');
const durationSeconds = ref(0);
const cover = ref('');
const tagInput = ref('');
const tags = ref<string[]>([]);
/** 绑定的话题；只提交 Id，标题编码由 Core 按绑定关系回填 */
const topics = ref<TopicBriefDto[]>([]);
const categories = ref<VideoCategoryDto[]>([]);
const categoryId = ref('');
const danmakuEnabled = ref(true);
const uploading = ref(false);
const saving = ref(false);
const loading = ref(false);
const fileInput = ref<HTMLInputElement | null>(null);
const coverItems = ref<UploaderFileListItem[]>([]);
let previewUrl = '';

/** 对齐 Core 的 Storage:Ftp:MaxFileSizeMb 默认 200MB；传输层 210MB 只是余量，超业务上限服务端仍会拒 */
const MAX_VIDEO_MB = 200;

onMounted(async () => {
  void videoApi
    .getCategories()
    .then((list) => {
      categories.value = list;
      // Core 只接受启用中的分类，草稿里的旧 id 要先清掉，否则保存会被服务端拒
      if (categoryId.value && !list.some((item) => item.id === categoryId.value)) {
        categoryId.value = '';
      }
    })
    .catch(() => undefined);
  if (!videoId) {
    return;
  }
  loading.value = true;
  try {
    const item = await videoApi.getVideo(videoId);
    title.value = item.title;
    description.value = item.description ?? '';
    videoUrl.value = item.videoUrl;
    videoName.value = '已上传的视频';
    durationSeconds.value = item.durationSeconds;
    cover.value = item.cover ?? '';
    tags.value = [...item.tags];
    topics.value = item.topics;
    categoryId.value = item.categoryId ?? '';
    danmakuEnabled.value = item.danmakuEnabled;
    if (cover.value) {
      coverItems.value = [{ url: cover.value, status: 'done', message: '' }];
    }
  } catch {
    showToast('视频读取失败，请返回重试');
  } finally {
    loading.value = false;
  }
});

onBeforeUnmount(() => {
  if (previewUrl) {
    URL.revokeObjectURL(previewUrl);
  }
});

/**
 * 时长由浏览器读本地文件元数据得到：Core 的 durationSeconds 是入参，
 * 上传前就能拿到，省掉一个服务端探测接口。
 */
async function onFileChange(event: Event) {
  const file = (event.target as HTMLInputElement).files?.[0];
  if (!file) {
    return;
  }
  if (file.size > MAX_VIDEO_MB * 1024 * 1024) {
    showToast(`视频超过 ${MAX_VIDEO_MB}MB，请压缩后再投稿`);
    (event.target as HTMLInputElement).value = '';
    return;
  }
  uploading.value = true;
  videoName.value = file.name;
  try {
    durationSeconds.value = await readDuration(file);
    const result = await storageApi.uploadMedia(file);
    videoUrl.value = result.contentUrl;
    showToast('视频已上传');
  } catch {
    videoName.value = '';
    durationSeconds.value = 0;
  } finally {
    uploading.value = false;
    // 允许再次选同一个文件
    (event.target as HTMLInputElement).value = '';
  }
}

function readDuration(file: File): Promise<number> {
  return new Promise((resolve) => {
    const element = document.createElement('video');
    previewUrl = URL.createObjectURL(file);
    element.preload = 'metadata';
    element.onloadedmetadata = () => {
      const seconds = Number.isFinite(element.duration) ? Math.round(element.duration) : 0;
      URL.revokeObjectURL(previewUrl);
      previewUrl = '';
      resolve(seconds);
    };
    element.onerror = () => {
      URL.revokeObjectURL(previewUrl);
      previewUrl = '';
      resolve(0);
    };
    element.src = previewUrl;
  });
}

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

function addTag() {
  const value = tagInput.value.trim().replace(/^#/, '');
  if (!value) {
    return;
  }
  if (!tags.value.includes(value)) {
    tags.value.push(value);
  }
  tagInput.value = '';
}

function removeTag(tag: string) {
  tags.value = tags.value.filter((item) => item !== tag);
}

function selectCategory(id: string) {
  categoryId.value = categoryId.value === id ? '' : id;
}

async function save(status: number) {
  if (!title.value.trim()) {
    showToast('先给视频起个标题');
    return;
  }
  if (!videoUrl.value) {
    showToast('还没有选择视频文件');
    return;
  }
  if (uploading.value) {
    showToast('视频还在上传');
    return;
  }
  saving.value = true;
  try {
    await videoApi.saveVideo({
      id: videoId || null,
      title: title.value.trim(),
      cover: cover.value || null,
      description: description.value.trim() || null,
      videoUrl: videoUrl.value,
      durationSeconds: durationSeconds.value,
      categoryId: categoryId.value || null,
      tags: tags.value,
      topicIds: topics.value.map((topic) => topic.id),
      status,
      danmakuEnabled: danmakuEnabled.value,
    });
    showToast(status === 1 ? '已发布' : '已存进草稿');
    void router.replace({ name: 'video', query: status === 1 ? {} : { scope: 'mine' } });
  } finally {
    saving.value = false;
  }
}
</script>

<template>
  <div class="write-page">
    <van-nav-bar :title="videoId ? '编辑视频' : '投稿视频'" left-arrow fixed placeholder @click-left="goBack" />

    <div class="write-body">
      <van-field v-model="title" label="标题" placeholder="一句话说清这条视频" maxlength="200" show-word-limit />
      <van-field
        v-model="description"
        label="简介"
        type="textarea"
        rows="3"
        autosize
        placeholder="补充说明、时间轴或参考资料"
      />

      <div class="write-block">
        <p class="write-label">视频文件</p>
        <button type="button" class="write-file" :disabled="uploading" @click="fileInput?.click()">
          <van-icon name="video" />
          <span>{{ uploading ? '上传中…' : videoName || '选择本地视频' }}</span>
        </button>
        <!-- 播放走公开直链，隐藏域只负责取文件 -->
        <input
          ref="fileInput"
          class="write-file-input"
          type="file"
          accept="video/*"
          @change="onFileChange"
        />
        <p class="write-hint">
          {{ durationSeconds ? `时长 ${formatDuration(durationSeconds)}` : '时长从文件元数据自动读取' }}
          <span v-if="loading"> · 视频信息读取中…</span>
          <span v-else> · 单个文件不超过 {{ MAX_VIDEO_MB }}MB</span>
        </p>
      </div>

      <div class="write-block">
        <p class="write-label">封面</p>
        <van-uploader v-model="coverItems" :max-count="1" :after-read="afterRead" @removed="clearCover" />
      </div>

      <div class="write-block">
        <p class="write-label">标签</p>
        <div class="write-tag-row">
          <van-field v-model="tagInput" class="write-tag-input" placeholder="输入后回车添加" @keydown.enter.prevent="addTag" />
          <van-button size="small" round type="default" @click="addTag">添加</van-button>
        </div>
        <div v-if="tags.length" class="write-tags">
          <button
            v-for="tag in tags"
            :key="tag"
            type="button"
            class="chip write-tag"
            @click="removeTag(tag)"
          >
            {{ tag }} ×
          </button>
        </div>
      </div>

      <HashtagPicker v-model="topics" />

      <div v-if="categories.length" class="write-block">
        <p class="write-label">分类</p>
        <div class="write-cats">
          <button
            v-for="cat in categories"
            :key="cat.id"
            type="button"
            class="chip write-cat"
            :class="{ 'chip--accent': categoryId === cat.id }"
            @click="selectCategory(cat.id)"
          >
            {{ cat.name }}
          </button>
        </div>
        <p class="write-hint">{{ categoryId ? '再点一次取消' : '不选即未分类' }}</p>
      </div>

      <van-cell class="write-switch" title="允许弹幕" label="关闭后本条视频不再展示与接收弹幕">
        <template #right-icon>
          <van-switch v-model="danmakuEnabled" size="20" />
        </template>
      </van-cell>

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

.write-file {
  display: flex;
  align-items: center;
  justify-content: center;
  gap: var(--h5-gap-sm);
  width: 100%;
  height: 44px;
  border: 1px dashed var(--h5-border);
  border-radius: var(--h5-radius-card);
  background: var(--h5-fill);
  color: var(--h5-text-secondary);
  font-size: 14px;
}

.write-file:disabled {
  color: var(--h5-text-tertiary);
}

.write-file-input {
  display: none;
}

.write-hint {
  margin: var(--h5-gap-sm) 0 0;
  color: var(--h5-text-tertiary);
  font-size: 12px;
}

.write-tag-row {
  display: flex;
  align-items: center;
  gap: var(--h5-gap-sm);
}

.write-tag-input {
  flex: 1;
  min-width: 0;
  border-radius: var(--h5-radius-card);
  background: var(--h5-fill);
}

.write-tags {
  display: flex;
  flex-wrap: wrap;
  gap: var(--h5-gap-sm);
  margin-top: var(--h5-gap-sm);
}

.write-tag,
.write-cat {
  min-height: 32px;
  padding: 0 var(--h5-gap-md);
  border: 0;
  font-size: 13px;
}

.write-cats {
  display: flex;
  flex-wrap: wrap;
  gap: var(--h5-gap-sm);
}

.write-switch {
  border-top: 1px solid var(--h5-hairline);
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
