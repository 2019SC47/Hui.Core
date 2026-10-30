<template>
  <view class="editor">
    <view class="block">
      <view class="field" :class="{ 'field--active': focused === 'title' }">
        <input
          v-model="form.title"
          class="field__input block__title-input"
          type="text"
          :maxlength="100"
          placeholder="标题"
          placeholder-class="block__placeholder"
          @focus="focused = 'title'"
          @blur="focused = ''"
        />
      </view>
      <text v-if="titleError" class="block__error">{{ titleError }}</text>

      <view class="field" :class="{ 'field--active': focused === 'summary' }">
        <textarea
          v-model="form.summary"
          class="field__input block__summary"
          :maxlength="200"
          placeholder="摘要（选填，列表里展示）"
          placeholder-class="block__placeholder"
          auto-height
          @focus="focused = 'summary'"
          @blur="focused = ''"
        />
      </view>
    </view>

    <view class="block">
      <view class="block__label-row">
        <view class="hui-icon is-sm block__label-icon hui-icon--doc" />
        <text class="block__label">正文</text>
      </view>
      <view class="field" :class="{ 'field--active': focused === 'content' }">
        <textarea
          v-model="form.content"
          class="block__content"
          :maxlength="20000"
          placeholder="支持换行分段"
          placeholder-class="block__placeholder"
          @focus="focused = 'content'"
          @blur="focused = ''"
        />
      </view>
      <view class="block__foot">
        <text v-if="contentError" class="block__error block__error--inline">{{ contentError }}</text>
        <text class="block__counter">{{ form.content.length }} 字</text>
      </view>
    </view>

    <view class="block">
      <view class="block__label-row">
        <view class="hui-icon is-sm block__label-icon hui-icon--image" />
        <text class="block__label">封面</text>
      </view>
      <view class="cover">
        <image v-if="form.cover" class="cover__thumb" :src="toFileUrl(form.cover)" mode="aspectFill" />
        <view
          class="cover__action"
          :class="{ 'cover__action--busy': uploading }"
          hover-class="hui-press"
          @tap="pickCover"
        >
          <view v-if="!uploading" class="hui-icon is-md hui-icon--plus" />
          <text class="cover__action-text">{{ uploading ? '上传中…' : '上传封面' }}</text>
        </view>
        <view v-if="form.cover" class="cover__clear" hover-class="hui-press" @tap="form.cover = ''">清除</view>
      </view>
      <input
        v-model="form.cover"
        class="cover__input"
        type="text"
        placeholder="也可直接填写图片地址"
        placeholder-class="block__placeholder"
      />
      <text class="block__tip">上传不可用时，直接填写图片地址也能保存。</text>
    </view>

    <view class="block">
      <view class="block__label-row">
        <view class="hui-icon is-sm block__label-icon hui-icon--hot" />
        <text class="block__label">标签</text>
      </view>
      <view v-if="!tags.length" class="block__tip">暂无可用标签</view>
      <view v-else class="tag-picker">
        <view
          v-for="tag in tags"
          :key="tag.id"
          class="tag-picker__item hui-chip is-pill"
          :class="{ 'is-on': selectedTagIds.includes(tag.id) }"
          hover-class="hui-press"
          @tap="toggleTag(tag.id)"
        >
          {{ tag.name }}
        </view>
      </view>
    </view>

    <hashtag-picker v-model="topics" inset />

    <view class="editor__bar">
      <view
        class="editor__ghost"
        :class="{ 'editor__ghost--busy': submitting }"
        hover-class="hui-press"
        @tap="save(BLOG_STATUS.draft)"
      >
        {{ submitting ? '保存中' : '存草稿' }}
      </view>
      <view
        class="editor__primary"
        :class="{ 'editor__primary--busy': submitting }"
        hover-class="hui-press-dark"
        @tap="save(BLOG_STATUS.published)"
      >
        {{ submitting ? '发布中' : '发布' }}
      </view>
    </view>
  </view>
</template>

<script setup lang="ts">
import { reactive, ref } from 'vue';
import { onLoad } from '@dcloudio/uni-app';
import { BLOG_STATUS, getPost, listTags, savePost, type BlogTag } from '@/api/blog';
import type { TopicBrief } from '@/api/topic';
import HashtagPicker from '@/components/hashtag-picker/hashtag-picker.vue';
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
/** 绑定的话题；只提交 Id，名称编码由 Core 按绑定关系回填。 */
const topics = ref<TopicBrief[]>([]);
const titleError = ref('');
const contentError = ref('');
/** 只做视觉焦点态：小程序里 input 伪类拿不到，用 focus/blur 记当前字段。 */
const focused = ref('');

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
      topicIds: topics.value.map((topic) => topic.id),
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
    topics.value = detail.topics;
  } catch (error) {
    toastError(error, '博客加载失败');
  }
});
</script>

