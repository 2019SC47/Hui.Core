<template>
  <view class="editor">
    <view class="block">
      <view class="field" :class="{ 'field--active': focused === 'title' }">
        <input
          v-model="form.title"
          class="field__input block__title-input"
          type="text"
          :maxlength="TITLE_MAX_LENGTH"
          placeholder="单集标题"
          placeholder-class="block__placeholder"
          @focus="focused = 'title'"
          @blur="focused = ''"
        />
      </view>
      <view class="block__foot">
        <text v-if="titleError" class="block__error block__error--inline">{{ titleError }}</text>
        <text class="block__counter">{{ form.title.length }} / {{ TITLE_MAX_LENGTH }}</text>
      </view>

      <textarea
        v-model="form.description"
        class="block__desc"
        :maxlength="DESCRIPTION_MAX_LENGTH"
        placeholder="本集内容简介（选填）"
        placeholder-class="block__placeholder"
        auto-height
      />
    </view>

    <view class="block">
      <view class="block__label-row">
        <view class="hui-icon is-sm block__label-icon hui-icon--audio" />
        <text class="block__label">音频</text>
      </view>

      <view v-if="form.audioUrl" class="audio">
        <view class="audio__main">
          <text class="audio__name hui-ellipsis">{{ audioName || '已选择音频' }}</text>
          <text class="audio__meta">{{ audioMeta }}</text>
        </view>
        <view class="audio__clear" hover-class="hui-press" @tap="clearAudio">移除</view>
      </view>

      <view
        class="audio__action"
        :class="{ 'audio__action--busy': uploading }"
        hover-class="hui-press"
        @tap="pickAudio"
      >
        <view v-if="!uploading" class="hui-icon is-md hui-icon--upload" />
        <text class="audio__action-text">{{ uploading ? '上传中…' : '选择并上传音频' }}</text>
      </view>

      <input
        v-model="form.audioUrl"
        class="audio__input"
        type="text"
        :maxlength="URL_MAX_LENGTH"
        placeholder="也可直接填写音频地址"
        placeholder-class="block__placeholder"
      />
      <text v-if="audioError" class="block__error">{{ audioError }}</text>
      <text v-else class="block__tip">播放器取音频地址时带不了登录凭证，所以站内音频会存成公开文件；文件过大时上传会失败，按提示换个文件或稍后重试。</text>
    </view>

    <view class="block">
      <view class="block__label-row">
        <view class="hui-icon is-sm block__label-icon hui-icon--clock" />
        <text class="block__label">时长</text>
      </view>
      <view class="row">
        <input
          v-model="durationText"
          class="row__input"
          type="number"
          placeholder="秒"
          placeholder-class="block__placeholder"
        />
        <text class="row__value">{{ durationPreview }}</text>
      </view>
      <text class="block__tip">{{ durationTip }}</text>
    </view>

    <view class="block">
      <view class="block__label-row">
        <view class="hui-icon is-sm block__label-icon hui-icon--setting" />
        <text class="block__label">排序</text>
      </view>
      <input
        v-model="sortText"
        class="row__input"
        type="number"
        placeholder="0"
        placeholder-class="block__placeholder"
      />
      <text class="block__tip">列表按排序值从大到小展示，相等时按发布时间倒序。</text>
    </view>

    <view class="block">
      <view class="block__label-row">
        <view class="hui-icon is-sm block__label-icon hui-icon--hot" />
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
      <text v-if="statusUnknown" class="block__tip">这一集当前不是草稿或已发布（被管理端下线，或详情没读回来），保存前必须选择存草稿还是发布。</text>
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
import { getEpisode, savePodcastEpisode } from '@/api/podcast';
import { uploadPublicFile } from '@/api/storage';
import { requireLogin } from '@/utils/auth-guard';
import { readAudioDuration } from '@/utils/audio-duration';
import { formatBytes, formatDuration } from '@/utils/format';
import { chooseFiles, type PickedFile } from '@/platform';
import { navigateBack } from '@/utils/navigate';
import {
  DESCRIPTION_MAX_LENGTH,
  PODCAST_STATUS,
  PODCAST_STATUS_OPTIONS,
  TITLE_MAX_LENGTH,
  UNKNOWN_PODCAST_STATUS,
  URL_MAX_LENGTH,
  editableStatus,
  isLikelyAudioFile,
  optionalText,
  toDurationSeconds,
  toSortValue,
  validateEpisodeForm,
} from '@/utils/podcast-admin';
import { showConfirm, toastError, showToast } from '@/utils/ui';

