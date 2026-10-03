<script setup lang="ts">
import { onBeforeUnmount, ref } from 'vue';

import { searchUsers } from '@/api/modules/social';
import type { SocialUserDto } from '@/types/social';
import { detectMentionQuery, mentionLabel, type KnownMention } from '@/utils/mention';

/**
 * 带 @ 提及的输入框：正文只存普通 `@显示名` 文本，选过的人随 `update:known` 交回调用方。
 * 提交时由调用方按最终正文重算位置——Core 会逐字比对 `@ + displayText` 是否真落在那个下标上。
 */
const props = withDefaults(
  defineProps<{
    modelValue: string;
    known?: KnownMention[];
    type?: 'text' | 'textarea';
    rows?: string | number;
    autosize?: boolean;
    placeholder?: string;
    maxlength?: number;
    showWordLimit?: boolean;
    /** 固定在屏幕底部的评论条要往上浮，否则候选列表落在视口外 */
    panelUp?: boolean;
  }>(),
  {
    known: () => [],
    type: 'text',
    rows: 3,
    autosize: false,
    placeholder: '',
    maxlength: undefined,
    showWordLimit: false,
    panelUp: false,
  },
);

const emit = defineEmits<{
  'update:modelValue': [value: string];
  'update:known': [value: KnownMention[]];
  enter: [];
}>();

const root = ref<HTMLElement>();
const suggestions = ref<SocialUserDto[]>([]);
const panelVisible = ref(false);
const searching = ref(false);
let triggerStart = -1;
let caretAtTrigger = -1;
let debounceTimer: number | null = null;
let requestSerial = 0;

function control(): HTMLTextAreaElement | HTMLInputElement | null {
  return root.value?.querySelector('textarea, input') ?? null;
}

function closePanel() {
  panelVisible.value = false;
  suggestions.value = [];
  triggerStart = -1;
  caretAtTrigger = -1;
}

function scheduleSearch(content: string) {
  const caret = control()?.selectionStart ?? content.length;
  const query = detectMentionQuery(content, caret);

  if (!query) {
    closePanel();
    return;
  }

  triggerStart = query.start;
  caretAtTrigger = caret;

  if (debounceTimer !== null) {
    window.clearTimeout(debounceTimer);
  }

  debounceTimer = window.setTimeout(() => void runSearch(query.keyword), 180);
}

async function runSearch(keyword: string) {
  const serial = ++requestSerial;

  searching.value = true;

  try {
    const page = await searchUsers({ pageIndex: 1, pageSize: 8, keyword: keyword || undefined });

    if (serial !== requestSerial) {
      return;
    }

    suggestions.value = page.items ?? [];
    panelVisible.value = suggestions.value.length > 0;
  } catch {
    if (serial === requestSerial) {
      closePanel();
    }
  } finally {
    if (serial === requestSerial) {
      searching.value = false;
    }
  }
}

function pickUser(user: SocialUserDto) {
  const label = mentionLabel(user);

  if (triggerStart < 0 || caretAtTrigger < triggerStart || !label) {
    return;
  }

  const value = props.modelValue;
  const token = `@${label}`;
  /** 选完补一个空格，下一次输入直接接正文；后面本来就是空白就不重复加。 */
  const needsSpace = caretAtTrigger >= value.length || !/\s/.test(value.slice(caretAtTrigger, caretAtTrigger + 1));
  const insertion = token + (needsSpace ? ' ' : '');
  const next = value.slice(0, triggerStart) + insertion + value.slice(caretAtTrigger);

  if (!props.known.some((item) => item.userId === user.userId && item.displayText === label)) {
    emit('update:known', [...props.known, { userId: user.userId, displayText: label }]);
  }

  emit('update:modelValue', next);
  closePanel();

  const caret = triggerStart + insertion.length;

  requestAnimationFrame(() => {
    const element = control();

    if (!element) {
      return;
    }

    element.focus();
    element.setSelectionRange(caret, caret);
  });
}

