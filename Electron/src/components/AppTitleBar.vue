<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref } from 'vue';
import { useRoute } from 'vue-router';
import {
  Close,
  Crop,
  FullScreen,
  Minus,
  Moon,
  Search,
  Sunny,
} from '@element-plus/icons-vue';

import { appWindow, desktopPlatform, isDesktop } from '@/platform/desktop';
import { useAppStore } from '@/stores/app';

defineProps<{
  // 外部允许透传或触发 CommandPalette
}>();

const emit = defineEmits<{
  (e: 'open-command'): void;
}>();

const route = useRoute();
const app = useAppStore();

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
    <!-- 左侧：Logo 与当前上下文 -->
    <div class="brand no-drag">
      <div class="brand-badge">
        <span class="brand-mark">P</span>
      </div>
      <div class="title-wrap">
        <span class="app-name">PEMS</span>
        <span class="separator">/</span>
        <span class="brand-title">{{ title }}</span>
      </div>
    </div>

    <!-- 中间：沉浸式全局搜索胶囊 (类似 VSCode / Raycast) -->
    <div class="search-capsule no-drag" @click="emit('open-command')">
      <el-icon :size="14" class="capsule-icon"><Search /></el-icon>
      <span class="capsule-text">搜索会话、联系人或指令...</span>
      <kbd class="capsule-key">Ctrl K</kbd>
    </div>

    <!-- 右侧：主题切换与原生窗口控制三键 -->
    <div class="actions no-drag">
      <el-tooltip :content="app.isDark ? '切换到浅色模式' : '切换到深色模式'" placement="bottom">
        <button class="win-btn theme-toggle" type="button" @click="app.toggleDark()">
          <el-icon :size="15"><component :is="app.isDark ? Sunny : Moon" /></el-icon>
        </button>
      </el-tooltip>

      <template v-if="showWindowControls">
        <button class="win-btn" type="button" title="最小化" @click="appWindow.minimize()">
          <el-icon :size="14"><Minus /></el-icon>
        </button>
        <button
          class="win-btn"
          type="button"
          :title="maximized ? '还原' : '最大化'"
          @click="appWindow.toggleMaximize()"
        >
          <el-icon :size="13"><component :is="maximized ? Crop : FullScreen" /></el-icon>
        </button>
        <button class="win-btn danger" type="button" title="关闭到托盘" @click="appWindow.close()">
          <el-icon :size="14"><Close /></el-icon>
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
  padding: 0 4px 0 14px;
  background: var(--bg-rail);
  border-bottom: 1px solid var(--border-line);
  user-select: none;
  z-index: 1000;
  transition: background 0.2s var(--ease-smooth);
}

.titlebar-mac {
  padding-left: 80px;
}

.brand {
  display: flex;
  align-items: center;
  gap: 10px;
  min-width: 0;
}

.brand-badge {
  display: flex;
  align-items: center;
  justify-content: center;
  width: 24px;
  height: 24px;
  border-radius: 7px;
  background: linear-gradient(135deg, var(--el-color-primary) 0%, var(--el-color-primary-dark-2) 100%);
  box-shadow: 0 2px 6px rgba(251, 114, 153, 0.3);
}

.brand-mark {
  color: #fff;
  font-size: 13px;
  font-weight: 800;
  line-height: 1;
}

.title-wrap {
  display: flex;
  align-items: center;
  gap: 6px;
}

.app-name {
  font-size: 12px;
  font-weight: 700;
  letter-spacing: 0.5px;
  color: var(--text-primary);
}

.separator {
  font-size: 11px;
  color: var(--text-placeholder);
}

.brand-title {
  font-size: 12px;
  font-weight: 500;
  color: var(--text-secondary);
}

/* 沉浸式搜索胶囊 */
.search-capsule {
  display: flex;
  align-items: center;
  gap: 8px;
  width: 320px;
  height: 26px;
  padding: 0 10px;
  border-radius: 13px;
  background: var(--bg-hover);
  border: 1px solid var(--border-subtle);
  cursor: pointer;
  transition: all 0.2s var(--ease-smooth);
}

.search-capsule:hover {
  background: var(--bg-hover-strong);
  border-color: var(--border-line);
}

.capsule-icon {
  color: var(--text-placeholder);
}

.capsule-text {
  flex: 1;
  font-size: 11px;
  color: var(--text-placeholder);
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

.capsule-key {
  font-size: 10px;
  font-weight: 600;
  padding: 1px 4px;
  border-radius: 4px;
  background: var(--bg-panel);
  color: var(--text-secondary);
  border: 1px solid var(--border-line);
}

/* 窗口动作与原生风格按键 */
.actions {
  display: flex;
  align-items: center;
  height: 100%;
}

.win-btn {
  display: flex;
  align-items: center;
  justify-content: center;
  width: 44px;
  height: 100%;
  border: 0;
  background: transparent;
  color: var(--text-regular);
  cursor: pointer;
  transition: background 0.15s, color 0.15s;
}

.win-btn.theme-toggle {
  width: 34px;
  height: 26px;
  border-radius: 6px;
  margin-right: 6px;
}

.win-btn:hover {
  background: var(--bg-hover-strong);
  color: var(--text-primary);
}

.win-btn.danger:hover {
  background: #e81123 !important;
  color: #ffffff !important;
}
</style>

