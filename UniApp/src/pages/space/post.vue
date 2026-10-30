<template>
  <view class="publish">
    <view class="block">
      <text class="block__label">想法</text>
      <view class="writer" :class="{ 'writer--active': focused === 'content' }">
        <textarea
          :value="form.content"
          class="writer__input"
          placeholder="此刻的想法…，输入 @ 提及某人"
          placeholder-class="writer__placeholder"
          :maxlength="SPACE_CONTENT_MAX_LENGTH"
          auto-height
          @focus="focused = 'content'"
          @blur="focused = ''"
          @input="onContentInput"
        />
        <view class="writer__foot">
          <text class="writer__tip">文字与图片不能同时为空。</text>
          <text class="writer__counter">{{ form.content.length }}/{{ SPACE_CONTENT_MAX_LENGTH }} 字</text>
        </view>
        <mention-panel
          v-if="mentionOpen"
          :users="mentionCandidates"
          :loading="mentionSearching"
          :failed="mentionSearchFailed"
          :avatars="mentionAvatars"
          @pick="pickMention"
        />
      </view>
    </view>

    <view class="block">
      <text class="block__label">图片</text>
      <view class="images">
        <view v-for="(src, index) in form.images" :key="src" class="images__cell">
          <image class="images__img" :src="toFileUrl(src)" mode="aspectFill" @tap="preview(index)" />
          <view class="images__del" hover-class="hui-press-dark" @tap="removeImage(index)">
            <view class="hui-icon is-xs hui-icon--close is-inverse" />
          </view>
        </view>
        <view
          v-if="form.images.length < SPACE_MAX_IMAGES"
          class="images__add"
          :class="{ 'images__add--busy': uploading }"
          hover-class="hui-press"
          @tap="pickImages"
        >
          <view class="hui-icon is-lg images__add-icon hui-icon--plus" />
          <text class="images__add-text">{{ uploading ? '上传中…' : `${form.images.length}/${SPACE_MAX_IMAGES}` }}</text>
        </view>
      </view>
    </view>

    <view class="block">
      <text class="block__label">谁可以看</text>
      <view class="vis">
        <view
          v-for="option in VISIBILITY_OPTIONS"
          :key="option.value"
          class="vis__item hui-chip is-pill"
          :class="{ 'is-on': form.visibility === option.value }"
          hover-class="hui-press"
          @tap="form.visibility = option.value"
        >
          {{ option.label }}
        </view>
      </view>
      <text class="block__tip">{{ visibilityTip }}</text>
    </view>

    <hashtag-picker v-model="topics" />

    <poll-composer v-if="!form.id" v-model="pollDraft" />

    <view class="publish__bar">
      <view
        class="publish__submit"
        :class="{ 'publish__submit--busy': submitting }"
        hover-class="hui-press-dark"
        @tap="submit"
      >
        {{ submitting ? '提交中…' : submitLabel }}
      </view>
    </view>
  </view>
</template>

<script setup lang="ts">
import { computed, reactive, ref } from 'vue';
import { onLoad } from '@dcloudio/uni-app';
import {
  SPACE_CONTENT_MAX_LENGTH,
  SPACE_MAX_IMAGES,
  SPACE_VISIBILITY,
  getPost,
  savePost,
} from '@/api/space';
import { uploadImage } from '@/api/storage';
import { bindSpacePostPoll, createAndBindPoll } from '@/api/poll';
import type { TopicBrief } from '@/api/topic';
import HashtagPicker from '@/components/hashtag-picker/hashtag-picker.vue';
import { useMention } from '@/composables/use-mention';
import {
  MENTION_LIMIT_MESSAGE,
  MENTION_MAX_POSITIONS,
  knownFromMentions,
  rebuildMentions,
} from '@/utils/mention';
import { chooseImage } from '@/utils/upload';
import { navigateBack } from '@/utils/navigate';
import { requireLogin } from '@/utils/auth-guard';
import { toFileUrl } from '@/utils/format';
import { showConfirm, showToast, toastError } from '@/utils/ui';
import { toCreatePollInput, validatePollDraft, type PollDraft } from '@/utils/poll';

const VISIBILITY_OPTIONS = [
  { label: '公开', value: SPACE_VISIBILITY.public },
  { label: '仅自己', value: SPACE_VISIBILITY.private },
  { label: '好友可见', value: SPACE_VISIBILITY.friends },
];

const VISIBILITY_TIPS: Record<number, string> = {
  [SPACE_VISIBILITY.public]: '所有人都能看到，未登录访客只看得到公开动态。',
  [SPACE_VISIBILITY.private]: '只有你自己能看到。',
  [SPACE_VISIBILITY.friends]: '只有你的好友能看到。',
};

const form = reactive({
  id: '',
  content: '',
  visibility: SPACE_VISIBILITY.public as number,
  images: [] as string[],
});

const submitting = ref(false);
const uploading = ref(false);
/** null 表示本次发动态不带投票 */
const pollDraft = ref<PollDraft | null>(null);
/** 绑定的话题；只提交 Id，名称编码由 Core 按绑定关系回填。 */
const topics = ref<TopicBrief[]>([]);
/** 只做视觉焦点态：textarea 伪类拿不到，用 focus/blur 记当前字段。 */
const focused = ref('');

const {
  knownMentions,
  mentionCandidates,
  mentionOpen,
  mentionSearching,
  mentionSearchFailed,
  mentionAvatars,
  onInput: onContentInput,
  pick: pickMention,
  reset: resetMentions,
} = useMention({
  get: () => form.content,
  set: (value) => {
    form.content = value;
  },
});

const submitLabel = computed(() => (form.id ? '保存修改' : '发布'));
const visibilityTip = computed(() => VISIBILITY_TIPS[form.visibility]);

