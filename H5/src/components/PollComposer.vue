<script setup lang="ts">
import { computed } from 'vue';

import {
  POLL_MAX_OPTIONS,
  POLL_MIN_OPTIONS,
  POLL_OPTION_MAX_LENGTH,
  POLL_TITLE_MAX_LENGTH,
  createEmptyPollDraft,
  type PollDraft,
} from '@/utils/poll';

/**
 * 发帖页的投票编辑块：整体受控，每次编辑把整份草稿回传，组件自身不改 props。
 * modelValue 为 null 表示本次发布不带投票。
 */
const props = defineProps<{ modelValue: PollDraft | null }>();

const emit = defineEmits<{ 'update:modelValue': [value: PollDraft | null] }>();

const draft = computed(() => props.modelValue);

const enabled = computed(() => props.modelValue !== null);

/** 多选的 min/max 上限跟着实际填了内容的选项数走，避免出现「最多选 3 项但只有 2 个选项」 */
const optionCount = computed(() => Math.max(1, (draft.value?.options ?? []).filter((option) => option.trim()).length));

function toggleEnabled(value: string | number | boolean): void {
  emit('update:modelValue', Boolean(value) ? createEmptyPollDraft() : null);
}

/** 选项增删后把 min/max 收敛回合法区间，用户不必自己回头调 */
function clampChoices(next: PollDraft): PollDraft {
  if (next.choiceMode !== 'multiple') {
    return next;
  }

  const count = Math.max(1, next.options.filter((option) => option.trim()).length);
  const maxChoices = Math.min(Math.max(1, next.maxChoices), count);
  const minChoices = Math.max(1, Math.min(next.minChoices, maxChoices));
  return { ...next, minChoices, maxChoices };
}

function patch(part: Partial<PollDraft>): void {
  if (!draft.value) {
    return;
  }

  emit('update:modelValue', clampChoices({ ...draft.value, ...part }));
}

function setChoiceMode(value: string | number | boolean): void {
  const multiple = value === 'multiple';
  patch(
    multiple
      ? { choiceMode: 'multiple', minChoices: 1, maxChoices: 2 }
      : { choiceMode: 'single', minChoices: 1, maxChoices: 1 },
  );
}

function onOptionInput(index: number, text: string): void {
  if (!draft.value) {
    return;
  }

  patch({ options: draft.value.options.map((option, i) => (i === index ? text : option)) });
}

function addOption(): void {
  if (!draft.value || draft.value.options.length >= POLL_MAX_OPTIONS) {
    return;
  }

  patch({ options: [...draft.value.options, ''] });
}

function removeOption(index: number): void {
  if (!draft.value || draft.value.options.length <= POLL_MIN_OPTIONS) {
    return;
  }

  patch({ options: draft.value.options.filter((_, i) => i !== index) });
}
</script>

