<template>
  <view class="editor">
    <view class="block">
      <input
        v-model="form.title"
        class="block__title-input"
        type="text"
        :maxlength="100"
        placeholder="标题"
        placeholder-class="block__placeholder"
      />
      <text v-if="titleError" class="block__error">{{ titleError }}</text>

      <textarea
        v-model="form.summary"
        class="block__summary"
        :maxlength="200"
        placeholder="摘要（选填，列表里展示）"
        placeholder-class="block__placeholder"
        auto-height
      />
    </view>

    <view class="block">
      <view class="block__label-row">
        <text class="block__label">正文</text>
        <text class="block__counter">{{ form.content.length }} 字</text>
      </view>
      <textarea
        v-model="form.content"
        class="block__content"
        :maxlength="20000"
        placeholder="支持换行分段"
        placeholder-class="block__placeholder"
      />
      <text v-if="contentError" class="block__error">{{ contentError }}</text>
    </view>

    <view class="block">
      <text class="block__label">封面</text>
      <view class="cover">
        <image v-if="form.cover" class="cover__thumb" :src="toFileUrl(form.cover)" mode="aspectFill" />
        <text class="cover__action" :class="{ 'cover__action--busy': uploading }" @tap="pickCover">
          {{ uploading ? '上传中...' : '上传封面' }}
        </text>
        <text v-if="form.cover" class="cover__clear" @tap="form.cover = ''">清除</text>
      </view>
      <input
        v-model="form.cover"
        class="cover__input"
        type="text"
        placeholder="也可直接填写图片地址"
        placeholder-class="block__placeholder"
      />
      <text class="block__tip">上传需要 Core 配好 Storage:Ftp，未配置时上传会失败，可先手填地址。</text>
    </view>

    <view class="block">
      <text class="block__label">标签</text>
      <view v-if="!tags.length" class="block__tip">暂无可用标签</view>
      <view v-else class="tag-picker">
        <text
          v-for="tag in tags"
          :key="tag.id"
          class="tag-picker__item"
          :class="{ 'tag-picker__item--on': selectedTagIds.includes(tag.id) }"
          @tap="toggleTag(tag.id)"
        >
          {{ tag.name }}
        </text>
      </view>
    </view>

    <view class="editor__bar">
      <text class="editor__ghost" :class="{ 'editor__ghost--busy': submitting }" @tap="save(BLOG_STATUS.draft)">存草稿</text>
      <text class="editor__primary" :class="{ 'editor__primary--busy': submitting }" @tap="save(BLOG_STATUS.published)">发布</text>
    </view>
  </view>
</template>

<script setup lang="ts">
import { reactive, ref } from 'vue';
import { onLoad } from '@dcloudio/uni-app';
import { BLOG_STATUS, getPost, listTags, savePost, type BlogTag } from '@/api/blog';
import { uploadImage } from '@/api/storage';
import { toastError, showToast, showConfirm } from '@/utils/ui';
import { navigateBack } from '@/utils/navigate';
import { requireLogin } from '@/utils/auth-guard';
import { toFileUrl } from '@/utils/format';
import { chooseImage } from '@/utils/upload';

const postId = ref('');
const submitting = ref(false);
const uploading = ref(false);
const tags = ref<BlogTag[]>([]);
const selectedTagIds = ref<string[]>([]);
const titleError = ref('');
const contentError = ref('');

const form = reactive({
  title: '',
  summary: '',
  content: '',
  cover: '',
});

function toggleTag(tagId: string): void {
  const index = selectedTagIds.value.indexOf(tagId);

  if (index >= 0) {
    selectedTagIds.value.splice(index, 1);
    return;
  }

  selectedTagIds.value.push(tagId);
}

async function pickCover(): Promise<void> {
  if (uploading.value) {
    return;
  }

  try {
    const [filePath] = await chooseImage(1);
    if (!filePath) {
      return;
    }

    uploading.value = true;
    const file = await uploadImage(filePath);
    form.cover = file.contentUrl;
    showToast('封面已上传');
  } catch (error) {
    toastError(error, '上传失败');
  } finally {
    uploading.value = false;
  }
}

function validate(): boolean {
  titleError.value = form.title.trim() ? '' : '请填写标题';
  contentError.value = form.content.trim() ? '' : '请填写正文';

  return !titleError.value && !contentError.value;
}

async function save(status: number): Promise<void> {
  if (submitting.value) {
    return;
  }

  if (!requireLogin() || !validate()) {
    return;
  }

  if (status === BLOG_STATUS.published && !(await showConfirm('发布后所有人都可以看到这篇博客。', '确认发布'))) {
    return;
  }

  submitting.value = true;

  try {
    const id = await savePost({
      id: postId.value || null,
      title: form.title.trim(),
      summary: form.summary.trim() || undefined,
      content: form.content,
      cover: form.cover.trim() || undefined,
      status,
      tagIds: selectedTagIds.value,
    });

    postId.value = id;
    showToast(status === BLOG_STATUS.draft ? '草稿已保存' : '发布成功', 'success');

    if (status === BLOG_STATUS.published) {
      setTimeout(() => navigateBack(), 600);
    }
  } catch (error) {
    toastError(error, '保存失败');
  } finally {
    submitting.value = false;
  }
}

