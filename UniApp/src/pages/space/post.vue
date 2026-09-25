<template>
  <view class="publish">
    <view class="block">
      <textarea
        v-model="form.content"
        class="block__textarea"
        placeholder="此刻的想法…"
        placeholder-class="block__placeholder"
        auto-height
      />
      <text class="block__tip">动态内容服务端按文本存储，没有长度上限；文字与图片不能同时为空。</text>
    </view>

    <view class="block">
      <text class="block__label">图片</text>
      <view class="images">
        <view v-for="(src, index) in form.images" :key="src" class="images__cell">
          <image class="images__img" :src="toFileUrl(src)" mode="aspectFill" @tap="preview(index)" />
          <text class="images__del" @tap="removeImage(index)">×</text>
        </view>
        <view
          v-if="form.images.length < SPACE_MAX_IMAGES"
          class="images__add"
          :class="{ 'images__add--busy': uploading }"
          @tap="pickImages"
        >
          <text class="images__add-icon">{{ uploading ? '…' : '+' }}</text>
          <text class="images__add-text">{{ uploading ? '上传中' : `${form.images.length}/${SPACE_MAX_IMAGES}` }}</text>
        </view>
      </view>
    </view>

    <view class="block">
      <text class="block__label">谁可以看</text>
      <view class="vis">
        <text
          v-for="option in VISIBILITY_OPTIONS"
          :key="option.value"
          class="vis__item"
          :class="{ 'vis__item--on': form.visibility === option.value }"
          @tap="form.visibility = option.value"
        >
          {{ option.label }}
        </text>
      </view>
      <text class="block__tip">{{ visibilityTip }}</text>
    </view>

    <view class="publish__bar">
      <text class="publish__submit" :class="{ 'publish__submit--busy': submitting }" @tap="submit">
        {{ submitting ? '提交中…' : submitLabel }}
      </text>
    </view>
  </view>
</template>

<script setup lang="ts">
import { computed, reactive, ref } from 'vue';
import { onLoad } from '@dcloudio/uni-app';
import { SPACE_MAX_IMAGES, SPACE_VISIBILITY, getPost, savePost } from '@/api/space';
import { uploadImage } from '@/api/storage';
import { chooseImage } from '@/utils/upload';
import { navigateBack } from '@/utils/navigate';
import { requireLogin } from '@/utils/auth-guard';
import { toFileUrl } from '@/utils/format';
import { showConfirm, showToast, toastError } from '@/utils/ui';

const VISIBILITY_OPTIONS = [
  { label: '公开', value: SPACE_VISIBILITY.public },
  { label: '仅自己', value: SPACE_VISIBILITY.private },
  { label: '好友可见', value: SPACE_VISIBILITY.friends },
];

const VISIBILITY_TIPS: Record<number, string> = {
  [SPACE_VISIBILITY.public]: '所有人都能看到，未登录访客只看得到公开动态。',
  [SPACE_VISIBILITY.private]: '只有你自己能看到。',
  [SPACE_VISIBILITY.friends]: '只有已互加好友的人能看到，好友关系由服务端判定。',
};

const form = reactive({
  id: '',
  content: '',
  visibility: SPACE_VISIBILITY.public as number,
  images: [] as string[],
});

const submitting = ref(false);
const uploading = ref(false);

const submitLabel = computed(() => (form.id ? '保存修改' : '发布'));
const visibilityTip = computed(() => VISIBILITY_TIPS[form.visibility]);

async function loadPost(id: string): Promise<void> {
  try {
    const post = await getPost(id);
    form.id = post.id;
    form.content = post.content;
    form.visibility = post.visibility;
    form.images = [...post.images];
  } catch (error) {
    toastError(error, '加载失败');
  }
}

function preview(index: number): void {
  uni.previewImage({ urls: form.images.map(toFileUrl), current: index });
}

function removeImage(index: number): void {
  form.images.splice(index, 1);
}

async function pickImages(): Promise<void> {
  if (uploading.value) {
    return;
  }

  const remaining = SPACE_MAX_IMAGES - form.images.length;
  let paths: string[];

  try {
    paths = await chooseImage(remaining);
  } catch (error) {
    toastError(error, '选择图片失败');
    return;
  }

  if (!paths.length) {
    return;
  }

  uploading.value = true;
  try {
    const files = await Promise.all(paths.map((path) => uploadImage(path)));
    // 相册里连续选同一张图会得到相同地址，服务端保存前会去重，这里先避免界面出现两格。
    form.images = Array.from(new Set([...form.images, ...files.map((file) => file.contentUrl)]));
  } catch (error) {
    toastError(error, '上传失败');
  } finally {
    uploading.value = false;
  }
}

