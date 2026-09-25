<script setup lang="ts">
import { computed } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import { ChatDotRound, ChatLineSquare, Compass, Headset, Reading, Setting, User } from '@element-plus/icons-vue';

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
  { name: 'blog', label: '博客', icon: Reading },
  { name: 'forum', label: '论坛', icon: ChatLineSquare },
  { name: 'player', label: '播放器', icon: Headset },
] as const;

const activeName = computed(() => route.name as string);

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
    <el-dropdown trigger="click" placement="right-start" @command="handleCommand">
      <div class="profile" title="账号">
        <UserAvatar :name="auth.displayName" :avatar="auth.avatar" :size="34" brand />
      </div>
      <template #dropdown>
        <el-dropdown-menu>
          <el-dropdown-item disabled>{{ auth.displayName }}</el-dropdown-item>
          <el-dropdown-item command="settings">设置</el-dropdown-item>
          <el-dropdown-item command="logout" divided>退出登录</el-dropdown-item>
        </el-dropdown-menu>
      </template>
    </el-dropdown>

    <ul class="items">
      <li v-for="item in navItems" :key="item.name">
        <button
          type="button"
          class="item"
          :class="{ active: activeName === item.name }"
          :title="item.label"
          @click="router.push({ name: item.name })"
        >
          <el-badge
            :value="item.name === 'messages' ? chat.unreadTotal : 0"
            :hidden="item.name !== 'messages' || chat.unreadTotal === 0"
            :max="99"
          >
            <el-icon :size="20"><component :is="item.icon" /></el-icon>
          </el-badge>
          <span class="label">{{ item.label }}</span>
        </button>
      </li>
    </ul>

    <button
      type="button"
      class="item bottom"
      :class="{ active: activeName === 'settings' }"
      title="设置"
      @click="router.push({ name: 'settings' })"
    >
      <el-icon :size="20"><Setting /></el-icon>
      <span class="label">设置</span>
    </button>
  </nav>
</template>

<style scoped>
.rail {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 10px;
  flex: none;
  width: var(--rail-width);
  padding: 12px 0;
  background: var(--bg-rail);
  border-right: 1px solid var(--border-line);
}

.profile {
  display: flex;
  align-items: center;
  justify-content: center;
  padding-bottom: 8px;
  cursor: pointer;
}

.items {
  display: flex;
  flex-direction: column;
  gap: 4px;
  flex: 1;
  width: 100%;
  margin: 0;
  padding: 0;
  list-style: none;
}

.item {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 3px;
  width: 100%;
  padding: 8px 0;
  border: 0;
  border-left: 2px solid transparent;
  background: transparent;
  color: var(--text-regular);
  cursor: pointer;
}

.item:hover {
  background: var(--bg-hover);
  color: var(--text-primary);
}

.item.active {
  border-left-color: var(--el-color-primary);
  background: var(--bg-active);
  color: var(--el-color-primary);
}

.label {
  font-size: 11px;
}

.bottom {
  flex: none;
}
</style>
