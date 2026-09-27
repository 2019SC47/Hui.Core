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

    <!-- 右侧：业务系统切换 + 暗黑切换 + 全屏 + 主题设置 + 用户信息 + 操作菜单 -->
    <div class="header-right">
      <!-- 业务系统切换：来自当前用户授权范围，切换后重建菜单与动态路由 -->
      <el-tag
        v-if="workspaceStore.businessSystems.length <= 1"
        size="small"
        type="info"
        effect="plain"
        class="business-single"
      >
        {{ workspaceStore.current?.name || '未分配业务系统' }}
      </el-tag>
      <el-select
        v-else
        :model-value="workspaceStore.currentCode"
        size="small"
        class="business-switcher"
        @change="handleSwitchBusiness"
      >
        <el-option
          v-for="item in workspaceStore.businessSystems"
          :key="item.code"
          :value="item.code"
          :label="item.name"
        />
      </el-select>

      <!-- 快速暗黑模式切换 -->
      <div
        class="action-btn"
        :title="appStore.isDark ? '切换至明亮模式' : '切换至暗黑模式'"
        @click="appStore.toggleDarkMode"
      >
        <el-icon :size="18">
          <Moon v-if="!appStore.isDark" />
          <Sunny v-else />
        </el-icon>
      </div>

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
      <el-dropdown trigger="click" @command="handleCommand">
        <div class="user-profile">
          <el-avatar
            :size="32"
            :src="userStore.userInfo?.avatar || defaultAvatar"
          />
          <span class="user-name">
            {{ userStore.displayName || '管理员' }}
          </span>
          <el-icon class="arrow-icon">
            <ArrowDown />
          </el-icon>
        </div>

        <template #dropdown>
          <el-dropdown-menu>
            <el-dropdown-item command="profile">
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
import { useRouter } from 'vue-router'
import { ElMessageBox, ElMessage } from 'element-plus'
import {
  Fold,
  Expand,
  FullScreen,
  ArrowDown,
  User,
  Key,
  SwitchButton,
  Moon,
  Sunny,
  Brush,
  Check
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
const defaultAvatar = 'https://cube.elemecdn.com/0/88/03b0d39583f48206768a7534e55bcpng.png'

async function handleSwitchBusiness(code: string) {
  if (code === workspaceStore.currentCode) return
  const previousCode = workspaceStore.currentCode
  try {
    await permissionStore.setupRoutes(router, code)
    const targetSystem = workspaceStore.businessSystems.find(item => item.code === code)
    const home = permissionStore.getHomeRoute(targetSystem?.homeMenuCode || '')
    if (!home) throw new Error('当前业务系统没有可用页面')
    workspaceStore.setCurrent(code)
    tabsStore.setWorkspace(code, home, permissionStore.getPagePaths())
    const lastTab = tabsStore.visitedTabs[tabsStore.visitedTabs.length - 1]
    await router.push({ ...router.resolve(lastTab?.path || home.path), force: true })
    tabsStore.addTab(router.currentRoute.value)
    ElMessage.success(`已切换至 ${workspaceStore.current?.name || code}`)
  } catch (error) {
    if (permissionStore.businessSystemCode === code && previousCode) {
      await permissionStore.setupRoutes(router, previousCode)
    }
    console.error('[Header] 切换业务系统失败', error)
    ElMessage.error('切换业务系统失败')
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
  background-color: var(--el-bg-color);
  border-bottom: 1px solid var(--el-border-color-light);
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 0 16px;
  z-index: 10;
  transition: background-color 0.3s;

  .header-left {
    display: flex;
    align-items: center;

    .toggle-btn {
      width: 36px;
      height: 36px;
      display: flex;
      align-items: center;
      justify-content: center;
      cursor: pointer;
      border-radius: 6px;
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
    gap: 12px;

    .business-switcher {
      width: 148px;
    }

    .business-single {
      max-width: 148px;
    }

    .action-btn {
      width: 36px;
      height: 36px;
      display: flex;
      align-items: center;
      justify-content: center;
      cursor: pointer;
      border-radius: 6px;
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
      padding: 4px 8px;
      border-radius: 6px;
      transition: background-color 0.2s;

      &:hover {
        background-color: var(--el-fill-color-light);
      }

      .user-name {
        font-size: 14px;
        color: var(--el-text-color-primary);
      }

      .arrow-icon {
        font-size: 12px;
        color: var(--el-text-color-secondary);
      }
    }
  }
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
    border-radius: 6px;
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
      color: #ffffff;
      font-size: 16px;
      font-weight: bold;
    }
  }
}
</style>