async function submit(): Promise<void> {
  if (submitting.value) {
    return;
  }

  const content = form.content.trim();
  if (!content && !form.images.length) {
    showToast('动态内容和图片不能同时为空');
    return;
  }

  if (uploading.value) {
    showToast('图片还在上传');
    return;
  }

  if (!form.id && !(await showConfirm('动态发布后对所有可见范围内的人立即生效。', '发布动态'))) {
    return;
  }

  submitting.value = true;
  try {
    await savePost({
      id: form.id || undefined,
      content,
      visibility: form.visibility,
      images: form.images,
    });
    showToast(form.id ? '已保存' : '已发布', 'success');
    navigateBack();
  } catch (error) {
    toastError(error, '提交失败');
  } finally {
    submitting.value = false;
  }
}

onLoad((options) => {
  if (!requireLogin()) {
    return;
  }

  const id = options?.id;
  if (id) {
    uni.setNavigationBarTitle({ title: '编辑动态' });
    void loadPost(String(id));
  }
});
</script>

<style lang="scss" scoped>
.publish {
  min-height: 100vh;
  padding: $hui-spacing-sm $hui-spacing-base 200rpx;
  background: $hui-bg-color-page;
}

.block {
  padding: $hui-spacing-base;
  margin-bottom: $hui-spacing-sm;
  background: $hui-bg-color;
  border-radius: $hui-radius-base;

  &__label {
    display: block;
    margin-bottom: 12rpx;
    font-size: $hui-font-size-sm;
    color: $hui-text-color-secondary;
  }

  &__textarea {
    width: 100%;
    min-height: 200rpx;
    font-size: $hui-font-size-base;
    line-height: 1.6;
    color: $hui-text-color;
  }

  &__placeholder {
    color: $hui-text-color-placeholder;
  }

  &__tip {
    display: block;
    margin-top: 12rpx;
    font-size: 22rpx;
    color: $hui-text-color-placeholder;
  }
}

.images {
  display: flex;
  flex-wrap: wrap;
  gap: $hui-spacing-sm;

  &__cell {
    position: relative;
  }

  &__img {
    width: 196rpx;
    height: 196rpx;
    background: $hui-bg-color-page;
    border-radius: $hui-radius-sm;
  }

  &__del {
    position: absolute;
    top: -10rpx;
    right: -10rpx;
    display: flex;
    align-items: center;
    justify-content: center;
    width: 40rpx;
    height: 40rpx;
    font-size: 28rpx;
    line-height: 1;
    color: $hui-text-color-inverse;
    background: rgba(31, 35, 41, 0.7);
    border-radius: 50%;
  }

  &__add {
    display: flex;
    flex-direction: column;
    align-items: center;
    justify-content: center;
    width: 196rpx;
    height: 196rpx;
    background: $hui-bg-color-page;
    border: 2rpx dashed $hui-border-color;
    border-radius: $hui-radius-sm;

    &--busy {
      opacity: 0.6;
    }
  }

  &__add-icon {
    font-size: 44rpx;
    line-height: 1;
    color: $hui-text-color-placeholder;
  }

  &__add-text {
    margin-top: 8rpx;
    font-size: 22rpx;
    color: $hui-text-color-placeholder;
  }
}

.vis {
  display: flex;
  gap: $hui-spacing-sm;

  &__item {
    padding: 12rpx 28rpx;
    font-size: $hui-font-size-sm;
    color: $hui-text-color-secondary;
    background: $hui-bg-color-page;
    border-radius: $hui-radius-sm;

    &--on {
      color: $hui-color-primary;
      background: $hui-color-primary-light;
    }
  }
}

.publish__bar {
  position: fixed;
  left: 0;
  right: 0;
  bottom: 0;
  z-index: 20;
  padding: 16rpx $hui-spacing-base;
  padding-bottom: calc(16rpx + #{$hui-spacing-sm} + env(safe-area-inset-bottom));
  background: $hui-bg-color;
  border-top: 2rpx solid $hui-border-color;
}

.publish__submit {
  display: block;
  padding: 20rpx 0;
  font-size: $hui-font-size-base;
  text-align: center;
  color: $hui-text-color-inverse;
  background: $hui-color-primary;
  border-radius: $hui-radius-sm;

  &--busy {
    opacity: 0.6;
  }
}
</style>
