<script setup lang="ts">
import { computed, nextTick, onMounted, onUnmounted, ref } from 'vue';
import { useRouter } from 'vue-router';
import {
  ChatDotRound,
  Compass,
  Film,
  Headset,
  Moon,
  Reading,
  Search,
  Setting,
  Sunny,
  User,
} from '@element-plus/icons-vue';

import { useAppStore } from '@/stores/app';

interface CommandItem {
  id: string;
  category: string;
  title: string;
  subtitle?: string;
  icon: any;
  action: () => void;
}

const props = defineProps<{
  visible: boolean;
}>();

const emit = defineEmits<{
  (e: 'update:visible', val: boolean): void;
}>();

const router = useRouter();
const app = useAppStore();

const query = ref('');
const activeIndex = ref(0);
const inputRef = ref<HTMLInputElement | null>(null);

const allCommands: CommandItem[] = [
  {
    id: 'nav-messages',
    category: '导航',
    title: '前往 消息会话',
    subtitle: '查看私聊、群聊与实时推送',
    icon: ChatDotRound,
    action: () => void router.push({ name: 'messages' }),
  },
  {
    id: 'nav-contacts',
    category: '导航',
    title: '前往 联系人列表',
    subtitle: '好友、分组与好友申请管理',
    icon: User,
    action: () => void router.push({ name: 'contacts' }),
  },
  {
    id: 'nav-dynamic',
    category: '导航',
    title: '前往 动态空间 (Space)',
    subtitle: '浏览生活圈与发布动态',
    icon: Compass,
    action: () => void router.push({ name: 'dynamic' }),
  },
  {
    id: 'nav-player',
    category: '导航',
    title: '前往 媒体播放器',
    subtitle: '音乐与播客视听中心',
    icon: Headset,
    action: () => void router.push({ name: 'player' }),
  },
  {
    id: 'nav-blog',
    category: '导航',
    title: '前往 技术博客',
    subtitle: '查看博文与专栏列表',
    icon: Reading,
    action: () => void router.push({ name: 'blog' }),
  },
  {
    id: 'nav-videos',
    category: '导航',
    title: '前往 视频中心',
    subtitle: '浏览视频、弹幕与评论',
    icon: Film,
    action: () => void router.push({ name: 'videos' }),
  },
  {
    id: 'nav-settings',
    category: '系统',
    title: '打开 偏好设置',
    subtitle: '外观主题、网络与桌面行为',
    icon: Setting,
    action: () => void router.push({ name: 'settings' }),
  },
  {
    id: 'sys-theme',
    category: '系统外观',
    title: '切换 主题模式 (深色 / 浅色)',
    subtitle: '立即反转当前窗口主题配色',
    icon: app.isDark ? Sunny : Moon,
    action: () => void app.toggleDark(),
  },
];

const filteredCommands = computed(() => {
  const q = query.value.trim().toLowerCase();
  if (!q) return allCommands;
  return allCommands.filter(
    (c) =>
      c.title.toLowerCase().includes(q) ||
      (c.subtitle && c.subtitle.toLowerCase().includes(q)) ||
      c.category.toLowerCase().includes(q),
  );
});

function close() {
  emit('update:visible', false);
  query.value = '';
  activeIndex.value = 0;
}

function selectItem(item: CommandItem) {
  close();
  item.action();
}

function handleKeydown(e: KeyboardEvent) {
  if (!props.visible) return;

  if (e.key === 'ArrowDown') {
    e.preventDefault();
    if (filteredCommands.value.length > 0) {
      activeIndex.value = (activeIndex.value + 1) % filteredCommands.value.length;
    }
  } else if (e.key === 'ArrowUp') {
    e.preventDefault();
    if (filteredCommands.value.length > 0) {
      activeIndex.value =
        (activeIndex.value - 1 + filteredCommands.value.length) % filteredCommands.value.length;
    }
  } else if (e.key === 'Enter') {
    e.preventDefault();
    const item = filteredCommands.value[activeIndex.value];
    if (item) {
      selectItem(item);
    }
  } else if (e.key === 'Escape') {
    e.preventDefault();
    close();
  }
}

function handleGlobalKey(e: KeyboardEvent) {
  if ((e.ctrlKey || e.metaKey) && (e.key === 'k' || e.key === 'p')) {
    e.preventDefault();
    emit('update:visible', !props.visible);
    if (!props.visible) {
      void nextTick(() => inputRef.value?.focus());
    }
  }
}

onMounted(() => {
  window.addEventListener('keydown', handleGlobalKey);
});

onUnmounted(() => {
  window.removeEventListener('keydown', handleGlobalKey);
});
</script>