const podcastId = ref('');
const episodeId = ref('');
const submitting = ref(false);
const uploading = ref(false);
const focused = ref('');
const audioName = ref('');
const audioSize = ref(0);
/** 只有本地探测成功才写「自动识别」，否则提示手填，不拿 0 冒充真实时长。 */
const durationProbed = ref(false);
/** 编辑既有单集时时长来自已保存的记录，提示文案与手填区分开。 */
const durationSaved = ref(false);
const durationText = ref('');
const sortText = ref('0');
const titleError = ref('');
const audioError = ref('');
const statusError = ref('');

const form = reactive({
  title: '',
  description: '',
  audioUrl: '',
  status: PODCAST_STATUS.draft as number,
});

const statusHint = computed(
  () => PODCAST_STATUS_OPTIONS.find((option) => option.value === form.status)?.hint ?? ''
);
const statusUnknown = computed(() => form.status === UNKNOWN_PODCAST_STATUS);
const durationSeconds = computed(() => toDurationSeconds(durationText.value));
const durationPreview = computed(() => (durationSeconds.value ? formatDuration(durationSeconds.value) : ''));
const durationTip = computed(() => {
  if (durationProbed.value) {
    return '时长由本地音频自动识别，可以手动修正。';
  }

  if (durationSaved.value && durationSeconds.value) {
    return '时长取自已保存的记录，可以直接改。';
  }

  return durationSeconds.value
    ? '手动填写的时长，单位秒。'
    : '没有取到音频时长，留空按 0 保存，播放器仍按实际音频播放。';
});
const audioMeta = computed(() => {
  const parts: string[] = [];

  if (audioSize.value) {
    parts.push(formatBytes(audioSize.value));
  }

  parts.push(durationPreview.value ? `时长 ${durationPreview.value}` : '时长未识别');

  return parts.join(' · ');
});

function clearFieldErrors(): void {
  titleError.value = '';
  audioError.value = '';
  statusError.value = '';
}

function clearAudio(): void {
  form.audioUrl = '';
  audioName.value = '';
  audioSize.value = 0;
  durationProbed.value = false;
  durationText.value = '';
}

