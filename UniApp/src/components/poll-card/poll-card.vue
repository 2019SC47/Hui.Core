<template>
  <view class="poll">
    <view v-if="loading && !poll" class="poll__loading">
      <text class="poll__note">加载中…</text>
    </view>
    <view v-else-if="loadError && !poll" class="poll__loading">
      <text class="poll__note">{{ errorText }}</text>
    </view>
    <view v-else-if="poll" class="poll__body">
      <view class="poll__head">
        <text class="poll__title hui-ellipsis">{{ poll.title }}</text>
        <text class="poll__status">{{ statusText }}</text>
      </view>
      <text v-if="poll.description" class="poll__desc">{{ poll.description }}</text>
      <view class="poll__meta">
        <text class="poll__meta-item">{{ choiceModeText }}</text>
        <text v-if="showResult && totalVotes" class="poll__meta-item">共 {{ totalVotes }} 人投票</text>
        <text v-if="poll.endsAt" class="poll__meta-item">截止 {{ poll.endsAt.slice(0, 16).replace('T', ' ') }}</text>
      </view>

      <view class="poll__options">
        <view
          v-for="option in enabledOptions"
          :key="option.id"
          class="poll__option"
          :class="{ 'poll__option--selected': selected.includes(option.id), 'poll__option--dim': !canVoteNow && !selected.includes(option.id) }"
          hover-class="hui-press"
          @tap="toggleOption(option.id)"
        >
          <text class="poll__option-text">{{ option.text }}</text>
          <view v-if="showResult" class="poll__option-result">
            <view class="poll__option-bar" :style="{ width: optionPercent(option.id) + '%' }" />
            <text class="poll__option-count">{{ optionPercent(option.id) }}% · {{ optionVotes(option.id) }} 票</text>
          </view>
          <text v-else-if="selected.includes(option.id)" class="hui-chip is-pill is-accent">已选</text>
        </view>
      </view>

      <view class="poll__actions">
        <view
          v-if="canVoteNow"
          class="poll__submit"
          :class="{ 'poll__submit--off': !selected.length }"
          hover-class="hui-press"
          @tap="submit"
        >
          {{ hasVoted ? '更新我的投票' : '投票' }}
        </view>
        <text v-else-if="hasVoted" class="poll__note">已投票{{ poll.allowChange ? '（已截止修改）' : '' }}</text>
        <text v-else-if="notStarted" class="poll__note">投票尚未开始</text>
        <text v-else-if="poll.status === 'closed'" class="poll__note">投票已截止</text>
        <text v-else-if="poll.status === 'cancelled'" class="poll__note">投票已取消</text>
        <!-- published 但已过 endsAt：服务端 Job 尚未把状态改成 closed，动作区不能留白 -->
        <text v-else-if="poll.status === 'published'" class="poll__note">投票已截止</text>
      </view>

      <text v-if="!showResult && poll.status !== 'draft'" class="poll__policy-hint">
        {{ resultHint }}
      </text>
    </view>
  </view>
</template>

<script setup lang="ts">
import { computed, onMounted, onUnmounted, ref } from 'vue';
import { getMyBallot, getPoll, getPollResult, submitPollBallot, type Poll, type PollBallot, type PollResult } from '@/api/poll';
import { useAuthStore } from '@/stores/auth';
import { requireLogin } from '@/utils/auth-guard';
import { resolvePollWindow, pollResultHint } from '@/utils/poll';
import { toastError } from '@/utils/ui';

const props = defineProps<{ pollId: string }>();

const auth = useAuthStore();

const poll = ref<Poll | null>(null);
const myBallot = ref<PollBallot | null>(null);
const result = ref<PollResult | null>(null);
const loading = ref(false);
const loadError = ref(false);
const errorText = ref('加载失败');
const submitting = ref(false);
const selected = ref<string[]>([]);
/** 页面停留时会跨过投票起止时间，靠定时器推进它重建窗口状态 */
const now = ref(Date.now());
let clockTimer: ReturnType<typeof setInterval> | 0 = 0;

const enabledOptions = computed(() => (poll.value?.options || []).filter((option) => option.enabled));

/** 投票窗口：published 且在起止时间内 */
const isOpen = computed(() => !!poll.value && resolvePollWindow(poll.value, now.value).opened);

/** 已发布但未到开始时间：既不能投票，也不该被当成已截止（与 H5 PollCard 同口径） */
const notStarted = computed(() => !!poll.value && resolvePollWindow(poll.value, now.value).notStarted);

const hasVoted = computed(() => !!myBallot.value && myBallot.value.optionIds.length > 0);

/** allowChange 才允许改票；改票 = 重新提交替换旧票 */
const canVoteNow = computed(() => isOpen.value && (!hasVoted.value || !!poll.value?.allowChange));

/** 结果展示交给服务端 visible 裁决（resultPolicy：always / after_vote / after_end / admin_only） */
const showResult = computed(() => !!result.value?.visible);

/** 结果未展示时的提示，按 resultPolicy 精确区分，不能一律说「暂时未公布」 */
const resultHint = computed(() => pollResultHint(poll.value?.resultPolicy, hasVoted.value));

const totalVotes = computed(() => result.value?.totalBallots ?? 0);

const statusText = computed(() => {
  const map: Record<string, string> = { draft: '草稿', published: '进行中', closed: '已截止', cancelled: '已取消' };
  return poll.value ? map[poll.value.status] || poll.value.status : '';
});

const choiceModeText = computed(() => {
  if (!poll.value) {
    return '';
  }
  return poll.value.choiceMode === 'multiple' ? `多选（${poll.value.minChoices}-${poll.value.maxChoices} 项）` : '单选';
});