onLoad(async (query) => {
  if (!requireLogin()) {
    navigateBack();
    return;
  }

  tags.value = await listTags().catch(() => [] as BlogTag[]);

  const id = query?.id ?? '';

  if (!id) {
    return;
  }

  postId.value = id;

  try {
    const detail = await getPost(id);
    form.title = detail.title;
    form.summary = detail.summary ?? '';
    form.content = detail.content;
    form.cover = detail.cover ?? '';
    selectedTagIds.value = detail.tags.map((tag) => tag.id);
  } catch (error) {
    toastError(error, '博客加载失败');
  }
});
</script>

<style lang="scss" scoped>
.editor {
  min-height: 100vh;
  padding-bottom: 200rpx;
  background: $hui-bg-color-page;

  &__bar {
    position: fixed;
    left: 0;
    right: 0;
    bottom: 0;
    display: flex;
    align-items: center;
    padding: 16rpx $hui-spacing-base;
    padding-bottom: calc(16rpx + #{$hui-spacing-sm} + env(safe-area-inset-bottom));
    background: $hui-bg-color;
    border-top: 2rpx solid $hui-border-color;
  }

  &__ghost {
    margin-right: $hui-spacing-base;
    padding: 16rpx 40rpx;
    font-size: $hui-font-size-base;
    color: $hui-text-color-secondary;
    border: 2rpx solid $hui-border-color;
    border-radius: 36rpx;
  }

  &__primary {
    flex: 1;
    padding: 16rpx 0;
    font-size: $hui-font-size-base;
    text-align: center;
    color: $hui-text-color-inverse;
    background: $hui-color-primary;
    border-radius: 36rpx;
  }

  &__ghost--busy,
  &__primary--busy {
    opacity: 0.6;
  }
}

.block {
  padding: $hui-spacing-base;
  margin-bottom: $hui-spacing-sm;
  background: $hui-bg-color;

  &__label-row {
    display: flex;
    align-items: center;
    margin-bottom: 12rpx;
  }

  &__label {
    font-size: $hui-font-size-base;
    font-weight: 600;
    color: $hui-text-color;
  }

  &__counter {
    margin-left: auto;
    font-size: 24rpx;
    color: $hui-text-color-placeholder;
  }

  &__title-input {
    height: 88rpx;
    font-size: 36rpx;
    font-weight: 600;
    color: $hui-text-color;
  }

  &__summary {
    width: 100%;
    min-height: 80rpx;
    margin-top: $hui-spacing-sm;
    font-size: $hui-font-size-base;
    line-height: 1.6;
    color: $hui-text-color;
  }

  &__content {
    width: 100%;
    height: 480rpx;
    font-size: 30rpx;
    line-height: 1.7;
    color: $hui-text-color;
  }

  &__tip {
    display: block;
    margin-top: 12rpx;
    font-size: 22rpx;
    color: $hui-text-color-placeholder;
  }

  &__error {
    display: block;
    margin-top: 8rpx;
    font-size: 24rpx;
    color: $hui-color-danger;
  }

  &__placeholder {
    color: $hui-text-color-placeholder;
    font-weight: 400;
  }
}

.cover {
  display: flex;
  align-items: center;
  margin-top: 12rpx;

  &__input {
    width: 100%;
    height: 72rpx;
    margin-top: 12rpx;
    padding: 0 $hui-spacing-sm;
    font-size: $hui-font-size-sm;
    background: $hui-bg-color-page;
    border-radius: $hui-radius-sm;
    box-sizing: border-box;
  }

  &__thumb {
    width: 160rpx;
    height: 104rpx;
    margin-right: $hui-spacing-sm;
    border-radius: $hui-radius-sm;
    background: $hui-bg-color-page;
    flex-shrink: 0;
  }

  &__action {
    padding: 12rpx 28rpx;
    font-size: $hui-font-size-sm;
    color: $hui-color-primary;
    background: $hui-color-primary-light;
    border-radius: $hui-radius-sm;

    &--busy {
      opacity: 0.6;
    }
  }

  &__clear {
    margin-left: $hui-spacing-base;
    padding: 12rpx 0;
    font-size: $hui-font-size-sm;
    color: $hui-text-color-secondary;
  }
}

.tag-picker {
  display: flex;
  flex-wrap: wrap;
  margin-top: 12rpx;

  &__item {
    margin: 0 12rpx 12rpx 0;
    padding: 10rpx 24rpx;
    font-size: $hui-font-size-sm;
    color: $hui-text-color-secondary;
    background: $hui-bg-color-page;
    border: 2rpx solid transparent;
    border-radius: $hui-radius-sm;

    &--on {
      color: $hui-color-primary;
      background: $hui-color-primary-light;
      border-color: $hui-color-primary;
    }
  }
}
</style>
