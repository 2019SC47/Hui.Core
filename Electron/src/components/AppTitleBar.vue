<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref } from 'vue';
import { useRoute } from 'vue-router';
import { Close, Crop, FullScreen, Minus, Moon, Sunny } from '@element-plus/icons-vue';

import { appWindow, desktopPlatform, isDesktop } from '@/platform/desktop';
import { useAppStore } from '@/stores/app';

const route = useRoute();
const app = useAppStore();

// macOS 使用原生交通灯，只保留左侧内边距
const isMac = desktopPlatform === 'darwin';
const showWindowControls = isDesktop && !isMac;
const maximized = ref(false);
let disposeState: (() => void) | null = null;

onMounted(async () => {
  if (!isDesktop) {
    return;
  }
  maximized.value = await appWindow.isMaximized();
  disposeState = appWindow.onStateChanged((value) => {
    maximized.value = value;
  });
});

onBeforeUnmount(() => disposeState?.());

const title = computed(() => (route.meta.title as string | undefined) ?? 'PEMS');
</script>

<template>
  <header class="titlebar drag-region" :class="{ 'titlebar-mac': isMac }">
    <div class="brand">
      <span class="brand-mark">P</span>
      <span class="brand-title">{{ title }}</span>
    </div>

    <div class="actions no-drag">
      <el-tooltip :content="app.isDark ? '切换到浅色' : '切换到深色'" placement="bottom">
        <button class="icon-button" type="button" @click="app.toggleDark()">
          <el-icon :size="16"><component :is="app.isDark ? Sunny : Moon" /></el-icon>
        </button>
      </el-tooltip>

      <template v-if="showWindowControls">
        <button class="icon-button" type="button" title="最小化" @click="appWindow.minimize()">
          <el-icon :size="15"><Minus /></el-icon>
        </button>
        <button
          class="icon-button"
          type="button"
          :title="maximized ? '还原' : '最大化'"
          @click="appWindow.toggleMaximize()"
        >
          <el-icon :size="14"><component :is="maximized ? Crop : FullScreen" /></el-icon>
        </button>
        <button class="icon-button danger" type="button" title="关闭到托盘" @click="appWindow.close()">
          <el-icon :size="15"><Close /></el-icon>
        </button>
      </template>
    </div>
  </header>
</template>

<style scoped>
.titlebar {
  display: flex;
  align-items: center;
  justify-content: space-between;
  flex: none;
  height: var(--titlebar-height);
  padding: 0 8px 0 14px;
  background: var(--bg-rail);
  border-bottom: 1px solid var(--border-line);
}

.titlebar-mac {
  padding-left: 82px;
}

.brand {
  display: flex;
  align-items: center;
  gap: 8px;
  min-width: 0;
}

.brand-mark {
  display: flex;
  align-items: center;
  justify-content: center;
  width: 22px;
  height: 22px;
  border-radius: 6px;
  background: var(--el-color-primary);
  color: #fff;
  font-size: 12px;
  font-weight: 700;
}

.brand-title {
  font-size: 13px;
  color: var(--text-regular);
  overflow: hidden;
  white-space: nowrap;
  text-overflow: ellipsis;
}

.actions {
  display: flex;
  align-items: center;
  gap: 2px;
}

.icon-button {
  display: flex;
  align-items: center;
  justify-content: center;
  width: 32px;
  height: 28px;
  border: 0;
  border-radius: 6px;
  background: transparent;
  color: var(--text-regular);
  cursor: pointer;
}

.icon-button:hover {
  background: var(--bg-hover);
  color: var(--text-primary);
}

.icon-button.danger:hover {
  background: #e04b4b;
  color: #fff;
}
</style>
