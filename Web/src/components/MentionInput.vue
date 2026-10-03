<script setup lang="ts">
import { computed, nextTick, ref, watch } from 'vue';
import type { InputInstance } from 'element-plus';

import { searchUsers } from '@/api/modules/social';
import type { MentionInput } from '@/types/mention';
import type { SocialUserDto } from '@/types/social';

const props = withDefaults(
  defineProps<{
    modelValue: string;
    mentions?: MentionInput[];
    type?: 'text' | 'textarea';
    rows?: number;
    placeholder?: string;
    maxlength?: number;
    showWordLimit?: boolean;
    size?: 'small' | 'default' | 'large';
    submitOnEnter?: boolean;
  }>(),
  {
    mentions: () => [],
    type: 'text',
    rows: 3,
    placeholder: '',
    maxlength: undefined,
    showWordLimit: false,
    size: 'default',
    submitOnEnter: false,
  },
);

const emit = defineEmits<{
  'update:modelValue': [value: string];
  'update:mentions': [value: MentionInput[]];
  submit: [];
}>();

const inputRef = ref<InputInstance>();
const suggestions = ref<SocialUserDto[]>([]);
const suggestionVisible = ref(false);
const activeIndex = ref(0);
const searching = ref(false);
const mentionStart = ref(-1);
const caretAtSearch = ref(-1);
const knownMentions = ref<Array<{ userId: string; displayText: string }>>([]);
let searchTimer: number | null = null;
let requestSerial = 0;

watch(
  () => props.mentions,
  (value) => {
    const seen = new Set<string>();
    knownMentions.value = value
      .map((item) => ({ userId: item.userId, displayText: item.displayText }))
      .filter((item) => {
        const key = `${item.userId}\u0000${item.displayText}`;
        if (seen.has(key)) return false;
        seen.add(key);
        return true;
      });
  },
  { immediate: true, deep: true },
);

const rootClass = computed(() => ['mention-input', `mention-input--${props.type}`]);

function getNativeInput(): HTMLInputElement | HTMLTextAreaElement | null {
  const instance = inputRef.value as unknown as {
    input?: HTMLInputElement;
    textarea?: HTMLTextAreaElement;
  };
  return props.type === 'textarea' ? instance?.textarea || null : instance?.input || null;
}

function displayName(user: SocialUserDto): string {
  return (user.nickname || user.name || user.account || '').trim();
}

function rebuildMentions(content: string): MentionInput[] {
  const result: MentionInput[] = [];
  for (const known of knownMentions.value) {
    if (!known.displayText) continue;
    const token = `@${known.displayText}`;
    let offset = 0;
    while (offset < content.length) {
      const index = content.indexOf(token, offset);
      if (index < 0) break;
      result.push({ userId: known.userId, startIndex: index, displayText: known.displayText });
      offset = index + token.length;
    }
  }
  return result
    .sort((a, b) => a.startIndex - b.startIndex)
    .filter((item, index, rows) => {
      if (index === 0) return true;
      const previous = rows[index - 1];
      return item.startIndex >= previous.startIndex + previous.displayText.length + 1;
    });
}

function syncMentions(content: string) {
  const next = rebuildMentions(content);
  emit('update:mentions', next);
  const activeKeys = new Set(next.map((item) => `${item.userId}\u0000${item.displayText}`));
  knownMentions.value = knownMentions.value.filter((item) => activeKeys.has(`${item.userId}\u0000${item.displayText}`));
}

function closeSuggestions() {
  suggestionVisible.value = false;
  suggestions.value = [];
  activeIndex.value = 0;
  mentionStart.value = -1;
  caretAtSearch.value = -1;
}