async function loadPost(id: string): Promise<void> {
  try {
    const post = await getPost(id);
    form.id = post.id;
    form.content = post.content;
    form.visibility = post.visibility;
    form.images = [...post.images];
    topics.value = post.topics;
    // 保存是整体替换提及，种不回去就等于把这条动态原有的 @ 全清掉。
    knownMentions.value = knownFromMentions(post.mentions);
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
  if (content.length > SPACE_CONTENT_MAX_LENGTH) {
    showToast(`动态正文最多 ${SPACE_CONTENT_MAX_LENGTH} 个字符`);
    return;
  }

  if (uploading.value) {
    showToast('图片还在上传');
    return;
  }

  // 位置按最终发出去的正文重算，用编辑过程中的光标位置一定会错位。
  const mentions = rebuildMentions(content, knownMentions.value);
  if (mentions.length > MENTION_MAX_POSITIONS) {
    showToast(MENTION_LIMIT_MESSAGE);
    return;
  }

  if (!form.id && !(await showConfirm('动态发布后对所有可见范围内的人立即生效。', '发布动态'))) {
    return;
  }

  // 投票参数先在本地校验完再发帖，避免动态已创建却发现投票不合法
  const isNewPost = !form.id;
  if (isNewPost && pollDraft.value) {
    const pollError = validatePollDraft(pollDraft.value);
    if (pollError) {
      showToast(pollError);
      return;
    }
  }

  submitting.value = true;
  try {
    const postId = await savePost({
      id: form.id || undefined,
      content,
      visibility: form.visibility,
      images: form.images,
      topicIds: topics.value.map((topic) => topic.id),
      mentions,
    });

    if (isNewPost && pollDraft.value) {
      try {
        await createAndBindPoll(toCreatePollInput(pollDraft.value), (pollId) =>
          bindSpacePostPoll(postId, pollId),
        );
        showToast('已发布', 'success');
      } catch {
        // 动态已经建好，投票失败不能连动态一起回滚，只提示投票没带上
        showToast('动态已发布，投票创建失败');
      }
    } else {
      showToast(form.id ? '已保存' : '已发布', 'success');
    }

    resetMentions();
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
  padding: $hui-spacing-sm $hui-gap-page-x 220rpx;
  background: $hui-bg-color-page;
}

.block {
  margin-bottom: $hui-spacing-sm;
  padding: $hui-spacing-base;
  background: $hui-bg-color;
  border: $hui-hairline;
  border-radius: $hui-radius-lg;

  &__label {
    display: block;
    margin-bottom: $hui-spacing-sm;
    font-size: $hui-font-size-md;
    font-weight: $hui-font-weight-semibold;
    color: $hui-text-color;
  }

  &__tip {
    display: block;
    margin-top: -#{$hui-spacing-xs};
    font-size: $hui-font-size-xs;
    line-height: $hui-line-height-base;
    color: $hui-text-color-secondary;
  }
}

.writer {
  border-bottom: 2rpx solid $hui-border-color;

  &--active {
    border-bottom-color: $hui-color-primary;
  }

  &__input {
    width: 100%;
    min-height: 240rpx;
    font-size: $hui-font-size-base;
    line-height: $hui-line-height-base;
    color: $hui-text-color;
  }

  &__placeholder {
    color: $hui-text-color-placeholder;
  }

  &__foot {
    display: flex;
    align-items: center;
    padding-top: $hui-spacing-xs;
  }

  &__tip {
    font-size: $hui-font-size-xs;
    line-height: $hui-line-height-base;
    color: $hui-text-color-secondary;
  }

  &__counter {
    margin-left: auto;
    font-size: $hui-font-size-xs;
    color: $hui-text-color-secondary;
  }
}

.images {
  display: flex;
  flex-wrap: wrap;
  gap: $hui-spacing-xs;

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
    top: -#{$hui-spacing-xs};
    right: -#{$hui-spacing-xs};
    display: flex;
    align-items: center;
    justify-content: center;
    width: $hui-spacing-xl;
    height: $hui-spacing-xl;
    background: $hui-color-danger;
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
    border: 2rpx dashed $hui-border-color-strong;
    border-radius: $hui-radius-sm;

    &--busy {
      background: $hui-bg-color-subtle;
      border-color: $hui-border-color;
    }
  }

  &__add-icon {
    opacity: 0.6;
  }

  &__add-text {
    margin-top: $hui-spacing-xs;
    font-size: $hui-font-size-xs;
    color: $hui-text-color-secondary;
  }

  &__add--busy &__add-text {
    color: $hui-text-color-disabled;
  }
}

.vis {
  display: flex;
  flex-wrap: wrap;

  &__item {
    height: $hui-tap-height;
    margin: 0 $hui-spacing-sm $hui-spacing-sm 0;
    padding: 0 $hui-spacing-base;
    font-size: $hui-font-size-sm;
  }
}

.publish__bar {
  position: fixed;
  left: 0;
  right: 0;
  bottom: 0;
  z-index: 20;
  padding: $hui-spacing-sm $hui-gap-page-x;
  padding-bottom: calc(#{$hui-spacing-sm} + env(safe-area-inset-bottom));
  background: $hui-bg-color;
  box-shadow: $hui-shadow-bar;
}

.publish__submit {
  display: flex;
  align-items: center;
  justify-content: center;
  height: $hui-tap-height;
  font-size: $hui-font-size-base;
  font-weight: $hui-font-weight-medium;
  color: $hui-text-color-inverse;
  background: $hui-color-primary;
  border-radius: $hui-radius-pill;

  &--busy {
    background: $hui-color-primary-dark;
  }
}
</style>