<template>
  <transition name="palette-fade">
    <div v-if="visible" class="command-overlay" @click.self="close">
      <div class="command-palette glass-effect">
        <div class="palette-input-box">
          <el-icon :size="18" class="search-icon"><Search /></el-icon>
          <input
            ref="inputRef"
            v-model="query"
            type="text"
            class="palette-input"
            placeholder="输入页面、功能名称或快捷指令 (Ctrl+K)..."
            autofocus
            @keydown="handleKeydown"
          />
          <span class="esc-badge" @click="close">ESC</span>
        </div>

        <div class="palette-body">
          <div v-if="!filteredCommands.length" class="empty-hint">
            未找到匹配的命令或页面
          </div>
          <div v-else class="command-group">
            <div
              v-for="(cmd, idx) in filteredCommands"
              :key="cmd.id"
              class="command-item"
              :class="{ active: activeIndex === idx }"
              @mouseenter="activeIndex = idx"
              @click="selectItem(cmd)"
            >
              <div class="item-icon-box">
                <el-icon :size="16"><component :is="cmd.icon" /></el-icon>
              </div>
              <div class="item-content">
                <div class="item-title">{{ cmd.title }}</div>
                <div v-if="cmd.subtitle" class="item-desc">{{ cmd.subtitle }}</div>
              </div>
              <span class="category-tag">{{ cmd.category }}</span>
            </div>
          </div>
        </div>

        <div class="palette-footer">
          <div class="footer-tips">
            <span><kbd>↑</kbd><kbd>↓</kbd> 移动</span>
            <span><kbd>Enter</kbd> 确认</span>
            <span><kbd>Esc</kbd> 关闭</span>
          </div>
        </div>
      </div>
    </div>
  </transition>
</template>

<style scoped>
.command-overlay {
  position: fixed;
  top: 0;
  left: 0;
  right: 0;
  bottom: 0;
  background: rgba(0, 0, 0, 0.45);
  backdrop-filter: blur(4px);
  -webkit-backdrop-filter: blur(4px);
  z-index: 9999;
  display: flex;
  justify-content: center;
  align-items: flex-start;
  padding-top: 14vh;
}

.command-palette {
  width: 580px;
  max-width: 90vw;
  border-radius: 14px;
  border: 1px solid var(--border-glass);
  box-shadow: var(--shadow-lg);
  overflow: hidden;
  display: flex;
  flex-direction: column;
}

.palette-input-box {
  display: flex;
  align-items: center;
  gap: 12px;
  padding: 14px 18px;
  border-bottom: 1px solid var(--border-line);
}

.search-icon {
  color: var(--text-placeholder);
}

.palette-input {
  flex: 1;
  background: transparent;
  border: none;
  outline: none;
  font-size: 14px;
  color: var(--text-primary);
}

.palette-input::placeholder {
  color: var(--text-placeholder);
}

.esc-badge {
  font-size: 11px;
  font-weight: 600;
  padding: 2px 6px;
  border-radius: 4px;
  background: var(--bg-hover-strong);
  color: var(--text-secondary);
  cursor: pointer;
}

.palette-body {
  max-height: 360px;
  overflow-y: auto;
  padding: 8px;
}

.empty-hint {
  padding: 28px;
  text-align: center;
  color: var(--text-placeholder);
  font-size: 13px;
}

.command-item {
  display: flex;
  align-items: center;
  gap: 12px;
  padding: 10px 12px;
  border-radius: 8px;
  cursor: pointer;
  transition: all 0.15s var(--ease-smooth);
}

.command-item.active {
  background: var(--bg-active);
}

.item-icon-box {
  display: flex;
  align-items: center;
  justify-content: center;
  width: 32px;
  height: 32px;
  border-radius: 8px;
  background: var(--bg-panel-subtle);
  color: var(--text-regular);
  flex: none;
}

.command-item.active .item-icon-box {
  background: var(--el-color-primary);
  color: #fff;
}

.item-content {
  flex: 1;
  min-width: 0;
}

.item-title {
  font-size: 13px;
  font-weight: 500;
  color: var(--text-primary);
}

.item-desc {
  font-size: 11px;
  color: var(--text-secondary);
  margin-top: 2px;
}

.category-tag {
  font-size: 11px;
  color: var(--text-placeholder);
  padding: 2px 6px;
  border-radius: 4px;
  background: var(--bg-hover);
}

.palette-footer {
  display: flex;
  align-items: center;
  justify-content: flex-end;
  padding: 8px 16px;
  border-top: 1px solid var(--border-line);
  background: var(--bg-panel-subtle);
}

.footer-tips {
  display: flex;
  gap: 12px;
  font-size: 11px;
  color: var(--text-placeholder);
}

.footer-tips kbd {
  display: inline-block;
  padding: 1px 4px;
  background: var(--bg-hover-strong);
  border-radius: 3px;
  font-family: inherit;
  font-size: 10px;
}

.palette-fade-enter-active,
.palette-fade-leave-active {
  transition: opacity 0.2s var(--ease-spring);
}

.palette-fade-enter-from,
.palette-fade-leave-to {
  opacity: 0;
}
</style>