async function pickAudio(): Promise<void> {
  if (uploading.value) {
    return;
  }

  let picked: PickedFile;

  try {
    const [file] = await chooseFiles(1);
    if (!file?.path) {
      return;
    }
    picked = file;

    if (!isLikelyAudioFile(picked.name)) {
      const keep = await showConfirm(
        `《${picked.name}》不是常见音频格式，确定要作为单集音频上传吗？`,
        '确认文件类型'
      );

      if (!keep) {
        return;
      }
    }
  } catch (error) {
    toastError(error, '选择文件失败');
    return;
  }

  uploading.value = true;
  try {
    const seconds = await readAudioDuration(picked.path);
    const uploaded = await uploadPublicFile(picked.path);

    form.audioUrl = uploaded.contentUrl;
    audioName.value = uploaded.originalName || picked.name;
    audioSize.value = uploaded.fileSize || picked.size;
    durationProbed.value = seconds > 0;
    durationText.value = seconds ? String(seconds) : '';
    audioError.value = '';
    showToast(seconds ? '音频已上传，时长已识别' : '音频已上传，请确认时长');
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

  if (!requireLogin()) {
    return;
  }

  clearFieldErrors();
  const issue = validateEpisodeForm({
    title: form.title,
    audioUrl: form.audioUrl,
    status: form.status,
  });

  if (issue) {
    if (issue.field === 'title') {
      titleError.value = issue.message;
    } else if (issue.field === 'audioUrl') {
      audioError.value = issue.message;
    } else {
      statusError.value = issue.message;
    }
    return;
  }

  if (
    form.status === PODCAST_STATUS.published &&
    !(await showConfirm('发布后所有人都能在这张专辑里听到这一集。', '确认发布'))
  ) {
    return;
  }

  submitting.value = true;

  try {
    await savePodcastEpisode(podcastId.value, {
      id: episodeId.value || undefined,
      title: form.title.trim(),
      description: optionalText(form.description),
      audioUrl: form.audioUrl.trim(),
      durationSeconds: durationSeconds.value,
      sort: toSortValue(sortText.value),
      status: form.status,
    });

    showToast('保存成功', 'success');
    navigateBack();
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

  podcastId.value = query?.id ?? '';
  episodeId.value = query?.episodeId ?? '';

  if (!podcastId.value) {
    showToast('缺少播客 Id');
    return;
  }

  if (!episodeId.value) {
    return;
  }

  form.status = UNKNOWN_PODCAST_STATUS;

  try {
    const episode = await getEpisode(podcastId.value, episodeId.value);

    form.title = episode.title;
    form.description = episode.description ?? '';
    form.audioUrl = episode.audioUrl;
    durationText.value = episode.durationSeconds ? String(episode.durationSeconds) : '';
    sortText.value = String(episode.sort);
    form.status = editableStatus(episode.status);
  } catch (error) {
    // 单集不存在或属于别人的未发布单集时 Core 返回 404，由这里统一提示
    toastError(error, '单集加载失败');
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
    margin-top: $hui-spacing-sm;
    padding: $hui-spacing-xs 0;
    font-size: $hui-font-size-base;
    line-height: $hui-line-height-base;
    color: $hui-text-color;
    border-top: $hui-hairline;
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

.audio {
  display: flex;
  align-items: center;
  padding: $hui-spacing-sm $hui-spacing-base;
  background: $hui-bg-color-page;
  border-radius: $hui-radius-base;

  &__main {
    display: flex;
    flex: 1;
    flex-direction: column;
    min-width: 0;
  }

  &__name {
    font-size: $hui-font-size-base;
    color: $hui-text-color;
  }

  &__meta {
    margin-top: 2rpx;
    font-size: $hui-font-size-xs;
    color: $hui-text-color-placeholder;
  }

  &__clear {
    display: flex;
    align-items: center;
    height: $hui-tap-height;
    margin-left: $hui-spacing-sm;
    padding: 0 $hui-spacing-sm;
    font-size: $hui-font-size-sm;
    color: $hui-text-color-secondary;
  }

  &__action {
    display: flex;
    align-items: center;
    justify-content: center;
    height: $hui-tap-height;
    margin-top: $hui-spacing-sm;
    background: $hui-bg-color-page;
    border: 2rpx dashed $hui-border-color-strong;
    border-radius: $hui-radius-base;

    &--busy {
      border-style: solid;
    }
  }

  &__action-text {
    margin-left: $hui-spacing-xs;
    font-size: $hui-font-size-sm;
    color: $hui-text-color-secondary;
  }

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
}

.row {
  display: flex;
  align-items: center;

  &__input {
    flex: 1;
    min-width: 0;
    height: $hui-control-height;
    padding: 0 $hui-spacing-sm;
    font-size: $hui-font-size-base;
    background: $hui-bg-color-page;
    border-radius: $hui-radius-sm;
    box-sizing: border-box;
  }

  &__value {
    flex-shrink: 0;
    margin-left: $hui-spacing-sm;
    font-size: $hui-font-size-sm;
    color: $hui-text-color-secondary;
  }
}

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
