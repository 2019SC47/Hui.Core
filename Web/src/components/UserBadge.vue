<script setup lang="ts">
import { computed, reactive, watch } from 'vue';
import { useRouter } from 'vue-router';

import { getUsersBatch } from '@/api/modules/user';
import type { UserBriefDto } from '@/types/user';

const router = useRouter();

const props = withDefaults(
  defineProps<{
    userId: string;
    size?: number;
    clickable?: boolean;
  }>(),
  {
    size: 22,
    clickable: true,
  },
);

function handleClick(e: MouseEvent) {
  if (props.clickable !== false && props.userId) {
    e.stopPropagation();
    router.push(`/space/${props.userId}`);
  }
}

// 同页多徽标按 userId 去重，30ms 窗口攒一单批量请求
const briefMap = reactive(new Map<string, UserBriefDto>());
const pending = new Set<string>();
let flushTimer: number | undefined;

async function flush() {
  flushTimer = undefined;
  const ids = [...pending];
  pending.clear();
  if (ids.length === 0) return;
  const missed: UserBriefDto[] = ids.map((id) => ({ id, account: '', nickname: '', avatar: '' }));
  try {
    const list = await getUsersBatch(ids);
    const found = new Set(list.map((item) => item.id));
    for (const item of list) {
      briefMap.set(item.id, item);
    }
    for (const fallback of missed) {
      if (!found.has(fallback.id)) {
        briefMap.set(fallback.id, fallback);
      }
    }
  } catch {
    for (const fallback of missed) {
      briefMap.set(fallback.id, fallback);
    }
  }
}

function requestBrief(id: string) {
  if (!id || briefMap.has(id) || pending.has(id)) return;
  pending.add(id);
  flushTimer ??= window.setTimeout(flush, 30);
}

watch(
  () => props.userId,
  (id) => requestBrief(id),
  { immediate: true },
);

const brief = computed(() => briefMap.get(props.userId));

// users/batch 查无此人或请求失败时降级为 Guid 前 8 位
const displayName = computed(() => {
  const info = brief.value;
  return info?.nickname || info?.account || props.userId.slice(0, 8);
});

const avatarUrl = computed(() => brief.value?.avatar ?? '');

const avatarColor = computed(() => {
  let hash = 0;
  for (const ch of props.userId) {
    hash = (hash * 31 + ch.charCodeAt(0)) % 360;
  }
  return `hsl(${hash}, 55%, 60%)`;
});

const avatarStyle = computed(() => ({
  width: `${props.size}px`,
  height: `${props.size}px`,
  background: avatarColor.value,
  fontSize: `${Math.round(props.size * 0.5)}px`,
}));
</script>

<template>
  <span
    class="user-badge"
    :class="{ 'is-clickable': clickable !== false }"
    :title="displayName"
    @click="handleClick"
  >
    <img
      v-if="avatarUrl"
      class="badge-avatar-img"
      :style="{ width: `${size}px`, height: `${size}px` }"
      :src="avatarUrl"
      :alt="displayName"
    />
    <span v-else class="badge-avatar" :style="avatarStyle">
      {{ displayName.slice(0, 1).toUpperCase() }}
    </span>
    <span class="badge-name">{{ displayName }}</span>
  </span>
</template>

<style scoped>
.user-badge {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  min-width: 0;
  transition: opacity 0.15s ease;
}

.user-badge.is-clickable {
  cursor: pointer;
}

.user-badge.is-clickable:hover .badge-name {
  color: #00aeec;
  text-decoration: underline;
}

.user-badge.is-clickable:hover .badge-avatar-img,
.user-badge.is-clickable:hover .badge-avatar {
  transform: scale(1.06);
  transition: transform 0.15s ease;
}

.badge-avatar-img {
  flex-shrink: 0;
  border-radius: 50%;
  object-fit: cover;
}

.badge-avatar {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  flex-shrink: 0;
  border-radius: 50%;
  color: #fff;
  font-weight: 600;
  user-select: none;
}

.badge-name {
  font-size: 12px;
  color: var(--text-secondary);
  overflow: hidden;
  white-space: nowrap;
  text-overflow: ellipsis;
  transition: color 0.15s ease;
}
</style>
