<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref, watch } from 'vue';
import { useRouter } from 'vue-router';

import { getReceivedRequests } from '@/api/modules/social';
import { getUnreadSummary } from '@/api/modules/notification';
import { useAuthStore } from '@/stores/auth';

const router = useRouter();
const auth = useAuthStore();

const replyCount = ref(0);
const mentionCount = ref(0);
const likeCount = ref(0);
const systemCount = ref(0);
const chatCount = ref(0);

async function loadCounts() {
  if (!auth.isLogin) return;
  try {
    const summary = await getUnreadSummary();
    if (summary && summary.byType) {
      replyCount.value = summary.byType['reply'] || 0;
      mentionCount.value = summary.byType['mention'] || 0;
      likeCount.value = summary.byType['like'] || 0;
      systemCount.value = summary.byType['system'] || 0;
    }
  } catch {}

  try {
    const requests = await getReceivedRequests();
    chatCount.value = requests.filter((r) => r.status === 0).length;
  } catch {}
}

const menuItems = computed(() => [
  { name: '回复我的', to: '/message?tab=reply', count: replyCount.value },
  { name: '@我的', to: '/message?tab=mention', count: mentionCount.value },
  { name: '收到的赞', to: '/message?tab=like', count: likeCount.value },
  { name: '系统消息', to: '/message?tab=system', count: systemCount.value },
  { name: '我的消息', to: '/chat', count: chatCount.value },
]);

function navigate(to: string) {
  router.push(to);
}

watch(() => auth.isLogin, (val) => {
  if (val) loadCounts();
});

// 面板常驻头部，标签页在后台期间收到的消息不会推送过来；
// 切回前台或断网恢复时补拉，否则角标要等到用户切路由才更新。
function handleVisibilityChange() {
  if (document.visibilityState === 'visible') {
    void loadCounts();
  }
}

onMounted(() => {
  if (auth.isLogin) loadCounts();
  document.addEventListener('visibilitychange', handleVisibilityChange);
  window.addEventListener('online', handleVisibilityChange);
});

onBeforeUnmount(() => {
  document.removeEventListener('visibilitychange', handleVisibilityChange);
  window.removeEventListener('online', handleVisibilityChange);
});
</script>

<template>
  <div class="message-panel">
    <div
      v-for="item in menuItems"
      :key="item.name"
      class="msg-item"
      @click="navigate(item.to)"
    >
      <span class="msg-title">{{ item.name }}</span>
      <span v-if="item.count > 0" class="msg-badge">{{ item.count > 99 ? '99+' : item.count }}</span>
    </div>
  </div>
</template>

<style scoped>
.message-panel {
  width: 140px;
  padding: 8px 0;
  background: #ffffff;
  border-radius: 8px;
  box-sizing: border-box;
}

.msg-item {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 10px 18px;
  font-size: 14px;
  color: #18191c;
  cursor: pointer;
  transition: all 0.15s ease;
  user-select: none;
}

.msg-item:hover {
  background-color: #f6f7f8;
  color: #00aeec;
}

.msg-title {
  font-weight: 400;
}

.msg-badge {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  min-width: 18px;
  height: 18px;
  padding: 0 5px;
  border-radius: 9px;
  background-color: #fb7299;
  color: #ffffff;
  font-size: 11px;
  font-weight: 600;
  line-height: 1;
}
</style>
