<template>
  <view class="editor">
    <view class="block">
      <view v-if="!topicId" class="field" :class="{ 'field--active': focused === 'code' }">
        <input
          v-model="form.code"
          class="field__input editor__code-input"
          type="text"
          :maxlength="TOPIC_CODE_MAX_LENGTH"
          placeholder="话题编码，如 ai-dev"
          placeholder-class="block__placeholder"
          @focus="focused = 'code'"
          @blur="focused = ''"
        />
      </view>
      <view v-else class="block__row">
        <text class="block__label">编码</text>
        <text class="block__value">#{{ form.code }}</text>
      </view>
      <text v-if="codeError" class="block__error">{{ codeError }}</text>
      <text v-else-if="!topicId" class="block__tip">编码用于跨端引用，创建后不可修改。</text>

      <view class="field editor__name-field" :class="{ 'field--active': focused === 'name' }">
        <input
          v-model="form.name"
          class="field__input editor__name-input"
          type="text"
          :maxlength="TOPIC_NAME_MAX_LENGTH"
          placeholder="话题在页面上显示的名字"
          placeholder-class="block__placeholder"
          @focus="focused = 'name'"
          @blur="focused = ''"
        />
      </view>
      <view class="block__foot">
        <text v-if="nameError" class="block__error block__error--inline">{{ nameError }}</text>
        <text class="block__counter">{{ form.name.length }} / {{ TOPIC_NAME_MAX_LENGTH }}</text>
      </view>
    </view>

    <view class="block">
      <view class="block__label-row">
        <view class="hui-icon is-sm block__label-icon hui-icon--doc" />
        <text class="block__label">说明</text>
      </view>
      <textarea
        v-model="form.description"
        class="block__desc"
        :maxlength="TOPIC_DESCRIPTION_MAX_LENGTH"
        placeholder="一句话说清这个话题收什么内容（选填）"
        placeholder-class="block__placeholder"
        auto-height
      />
      <text class="block__counter block__counter--block">{{ form.description.length }} / {{ TOPIC_DESCRIPTION_MAX_LENGTH }}</text>
    </view>

    <view class="block">
      <view class="block__label-row">
        <view class="hui-icon is-sm block__label-icon hui-icon--image" />
        <text class="block__label">封面</text>
      </view>
      <view class="cover">
        <image v-if="coverPreview" class="cover__thumb" :src="coverPreview" mode="aspectFill" />
        <view
          class="cover__action"
          :class="{ 'cover__action--busy': uploadingCover }"
          hover-class="hui-press"
          @tap="pickCover"
        >
          <view v-if="!uploadingCover" class="hui-icon is-md hui-icon--plus" />
          <text class="cover__action-text">{{ uploadingCover ? '上传中…' : '上传封面' }}</text>
        </view>
        <view v-if="form.coverFileId" class="cover__clear" hover-class="hui-press" @tap="clearCover">清除</view>
      </view>
      <text class="block__tip">
        {{ uploadingCover ? '封面上传中，传完再保存。' : '不选封面就落默认样式；移除封面会一并保存。' }}
      </text>
    </view>

    <text v-if="notCreator" class="note">这个话题由别人创建，只有创建人能修改。</text>

    <view v-if="!notCreator" class="editor__bar">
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
import { createTopic, getTopic, updateTopic } from '@/api/topic';
import { uploadImage } from '@/api/storage';
import { currentUserId, requireLogin } from '@/utils/auth-guard';
import { formatBytes, toFileUrl } from '@/utils/format';
import { navigateBack } from '@/utils/navigate';
import {
  TOPIC_CODE_MAX_LENGTH,
  TOPIC_DESCRIPTION_MAX_LENGTH,
  TOPIC_NAME_MAX_LENGTH,
  normalizeTopicCode,
  topicCoverUrl,
  validateTopicForm,
} from '@/utils/topic';
import { toastError, showToast } from '@/utils/ui';
import { chooseImage } from '@/utils/upload';

const topicId = ref('');
const submitting = ref(false);
const uploadingCover = ref(false);
const focused = ref('');
const codeError = ref('');
const nameError = ref('');
const revision = ref(0);

const form = reactive({
  code: '',
  name: '',
  description: '',
  coverFileId: '',
});

/** 编辑态回显的是公开文件地址，新建后换成刚上传文件的地址。 */
const coverPreview = ref('');
const creatorId = ref('');

