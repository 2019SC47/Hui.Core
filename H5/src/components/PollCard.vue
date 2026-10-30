<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref } from 'vue';
import { showToast } from 'vant';

import { getMyBallot, getPoll, getPollResult, submitPollBallot } from '@/api/modules/poll';
import { useRequireLogin } from '@/composables/useRequireLogin';
import { resolvePollWindow, pollResultHint } from '@/utils/poll';
import type { PollBallotDto, PollDto, PollResultDto } from '@/types/poll';

const props = defineProps<{ pollId: string }>();

const requireLogin = useRequireLogin();

const poll = ref<PollDto | null>(null);
const myBallot = ref<PollBallotDto | null>(null);
const result = ref<PollResultDto | null>(null);
const loading = ref(false);
const loadError = ref(false);
const submitting = ref(false);
const selected = ref<string[]>([]);
/** 页面停留时会跨过投票起止时间，靠定时器推进它重建窗口状态 */
const now = ref(Date.now());
let clockTimer = 0;

/** 投票窗口：published 且在起止时间内 */
const isOpen = computed(() => !!poll.value && resolvePollWindow(poll.value, now.value).opened);

const hasVoted = computed(() => !!myBallot.value && myBallot.value.optionIds.length > 0);

/** 已发布但未到开始时间：此时既不能投票，也不该被当成"已截止" */
const notStarted = computed(() => !!poll.value && resolvePollWindow(poll.value, now.value).notStarted);

/** allowChange 才允许改票；改票 = 重新提交替换旧票 */
const canVoteNow = computed(() => isOpen.value && (!hasVoted.value || !!poll.value?.allowChange));

/** 结果展示交给服务端 visible 裁决（resultPolicy：always / after_vote / after_end / admin_only） */
const showResult = computed(() => !!result.value?.visible);

/** 结果未展示时的提示，按 resultPolicy 精确区分，不能一律说「暂时未公布」 */
const resultHint = computed(() => pollResultHint(poll.value?.resultPolicy, hasVoted.value));

const totalVotes = computed(() => result.value?.totalBallots ?? 0);

function optionVotes(optionId: string): number {
  return result.value?.options.find((option) => option.id === optionId)?.voteCount ?? 0;
}

function optionPercent(optionId: string): number {
  if (!showResult.value || !totalVotes.value) {
    return 0;
  }
  return Math.round((optionVotes(optionId) / (totalVotes.value || 1)) * 100);
}

function statusText(): string {
  if (!poll.value) {
    return '';
  }
  const map: Record<string, string> = { draft: '草稿', published: '进行中', closed: '已截止', cancelled: '已取消' };
  return map[poll.value.status] || poll.value.status;
}

function choiceModeText(): string {
  if (!poll.value) {
    return '';
  }
  return poll.value.choiceMode === 'multiple' ? `多选（${poll.value.minChoices}-${poll.value.maxChoices} 项）` : '单选';
}

function toggleOption(optionId: string): void {
  if (!canVoteNow.value) {
    return;
  }
  if (!poll.value) {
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
    showToast(`最多选择 ${poll.value.maxChoices} 项`);
    return;
  }
  selected.value = [...selected.value, optionId];
}

async function submit(): Promise<void> {
  if (!poll.value || submitting.value) {
    return;
  }
  if (!requireLogin()) {
    return;
  }
  if (!selected.value.length || selected.value.length < poll.value.minChoices) {
    showToast(`至少选择 ${poll.value.minChoices} 项`);
    return;
  }
  submitting.value = true;
  try {
    await submitPollBallot(poll.value.id, {
      optionIds: selected.value,
      clientCommandId: crypto.randomUUID(),
      expectedRevision: poll.value.revision,
    });
    showToast(hasVoted.value ? '投票已更新' : '投票成功');
    await loadAll();
  } catch {
    // 失败后 revision 与窗口状态可能已被服务端改掉（关票、修订选项），带着旧值重试只会连续被拒；
    // 静默重拉一次让下一次提交用上新状态，失败原因已由拦截器 Toast
    await refreshQuietly();
  } finally {
    submitting.value = false;
  }
}

/**
 * 提交失败后的静默恢复：只重拉数据，不动 loading/loadError，也不清用户已选项，
 * 票没写成时保留已选让用户直接重试；票实际已写入（响应丢失）时，
 * 重拉的我的票会把按钮恢复成「更新我的投票」，是否重复提交由服务端裁决。
 */
async function refreshQuietly(): Promise<void> {
  try {
    poll.value = await getPoll(props.pollId);
    const [nextResult, nextBallot] = await Promise.all([
      getPollResult(props.pollId),
      getMyBallot(props.pollId),
    ]);
    result.value = nextResult;
    myBallot.value = nextBallot;
  } catch {
    // 刷新失败保持提交前的展示，不再叠加提示
  }
}

async function loadAll(): Promise<void> {
  loading.value = true;
  loadError.value = false;
  try {
    poll.value = await getPoll(props.pollId);
    // 结果与"我的票"每次都重新拉：此前结果被丢弃不展示，且复用旧票会让改票后的选中项退回
    const [nextResult, nextBallot] = await Promise.all([
      getPollResult(props.pollId),
      getMyBallot(props.pollId),
    ]);
    result.value = nextResult;
    myBallot.value = nextBallot;
    selected.value = nextBallot ? [...nextBallot.optionIds] : [];
  } catch {
    loadError.value = true;
  } finally {
    loading.value = false;
  }
}

