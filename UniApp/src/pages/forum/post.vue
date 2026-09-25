<template>
  <view class="post">
    <view class="block">
      <text class="block__label">所属版块</text>
      <view v-if="!boards.length" class="block__tip">
        <text v-if="boardsLoaded" class="block__tip">暂无可用版块</text>
        <text v-else class="block__tip">版块加载中...</text>
      </view>
      <view v-else class="board-picker">
        <text
          v-for="board in boards"
          :key="board.id"
          class="board-picker__item"
          :class="{ 'board-picker__item--child': board.depth > 0, 'board-picker__item--on': boardId === board.id }"
          @tap="selectBoard(board.id)"
        >
          {{ board.name }}
        </text>
      </view>
      <text v-if="boardError" class="block__error">{{ boardError }}</text>
    </view>

    <view class="block">
      <view class="block__label-row">
        <text class="block__label">标题</text>
        <text class="block__counter">{{ form.title.length }} 字</text>
      </view>
      <input
        v-model="form.title"
        class="block__title-input"
        type="text"
        :maxlength="100"
        placeholder="一句话说清主题"
        placeholder-class="block__placeholder"
      />
      <text v-if="titleError" class="block__error">{{ titleError }}</text>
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
      <text class="block__tip">Forum 没有草稿状态，保存后主题立即对所有用户可见。</text>
    </view>

    <view class="post__bar">
      <text class="post__ghost" @tap="back">取消</text>
      <text class="post__primary" :class="{ 'post__primary--busy': submitting }" @tap="submit">
        {{ topicId ? '保存修改' : '发布主题' }}
      </text>
    </view>
  </view>
</template>

<script setup lang="ts">
import { reactive, ref, watch } from 'vue';
import { onLoad } from '@dcloudio/uni-app';
import { flattenBoards, getBoardTree, getTopic, saveTopic, type FlatForumBoard } from '@/api/forum';
import { toastError, showToast, showConfirm } from '@/utils/ui';
import { navigateBack } from '@/utils/navigate';
import { requireLogin } from '@/utils/auth-guard';

const topicId = ref('');
const boards = ref<FlatForumBoard[]>([]);
const boardsLoaded = ref(false);
const boardId = ref('');
const submitting = ref(false);
const boardError = ref('');
const titleError = ref('');
const contentError = ref('');

const form = reactive({
  title: '',
  content: '',
});

function selectBoard(id: string): void {
  boardId.value = id;
  boardError.value = '';
}

// 校验失败后继续输入时要当场消掉红字，不能等到下次提交。
watch(() => form.title, (value) => {
  if (value.trim()) {
    titleError.value = '';
  }
});

watch(() => form.content, (value) => {
  if (value.trim()) {
    contentError.value = '';
  }
});

function validate(): boolean {
  boardError.value = boardId.value ? '' : '请选择版块';
  titleError.value = form.title.trim() ? '' : '请填写标题';
  contentError.value = form.content.trim() ? '' : '请填写正文';

  return !boardError.value && !titleError.value && !contentError.value;
}

async function submit(): Promise<void> {
  if (submitting.value) {
    return;
  }

  if (!requireLogin() || !validate()) {
    return;
  }

  if (!topicId.value && !(await showConfirm('发布后所有人都可以看到这个主题。', '确认发布'))) {
    return;
  }

  submitting.value = true;

  try {
    const id = await saveTopic({
      id: topicId.value || null,
      boardId: boardId.value,
      title: form.title.trim(),
      content: form.content.trim(),
    });

    topicId.value = id;
    showToast('已保存', 'success');
    setTimeout(() => navigateBack(), 600);
  } catch (error) {
    toastError(error, '保存失败');
  } finally {
    submitting.value = false;
  }
}

function back(): void {
  navigateBack();
}

onLoad(async (query) => {
  if (!requireLogin()) {
    navigateBack();
    return;
  }

  const id = query?.id ?? '';
  topicId.value = id;

  getBoardTree()
    .then((tree) => {
      boards.value = flattenBoards(tree);
      boardsLoaded.value = true;
    })
    .catch((error: unknown) => {
      boardsLoaded.value = true;
      toastError(error, '版块加载失败');
    });

  if (!id) {
    return;
  }

  try {
    const detail = await getTopic(id);
    boardId.value = detail.boardId;
    form.title = detail.title;
    form.content = detail.content;
  } catch (error) {
    toastError(error, '主题加载失败');
  }
});
</script>

<style lang="scss" scoped>
.post {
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

    &--busy {
      opacity: 0.6;
    }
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

  &__content {
    width: 100%;
    height: 560rpx;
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

.board-picker {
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

    &--child {
      color: $hui-text-color-placeholder;
    }

    &--on {
      color: $hui-color-primary;
      background: $hui-color-primary-light;
      border-color: $hui-color-primary;
    }
  }
}
</style>
