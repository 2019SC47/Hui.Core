<script setup lang="ts">
import { ref } from 'vue';
import { showToast } from 'vant';

import * as spaceApi from '@/api/modules/space';
import { useNavBack } from '@/composables/useNavBack';

const goBack = useNavBack();

const VISIBILITY_PUBLIC = 0;
const VISIBILITY_FRIENDS = 2;
const VISIBILITY_PRIVATE = 1;

const content = ref('');
const visibility = ref(VISIBILITY_PUBLIC);
const submitting = ref(false);

async function submit() {
  if (!content.value.trim()) {
    showToast('说点什么吧');
    return;
  }
  submitting.value = true;
  try {
    await spaceApi.savePost({
      content: content.value.trim(),
      visibility: visibility.value,
      images: [],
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

    <van-cell-group inset class="publish-visibility">
      <van-cell title="谁可以看" icon="eye-o" class="publish-cell-title" />
      <van-radio-group v-model="visibility" direction="horizontal" icon-size="16">
        <van-radio :name="VISIBILITY_PUBLIC">公开</van-radio>
        <van-radio :name="VISIBILITY_FRIENDS">好友可见</van-radio>
        <van-radio :name="VISIBILITY_PRIVATE">仅自己</van-radio>
      </van-radio-group>
    </van-cell-group>

    <p class="publish-tip">图片上传待接入 Storage 模块后开放</p>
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