/**
 * Core 的 PUT 只认创建人，别人连改的资格都没有。
 * 只在真的读回过创建人时锁死表单；详情没读回来不猜身份，交给服务端判定。
 */
const notCreator = computed(() => {
  const userId = currentUserId();

  return Boolean(creatorId.value) && Boolean(userId) && creatorId.value !== userId;
});

function clearFieldErrors(): void {
  codeError.value = '';
  nameError.value = '';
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
    form.coverFileId = file.id;
    coverPreview.value = toFileUrl(file.contentUrl);
    showToast(`封面已上传（${formatBytes(file.fileSize)}）`);
  } catch (error) {
    toastError(error, '上传失败');
  } finally {
    uploadingCover.value = false;
  }
}

function clearCover(): void {
  form.coverFileId = '';
  coverPreview.value = '';
}

async function submit(): Promise<void> {
  if (submitting.value) {
    return;
  }

  if (uploadingCover.value) {
    showToast('封面还在上传');
    return;
  }

  if (!requireLogin()) {
    return;
  }

  clearFieldErrors();
  const issue = validateTopicForm({
    // Core 建码前先 Trim().ToLowerInvariant()，编辑态的编码不参与校验（本来也改不了）
    code: topicId.value ? form.code : normalizeTopicCode(form.code),
    name: form.name,
  });

  if (issue) {
    if (issue.field === 'code') {
      codeError.value = issue.message;
    } else {
      nameError.value = issue.message;
    }
    return;
  }

  const description = form.description.trim();
  const payload = {
    name: form.name.trim(),
    description: description || undefined,
    coverFileId: form.coverFileId || undefined,
  };

  submitting.value = true;
  try {
    if (topicId.value) {
      // 整行覆盖：编码改不了，封面不带就等于清掉
      await updateTopic(topicId.value, { ...payload, expectedRevision: revision.value });
      showToast('保存成功', 'success');
      navigateBack();
      return;
    }

    const id = await createTopic({ code: normalizeTopicCode(form.code), ...payload });
    showToast('话题已创建', 'success');
    // 建完直接进详情：编辑页是列表 → 新建这条栈上的中间页，回退不该再停在这里
    uni.redirectTo({ url: `/pages/hashtag/detail?id=${id}` });
  } catch (error) {
    // 编码重复、版本变化等由请求层给出服务端原文
    toastError(error);
  } finally {
    submitting.value = false;
  }
}

onLoad(async (query) => {
  if (!requireLogin()) {
    navigateBack();
    return;
  }

  topicId.value = query?.id ?? '';
  if (!topicId.value) {
    return;
  }

  uni.setNavigationBarTitle({ title: '编辑话题' });

  try {
    const detail = await getTopic(topicId.value);
    form.code = detail.code;
    form.name = detail.name;
    form.description = detail.description ?? '';
    form.coverFileId = detail.coverFileId ?? '';
    coverPreview.value = topicCoverUrl(detail.coverFileId);
    revision.value = detail.revision;
    creatorId.value = detail.creatorUserId;
  } catch (error) {
    toastError(error, '话题加载失败');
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

  &__code-input {
    height: 88rpx;
    font-size: $hui-font-size-base;
    color: $hui-text-color;
  }

  &__name-field {
    margin-top: $hui-spacing-lg;
  }

  &__name-input {
    height: 88rpx;
    font-size: $hui-font-size-lg;
    font-weight: $hui-font-weight-semibold;
    color: $hui-text-color;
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

  &__row {
    display: flex;
    align-items: center;
    min-height: 72rpx;
  }

  &__value {
    margin-left: $hui-spacing-base;
    font-size: $hui-font-size-base;
    color: $hui-text-color-secondary;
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

    &--block {
      display: block;
      margin-top: $hui-spacing-xs;
      text-align: right;
    }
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

    &--inline {
      margin-top: 0;
    }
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

/* 非创建人的只读说明：没有可点的保存按钮，要把「为什么没有」写在页面上 */
.note {
  display: block;
  margin: $hui-spacing-base $hui-gap-page-x;
  padding: $hui-spacing-md;
  font-size: $hui-font-size-sm;
  line-height: $hui-line-height-base;
  color: $hui-text-color-secondary;
  background: $hui-bg-color;
  border-radius: $hui-radius-lg;
}
</style>
