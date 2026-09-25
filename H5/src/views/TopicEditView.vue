<script setup lang="ts">
import { onMounted, ref } from 'vue';
import { showToast, type PickerConfirmEventParams } from 'vant';

import * as forumApi from '@/api/modules/forum';
import { useNavBack } from '@/composables/useNavBack';
import { flattenBoards } from '@/utils/forum';

const goBack = useNavBack();

const boardColumns = ref<{ text: string; value: string }[]>([]);
const boardName = ref('');
const boardId = ref('');
const boardShowing = ref(false);
const title = ref('');
const content = ref('');
const submitting = ref(false);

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
  submitting.value = true;
  try {
    await forumApi.saveTopic({
      boardId: boardId.value,
      title: title.value.trim(),
      content: content.value.trim(),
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
    <van-nav-bar title="发布主题" left-arrow fixed placeholder>
      <template #right>
        <span class="nav-submit" :class="{ 'nav-submit--disabled': submitting }" @click="submit">
          发布
        </span>
      </template>
    </van-nav-bar>

    <van-cell-group inset class="publish-fields">
      <van-cell
        title="版块"
        is-link
        :value="boardName || '请选择'"
        @click="boardShowing = true"
      />
      <van-field v-model="title" label="标题" placeholder="一句话说清主题" maxlength="100" />
      <van-field
        v-model="content"
        type="textarea"
        rows="8"
        autosize
        maxlength="5000"
        placeholder="正文内容"
        show-word-limit
      />
    </van-cell-group>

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
  background: var(--h5-card);
}

.nav-submit {
  color: var(--h5-primary);
  font-size: 14px;
}

.nav-submit--disabled {
  color: var(--h5-text-secondary);
}

.publish-fields {
  margin: 16px;
  overflow: hidden;
}
</style>
