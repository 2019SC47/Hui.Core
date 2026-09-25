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
        background-color="#1f2937"
        text-color="#9ca3af"
        active-text-color="#ffffff"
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
  height: 100%;
  background-color: $sidebar-bg;
  transition: width 0.3s cubic-bezier(0.2, 0, 0, 1);
  display: flex;
  flex-direction: column;
  overflow: hidden;
  user-select: none;
  border-right: 1px solid rgba(255, 255, 255, 0.05);

  &.is-collapsed {
    width: $sidebar-collapsed-width;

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
    background-color: #182230;
    border-bottom: 1px solid rgba(255, 255, 255, 0.06);

    .logo-box {
      width: 32px;
      height: 32px;
      background: linear-gradient(135deg, #3b82f6, #1d4ed8);
      border-radius: 8px;
      display: flex;
      align-items: center;
      justify-content: center;
      color: #fff;
      font-weight: 700;
      font-size: 18px;
      flex-shrink: 0;
    }

    .sidebar-title {
      margin-left: 12px;
      font-size: 16px;
      font-weight: 600;
      color: #f3f4f6;
      white-space: nowrap;
      letter-spacing: 0.5px;
    }
  }

  .sidebar-menu-scroll {
    flex: 1;

    :deep(.el-menu) {
      border-right: none;
      background-color: transparent;

      .el-menu-item,
      .el-sub-menu__title {
        height: 50px;
        line-height: 50px;
        margin: 4px 8px;
        border-radius: 6px;
        transition: all 0.2s;

        &:hover {
          background-color: rgba(255, 255, 255, 0.08) !important;
          color: #ffffff !important;
        }
      }

      .el-menu-item.is-active {
        background: linear-gradient(90deg, #2563eb, #3b82f6) !important;
        color: #ffffff !important;
        font-weight: 600;
        box-shadow: 0 2px 6px rgba(37, 99, 235, 0.35);
      }
    }
  }
}
</style>