function detectMentionQuery(content: string): { start: number; caret: number; keyword: string } | null {
  const element = getNativeInput();
  const caret = element?.selectionStart ?? content.length;
  const before = content.slice(0, caret);
  const match = before.match(/(?:^|[\s([{（【，。！？、])@([^\s@]{0,40})$/u);
  if (!match) return null;
  const start = before.lastIndexOf('@');
  return { start, caret, keyword: match[1] || '' };
}

function scheduleSearch(content: string) {
  const query = detectMentionQuery(content);
  if (!query) {
    closeSuggestions();
    return;
  }
  mentionStart.value = query.start;
  caretAtSearch.value = query.caret;
  if (searchTimer !== null) window.clearTimeout(searchTimer);
  searchTimer = window.setTimeout(() => void runSearch(query.keyword), 180);
}

async function runSearch(keyword: string) {
  const serial = ++requestSerial;
  searching.value = true;
  try {
    const page = await searchUsers({ pageIndex: 1, pageSize: 8, keyword: keyword || undefined });
    if (serial !== requestSerial) return;
    suggestions.value = page.items || [];
    activeIndex.value = 0;
    suggestionVisible.value = suggestions.value.length > 0;
  } catch {
    if (serial === requestSerial) closeSuggestions();
  } finally {
    if (serial === requestSerial) searching.value = false;
  }
}

function onInput(value: string) {
  emit('update:modelValue', value);
  syncMentions(value);
  void nextTick(() => scheduleSearch(value));
}

function selectUser(user: SocialUserDto) {
  const start = mentionStart.value;
  const caret = caretAtSearch.value;
  if (start < 0 || caret < start) return;
  const label = displayName(user);
  if (!label) return;

  const token = `@${label}`;
  const suffixNeedsSpace = caret >= props.modelValue.length || !/^\s/.test(props.modelValue.slice(caret, caret + 1));
  const replacement = token + (suffixNeedsSpace ? ' ' : '');
  const nextValue = props.modelValue.slice(0, start) + replacement + props.modelValue.slice(caret);
  const key = `${user.userId}\u0000${label}`;
  if (!knownMentions.value.some((item) => `${item.userId}\u0000${item.displayText}` === key)) {
    knownMentions.value.push({ userId: user.userId, displayText: label });
  }
  emit('update:modelValue', nextValue);
  emit('update:mentions', rebuildMentions(nextValue));
  closeSuggestions();

  void nextTick(() => {
    const element = getNativeInput();
    if (!element) return;
    const nextCaret = start + replacement.length;
    element.focus();
    element.setSelectionRange(nextCaret, nextCaret);
  });
}

function onKeydown(event: KeyboardEvent) {
  if (suggestionVisible.value && suggestions.value.length > 0) {
    if (event.key === 'ArrowDown') {
      event.preventDefault();
      activeIndex.value = (activeIndex.value + 1) % suggestions.value.length;
      return;
    }
    if (event.key === 'ArrowUp') {
      event.preventDefault();
      activeIndex.value = (activeIndex.value - 1 + suggestions.value.length) % suggestions.value.length;
      return;
    }
    if (event.key === 'Enter') {
      event.preventDefault();
      selectUser(suggestions.value[activeIndex.value]);
      return;
    }
    if (event.key === 'Escape') {
      event.preventDefault();
      closeSuggestions();
      return;
    }
  }

  if (props.submitOnEnter && event.key === 'Enter' && !event.shiftKey && !event.isComposing) {
    event.preventDefault();
    emit('submit');
  }
}
</script>

<template>
  <div :class="rootClass">
    <el-input
      ref="inputRef"
      :model-value="modelValue"
      :type="type"
      :rows="rows"
      :placeholder="placeholder"
      :maxlength="maxlength"
      :show-word-limit="showWordLimit"
      :size="size"
      @input="onInput"
      @keydown="onKeydown"
      @click="scheduleSearch(modelValue)"
    />

    <div v-if="suggestionVisible" class="mention-suggestions">
      <button
        v-for="(user, index) in suggestions"
        :key="user.userId"
        type="button"
        class="mention-suggestion"
        :class="{ 'is-active': index === activeIndex }"
        @mousedown.prevent="selectUser(user)"
      >
        <img v-if="user.avatar" :src="user.avatar" class="mention-avatar" alt="" />
        <span v-else class="mention-avatar mention-avatar--text">{{ displayName(user).slice(0, 1) }}</span>
        <span class="mention-user-text">
          <strong>{{ displayName(user) }}</strong>
          <small>@{{ user.account }}</small>
        </span>
      </button>
      <div v-if="searching" class="mention-searching">搜索中...</div>
    </div>
  </div>
</template>

<style scoped>
.mention-input {
  position: relative;
  width: 100%;
}

.mention-suggestions {
  position: absolute;
  z-index: 40;
  left: 0;
  right: 0;
  top: calc(100% + 6px);
  max-height: 280px;
  overflow-y: auto;
  padding: 6px;
  background: var(--el-bg-color-overlay);
  border: 1px solid var(--el-border-color-light);
  border-radius: 8px;
  box-shadow: var(--el-box-shadow-light);
}

.mention-suggestion {
  width: 100%;
  display: flex;
  align-items: center;
  gap: 10px;
  padding: 8px 10px;
  border: 0;
  border-radius: 6px;
  background: transparent;
  color: var(--el-text-color-primary);
  text-align: left;
  cursor: pointer;
}

.mention-suggestion:hover,
.mention-suggestion.is-active {
  background: var(--el-fill-color-light);
}

.mention-avatar {
  width: 30px;
  height: 30px;
  border-radius: 50%;
  object-fit: cover;
  flex: 0 0 auto;
}

.mention-avatar--text {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  background: var(--el-fill-color);
}

.mention-user-text {
  min-width: 0;
  display: flex;
  flex-direction: column;
}

.mention-user-text strong,
.mention-user-text small {
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.mention-user-text small,
.mention-searching {
  color: var(--el-text-color-secondary);
  font-size: 12px;
}

.mention-searching {
  padding: 6px 10px;
}
</style>