function onKeydown(event: KeyboardEvent) {
  if (event.key !== 'Enter' || event.shiftKey || event.isComposing) {
    return;
  }

  event.preventDefault();

  // 候选面板开着时回车先收面板，不然会把只输了一半的正文发出去。
  if (panelVisible.value) {
    closePanel();
    return;
  }

  emit('enter');
}

onBeforeUnmount(() => {
  if (debounceTimer !== null) {
    window.clearTimeout(debounceTimer);
  }
});
</script>

<template>
  <div ref="root" class="mention-field">
    <van-field
      :model-value="modelValue"
      :type="type"
      :rows="rows"
      :autosize="autosize"
      :placeholder="placeholder"
      :maxlength="maxlength"
      :show-word-limit="showWordLimit"
      @update:model-value="emit('update:modelValue', $event); scheduleSearch($event)"
      @click="scheduleSearch(modelValue)"
      @keyup="scheduleSearch(modelValue)"
      @keydown="onKeydown"
    >
      <template v-for="(_, name) in $slots" #[name]="slotProps">
        <slot :name="name" v-bind="slotProps ?? {}" />
      </template>
    </van-field>

    <div v-if="panelVisible" class="mention-panel" :class="{ 'mention-panel--up': panelUp }">
      <button
        v-for="user in suggestions"
        :key="user.userId"
        type="button"
        class="mention-item"
        @mousedown.prevent="pickUser(user)"
      >
        <span v-if="user.avatar" class="mention-avatar">
          <img :src="user.avatar" alt="" />
        </span>
        <span v-else class="mention-avatar mention-avatar--text">{{ mentionLabel(user).slice(0, 1) }}</span>
        <span class="mention-user">
          <strong>{{ mentionLabel(user) }}</strong>
          <small>@{{ user.account }}</small>
        </span>
      </button>
      <p v-if="searching" class="mention-searching">搜索中…</p>
    </div>
  </div>
</template>

<style scoped>
.mention-field {
  position: relative;
}

.mention-panel {
  position: absolute;
  z-index: 30;
  top: 100%;
  right: 0;
  left: 0;
  max-height: 240px;
  overflow-y: auto;
  margin: 0 var(--h5-gap-md) 6px;
  padding: var(--h5-gap-xs);
  background: var(--h5-card);
  border: 1px solid var(--h5-border);
  border-radius: var(--h5-radius-card);
  box-shadow: var(--h5-shadow-float);
}

.mention-panel--up {
  top: auto;
  bottom: 100%;
  margin-bottom: 6px;
}

.mention-item {
  display: flex;
  width: 100%;
  min-height: 44px;
  align-items: center;
  gap: var(--h5-gap-sm);
  padding: var(--h5-gap-xs) var(--h5-gap-sm);
  color: var(--h5-text);
  background: transparent;
  border: 0;
  border-radius: var(--h5-radius-chip);
  text-align: left;
}

.mention-item:active {
  background: var(--h5-fill);
}

.mention-searching {
  margin: 0;
  padding: var(--h5-gap-xs) var(--h5-gap-sm);
  color: var(--h5-text-tertiary);
  font-size: 12px;
}

.mention-avatar {
  display: inline-flex;
  width: var(--h5-avatar-sm);
  height: var(--h5-avatar-sm);
  flex: 0 0 auto;
  overflow: hidden;
  align-items: center;
  justify-content: center;
  background: var(--h5-fill);
  border-radius: 50%;
  color: var(--h5-text-secondary);
  font-size: 13px;
}

.mention-avatar img {
  width: 100%;
  height: 100%;
  object-fit: cover;
}

.mention-user {
  display: flex;
  min-width: 0;
  flex-direction: column;
}

.mention-user strong,
.mention-user small {
  overflow: hidden;
  white-space: nowrap;
  text-overflow: ellipsis;
}

.mention-user small,
.mention-searching {
  color: var(--h5-text-tertiary);
  font-size: 12px;
}

.mention-searching {
  margin: 0;
  padding: var(--h5-gap-xs) var(--h5-gap-sm);
}
</style>