<style lang="scss" scoped>
.editor {
  min-height: 100vh;
  padding-top: $hui-spacing-sm;
  padding-bottom: 220rpx;
  background: $hui-bg-color-page;

  &__bar {
    position: fixed;
    left: 0;
    right: 0;
    bottom: 0;
    z-index: 20;
    display: flex;
    align-items: center;
    padding: $hui-spacing-sm $hui-gap-page-x;
    padding-bottom: calc(#{$hui-spacing-sm} + env(safe-area-inset-bottom));
    background: $hui-bg-color;
    box-shadow: $hui-shadow-bar;
  }

  &__ghost {
    display: flex;
    align-items: center;
    justify-content: center;
    height: $hui-tap-height;
    margin-right: $hui-spacing-sm;
    padding: 0 $hui-spacing-lg;
    font-size: $hui-font-size-base;
    color: $hui-text-color-secondary;
    background: $hui-bg-color;
    border: 2rpx solid $hui-border-color-strong;
    border-radius: $hui-radius-pill;
  }

  &__primary {
    flex: 1;
    display: flex;
    align-items: center;
    justify-content: center;
    height: $hui-tap-height;
    font-size: $hui-font-size-base;
    font-weight: $hui-font-weight-medium;
    color: $hui-text-color-inverse;
    background: $hui-color-primary;
    border-radius: $hui-radius-pill;
  }

  &__ghost--busy {
    color: $hui-text-color-disabled;
  }

  &__primary--busy {
    color: $hui-text-color-inverse;
    background: $hui-color-primary-dark;
  }
}

.block {
  margin: 0 $hui-gap-page-x $hui-spacing-sm;
  padding: $hui-spacing-md $hui-spacing-base;
  background: $hui-bg-color;
  border: $hui-hairline;
  border-radius: $hui-radius-lg;

  &__label-row {
    display: flex;
    align-items: center;
    margin-bottom: $hui-spacing-sm;
  }

  &__label-icon {
    margin-right: $hui-spacing-xs;
  }

  &__label {
    font-size: $hui-font-size-md;
    font-weight: $hui-font-weight-semibold;
    color: $hui-text-color;
  }

  &__foot {
    display: flex;
    align-items: center;
    min-height: $hui-row-dense;
  }

  &__counter {
    margin-left: auto;
    font-size: $hui-font-size-xs;
    color: $hui-text-color-secondary;
  }

  &__title-input {
    height: 96rpx;
    font-size: $hui-font-size-lg;
    font-weight: $hui-font-weight-semibold;
    color: $hui-text-color;
  }

  &__summary {
    width: 100%;
    min-height: 88rpx;
    font-size: $hui-font-size-base;
    line-height: $hui-line-height-base;
    color: $hui-text-color;
    box-sizing: border-box;
  }

  &__content {
    width: 100%;
    height: 480rpx;
    font-size: $hui-font-size-md;
    line-height: $hui-line-height-loose;
    color: $hui-text-color;
  }

  &__tip {
    display: block;
    margin-top: $hui-spacing-sm;
    font-size: $hui-font-size-xs;
    line-height: $hui-line-height-base;
    color: $hui-text-color-secondary;
  }

  &__error {
    display: block;
    margin-top: $hui-spacing-xs;
    font-size: $hui-font-size-sm;
    color: $hui-color-danger;
  }

  &__error--inline {
    margin-top: 0;
  }

  &__placeholder {
    color: $hui-text-color-placeholder;
    font-weight: $hui-font-weight-regular;
  }
}

.field {
  padding: $hui-spacing-xs 0;
  border-bottom: 2rpx solid $hui-border-color;

  &--active {
    border-bottom-color: $hui-color-primary;
  }

  &__input {
    width: 100%;
    box-sizing: border-box;
  }
}

.cover {
  display: flex;
  align-items: stretch;

  &__input {
    width: 100%;
    height: $hui-control-height;
    margin-top: $hui-spacing-sm;
    padding: 0 $hui-spacing-sm;
    font-size: $hui-font-size-sm;
    background: $hui-bg-color-page;
    border-radius: $hui-radius-sm;
    box-sizing: border-box;
  }

  &__thumb {
    width: 168rpx;
    height: 112rpx;
    margin-right: $hui-spacing-sm;
    border-radius: $hui-radius-base;
    background: $hui-bg-color-page;
    flex-shrink: 0;
  }

  &__action {
    display: flex;
    flex-direction: column;
    align-items: center;
    justify-content: center;
    width: 168rpx;
    min-height: 112rpx;
    padding: $hui-spacing-xs;
    background: $hui-bg-color-page;
    border: 2rpx solid $hui-border-color;
    border-radius: $hui-radius-base;
    box-sizing: border-box;
    flex-shrink: 0;

    &--busy {
      border-color: $hui-border-color-strong;
    }
  }

  &__action-text {
    margin-top: $hui-spacing-xs;
    font-size: $hui-font-size-xs;
    color: $hui-text-color-secondary;
  }

  &__clear {
    display: flex;
    align-items: center;
    height: $hui-tap-height;
    margin-left: $hui-spacing-base;
    padding: 0 $hui-spacing-xs;
    font-size: $hui-font-size-sm;
    color: $hui-text-color-secondary;
    border-radius: $hui-radius-pill;
  }
}

.tag-picker {
  display: flex;
  flex-wrap: wrap;

  &__item {
    height: $hui-tap-height;
    margin: 0 $hui-spacing-sm $hui-spacing-sm 0;
    padding: 0 $hui-spacing-base;
    font-size: $hui-font-size-sm;
  }
}
</style>
