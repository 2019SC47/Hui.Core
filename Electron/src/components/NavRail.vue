<script setup lang="ts">
import { computed } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import {
  ChatDotRound,
  ChatLineSquare,
  Compass,
  Film,
  Headset,
  Reading,
  Setting,
  User,
} from '@element-plus/icons-vue';

import UserAvatar from '@/components/UserAvatar.vue';
import { useAuthStore } from '@/stores/auth';
import { useChatStore } from '@/stores/chat';

const route = useRoute();
const router = useRouter();
const auth = useAuthStore();
const chat = useChatStore();

const navItems = [
  { name: 'messages', label: '消息', icon: ChatDotRound },
  { name: 'contacts', label: '联系人', icon: User },
  { name: 'dynamic', label: '动态', icon: Compass },
  { name: 'player', label: '播放器', icon: Headset },
  { name: 'videos', label: '视频', icon: Film },
  { name: 'blog', label: '博客', icon: Reading },
  { name: 'forum', label: '论坛', icon: ChatLineSquare },
] as const;

const activeName = computed(() => (route.meta.nav as string | undefined) ?? (route.name as string));

async function handleCommand(command: string) {
  if (command === 'settings') {
    await router.push({ name: 'settings' });
    return;
  }
  if (command === 'logout') {
    await chat.teardown();
    await auth.logout();
    await router.replace({ name: 'login' });
  }
}
</script>

<template>
  <nav class="rail">
    <!-- 用户头像与在线状态指示环 (NTQQ 风格) -->
    <el-dropdown trigger="click" placement="right-start" @command="handleCommand">
      <div class="profile-avatar-wrap" title="账号">
        <UserAvatar :name="auth.displayName" :avatar="auth.avatar" :size="38" brand />
        <span class="online-status-dot" title="在线" />
      </div>
      <template #dropdown>
        <el-dropdown-menu>
          <el-dropdown-item disabled>
            <div class="user-menu-header">
              <span class="user-name">{{ auth.displayName }}</span>
              <span class="user-account">@{{ auth.account || 'user' }}</span>
            </div>
          </el-dropdown-item>
          <el-dropdown-item command="settings">系统设置</el-dropdown-item>
          <el-dropdown-item command="logout" divided>退出登录</el-dropdown-item>
        </el-dropdown-menu>
      </template>
    </el-dropdown>

    <!-- 核心导航列表 (VSCode 胶囊滑块与平滑高亮) -->
    <ul class="items">
      <li v-for="item in navItems" :key="item.name">
        <button
          type="button"
          class="item-btn"
          :class="{ active: activeName === item.name }"
          :title="item.label"
          @click="router.push({ name: item.name })"
        >
          <!-- 选中指示柱 (VSCode Active Pill) -->
          <span class="active-indicator" />

          <el-badge
            :value="item.name === 'messages' ? chat.unreadTotal : 0"
            :hidden="item.name !== 'messages' || chat.unreadTotal === 0"
            :max="99"
          >
            <div class="icon-wrapper">
              <el-icon :size="20"><component :is="item.icon" /></el-icon>
            </div>
          </el-badge>
          <span class="label">{{ item.label }}</span>
        </button>
      </li>
    </ul>

    <!-- 底部常驻设置 -->
    <div class="rail-footer">
      <button
        type="button"
        class="item-btn"
        :class="{ active: activeName === 'settings' }"
        title="设置"
        @click="router.push({ name: 'settings' })"
      >
        <span class="active-indicator" />
        <div class="icon-wrapper">
          <el-icon :size="20"><Setting /></el-icon>
        </div>
        <span class="label">设置</span>
      </button>
    </div>
  </nav>
</template>

<style scoped>
.rail {
  display: flex;
  flex-direction: column;
  align-items: center;
  flex: none;
  width: var(--rail-width);
  padding: 14px 0 10px;
  background: var(--bg-rail);
  border-right: 1px solid var(--border-line);
  user-select: none;
  z-index: 90;
  transition: background 0.2s var(--ease-smooth);
}

.profile-avatar-wrap {
  position: relative;
  display: flex;
  align-items: center;
  justify-content: center;
  margin-bottom: 16px;
  cursor: pointer;
  transition: transform 0.15s var(--ease-spring);
}

.profile-avatar-wrap:hover {
  transform: scale(1.05);
}

.online-status-dot {
  position: absolute;
  bottom: 0;
  right: 0;
  width: 10px;
  height: 10px;
  border-radius: 50%;
  background: #34c759;
  border: 2px solid var(--bg-rail);
  box-shadow: 0 1px 3px rgba(0, 0, 0, 0.2);
}

.user-menu-header {
  display: flex;
  flex-direction: column;
  padding: 2px 0;
}

.user-name {
  font-weight: 600;
  color: var(--text-primary);
}

.user-account {
  font-size: 11px;
  color: var(--text-secondary);
}

.items {
  display: flex;
  flex-direction: column;
  gap: 8px;
  flex: 1;
  width: 100%;
  margin: 0;
  padding: 0;
  list-style: none;
}

.item-btn {
  position: relative;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 3px;
  width: 100%;
  padding: 7px 0;
  border: none;
  background: transparent;
  color: var(--text-secondary);
  cursor: pointer;
  transition: color 0.15s, background 0.15s;
}

.active-indicator {
  position: absolute;
  left: 0;
  top: 50%;
  transform: translateY(-50%) scaleY(0);
  width: 3px;
  height: 20px;
  border-radius: 0 3px 3px 0;
  background: var(--el-color-primary);
  transition: transform 0.2s var(--ease-spring);
}

.icon-wrapper {
  display: flex;
  align-items: center;
  justify-content: center;
  width: 36px;
  height: 32px;
  border-radius: 8px;
  transition: background 0.15s, transform 0.15s;
}

.item-btn:hover {
  color: var(--text-primary);
}

.item-btn:hover .icon-wrapper {
  background: var(--bg-hover);
}

.item-btn.active {
  color: var(--el-color-primary);
}

.item-btn.active .active-indicator {
  transform: translateY(-50%) scaleY(1);
}

.item-btn.active .icon-wrapper {
  background: var(--bg-active);
}

.label {
  font-size: 11px;
  font-weight: 500;
  letter-spacing: -0.2px;
}

.rail-footer {
  width: 100%;
  padding-top: 8px;
}
</style>