function optionVotes(optionId: string): number {
  return result.value?.options.find((option) => option.id === optionId)?.voteCount ?? 0;
}

function optionPercent(optionId: string): number {
  if (!showResult.value || !totalVotes.value) {
    return 0;
  }
  return Math.round((optionVotes(optionId) / (totalVotes.value || 1)) * 100);
}

function toggleOption(optionId: string): void {
  if (!canVoteNow.value || !poll.value) {
    return;
  }
  if (poll.value.choiceMode === 'single') {
    selected.value = [optionId];
    return;
  }
  if (selected.value.includes(optionId)) {
    selected.value = selected.value.filter((id) => id !== optionId);
    return;
  }
  if (selected.value.length >= poll.value.maxChoices) {
    uni.showToast({ title: `最多选择 ${poll.value.maxChoices} 项`, icon: 'none' });
    return;
  }
  selected.value = [...selected.value, optionId];
}

async function loadAll(): Promise<void> {
  loading.value = true;
  loadError.value = false;
  try {
    poll.value = await getPoll(props.pollId);
    if (auth.isLogin) {
      myBallot.value = await getMyBallot(props.pollId).catch(() => null);
      if (myBallot.value) {
        selected.value = [...myBallot.value.optionIds];
      }
    }
    result.value = await getPollResult(props.pollId).catch(() => null);
  } catch (error) {
    loadError.value = true;
    errorText.value = error instanceof Error && error.message ? error.message : '加载失败';
  } finally {
    loading.value = false;
  }
}

/** 小程序环境没有 crypto.randomUUID，按 RFC4122 变体自造 */
function generateCommandId(): string {
  return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, (char) => {
    const random = (Math.random() * 16) | 0;
    const value = char === 'x' ? random : (random & 0x3) | 0x8;
    return value.toString(16);
  });
}

async function submit(): Promise<void> {
  if (!poll.value || submitting.value) {
    return;
  }
  if (!requireLogin()) {
    return;
  }
  if (!selected.value.length || selected.value.length < poll.value.minChoices) {
    uni.showToast({ title: `至少选择 ${poll.value.minChoices} 项`, icon: 'none' });
    return;
  }
  submitting.value = true;
  try {
    await submitPollBallot(poll.value.id, {
      optionIds: selected.value,
      clientCommandId: generateCommandId(),
      expectedRevision: poll.value.revision,
    });
    uni.showToast({ title: hasVoted.value ? '投票已更新' : '投票成功', icon: 'none' });
    await loadAll();
  } catch (error) {
    // 请求层只 reject 不弹提示：这里不接就等于点了按钮毫无反馈（409 已截止、403 无权限、网络异常都会走到）
    toastError(error, '投票失败，请稍后重试');
  } finally {
    submitting.value = false;
  }
}

onMounted(() => {
  void loadAll();
  clockTimer = setInterval(() => { now.value = Date.now(); }, 30000);
});

onUnmounted(() => {
  if (clockTimer) clearInterval(clockTimer);
  clockTimer = 0;
});
</script>

<style scoped>
.poll {
  padding: var(--hui-gap-md);
  border-radius: var(--hui-radius-card);
  background: var(--hui-card);
}

.poll__head {
  display: flex;
  align-items: center;
  gap: var(--hui-gap-sm);
}

.poll__title {
  flex: 1;
  color: var(--hui-text);
  font-size: 14px;
  font-weight: 600;
}

.poll__status {
  color: var(--hui-text-tertiary);
  font-size: 12px;
}

.poll__desc {
  display: block;
  margin-top: 4rpx;
  color: var(--hui-text-secondary);
  font-size: 13px;
}

.poll__meta {
  display: flex;
  flex-wrap: wrap;
  gap: var(--hui-gap-md);
  margin-top: 4rpx;
}

.poll__meta-item {
  color: var(--hui-text-tertiary);
  font-size: 12px;
}

.poll__options {
  display: flex;
  flex-direction: column;
  gap: var(--hui-gap-sm);
  margin-top: var(--hui-gap-md);
}

.poll__option {
  position: relative;
  overflow: hidden;
  padding: 20rpx 24rpx;
  border: 1rpx solid var(--hui-line, var(--hui-fill));
  border-radius: var(--hui-radius-btn);
}

.poll__option--selected {
  border-color: var(--hui-primary);
}

.poll__option--dim {
  color: var(--hui-text-secondary);
}

.poll__option-text {
  position: relative;
  z-index: 1;
  display: block;
  color: var(--hui-text);
  font-size: 14px;
}

.poll__option-result {
  position: relative;
  z-index: 1;
  display: flex;
  justify-content: space-between;
  margin-top: 8rpx;
}

.poll__option-bar {
  position: absolute;
  left: 0;
  top: 0;
  bottom: 0;
  background: var(--hui-primary-light, var(--hui-fill));
  opacity: 0.5;
}

.poll__option-count {
  color: var(--hui-text-tertiary);
  font-size: 12px;
}

.poll__actions {
  display: flex;
  justify-content: flex-end;
  align-items: center;
  margin-top: var(--hui-gap-md);
}

.poll__submit {
  padding: 12rpx 40rpx;
  border-radius: 999rpx;
  background: var(--hui-primary);
  color: #ffffff;
  font-size: 14px;
}

.poll__submit--off {
  opacity: 0.5;
}

.poll__note {
  color: var(--hui-text-tertiary);
  font-size: 12px;
}

.poll__policy-hint {
  display: block;
  margin-top: var(--hui-gap-sm);
  color: var(--hui-text-tertiary);
  font-size: 12px;
  text-align: right;
}

.poll__loading {
  padding: var(--hui-gap-lg) 0;
  text-align: center;
}
</style>
