<template>
  <view class="post">
    <view class="block">
      <view class="block__label-row">
        <view class="hui-icon is-sm block__label-icon hui-icon--forum" />
        <text class="block__label">所属版块</text>
      </view>
      <view v-if="!boards.length" class="block__tip">
        <text v-if="boardsLoaded" class="block__tip">暂无可用版块</text>
        <text v-else class="block__tip">版块加载中…</text>
      </view>
      <view v-else class="board-picker">
        <view
          v-for="board in boards"
          :key="board.id"
          class="hui-chip is-pill board-picker__item"
          :class="{ 'board-picker__item--child': board.depth > 0, 'is-on': boardId === board.id }"
          hover-class="hui-press"
          @tap="selectBoard(board.id)"
        >
          {{ board.name }}
        </view>
      </view>
      <text v-if="boardError" class="block__error">{{ boardError }}</text>
    </view>

    <view class="block">
      <view class="block__label-row">
        <view class="hui-icon is-sm block__label-icon hui-icon--doc" />
        <text class="block__label">标题</text>
        <text class="block__counter">{{ form.title.length }} 字</text>
      </view>
      <view class="field" :class="{ 'field--active': focused === 'title' }">
        <input
          v-model="form.title"
          class="field__input block__title-input"
          type="text"
          :maxlength="100"
          placeholder="一句话说清主题"
          placeholder-class="block__placeholder"
          @focus="focused = 'title'"
          @blur="focused = ''"
        />
      </view>
      <text v-if="titleError" class="block__error">{{ titleError }}</text>
    </view>

    <view class="block">
      <view class="block__label-row">
        <view class="hui-icon is-sm block__label-icon hui-icon--edit" />
        <text class="block__label">正文</text>
        <text class="block__counter">{{ form.content.length }} 字</text>
      </view>
      <view class="field" :class="{ 'field--active': focused === 'content' }">
        <textarea
          v-model="form.content"
          class="field__input block__content"
          :maxlength="20000"
          placeholder="支持换行分段"
          placeholder-class="block__placeholder"
          @focus="focused = 'content'"
          @blur="focused = ''"
        />
      </view>
      <text v-if="contentError" class="block__error">{{ contentError }}</text>
      <text class="block__tip">发布后所有人都可以看到，不支持存为草稿。</text>
    </view>

    <view v-if="!topicId" class="post__poll">
      <poll-composer v-model="pollDraft" />
    </view>

    <hashtag-picker v-model="topics" inset />

    <view class="post__bar">
      <view
        class="post__ghost"
        :class="{ 'post__ghost--busy': submitting }"
        hover-class="hui-press"
        @tap="back"
      >
        取消
      </view>
      <view
        class="post__primary"
        :class="{ 'post__primary--busy': submitting }"
        hover-class="hui-press-dark"
        @tap="submit"
      >
        {{ submitting ? (topicId ? '保存中' : '发布中') : (topicId ? '保存修改' : '发布主题') }}
      </view>
    </view>
  </view>
</template>

<script setup lang="ts">
import { reactive, ref, watch } from 'vue';
import { onLoad } from '@dcloudio/uni-app';
import { flattenBoards, getBoardTree, getTopic, saveTopic, type FlatForumBoard } from '@/api/forum';
import type { TopicBrief } from '@/api/topic';
import HashtagPicker from '@/components/hashtag-picker/hashtag-picker.vue';
import { bindForumTopicPoll, createAndBindPoll } from '@/api/poll';
import { toastError, showToast, showConfirm } from '@/utils/ui';
import { navigateBack } from '@/utils/navigate';
import { requireLogin } from '@/utils/auth-guard';
import { toCreatePollInput, validatePollDraft, type PollDraft } from '@/utils/poll';

const topicId = ref('');
const boards = ref<FlatForumBoard[]>([]);
const boardsLoaded = ref(false);
const boardId = ref('');
const submitting = ref(false);
const boardError = ref('');
const titleError = ref('');
const contentError = ref('');
/** null 表示本次发帖不带投票 */
const pollDraft = ref<PollDraft | null>(null);
/** 绑定的话题；只提交 Id，名称编码由 Core 按绑定关系回填。 */
const topics = ref<TopicBrief[]>([]);
/** 只做视觉焦点态：小程序 input/textarea 伪类拿不到，用 focus/blur 记当前字段。 */
const focused = ref('');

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

  // 投票参数先在本地校验完再发帖，避免主题已创建却发现投票不合法
  const isNewTopic = !topicId.value;
  if (isNewTopic && pollDraft.value) {
    const pollError = validatePollDraft(pollDraft.value);
    if (pollError) {
      showToast(pollError);
      return;
    }
  }

  submitting.value = true;

  try {
    const id = await saveTopic({
      id: topicId.value || null,
      boardId: boardId.value,
      title: form.title.trim(),
      content: form.content.trim(),
      topicIds: topics.value.map((topic) => topic.id),
    });

    topicId.value = id;

    if (isNewTopic && pollDraft.value) {
      try {
        await createAndBindPoll(toCreatePollInput(pollDraft.value), (pollId) =>
          bindForumTopicPoll(id, pollId),
        );
        showToast('已发布', 'success');
      } catch {
        // 主题已经建好，投票失败不能连主题一起回滚，只提示投票没带上
        showToast('主题已发布，投票创建失败');
      }
    } else {
      showToast('已保存', 'success');
    }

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
    topics.value = detail.topics;
  } catch (error) {
    toastError(error, '主题加载失败');
  }
});
</script>

<style lang="scss" scoped>
.post {
  min-height: 100vh;
  padding: $hui-spacing-sm 0 220rpx;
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
    background: $hui-color-primary-dark;
  }

  /* 投票块自带下边距，这里只补页面左右安全间距，与 .block 对齐 */
  &__poll {
    margin-left: $hui-gap-page-x;
    margin-right: $hui-gap-page-x;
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

.board-picker {
  display: flex;
  flex-wrap: wrap;

  &__item {
    height: $hui-tap-height;
    margin: 0 $hui-spacing-sm $hui-spacing-sm 0;
    padding: 0 $hui-spacing-base;
    font-size: $hui-font-size-sm;

    // 子版块去掉底色，靠留白和一级版块区分层级
    &--child:not(.is-on) {
      color: $hui-text-color-secondary;
      background: transparent;
    }
  }
}
</style>
