<template>
  <header class="header-container">
    <!-- 左侧：折叠按钮 + 面包屑 -->
    <div class="header-left">
      <div class="toggle-btn" @click="appStore.toggleSidebar">
        <el-icon :size="20">
          <Fold v-if="!appStore.sidebarCollapsed" />
          <Expand v-else />
        </el-icon>
      </div>
      <Breadcrumb />
    </div>

    <!-- 右侧：显示设置与个人菜单 -->
    <div class="header-right">
      <!-- 主题个性化抽屉入口 -->
      <div class="action-btn" title="系统主题与个性化" @click="themeDrawerVisible = true">
        <el-icon :size="18">
          <Brush />
        </el-icon>
      </div>

      <!-- 全屏切换 -->
      <div class="action-btn" title="全屏切换" @click="toggleFullScreen">
        <el-icon :size="18">
          <FullScreen />
        </el-icon>
      </div>

      <!-- 用户下拉 -->
      <el-dropdown ref="userDropdownRef" trigger="click" @command="handleCommand" @visible-change="handleUserDropdownVisible">
        <div class="user-profile">
          <el-avatar
            :size="32"
            :src="userStore.userInfo?.avatar || defaultAvatar"
          />
          <span class="user-details">
            <span class="user-name">{{ userStore.displayName || '管理员' }}</span>
          </span>
          <el-icon class="arrow-icon">
            <ArrowDown />
          </el-icon>
        </div>

        <template #dropdown>
          <el-dropdown-menu>
            <li class="workspace-menu" role="none">
              <button class="workspace-menu-trigger" type="button" aria-haspopup="menu" :title="`当前平台：${workspaceStore.current?.name || '未分配平台'}`">
                <el-icon><Switch /></el-icon>
                <span>切换平台</span>
                <el-icon class="submenu-arrow"><ArrowLeft /></el-icon>
              </button>
              <div class="workspace-submenu" role="menu" aria-label="可切换平台">
                <div class="workspace-submenu-title">当前：{{ workspaceStore.current?.name || '未分配平台' }}</div>
                <div v-if="businessLoading" class="workspace-submenu-empty">正在加载...</div>
                <template v-else>
                  <button
                    v-for="item in workspaceStore.businessSystems"
                    :key="item.code"
                    type="button"
                    role="menuitem"
                    class="workspace-option"
                    :disabled="switchingBusiness || item.code === workspaceStore.currentCode"
                    @click="handleSwitchBusiness(item.code)"
                  >
                    <el-icon><Check v-if="item.code === workspaceStore.currentCode" /></el-icon>
                    <span>{{ item.name }}</span>
                  </button>
                  <div v-if="!workspaceStore.businessSystems.length" class="workspace-submenu-empty">未分配平台</div>
                </template>
              </div>
            </li>
            <el-dropdown-item divided command="profile">
              <el-icon><User /></el-icon>个人中心
            </el-dropdown-item>
            <el-dropdown-item command="password">
              <el-icon><Key /></el-icon>修改密码
            </el-dropdown-item>
            <el-dropdown-item divided command="logout">
              <el-icon><SwitchButton /></el-icon>退出登录
            </el-dropdown-item>
          </el-dropdown-menu>
        </template>
      </el-dropdown>
    </div>

    <!-- 主题配置侧边抽屉 -->
    <el-drawer
      v-model="themeDrawerVisible"
      title="系统风格与主题设置"
      size="320px"
      append-to-body
      destroy-on-close
    >
      <div class="theme-drawer-content">
        <!-- 界面模式 -->
        <div class="setting-item">
          <span class="setting-label">暗黑深色模式</span>
          <el-switch
            :model-value="appStore.isDark"
            inline-prompt
            active-text="夜"
            inactive-text="日"
            @change="appStore.toggleDarkMode"
          />
        </div>

        <el-divider content-position="left">系统主题主色</el-divider>

        <!-- 主色调色板 -->
        <div class="theme-color-grid">
          <div
            v-for="color in THEME_PRESET_COLORS"
            :key="color.value"
            class="color-item"
            :style="{ backgroundColor: color.value }"
            :class="{ active: appStore.primaryColor.toLowerCase() === color.value.toLowerCase() }"
            :title="color.name"
            @click="appStore.setPrimaryColor(color.value)"
          >
            <el-icon v-if="appStore.primaryColor.toLowerCase() === color.value.toLowerCase()" class="check-icon">
              <Check />
            </el-icon>
          </div>
        </div>

        <el-divider content-position="left">布局与信息密度</el-divider>

        <!-- 紧凑高密度模式 -->
        <div class="setting-item">
          <div class="setting-text">
            <span class="setting-label">紧凑高密度视图</span>
            <span class="setting-tip">缩小内边距与间距，提升表格每屏数据承载量</span>
          </div>
          <el-switch
            :model-value="appStore.compactMode"
            @change="appStore.toggleCompactMode"
          />
        </div>

        <!-- 侧边栏折叠 -->
        <div class="setting-item">
          <div class="setting-text">
            <span class="setting-label">折叠侧边导航</span>
            <span class="setting-tip">收起左侧主菜单，获取更开阔的工作台空间</span>
          </div>
          <el-switch
            :model-value="appStore.sidebarCollapsed"
            @change="appStore.toggleSidebar"
          />
        </div>
      </div>
    </el-drawer>
  </header>
