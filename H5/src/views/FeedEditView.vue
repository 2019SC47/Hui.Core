<script setup lang="ts">
import { ref } from 'vue';
import { showToast } from 'vant';
import type { UploaderFileListItem } from 'vant';

import * as spaceApi from '@/api/modules/space';
import * as storageApi from '@/api/modules/storage';
import { bindSpacePostPoll, createAndBindPoll } from '@/api/modules/poll';
import { useNavBack } from '@/composables/useNavBack';
import HashtagPicker from '@/components/HashtagPicker.vue';
import MentionField from '@/components/MentionField.vue';
import PollComposer from '@/components/PollComposer.vue';
import type { TopicBriefDto } from '@/types/topic';
import {
  MENTION_LIMIT_MESSAGE,
  MENTION_MAX_POSITIONS,
  rebuildMentions,
  type KnownMention,
} from '@/utils/mention';
import { toCreatePollInput, validatePollDraft, type PollDraft } from '@/utils/poll';

const goBack = useNavBack();

const VISIBILITY_PUBLIC = 0;
const VISIBILITY_FRIENDS = 2;
const VISIBILITY_PRIVATE = 1;

const content = ref('');
const knownMentions = ref<KnownMention[]>([]);
const visibility = ref(VISIBILITY_PUBLIC);
const submitting = ref(false);
/** null 表示本次发动态不带投票 */
const pollDraft = ref<PollDraft | null>(null);
/** 绑定的话题；只提交 Id，标题编码由 Core 按绑定关系回填 */
const topics = ref<TopicBriefDto[]>([]);

type PostImage = UploaderFileListItem & { uploadedUrl?: string };

const images = ref<PostImage[]>([]);

async function uploadImage(item: PostImage) {
  const file = item.file;
  if (!file) {
    return;
  }

  item.status = 'uploading';
  item.message = '上传中';
  try {
    const result = await storageApi.uploadImage(file);
    item.status = 'done';
    item.message = '';
    item.uploadedUrl = result.contentUrl;
    item.url = result.contentUrl;
  } catch {
    item.status = 'failed';
    item.message = '上传失败';
  }
}

function afterRead(value: UploaderFileListItem | UploaderFileListItem[]) {
  const items = (Array.isArray(value) ? value : [value]) as PostImage[];
  void Promise.all(items.map(uploadImage));
}

async function submit() {
  if (!content.value.trim()) {
    showToast('说点什么吧');
    return;
  }
  if (content.value.trim().length > spaceApi.SPACE_CONTENT_MAX_LENGTH) {
    showToast(`动态正文最多 ${spaceApi.SPACE_CONTENT_MAX_LENGTH} 个字符`);
    return;
  }
  if (images.value.some((item) => item.status === 'uploading')) {
    showToast('图片还在上传');
    return;
  }
  if (images.value.some((item) => item.status === 'failed' || !item.uploadedUrl)) {
    showToast('有图片上传失败，请删除后重试');
    return;
  }

  // 位置按最终发出去的正文（已去首尾空格）重算，直接用编辑框草稿会整体错位。
  const body = content.value.trim();
  const mentions = rebuildMentions(body, knownMentions.value);

  if (mentions.length > MENTION_MAX_POSITIONS) {
    showToast(MENTION_LIMIT_MESSAGE);
    return;
  }

  // 投票参数先在本地校验完再发帖，避免动态已创建却发现投票不合法
  if (pollDraft.value) {
    const pollError = validatePollDraft(pollDraft.value);
    if (pollError) {
      showToast(pollError);
      return;
    }
  }

  submitting.value = true;
  try {
    const postId = await spaceApi.savePost({
      content: body,
      visibility: visibility.value,
      images: images.value.map((item) => item.uploadedUrl!),
      topicIds: topics.value.map((item) => item.id),
      mentions,
    });

    if (pollDraft.value) {
      try {
        await createAndBindPoll(toCreatePollInput(pollDraft.value), (pollId) =>
          bindSpacePostPoll(postId, pollId),
        );
        showToast('发布成功');
      } catch {
        // 动态已经建好，投票失败不能连动态一起回滚，只提示投票没带上
        showToast('动态已发布，投票创建失败');
      }
    } else {
      showToast('发布成功');
    }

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
        <span
          class="nav-action"
          :class="{ 'nav-action--disabled': submitting }"
          @click="submit"
        >
          发布
        </span>
      </template>
    </van-nav-bar>

    <main class="publish-card card">
      <MentionField
        v-model="content"
        v-model:known="knownMentions"
        class="publish-input"
        type="textarea"
        rows="6"
        autosize
        :maxlength="spaceApi.SPACE_CONTENT_MAX_LENGTH"
        show-word-limit
        placeholder="分享你的想法，输入 @ 可以提及某人"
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
    </main>

    <PollComposer v-model="pollDraft" />

    <HashtagPicker v-model="topics" />

    <section class="publish-visibility card">
      <div class="publish-visibility-head">
        <van-icon name="eye-o" />
        <span>谁可以看</span>
      </div>
      <van-radio-group v-model="visibility" direction="horizontal">
        <van-radio :name="VISIBILITY_PUBLIC">公开</van-radio>
        <van-radio :name="VISIBILITY_FRIENDS">好友可见</van-radio>
        <van-radio :name="VISIBILITY_PRIVATE">仅自己</van-radio>
      </van-radio-group>
    </section>

    <p class="publish-tip">最多 9 张图片，选择后自动上传。</p>
  </div>
</template>

<style scoped>
.publish-page {
  min-height: 100%;
  padding-bottom: var(--h5-gap-xl);
  background: var(--h5-bg);
}

.publish-card {
  margin: var(--h5-gap-md) var(--h5-gap-lg) 0;
  /* @ 提及的候选列表浮在输入框下方，卡片裁掉溢出会把列表截断 */
  overflow: visible;
}

.publish-input :deep(.van-cell) {
  padding: var(--h5-gap-md);
}

.publish-input :deep(.van-field__control) {
  line-height: 26px;
}

.publish-images {
  padding: 4px var(--h5-gap-md) var(--h5-gap-md);
}

.publish-visibility {
  margin: var(--h5-gap-md) var(--h5-gap-lg) 0;
  padding: var(--h5-gap-md);
}

.publish-visibility-head {
  display: flex;
  align-items: center;
  gap: var(--h5-gap-xs);
  margin-bottom: var(--h5-gap-sm);
  color: var(--h5-text-secondary);
  font-size: 14px;
}

.publish-visibility :deep(.van-radio-group) {
  gap: var(--h5-gap-xl);
}

/* Vant 横向选项自带 margin-right，这里只保留 gap 一份间距 */
.publish-visibility :deep(.van-radio--horizontal) {
  margin-right: 0;
}

.publish-visibility :deep(.van-radio) {
  min-height: 44px;
}

.publish-visibility :deep(.van-radio__label) {
  font-size: 14px;
}

.publish-tip {
  margin: var(--h5-gap-md) var(--h5-gap-lg) 0;
  color: var(--h5-text-tertiary);
  font-size: 12px;
}
</style>
