<template>
  <view class="editor">
    <view class="block">
      <view class="field" :class="{ 'field--active': focused === 'title' }">
        <input
          v-model="form.title"
          class="field__input block__title-input"
          type="text"
          :maxlength="TITLE_MAX_LENGTH"
          placeholder="专辑标题"
          placeholder-class="block__placeholder"
          @focus="focused = 'title'"
          @blur="focused = ''"
        />
      </view>
      <view class="block__foot">
        <text v-if="titleError" class="block__error block__error--inline">{{ titleError }}</text>
        <text class="block__counter">{{ form.title.length }} / {{ TITLE_MAX_LENGTH }}</text>
      </view>
    </view>

    <view class="block">
      <view class="block__label-row">
        <view class="hui-icon is-sm block__label-icon hui-icon--doc" />
        <text class="block__label">专辑简介</text>
      </view>
      <textarea
        v-model="form.description"
        class="block__desc"
        :maxlength="DESCRIPTION_MAX_LENGTH"
        placeholder="介绍这张专辑聊什么（选填）"
        placeholder-class="block__placeholder"
        auto-height
      />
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
          :class="{ 'cover__action--busy': uploadingCover }"
          hover-class="hui-press"
          @tap="pickCover"
        >
          <view v-if="!uploadingCover" class="hui-icon is-md hui-icon--plus" />
          <text class="cover__action-text">{{ uploadingCover ? '上传中…' : '上传封面' }}</text>
        </view>
        <view v-if="form.cover" class="cover__clear" hover-class="hui-press" @tap="form.cover = ''">清除</view>
      </view>
      <input
        v-model="form.cover"
        class="cover__input"
        type="text"
        :maxlength="URL_MAX_LENGTH"
        placeholder="也可直接填写图片地址"
        placeholder-class="block__placeholder"
      />
      <text v-if="coverError" class="block__error">{{ coverError }}</text>
      <text v-else class="block__tip">封面是展示用图片，上传成公开文件后才能被所有端直接读到。</text>
    </view>

    <view class="block">
      <view class="block__label-row">
        <view class="hui-icon is-sm block__label-icon hui-icon--hot" />
        <text class="block__label">分类</text>
      </view>
      <view class="picker">
        <view
          class="picker__item hui-chip is-pill"
          :class="{ 'is-on': form.categoryId === NO_CATEGORY_ID }"
          hover-class="hui-press"
          @tap="form.categoryId = NO_CATEGORY_ID"
        >
          未分类
        </view>
        <view
          v-for="category in categories"
          :key="category.id"
          class="picker__item hui-chip is-pill"
          :class="{ 'is-on': form.categoryId === category.id }"
          hover-class="hui-press"
          @tap="form.categoryId = category.id"
        >
          {{ category.name }}
        </view>
      </view>
      <text v-if="categoriesLoadFailed" class="block__tip">分类没加载出来，可以先保存，之后再来补选。</text>
    </view>

    <view class="block">
      <view class="block__label-row">
        <view class="hui-icon is-sm block__label-icon hui-icon--setting" />
        <text class="block__label">状态</text>
      </view>
      <view class="picker">
        <view
          v-for="option in PODCAST_STATUS_OPTIONS"
          :key="option.value"
          class="picker__item hui-chip is-pill"
          :class="{ 'is-on': form.status === option.value }"
          hover-class="hui-press"
          @tap="form.status = option.value"
        >
          {{ option.label }}
        </view>
      </view>
      <text v-if="statusError" class="block__error">{{ statusError }}</text>
      <text v-else-if="statusHint" class="block__tip">{{ statusHint }}</text>
      <text v-if="statusUnknown" class="block__tip">这张专辑当前不是草稿或已发布（被管理端下线，或详情没读回来），保存前必须选择存草稿还是发布。</text>
    </view>

    <view class="editor__bar">
      <view
        class="editor__primary"
        :class="{ 'editor__primary--busy': submitting }"
        hover-class="hui-press-dark"
        @tap="submit"
      >
        {{ submitting ? '保存中' : '保存' }}
      </view>
    </view>
  </view>
</template>

<script setup lang="ts">
import { computed, reactive, ref } from 'vue';
import { onLoad } from '@dcloudio/uni-app';
import {
  getPodcast,
  listPodcastCategories,
  savePodcast,
  type PodcastCategory,
} from '@/api/podcast';
import { uploadImage } from '@/api/storage';
import { requireLogin } from '@/utils/auth-guard';
import { formatBytes, toFileUrl } from '@/utils/format';
import { navigateBack } from '@/utils/navigate';
import {
  DESCRIPTION_MAX_LENGTH,
  NO_CATEGORY_ID,
  PODCAST_STATUS,
  PODCAST_STATUS_OPTIONS,
  TITLE_MAX_LENGTH,
  UNKNOWN_PODCAST_STATUS,
  URL_MAX_LENGTH,
  editableStatus,
  optionalText,
  validatePodcastForm,
} from '@/utils/podcast-admin';
import { showConfirm, toastError, showToast } from '@/utils/ui';
import { chooseImage } from '@/utils/upload';