</template>

<script setup lang="ts">
import { ref } from 'vue'
import { isNavigationFailure, NavigationFailureType, useRouter } from 'vue-router'
import { ElMessageBox, ElMessage } from 'element-plus'
import type { DropdownInstance } from 'element-plus'
import {
  Fold,
  Expand,
  FullScreen,
  ArrowDown,
  ArrowLeft,
  User,
  Key,
  SwitchButton,
  Brush,
  Check,
  Switch
} from '@element-plus/icons-vue'
import { useAppStore } from '@/stores/app'
import { useUserStore } from '@/stores/user'
import { useAuthStore } from '@/stores/auth'
import { usePermissionStore } from '@/stores/permission'
import { useWorkspaceStore } from '@/stores/workspace'
import { useTabsStore } from '@/stores/tabs'
import { THEME_PRESET_COLORS } from '@/utils/theme'
import Breadcrumb from './Breadcrumb.vue'

const router = useRouter()
const appStore = useAppStore()
const userStore = useUserStore()
const authStore = useAuthStore()
const permissionStore = usePermissionStore()
const workspaceStore = useWorkspaceStore()
const tabsStore = useTabsStore()

const themeDrawerVisible = ref(false)
const businessLoading = ref(false)
const switchingBusiness = ref(false)
const userDropdownRef = ref<DropdownInstance | null>(null)
import defaultAvatar from '@/assets/default-avatar.svg'

async function handleUserDropdownVisible(visible: boolean) {
  if (!visible || businessLoading.value) return
  businessLoading.value = true
  try {
    await workspaceStore.refreshBusinessSystems()
  } catch (error) {
    console.error('[Header] 刷新业务系统失败', error)
    ElMessage.error('平台列表加载失败')
  } finally {
    businessLoading.value = false
  }
}

async function handleSwitchBusiness(code: string) {
  if (businessLoading.value || switchingBusiness.value || code === workspaceStore.currentCode) return
  if (!workspaceStore.businessSystems.some(item => item.code === code)) return
  const previousCode = workspaceStore.currentCode
  switchingBusiness.value = true
  try {
    await permissionStore.setupRoutes(router, code)
    const targetSystem = workspaceStore.businessSystems.find(item => item.code === code)
    const home = permissionStore.getHomeRoute(targetSystem?.homeMenuCode || '')
    if (!home) throw new Error('当前业务系统没有可用页面')
    workspaceStore.setCurrent(code)
    const navigationFailure = await router.replace({ ...router.resolve(home.path), force: true })
    if (navigationFailure) throw navigationFailure
    tabsStore.resetWorkspace(code, home)
    tabsStore.addTab(router.currentRoute.value)
    userDropdownRef.value?.handleClose()
    ElMessage.success(`已切换至 ${workspaceStore.current?.name || code}`)
  } catch (error) {
    if (previousCode && workspaceStore.currentCode !== previousCode) workspaceStore.setCurrent(previousCode)
    if (permissionStore.businessSystemCode === code && previousCode) {
      await permissionStore.setupRoutes(router, previousCode)
    }
    if (isNavigationFailure(error, NavigationFailureType.aborted)) return
    console.error('[Header] 切换业务系统失败', error)
    ElMessage.error('切换业务系统失败')
  } finally {
    switchingBusiness.value = false
  }
}

function toggleFullScreen() {
  if (!document.fullscreenElement) {
    document.documentElement.requestFullscreen()
  } else {
    if (document.exitFullscreen) {
      document.exitFullscreen()
    }
  }
}

async function handleCommand(command: string) {
  if (command === 'logout') {
    ElMessageBox.confirm('确定要退出当前登录账号吗？', '提示', {
      confirmButtonText: '确定',
      cancelButtonText: '取消',
      type: 'warning'
    }).then(async () => {
      try {
        await authStore.logout()
      } catch (error) {
        console.warn('[Header] 服务端退出请求失败，已清理本地登录状态', error)
      } finally {
        userStore.clearUserInfo()
        permissionStore.resetRoutes()
        workspaceStore.reset()
        tabsStore.reset()
        await router.push('/login')
      }
    })
  } else if (command === 'profile' || command === 'password') {
    router.push('/profile')
  }
}
</script>

<style scoped lang="scss">
@use '@/assets/styles/variables.scss' as *;