<template>
  <section class="poll-composer card">
    <div class="poll-composer__head">
      <span class="poll-composer__title">添加投票</span>
      <van-switch :model-value="enabled" size="20" @update:model-value="toggleEnabled" />
    </div>

    <template v-if="draft">
      <van-field
        class="poll-composer__field"
        :model-value="draft.title"
        placeholder="投票标题"
        :maxlength="POLL_TITLE_MAX_LENGTH"
        @update:model-value="patch({ title: $event })"
      />
      <van-field
        class="poll-composer__field"
        :model-value="draft.description"
        type="textarea"
        rows="2"
        autosize
        :maxlength="2000"
        placeholder="补充说明（可选）"
        @update:model-value="patch({ description: $event })"
      />

      <div class="poll-composer__mode">
        <van-radio-group
          :model-value="draft.choiceMode"
          direction="horizontal"
          @update:model-value="setChoiceMode"
        >
          <van-radio name="single">单选</van-radio>
          <van-radio name="multiple">多选</van-radio>
        </van-radio-group>
      </div>

      <div class="poll-composer__options">
        <div v-for="(option, index) in draft.options" :key="index" class="poll-composer__option">
          <van-field
            class="poll-composer__field poll-composer__option-field"
            :model-value="option"
            :placeholder="`选项 ${index + 1}`"
            :maxlength="POLL_OPTION_MAX_LENGTH"
            @update:model-value="onOptionInput(index, $event)"
          />
          <van-icon
            v-if="draft.options.length > POLL_MIN_OPTIONS"
            name="cross"
            class="poll-composer__option-del"
            @click="removeOption(index)"
          />
        </div>

        <van-button
          v-if="draft.options.length < POLL_MAX_OPTIONS"
          class="poll-composer__add"
          size="small"
          plain
          type="primary"
          icon="plus"
          @click="addOption"
        >
          添加选项
        </van-button>
      </div>

      <div v-if="draft.choiceMode === 'multiple'" class="poll-composer__limits">
        <div class="poll-composer__limit">
          <span>最少选</span>
          <van-stepper
            :model-value="draft.minChoices"
            :min="1"
            :max="draft.maxChoices"
            integer
            @update:model-value="patch({ minChoices: Number($event) })"
          />
        </div>
        <div class="poll-composer__limit">
          <span>最多选</span>
          <van-stepper
            :model-value="draft.maxChoices"
            :min="draft.minChoices"
            :max="optionCount"
            integer
            @update:model-value="patch({ maxChoices: Number($event) })"
          />
        </div>
      </div>

      <div class="poll-composer__row">
        <span>允许多次改票</span>
        <van-switch
          :model-value="draft.allowChange"
          size="20"
          @update:model-value="patch({ allowChange: Boolean($event) })"
        />
      </div>
    </template>
  </section>
</template>

<style scoped>
.poll-composer {
  margin: var(--h5-gap-md) var(--h5-gap-lg) 0;
  padding: var(--h5-gap-md);
}

.poll-composer__head {
  display: flex;
  align-items: center;
  justify-content: space-between;
}

.poll-composer__title {
  color: var(--h5-text);
  font-size: 14px;
  font-weight: 600;
}

.poll-composer__field {
  padding: var(--h5-gap-sm) 0;
}

.poll-composer__field :deep(.van-field__control) {
  font-size: 14px;
}

.poll-composer__mode {
  padding: var(--h5-gap-xs) 0;
}

.poll-composer__mode :deep(.van-radio-group) {
  gap: var(--h5-gap-xl);
}

/* Vant 横向选项自带 margin-right，这里只保留 gap 一份间距 */
.poll-composer__mode :deep(.van-radio--horizontal) {
  margin-right: 0;
}

.poll-composer__mode :deep(.van-radio) {
  min-height: 44px;
}

.poll-composer__mode :deep(.van-radio__label) {
  font-size: 14px;
}

.poll-composer__options {
  display: flex;
  flex-direction: column;
}

.poll-composer__option {
  display: flex;
  align-items: center;
  border-bottom: 1px solid var(--h5-line, var(--h5-fill));
}

.poll-composer__option-field {
  flex: 1;
  min-width: 0;
}

.poll-composer__option-del {
  flex: 0 0 auto;
  padding: var(--h5-gap-xs);
  color: var(--h5-text-tertiary);
  font-size: 16px;
}

.poll-composer__add {
  align-self: flex-start;
  margin-top: var(--h5-gap-sm);
}

.poll-composer__limits {
  display: flex;
  gap: var(--h5-gap-xl);
  margin-top: var(--h5-gap-md);
}

.poll-composer__limit {
  display: flex;
  align-items: center;
  gap: var(--h5-gap-sm);
  color: var(--h5-text-secondary);
  font-size: 13px;
}

.poll-composer__row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  min-height: 44px;
  margin-top: var(--h5-gap-xs);
  color: var(--h5-text-secondary);
  font-size: 14px;
}
</style>
