<template>
  <aside
    class="sidebar-container"
    :class="{ 'is-collapsed': appStore.sidebarCollapsed }"
  >
    <!-- Logo & 标题 -->
    <div class="sidebar-logo-container">
      <div class="logo-box">
        <span class="logo-text">P</span>
      </div>
      <h1 v-show="!appStore.sidebarCollapsed" class="sidebar-title">
        {{ appTitle }}
      </h1>
    </div>

    <!-- 侧边菜单列表 -->
    <el-scrollbar class="sidebar-menu-scroll">
      <el-menu
        :default-active="activeMenu"
        :collapse="appStore.sidebarCollapsed"
        :collapse-transition="false"
        background-color="var(--pems-sidebar-bg)"
        text-color="var(--pems-sidebar-text)"
        active-text-color="var(--pems-sidebar-active-text)"
        router
      >
        <SidebarItem
          v-for="menu in permissionStore.menus"
          :key="menu.id"
          :item="menu"
        />
      </el-menu>
    </el-scrollbar>
  </aside>
</template>

<script setup lang="ts">
import { computed } from 'vue'
import { useRoute } from 'vue-router'
import { useAppStore } from '@/stores/app'
import { usePermissionStore } from '@/stores/permission'
import SidebarItem from './SidebarItem.vue'

const appTitle = import.meta.env.VITE_APP_TITLE || 'PEMS 管理'
const route = useRoute()
const appStore = useAppStore()
const permissionStore = usePermissionStore()

const activeMenu = computed(() => {
  return route.path
})
</script>

<style scoped lang="scss">
@use '@/assets/styles/variables.scss' as *;

.sidebar-container {
  width: $sidebar-width;
  flex: 0 0 $sidebar-width;
  height: 100%;
  background-color: var(--pems-sidebar-bg);
  transition: width 0.3s cubic-bezier(0.2, 0, 0, 1);
  display: flex;
  flex-direction: column;
  overflow: hidden;
  user-select: none;
  border-right: 1px solid var(--pems-sidebar-line);

  &.is-collapsed {
    width: $sidebar-collapsed-width;
    flex-basis: $sidebar-collapsed-width;

    .sidebar-logo-container {
      justify-content: center;
      padding: 0;
    }
  }

  .sidebar-logo-container {
    height: $header-height;
    display: flex;
    align-items: center;
    padding: 0 16px;
    background-color: var(--pems-sidebar-bg);
    border-bottom: 1px solid var(--pems-sidebar-line);

    .logo-box {
      width: 30px;
      height: 30px;
      background: var(--el-color-primary);
      border-radius: var(--pems-radius);
      display: flex;
      align-items: center;
      justify-content: center;
      color: var(--el-color-white);
      font-weight: 700;
      font-size: 17px;
      flex-shrink: 0;
    }

    .sidebar-title {
      margin-left: 10px;
      font-size: 15px;
      font-weight: 600;
      color: var(--pems-sidebar-title);
      white-space: nowrap;
      letter-spacing: 0.5px;
      overflow: hidden;
      text-overflow: ellipsis;
    }
  }

  .sidebar-menu-scroll {
    flex: 1;
    min-height: 0;
    padding-top: 8px;

    :deep(.el-menu) {
      border-right: none;
      background-color: transparent;

      .el-menu-item,
      .el-sub-menu__title {
        height: 40px;
        line-height: 40px;
        margin: 2px 8px;
        border-radius: var(--pems-radius);
        transition: all 0.2s;

        &:hover {
          background-color: var(--pems-sidebar-hover-bg) !important;
          color: var(--pems-sidebar-active-text) !important;
        }
      }

      .el-menu-item.is-active {
        background: var(--pems-sidebar-active-bg) !important;
        color: var(--pems-sidebar-active-text) !important;
        font-weight: 600;
        box-shadow: inset 3px 0 0 var(--el-color-primary);
      }
    }
  }
}
</style>