.header-container {
  height: $header-height;
  flex: 0 0 $header-height;
  background-color: var(--el-bg-color);
  border-bottom: 1px solid var(--el-border-color-light);
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 0 20px;
  z-index: 10;
  transition: background-color 0.3s;

  .header-left {
    display: flex;
    align-items: center;
    gap: 8px;
    min-width: 0;

    .toggle-btn {
      width: 36px;
      height: 36px;
      display: flex;
      align-items: center;
      justify-content: center;
      cursor: pointer;
      border-radius: var(--pems-radius);
      transition: background-color 0.2s;
      color: var(--el-text-color-regular);

      &:hover {
        background-color: var(--el-fill-color-light);
        color: var(--el-text-color-primary);
      }
    }
  }

  .header-right {
    display: flex;
    align-items: center;
    gap: 8px;

    .action-btn {
      width: 36px;
      height: 36px;
      display: flex;
      align-items: center;
      justify-content: center;
      cursor: pointer;
      border-radius: var(--pems-radius);
      color: var(--el-text-color-regular);
      transition: all 0.2s;

      &:hover {
        background-color: var(--el-fill-color-light);
        color: var(--el-text-color-primary);
      }
    }

    .user-profile {
      display: flex;
      align-items: center;
      gap: 8px;
      cursor: pointer;
      padding: 4px 10px;
      border-radius: var(--pems-radius);
      transition: background-color 0.2s;

      &:hover {
        background-color: var(--el-fill-color-light);
      }

      .user-details {
        display: flex;
        flex-direction: column;
        gap: 1px;
        max-width: 140px;
      }

      .user-name {
        font-size: 13px;
        font-weight: 600;
        color: var(--el-text-color-primary);
        overflow: hidden;
        text-overflow: ellipsis;
        white-space: nowrap;
      }

      .arrow-icon {
        font-size: 12px;
        color: var(--el-text-color-secondary);
      }
    }
  }
}

.workspace-menu {
  position: relative;
  list-style: none;
}

.workspace-menu-trigger,
.workspace-option {
  display: flex;
  align-items: center;
  gap: 8px;
  width: 100%;
  min-height: 34px;
  padding: 0 16px;
  border: 0;
  background: transparent;
  color: var(--el-text-color-regular);
  font: inherit;
  font-size: 13px;
  text-align: left;
  cursor: pointer;
}

.workspace-menu-trigger:hover,
.workspace-menu:focus-within > .workspace-menu-trigger,
.workspace-option:not(:disabled):hover,
.workspace-option:not(:disabled):focus-visible {
  background: var(--el-dropdown-menuItem-hover-fill);
  color: var(--el-color-primary);
}

.workspace-menu-trigger .submenu-arrow {
  margin-left: auto;
}

.workspace-submenu {
  display: none;
  position: absolute;
  top: -6px;
  right: 100%;
  z-index: 2;
  min-width: 176px;
  max-height: min(60vh, 420px);
  overflow-y: auto;
  padding: 6px 0;
  border: 1px solid var(--el-border-color-light);
  border-radius: var(--el-border-radius-base);
  background: var(--el-bg-color-overlay);
  box-shadow: var(--el-box-shadow-light);
}

.workspace-menu:hover .workspace-submenu,
.workspace-menu:focus-within .workspace-submenu {
  display: block;
}

.workspace-submenu-title,
.workspace-submenu-empty {
  padding: 7px 16px;
  color: var(--el-text-color-secondary);
  font-size: 12px;
  white-space: nowrap;
}

.workspace-option {
  justify-content: flex-start;
  white-space: nowrap;
}

.workspace-option:disabled {
  color: var(--el-text-color-placeholder);
  cursor: default;
}

.theme-drawer-content {
  display: flex;
  flex-direction: column;
  gap: 16px;
}

.setting-item {
  display: flex;
  justify-content: space-between;
  align-items: center;
  padding: 4px 0;

  .setting-text {
    display: flex;
    flex-direction: column;
    gap: 2px;
  }

  .setting-label {
    font-size: 14px;
    font-weight: 500;
    color: var(--el-text-color-primary);
  }

  .setting-tip {
    font-size: 12px;
    color: var(--el-text-color-secondary);
  }
}

.theme-color-grid {
  display: grid;
  grid-template-columns: repeat(6, 1fr);
  gap: 10px;
  padding: 4px 0;

  .color-item {
    height: 36px;
    border-radius: var(--pems-radius);
    cursor: pointer;
    display: flex;
    align-items: center;
    justify-content: center;
    transition: transform 0.2s, box-shadow 0.2s;

    &:hover {
      transform: scale(1.08);
    }

    &.active {
      box-shadow: 0 0 0 2px var(--el-bg-color), 0 0 0 4px var(--el-color-primary);
    }

    .check-icon {
      color: var(--el-color-white);
      font-size: 16px;
      font-weight: bold;
    }
  }
}
</style>