const podcastId = ref('');
const submitting = ref(false);
const uploadingCover = ref(false);
const categories = ref<PodcastCategory[]>([]);
const categoriesLoadFailed = ref(false);
const focused = ref('');
const titleError = ref('');
const coverError = ref('');
const statusError = ref('');

const form = reactive({
  title: '',
  description: '',
  cover: '',
  categoryId: NO_CATEGORY_ID,
  status: PODCAST_STATUS.draft as number,
});

const statusHint = computed(
  () => PODCAST_STATUS_OPTIONS.find((option) => option.value === form.status)?.hint ?? ''
);
const statusUnknown = computed(() => form.status === UNKNOWN_PODCAST_STATUS);

function clearFieldErrors(): void {
  titleError.value = '';
  coverError.value = '';
  statusError.value = '';
}

async function pickCover(): Promise<void> {
  if (uploadingCover.value) {
    return;
  }

  try {
    const [filePath] = await chooseImage(1);
    if (!filePath) {
      return;
    }

    uploadingCover.value = true;
    const file = await uploadImage(filePath);
    form.cover = file.contentUrl;
    showToast(`封面已上传（${formatBytes(file.fileSize)}）`);
  } catch (error) {
    toastError(error, '上传失败');
  } finally {
    uploadingCover.value = false;
  }
}

async function submit(): Promise<void> {
  if (submitting.value) {
    return;
  }

  if (!requireLogin()) {
    return;
  }

  const isNew = !podcastId.value;
  clearFieldErrors();
  const issue = validatePodcastForm({ title: form.title, cover: form.cover, status: form.status });

  if (issue) {
    if (issue.field === 'title') {
      titleError.value = issue.message;
    } else if (issue.field === 'cover') {
      coverError.value = issue.message;
    } else {
      statusError.value = issue.message;
    }
    return;
  }

  if (
    form.status === PODCAST_STATUS.published &&
    !(await showConfirm('发布后所有人都能搜到、播放并订阅这张专辑。', '确认发布'))
  ) {
    return;
  }

  submitting.value = true;

  try {
    const id = await savePodcast({
      id: podcastId.value || undefined,
      title: form.title.trim(),
      cover: optionalText(form.cover),
      description: optionalText(form.description),
      categoryId: form.categoryId || undefined,
      status: form.status,
    });

    podcastId.value = id;
    showToast('保存成功', 'success');

    if (isNew) {
      // 新专辑还没有单集，直接进单集管理继续填内容
      navigateToEpisodes(id);
    } else {
      navigateBack();
    }
  } catch (error) {
    toastError(error, '保存失败');
  } finally {
    submitting.value = false;
  }
}

function navigateToEpisodes(id: string): void {
  uni.navigateTo({ url: `/pages/podcast/episodes?id=${id}` });
}

onLoad(async (query) => {
  if (!requireLogin()) {
    navigateBack();
    return;
  }

  podcastId.value = query?.id ?? '';
  form.status = podcastId.value ? UNKNOWN_PODCAST_STATUS : PODCAST_STATUS.draft;

  listPodcastCategories()
    .then((list) => {
      categories.value = list;
    })
    .catch(() => {
      categoriesLoadFailed.value = true;
    });

  if (!podcastId.value) {
    return;
  }

  try {
    const detail = await getPodcast(podcastId.value);
    form.title = detail.title;
    form.description = detail.description ?? '';
    form.cover = detail.cover ?? '';
    form.categoryId = detail.categoryId ?? NO_CATEGORY_ID;
    form.status = editableStatus(detail.status);
  } catch (error) {
    toastError(error, '专辑加载失败');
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

  &__primary--busy {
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

  &__desc {
    width: 100%;
    min-height: 120rpx;
    font-size: $hui-font-size-base;
    line-height: $hui-line-height-base;
    color: $hui-text-color;
    box-sizing: border-box;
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
    height: 168rpx;
    margin-right: $hui-spacing-sm;
    background: $hui-bg-color-page;
    border-radius: $hui-radius-base;
    flex-shrink: 0;
  }

  &__action {
    display: flex;
    flex-direction: column;
    align-items: center;
    justify-content: center;
    width: 168rpx;
    min-height: 168rpx;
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

/* 分类与状态都用胶囊单选：移动端不放原生 picker，两端表现差异大 */
.picker {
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
