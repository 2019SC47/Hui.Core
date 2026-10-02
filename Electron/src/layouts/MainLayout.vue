<script setup lang="ts">
import { onBeforeUnmount, onMounted, ref } from 'vue';
import { useRouter } from 'vue-router';

import AppTitleBar from '@/components/AppTitleBar.vue';
import CommandPalette from '@/components/CommandPalette.vue';
import NavRail from '@/components/NavRail.vue';
import GlobalPlayerDock from '@/components/player/GlobalPlayerDock.vue';
import { usePlayerStore } from '@/stores/player';

const player = usePlayerStore();
import { onDeepLink, takeDeepLink } from '@/platform/desktop';
import { useChatStore } from '@/stores/chat';
import { parseDeepLink } from '@/utils/deepLink';

const router = useRouter();
const chat = useChatStore();
const commandPaletteVisible = ref(false);
let disposeDeepLink: () => void = () => {};

function openCommandPalette() {
  commandPaletteVisible.value = true;
}

/** 协议唤起：内容页直接跳路由，会话借用通知定位会话的既有链路 */
function handleDeepLink(url: string) {
  const target = parseDeepLink(url);
  if (!target) {
    return;
  }
  if (target.sessionId) {
    chat.pendingFocusSessionId = target.sessionId;
    void chat.focusMessages();
    return;
  }
  if (target.route) {
    void router.push(target.route);
  }
}

// 主界面存续期间保持 SignalR 连接与托盘未读同步
onMounted(async () => {
  void chat.initialise();
  disposeDeepLink = onDeepLink(handleDeepLink);
  const pending = await takeDeepLink();
  if (pending) {
    handleDeepLink(pending);
  }
});

onBeforeUnmount(() => {
  disposeDeepLink();
  void chat.teardown();
});
</script>

<template>
  <div class="shell">
    <!-- 沉浸式顶部标题栏 -->
    <AppTitleBar @open-command="openCommandPalette" />

    <!-- 中部主工作区 (侧边栏 + 内容路由) -->
    <div class="shell-body">
      <NavRail />
      <main class="shell-content">
        <router-view />
      </main>
    </div>

    <!-- 底部常驻沉浸式媒体与状态控制栏 (网易云 / Apple Music 风格) -->
    <GlobalPlayerDock v-if="player.currentTrack" />

    <!-- 全局快速命令面板 (VSCode Command Palette / Ctrl+K) -->
    <CommandPalette v-model:visible="commandPaletteVisible" />
  </div>
</template>

<style scoped>
.shell {
  display: flex;
  flex-direction: column;
  height: 100vh;
  overflow: hidden;
  background: var(--bg-app);
  position: relative;
}

.shell-body {
  display: flex;
  flex: 1;
  min-height: 0;
  position: relative;
}

.shell-content {
  flex: 1;
  min-width: 0;
  min-height: 0;
  overflow: hidden;
  background: var(--bg-panel);
  border-top-left-radius: 10px;
  box-shadow: var(--shadow-sm);
  display: flex;
  flex-direction: column;
}
</style>

