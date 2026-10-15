<script setup lang="ts">
import { onMounted, ref } from 'vue';
import { showToast, type PickerConfirmEventParams } from 'vant';

import * as forumApi from '@/api/modules/forum';
import { bindForumTopicPoll, createAndBindPoll } from '@/api/modules/poll';
import PollComposer from '@/components/PollComposer.vue';
import { useNavBack } from '@/composables/useNavBack';
import { flattenBoards } from '@/utils/forum';
import { toCreatePollInput, validatePollDraft, type PollDraft } from '@/utils/poll';

const goBack = useNavBack();

const boardColumns = ref<{ text: string; value: string }[]>([]);
const boardName = ref('');
const boardId = ref('');
const boardShowing = ref(false);
const title = ref('');
const content = ref('');
const submitting = ref(false);
/** null 表示本次发帖不带投票 */
const pollDraft = ref<PollDraft | null>(null);

onMounted(async () => {
  const tree = await forumApi.getBoardTree().catch(() => []);
  boardColumns.value = flattenBoards(tree).map((board) => ({ text: board.name, value: board.id }));
});

function onBoardConfirm({ selectedValues, selectedOptions }: PickerConfirmEventParams) {
  boardId.value = String(selectedValues[0] ?? '');
  boardName.value = String(selectedOptions[0]?.text ?? '');
  boardShowing.value = false;
}

async function submit() {
  if (!boardId.value) {
    showToast('请选择版块');
    return;
  }
  if (!title.value.trim()) {
    showToast('请填写标题');
    return;
  }
  if (!content.value.trim()) {
    showToast('请填写正文');
    return;
  }
  // 投票参数先在本地校验完再发帖，避免主题已创建却发现投票不合法
  if (pollDraft.value) {
    const pollError = validatePollDraft(pollDraft.value);
    if (pollError) {
      showToast(pollError);
      return;
    }
  }

  submitting.value = true;
  try {
    const topicId = await forumApi.saveTopic({
      boardId: boardId.value,
      title: title.value.trim(),
      content: content.value.trim(),
    });

    if (pollDraft.value) {
      try {
        await createAndBindPoll(toCreatePollInput(pollDraft.value), (pollId) =>
          bindForumTopicPoll(topicId, pollId),
        );
        showToast('发布成功');
      } catch {
        // 主题已经建好，投票失败不能连主题一起回滚，只提示投票没带上
        showToast('主题已发布，投票创建失败');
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
    <van-nav-bar title="发布主题" left-arrow fixed placeholder>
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
      <van-cell
        class="publish-board"
        title="发布到"
        is-link
        :value="boardName || '请选择版块'"
        @click="boardShowing = true"
      />
      <van-field
        v-model="title"
        class="publish-title"
        placeholder="一句话说清主题"
        maxlength="100"
      />
      <van-field
        v-model="content"
        class="publish-body"
        type="textarea"
        rows="8"
        autosize
        maxlength="5000"
        placeholder="支持较长正文，发布后可在主题页回复讨论"
        show-word-limit
      />
    </main>

    <PollComposer v-model="pollDraft" />

    <van-popup v-model:show="boardShowing" position="bottom" round>
      <van-picker
        :columns="boardColumns"
        title="选择版块"
        @confirm="onBoardConfirm"
        @cancel="boardShowing = false"
      />
    </van-popup>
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
  overflow: hidden;
}

.publish-board :deep(.van-cell__value) {
  color: var(--h5-text-secondary);
}

.publish-title :deep(.van-field__control) {
  font-size: 16px;
  font-weight: 600;
}

.publish-title,
.publish-body {
  padding: var(--h5-gap-md) var(--h5-gap-md);
}

.publish-body :deep(.van-field__control) {
  min-height: 168px;
  line-height: 24px;
}
</style>
