<script setup lang="ts">
import { showConfirmDialog, showToast } from 'vant';
import { computed, onMounted, ref } from 'vue';
import { useRoute, useRouter } from 'vue-router';

import * as chatApi from '@/api/modules/chat';
import StateBlock from '@/components/StateBlock.vue';
import { useNavBack } from '@/composables/useNavBack';
import type { ChatSessionDto } from '@/types/chat';

const route = useRoute();
const router = useRouter();
const goBack = useNavBack();

const sessionId = computed(() => String(route.params.sessionId || ''));
const session = ref<ChatSessionDto | null>(null);
const top = ref(false);
const muted = ref(false);
const loading = ref(true);
const failed = ref(false);
/** 两个开关共用一次提交，同一时间只允许一个在写 */
const saving = ref(false);

const isGroup = computed(() => session.value?.type !== 'private');
const title = computed(() => (isGroup.value ? '群聊设置' : '聊天设置'));
const displayName = computed(() => session.value?.name || (isGroup.value ? '群聊' : '私聊'));
const initial = computed(() => displayName.value.slice(0, 1));

async function load() {
  loading.value = true;
  failed.value = false;
  try {
    const [sessions, settings] = await Promise.all([
      chatApi.getSessions(),
      chatApi.getSettings(sessionId.value),
    ]);
    session.value = sessions.find((item) => item.id === sessionId.value) ?? null;
    top.value = settings.isTop;
    muted.value = settings.isMuted;
  } catch {
    failed.value = true;
  } finally {
    loading.value = false;
  }
}

onMounted(load);

async function save(next: { isTop: boolean; isMuted: boolean }) {
  if (saving.value) {
    return;
  }
  const previous = { isTop: top.value, isMuted: muted.value };
  top.value = next.isTop;
  muted.value = next.isMuted;
  saving.value = true;
  try {
    await chatApi.updateSettings(sessionId.value, next);
  } catch {
    // 失败提示由 http 拦截器统一 toast，开关退回原值
    top.value = previous.isTop;
    muted.value = previous.isMuted;
  } finally {
    saving.value = false;
  }
}

async function onHide() {
  try {
    await showConfirmDialog({
      title: '隐藏会话',
      message: '仅从当前账号的会话列表移除，对方发来新消息时会重新出现。',
      confirmButtonText: '隐藏',
      confirmButtonColor: '#ee0a24',
    });
  } catch {
    return;
  }
  saving.value = true;
  try {
    await chatApi.hideSession(sessionId.value);
    showToast('已隐藏会话');
    await router.replace({ name: 'chat' });
  } finally {
    saving.value = false;
  }
}
</script>

<template>
  <div class="setting-page">
    <van-nav-bar :title="title" left-arrow fixed placeholder @click-left="goBack" />

    <StateBlock :loading="loading" :error="failed" :empty="false" @retry="load">
      <header class="sheet setting-head">
        <van-image
          v-if="session?.avatar"
          class="avatar-ring"
          round
          width="56"
          height="56"
          :src="session.avatar"
          fit="cover"
        />
        <span v-else class="avatar-fb avatar-ring setting-avatar-fallback">{{ initial }}</span>
        <h1 class="setting-name">{{ displayName }}</h1>
        <p class="setting-desc">
          {{
            isGroup
              ? `${session?.memberCount ?? 0} 名成员 · ${session?.onlineCount ?? 0} 人在线`
              : session?.description || '私聊会话'
          }}
        </p>
      </header>

      <main class="setting-body">
        <h2 class="section-head">聊天会话</h2>
        <div class="row-list">
          <div class="row">
            <div class="row__main">
              <p class="row__title">设为置顶</p>
              <p class="row__desc">置顶会话排在消息列表最前</p>
            </div>
            <van-switch
              :model-value="top"
              size="20"
              :loading="saving"
              @update:model-value="save({ isTop: $event, isMuted: muted })"
            />
          </div>
          <div class="row">
            <div class="row__main">
              <p class="row__title">消息免打扰</p>
              <p class="row__desc">新消息不再提示声音与角标</p>
            </div>
            <van-switch
              :model-value="muted"
              size="20"
              :loading="saving"
              @update:model-value="save({ isTop: top, isMuted: $event })"
            />
          </div>
        </div>

        <div class="row-list setting-next">
          <button type="button" class="row setting-danger" :disabled="saving" @click="onHide">
            <div class="row__main">
              <p class="row__title">隐藏会话</p>
              <p class="row__desc">从当前账号的会话列表移除，不退群</p>
            </div>
            <van-icon name="arrow" class="row-arrow" />
          </button>
        </div>
      </main>
    </StateBlock>
  </div>
</template>

<style scoped>
.setting-page {
  min-height: 100%;
  padding-bottom: var(--h5-page-bottom);
  background: var(--h5-bg);
}

.setting-head {
  padding: var(--h5-gap-xl) var(--h5-gap-lg) var(--h5-gap-lg);
  text-align: center;
}

.setting-avatar-fallback {
  display: flex;
  align-items: center;
  justify-content: center;
  width: 56px;
  height: 56px;
  margin: 0 auto;
  font-size: 22px;
}

.setting-name {
  margin: var(--h5-gap-md) 0 0;
  overflow: hidden;
  font-size: 18px;
  font-weight: 600;
  line-height: 26px;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.setting-desc {
  margin: var(--h5-gap-xs) 0 0;
  color: var(--h5-text-tertiary);
  font-size: 12px;
  line-height: 18px;
}

.setting-body {
  padding: 0 var(--h5-gap-lg);
}

.setting-body .section-head {
  margin-top: var(--h5-gap-lg);
  font-size: 14px;
}

.setting-next {
  margin-top: var(--h5-gap-lg);
}

.setting-page .row {
  padding: 10px var(--h5-gap-md);
}

.row-arrow {
  flex: none;
  color: var(--van-gray-7);
  font-size: 14px;
}

button.setting-danger {
  width: 100%;
  border: 0;
  background: transparent;
  color: inherit;
  font: inherit;
  text-align: left;
}

.setting-danger .row__title {
  color: #ee0a24;
}

.setting-danger:active {
  background: var(--h5-fill);
}
</style>
