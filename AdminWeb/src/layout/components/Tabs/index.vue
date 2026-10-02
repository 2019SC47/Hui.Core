<template>
  <div class="tabs-container">
    <el-scrollbar class="tabs-scrollbar">
      <div class="tabs-wrapper">
        <div
          v-for="tab in tabsStore.visitedTabs"
          :key="tab.path"
          class="tab-item"
          :class="{ 'is-active': isActive(tab.path) }"
          @click="handleClickTab(tab.path)"
        >
          <span class="tab-title">{{ tab.title }}</span>
          <el-icon
            v-if="!tab.affix"
            class="close-icon"
            @click.stop="handleCloseTab(tab.path)"
          >
            <Close />
          </el-icon>
        </div>
      </div>
    </el-scrollbar>

    <!-- 标签快捷操作下拉 -->
    <div class="tabs-action">
      <el-dropdown trigger="click" @command="handleCommand">
        <div class="action-trigger">
          <el-icon><ArrowDown /></el-icon>
        </div>
        <template #dropdown>
          <el-dropdown-menu>
            <el-dropdown-item command="closeOthers">关闭其他标签</el-dropdown-item>
            <el-dropdown-item command="closeAll">关闭全部标签</el-dropdown-item>
          </el-dropdown-menu>
        </template>
      </el-dropdown>
    </div>
  </div>
</template>

<script setup lang="ts">
import { watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { Close, ArrowDown } from '@element-plus/icons-vue'
import { useTabsStore } from '@/stores/tabs'

const route = useRoute()
const router = useRouter()
const tabsStore = useTabsStore()

function isActive(path: string) {
  return route.fullPath === path
}

function handleClickTab(path: string) {
  if (route.fullPath !== path) {
    router.push(path)
  }
}

function handleCloseTab(path: string) {
  tabsStore.removeTab(path)
  if (isActive(path)) {
    const latest = tabsStore.visitedTabs[tabsStore.visitedTabs.length - 1]
    if (latest) {
      router.push(latest.path)
    } else {
      router.push('/')
    }
  }
}

function handleCommand(command: string) {
  if (command === 'closeOthers') {
    tabsStore.closeOtherTabs(route.fullPath)
  } else if (command === 'closeAll') {
    tabsStore.closeAllTabs()
    router.push(tabsStore.homePath || '/')
  }
}

watch(
  () => route.fullPath,
  () => {
    tabsStore.addTab(route)
  },
  { immediate: true }
)
</script>

<style scoped lang="scss">
@use '@/assets/styles/variables.scss' as *;

.tabs-container {
  height: $tabs-height;
  flex: 0 0 $tabs-height;
  min-width: 0;
  background-color: var(--el-bg-color);
  border-bottom: 1px solid var(--el-border-color-light);
  display: flex;
  align-items: center;
  user-select: none;

  .tabs-scrollbar {
    flex: 1;
    min-width: 0;
    white-space: nowrap;

    :deep(.el-scrollbar__view) {
      display: flex;
      align-items: center;
      height: 100%;
      padding: 0 8px;
    }
  }

  .tabs-wrapper {
    display: flex;
    align-items: center;
    gap: 2px;
  }

  .tab-item {
    display: inline-flex;
    align-items: center;
    height: calc(#{$tabs-height} - 1px);
    padding: 0 12px;
    font-size: 13px;
    color: var(--el-text-color-secondary);
    background: transparent;
    border: 0;
    border-bottom: 2px solid transparent;
    cursor: pointer;
    transition: all 0.2s;

    &:hover {
      color: var(--el-color-primary);
      background: var(--el-fill-color-light);
    }

    &.is-active {
      color: var(--el-color-primary);
      background: var(--el-bg-color);
      border-color: var(--el-color-primary);
      font-weight: 500;

      .close-icon {
        color: var(--el-color-primary);
        &:hover {
          background-color: var(--el-fill-color-darker);
        }
      }
    }

    .close-icon {
      margin-left: 6px;
      font-size: 11px;
      border-radius: 50%;
      padding: 1px;
      transition: background-color 0.2s;

      &:hover {
        background-color: rgba(0, 0, 0, 0.12);
      }
    }
  }

  .tabs-action {
    width: $tabs-height;
    height: 100%;
    display: flex;
    align-items: center;
    justify-content: center;
    border-left: 1px solid var(--el-border-color-lighter);

    .action-trigger {
      cursor: pointer;
      color: var(--el-text-color-secondary);
      padding: 4px;
      display: flex;
      align-items: center;
      justify-content: center;

      &:hover {
        color: var(--el-text-color-primary);
      }
    }
  }
}
</style>
