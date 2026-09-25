<script setup lang="ts">
import { ref } from 'vue';
import { showToast } from 'vant';

import * as spaceApi from '@/api/modules/space';
import * as storageApi from '@/api/modules/storage';
import { useNavBack } from '@/composables/useNavBack';

const goBack = useNavBack();

const VISIBILITY_PUBLIC = 0;
const VISIBILITY_FRIENDS = 2;
const VISIBILITY_PRIVATE = 1;

const content = ref('');
const visibility = ref(VISIBILITY_PUBLIC);
const submitting = ref(false);

type ImageItem = {
  file?: File;
  url?: string;
  status?: 'uploading' | 'done' | 'failed';
  message?: string;
  contentUrl?: string;
};

const images = ref<ImageItem[]>([]);

async function uploadImage(item: ImageItem) {
  if (!item.file) {
    return;
  }

  item.status = 'uploading';
  item.message = '上传中';
  try {
    const result = await storageApi.uploadImage(item.file);
    item.status = 'done';
    item.message = '';
    item.contentUrl = result.contentUrl;
    item.url = result.contentUrl;
  } catch {
    item.status = 'failed';
    item.message = '上传失败';
  }
}

async function afterRead(value: ImageItem | ImageItem[]) {
  const items = Array.isArray(value) ? value : [value];
  await Promise.all(items.map(uploadImage));
}

async function submit() {
  if (!content.value.trim()) {
    showToast('说点什么吧');
    return;
  }
  if (images.value.some((item) => item.status === 'uploading')) {
    showToast('图片还在上传');
    return;
  }
  if (images.value.some((item) => item.status === 'failed' || !item.contentUrl)) {
    showToast('有图片上传失败，请删除后重试');
    return;
  }
  submitting.value = true;
  try {
    await spaceApi.savePost({
      content: content.value.trim(),
      visibility: visibility.value,
      images: images.value.map((item) => item.contentUrl!),
    });
    showToast('发布成功');
    goBack();
  } finally {
    submitting.value = false;
  }
}
</script>

<template>
  <div class="publish-page">
    <van-nav-bar title="发布动态" left-arrow fixed placeholder>
      <template #right>
        <span class="nav-submit" :class="{ 'nav-submit--disabled': submitting }" @click="submit">
          发布
        </span>
      </template>
    </van-nav-bar>

    <van-field
      v-model="content"
      class="publish-input"
      type="textarea"
      rows="6"
      autosize
      maxlength="500"
      show-word-limit
      placeholder="分享你的想法"
    />

    <div class="publish-images">
      <van-uploader
        v-model="images"
        accept="image/*"
        multiple
        :max-count="9"
        :after-read="afterRead"
      />
    </div>

    <van-cell-group inset class="publish-visibility">
      <van-cell title="谁可以看" icon="eye-o" class="publish-cell-title" />
      <van-radio-group v-model="visibility" direction="horizontal" icon-size="16">
        <van-radio :name="VISIBILITY_PUBLIC">公开</van-radio>
        <van-radio :name="VISIBILITY_FRIENDS">好友可见</van-radio>
        <van-radio :name="VISIBILITY_PRIVATE">仅自己</van-radio>
      </van-radio-group>
    </van-cell-group>

    <p class="publish-tip">最多 9 张图片，选择后自动上传。</p>
  </div>
</template>

<style scoped>
.publish-page {
  min-height: 100%;
  background: var(--h5-card);
}

.nav-submit {
  color: var(--h5-primary);
  font-size: 14px;
}

.nav-submit--disabled {
  color: var(--h5-text-secondary);
}

.publish-input {
  padding: 12px 16px;
}

.publish-images {
  padding: 4px 16px 0;
}

.publish-visibility {
  margin: 16px 16px 0;
  overflow: hidden;
}

.publish-cell-title {
  margin-bottom: 4px;
}

.publish-visibility :deep(.van-radio-group) {
  gap: 20px;
  padding: 0 16px 14px;
}

.publish-tip {
  margin: 12px 16px 0;
  color: var(--h5-text-secondary);
  font-size: 12px;
}
</style>
