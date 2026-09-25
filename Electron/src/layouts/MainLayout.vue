<script setup lang="ts">
import { onBeforeUnmount, onMounted } from 'vue';

import AppTitleBar from '@/components/AppTitleBar.vue';
import NavRail from '@/components/NavRail.vue';
import { useChatStore } from '@/stores/chat';

const chat = useChatStore();

// 主界面存续期间保持 SignalR 连接与托盘未读同步
onMounted(() => {
  void chat.initialise();
});

onBeforeUnmount(() => {
  void chat.teardown();
});
</script>

<template>
  <div class="shell">
    <AppTitleBar />
    <div class="shell-body">
      <NavRail />
      <main class="shell-content">
        <router-view />
      </main>
    </div>
  </div>
</template>

<style scoped>
.shell {
  display: flex;
  flex-direction: column;
  height: 100vh;
  overflow: hidden;
  background: var(--bg-app);
}

.shell-body {
  display: flex;
  flex: 1;
  min-height: 0;
}

.shell-content {
  flex: 1;
  min-width: 0;
  min-height: 0;
  overflow: hidden;
}
</style>
