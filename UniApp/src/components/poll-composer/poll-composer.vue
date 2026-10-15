<template>
  <view class="poll-composer">
    <view class="poll-composer__head">
      <text class="poll-composer__title">添加投票</text>
      <switch :checked="enabled" color="#fb7299" @change="toggleEnabled" />
    </view>

    <template v-if="draft">
      <input
        class="poll-composer__input"
        :value="draft.title"
        placeholder="投票标题"
        placeholder-class="poll-composer__placeholder"
        :maxlength="POLL_TITLE_MAX_LENGTH"
        @input="onTitleInput"
      />
      <textarea
        class="poll-composer__textarea"
        :value="draft.description"
        placeholder="补充说明（可选）"
        placeholder-class="poll-composer__placeholder"
        :maxlength="2000"
        auto-height
        @input="onDescInput"
      />

      <view class="poll-composer__mode">
        <view
          v-for="option in MODE_OPTIONS"
          :key="option.value"
          class="hui-chip is-pill"
          :class="{ 'is-on': draft.choiceMode === option.value }"
          hover-class="hui-press"
          @tap="setChoiceMode(option.value)"
        >
          {{ option.label }}
        </view>
      </view>

      <view class="poll-composer__options">
        <view v-for="(option, index) in draft.options" :key="index" class="poll-composer__option">
          <input
            class="poll-composer__option-input"
            :value="option"
            :placeholder="`选项 ${index + 1}`"
            placeholder-class="poll-composer__placeholder"
            :maxlength="POLL_OPTION_MAX_LENGTH"
            @input="onOptionInput(index, $event)"
          />
          <view
            v-if="draft.options.length > POLL_MIN_OPTIONS"
            class="poll-composer__option-del"
            hover-class="hui-press-dark"
            @tap="removeOption(index)"
          >
            <view class="hui-icon is-xs hui-icon--close is-inverse" />
          </view>
        </view>

        <view
          v-if="draft.options.length < POLL_MAX_OPTIONS"
          class="poll-composer__add hui-chip is-pill is-outline"
          hover-class="hui-press"
          @tap="addOption"
        >
          ＋ 添加选项
        </view>
      </view>

      <view v-if="draft.choiceMode === 'multiple'" class="poll-composer__limits">
        <view class="poll-composer__limit">
          <text class="poll-composer__limit-label">最少选</text>
          <view class="poll-composer__stepper">
            <view
              class="poll-composer__step"
              :class="{ 'poll-composer__step--off': draft.minChoices <= 1 }"
              hover-class="hui-press"
              @tap="patch({ minChoices: draft.minChoices - 1 })"
            >
              −
            </view>
            <text class="poll-composer__step-value">{{ draft.minChoices }}</text>
            <view
              class="poll-composer__step"
              :class="{ 'poll-composer__step--off': draft.minChoices >= draft.maxChoices }"
              hover-class="hui-press"
              @tap="patch({ minChoices: draft.minChoices + 1 })"
            >
              ＋
            </view>
          </view>
        </view>
        <view class="poll-composer__limit">
          <text class="poll-composer__limit-label">最多选</text>
          <view class="poll-composer__stepper">
            <view
              class="poll-composer__step"
              :class="{ 'poll-composer__step--off': draft.maxChoices <= draft.minChoices }"
              hover-class="hui-press"
              @tap="patch({ maxChoices: draft.maxChoices - 1 })"
            >
              −
            </view>
            <text class="poll-composer__step-value">{{ draft.maxChoices }}</text>
            <view
              class="poll-composer__step"
              :class="{ 'poll-composer__step--off': draft.maxChoices >= optionCount }"
              hover-class="hui-press"
              @tap="patch({ maxChoices: draft.maxChoices + 1 })"
            >
              ＋
            </view>
          </view>
        </view>
      </view>

      <view class="poll-composer__row">
        <text class="poll-composer__row-label">允许多次改票</text>
        <switch :checked="draft.allowChange" color="#fb7299" @change="onAllowChangeToggle" />
      </view>

      <text class="poll-composer__tip">单选 1 选 1；多选按上面的上下限校验。投票至少 2 个选项。</text>
    </template>
  </view>
</template>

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

const MODE_OPTIONS = [
  { label: '单选', value: 'single' as const },
  { label: '多选', value: 'multiple' as const },
];

const draft = computed(() => props.modelValue);

const enabled = computed(() => props.modelValue !== null);

/** 多选的 min/max 上限跟着实际填了内容的选项数走，避免出现「最多选 3 项但只有 2 个选项」 */
const optionCount = computed(
  () => Math.max(1, (draft.value?.options ?? []).filter((option) => option.trim()).length),
);