onMounted(() => {
  void loadAll();
  clockTimer = window.setInterval(() => { now.value = Date.now(); }, 30000);
});

onBeforeUnmount(() => {
  window.clearInterval(clockTimer);
});
</script>

<template>
  <div class="poll card">
    <StateBlock
      :loading="loading && !poll"
      :error="loadError && !poll"
      :empty="false"
      empty-text="该投票不存在或已被取消"
      @retry="loadAll"
    >
      <div v-if="poll" class="poll__body">
        <div class="poll__head">
          <h3 class="poll__title">{{ poll.title }}</h3>
          <span class="poll__status">{{ statusText() }}</span>
        </div>
        <p v-if="poll.description" class="poll__desc">{{ poll.description }}</p>
        <p class="poll__meta">
          <span>{{ choiceModeText() }}</span>
          <span v-if="showResult && totalVotes">共 {{ totalVotes }} 人投票</span>
          <span v-if="poll.endsAt">截止 {{ poll.endsAt.slice(0, 16).replace('T', ' ') }}</span>
        </p>

        <div class="poll__options">
          <button
            v-for="option in poll.options.filter((o) => o.enabled)"
            :key="option.id"
            type="button"
            class="poll__option"
            :class="{
              selected: selected.includes(option.id),
              dim: !canVoteNow && !selected.includes(option.id),
            }"
            :disabled="!canVoteNow"
            @click="toggleOption(option.id)"
          >
            <span class="poll__option-text">{{ option.text }}</span>
            <span v-if="showResult" class="poll__option-bar-wrap">
              <span class="poll__option-bar" :style="{ width: optionPercent(option.id) + '%' }" />
              <span class="poll__option-count num">{{ optionPercent(option.id) }}% · {{ optionVotes(option.id) }} 票</span>
            </span>
            <van-icon v-else-if="selected.includes(option.id)" name="success" class="poll__option-check" />
          </button>
        </div>

        <div class="poll__actions">
          <van-button
            v-if="canVoteNow"
            type="primary"
            size="small"
            round
            :loading="submitting"
            :disabled="!selected.length"
            @click="submit"
          >
            {{ hasVoted ? '更新我的投票' : '投票' }}
          </van-button>
          <span v-else-if="hasVoted" class="poll__voted">已投票{{ poll.allowChange ? '（已截止修改）' : '' }}</span>
          <span v-else-if="notStarted" class="poll__voted">投票尚未开始</span>
          <span v-else-if="poll.status === 'closed'" class="poll__voted">投票已截止</span>
          <span v-else-if="poll.status === 'cancelled'" class="poll__voted">投票已取消</span>
          <span v-else-if="poll.status === 'published'" class="poll__voted">投票已截止</span>
        </div>

        <p v-if="!showResult && poll.status !== 'draft'" class="poll__policy-hint">
          {{ resultHint }}
        </p>
      </div>
    </StateBlock>
  </div>
</template>

<style scoped>
.poll {
  padding: var(--h5-gap-md);
}

.poll__head {
  display: flex;
  align-items: center;
  gap: var(--h5-gap-sm);
}

.poll__title {
  flex: 1;
  margin: 0;
  color: var(--h5-text);
  font-size: 14px;
  font-weight: 600;
  line-height: 20px;
}

.poll__status {
  color: var(--h5-text-tertiary);
  font-size: 12px;
}

.poll__desc {
  margin: var(--h5-gap-xs) 0 0;
  color: var(--h5-text-secondary);
  font-size: 13px;
  line-height: 20px;
}

.poll__meta {
  display: flex;
  gap: var(--h5-gap-md);
  margin: var(--h5-gap-xs) 0 0;
  color: var(--h5-text-tertiary);
  font-size: 12px;
}

.poll__options {
  display: flex;
  flex-direction: column;
  gap: var(--h5-gap-sm);
  margin-top: var(--h5-gap-md);
}

.poll__option {
  position: relative;
  overflow: hidden;
  padding: 10px 12px;
  text-align: left;
  border: 1px solid var(--h5-line, var(--h5-fill));
  border-radius: var(--h5-radius-btn);
  background: var(--h5-fill-blank, transparent);
  color: var(--h5-text);
  font-size: 14px;
}

.poll__option.selected {
  border-color: var(--h5-primary);
}

.poll__option.dim {
  color: var(--h5-text-secondary);
}

.poll__option-text {
  position: relative;
  z-index: 1;
  display: block;
}

.poll__option-bar-wrap {
  position: relative;
  z-index: 1;
  display: flex;
  justify-content: space-between;
  margin-top: 4px;
  font-size: 12px;
  color: var(--h5-text-tertiary);
}

.poll__option-bar {
  position: absolute;
  left: 0;
  top: 0;
  bottom: 0;
  background: var(--h5-primary-light, var(--h5-fill));
  opacity: 0.5;
}

.poll__option-check {
  position: absolute;
  right: 12px;
  top: 12px;
  color: var(--h5-primary);
}

.poll__actions {
  display: flex;
  justify-content: flex-end;
  align-items: center;
  margin-top: var(--h5-gap-md);
}

.poll__voted {
  color: var(--h5-text-tertiary);
  font-size: 12px;
}

.poll__policy-hint {
  margin: var(--h5-gap-sm) 0 0;
  color: var(--h5-text-tertiary);
  font-size: 12px;
  text-align: right;
}
</style>