function toggleEnabled(event: Event): void {
  const switchEvent = event as unknown as { detail: { value: boolean } };
  emit('update:modelValue', switchEvent.detail.value ? createEmptyPollDraft() : null);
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

function setChoiceMode(value: 'single' | 'multiple'): void {
  patch(
    value === 'multiple'
      ? { choiceMode: 'multiple', minChoices: 1, maxChoices: 2 }
      : { choiceMode: 'single', minChoices: 1, maxChoices: 1 },
  );
}

function onTitleInput(event: Event): void {
  const inputEvent = event as unknown as { detail: { value: string } };
  patch({ title: inputEvent.detail.value });
}

function onDescInput(event: Event): void {
  const inputEvent = event as unknown as { detail: { value: string } };
  patch({ description: inputEvent.detail.value });
}

function onAllowChangeToggle(event: Event): void {
  const switchEvent = event as unknown as { detail: { value: boolean } };
  patch({ allowChange: switchEvent.detail.value });
}

function onOptionInput(index: number, event: Event): void {
  if (!draft.value) {
    return;
  }

  const inputEvent = event as unknown as { detail: { value: string } };
  patch({ options: draft.value.options.map((option, i) => (i === index ? inputEvent.detail.value : option)) });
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

<style lang="scss" scoped>
.poll-composer {
  margin-bottom: $hui-spacing-sm;
  padding: $hui-spacing-base;
  background: $hui-bg-color;
  border: $hui-hairline;
  border-radius: $hui-radius-lg;

  &__head {
    display: flex;
    align-items: center;
    justify-content: space-between;
  }

  &__title {
    font-size: $hui-font-size-md;
    font-weight: $hui-font-weight-semibold;
    color: $hui-text-color;
  }

  &__placeholder {
    color: $hui-text-color-placeholder;
  }

  &__input {
    height: $hui-tap-height;
    margin-top: $hui-spacing-xs;
    border-bottom: $hui-hairline;
    font-size: $hui-font-size-base;
    color: $hui-text-color;
  }

  &__textarea {
    width: 100%;
    min-height: 96rpx;
    margin-top: $hui-spacing-xs;
    padding: $hui-spacing-xs 0;
    border-bottom: $hui-hairline;
    font-size: $hui-font-size-base;
    line-height: $hui-line-height-base;
    color: $hui-text-color;
  }

  &__mode {
    display: flex;
    margin-top: $hui-spacing-sm;
  }

  &__options {
    margin-top: $hui-spacing-xs;
  }

  &__option {
    display: flex;
    align-items: center;
    border-bottom: $hui-hairline;
  }

  &__option-input {
    flex: 1;
    height: $hui-tap-height;
    font-size: $hui-font-size-base;
    color: $hui-text-color;
  }

  &__option-del {
    display: flex;
    flex-shrink: 0;
    align-items: center;
    justify-content: center;
    width: $hui-tap-height;
    height: $hui-tap-height;
  }

  &__add {
    margin-top: $hui-spacing-sm;
  }

  &__limits {
    display: flex;
    flex-wrap: wrap;
    margin-top: $hui-spacing-sm;
  }

  &__limit {
    display: flex;
    align-items: center;
    margin-right: $hui-spacing-xl;
  }

  &__limit-label {
    margin-right: $hui-spacing-xs;
    font-size: $hui-font-size-sm;
    color: $hui-text-color-secondary;
  }

  &__stepper {
    display: flex;
    align-items: center;
    border: $hui-hairline;
    border-radius: $hui-radius-sm;
  }

  &__step {
    display: flex;
    align-items: center;
    justify-content: center;
    width: $hui-tap-height;
    height: $hui-tap-height;
    font-size: $hui-font-size-md;
    color: $hui-text-color;

    &--off {
      color: $hui-text-color-disabled;
    }
  }

  &__step-value {
    min-width: 48rpx;
    text-align: center;
    font-size: $hui-font-size-base;
    color: $hui-text-color;
  }

  &__row {
    display: flex;
    align-items: center;
    justify-content: space-between;
    min-height: $hui-tap-height;
    margin-top: $hui-spacing-xs;
  }

  &__row-label {
    font-size: $hui-font-size-base;
    color: $hui-text-color-secondary;
  }

  &__tip {
    display: block;
    margin-top: $hui-spacing-xs;
    font-size: $hui-font-size-xs;
    line-height: $hui-line-height-base;
    color: $hui-text-color-secondary;
  }
}
</style>
