<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref } from 'vue';
import { useRoute, useRouter } from 'vue-router';

import { useRequireLogin } from '@/composables/useRequireLogin';
import { useAuthStore } from '@/stores/auth';

const route = useRoute();
const router = useRouter();
const requireLogin = useRequireLogin();
const auth = useAuthStore();

/** 后台恢复或冷启动时校验会话：Refresh Token 已过期就立即清会话落地登录页，不等首个 401 再兜底 */
function checkSession() {
  if (document.visibilityState !== 'visible') return;
  if (!auth.isLogin || !auth.refreshTokenExpiresAt) return;
  if (new Date(auth.refreshTokenExpiresAt).getTime() <= Date.now()) {
    auth.reset();
    void router.replace({ name: 'login', query: { redirect: route.fullPath } });
  }
}

onMounted(() => {
  checkSession();
  document.addEventListener('visibilitychange', checkSession);
});

onBeforeUnmount(() => {
  document.removeEventListener('visibilitychange', checkSession);
});

// meta.tab 声明页面归属的底部导航；未声明（登录页等）不显示 Tabbar
const activeTab = computed(() => (route.meta.tab as string | undefined) ?? '');
const showTabbar = computed(() => activeTab.value !== '');

const publishActions = [
  { name: '发布动态', icon: 'edit' },
  { name: '发布主题', icon: 'todo-list-o' },
  { name: '写文章', icon: 'notes-o' },
  { name: '投稿视频', icon: 'video-o' },
];
const publishTargets = ['feed-new', 'topic-new', 'blog-new', 'video-new'] as const;
const showPublish = ref(false);

function openPublish() {
  if (requireLogin()) {
    showPublish.value = true;
  }
}

function onPublishSelect(_action: { name?: string }, index: number) {
  void router.push({ name: publishTargets[index] });
}
</script>

<template>
  <div class="app-shell">
    <main class="app-main">
      <RouterView />
    </main>
    <van-tabbar v-if="showTabbar" :model-value="activeTab" route safe-area-inset-bottom>
      <van-tabbar-item name="home" replace to="/home">
        <template #icon="props">
          <i class="iconfont tab-icon" :class="props.active ? 'icon-shouyeshouye-active' : 'icon-shouyeshouye'" />
        </template>
        首页
      </van-tabbar-item>
      <van-tabbar-item name="forum" replace to="/forum">
        <template #icon="props">
          <i class="iconfont tab-icon" :class="props.active ? 'icon-xianliaoshequ-active' : 'icon-xianliaoshequ'" />
        </template>
        论坛
      </van-tabbar-item>
      <van-tabbar-item class="tab-publish" @click="openPublish">
        <template #icon>
          <span class="publish-knob"><van-icon name="plus" /></span>
        </template>
      </van-tabbar-item>
      <van-tabbar-item name="chat" replace to="/chat">
        <template #icon="props">
          <i class="iconfont tab-icon" :class="props.active ? 'icon-tongxunlu-active' : 'icon-tongxunlu'" />
        </template>
        消息
      </van-tabbar-item>
      <van-tabbar-item name="profile" replace to="/profile">
        <template #icon="props">
          <i class="iconfont tab-icon" :class="props.active ? 'icon-gerenzhongxin-active' : 'icon-gerenzhongxin'" />
        </template>
        我的
      </van-tabbar-item>
    </van-tabbar>

    <van-action-sheet
      v-model:show="showPublish"
      title="发布"
      :actions="publishActions"
      close-on-click-action
      @select="onPublishSelect"
    />
  </div>
</template>

<style scoped>
.app-shell {
  display: flex;
  flex-direction: column;
  height: 100%;
}

.app-main {
  flex: 1;
  overflow-y: auto;
}

.publish-knob {
  display: flex;
  align-items: center;
  justify-content: center;
  width: 44px;
  height: 44px;
  margin-top: -16px;
  border: 4px solid var(--h5-card);
  border-radius: 50%;
  background: var(--h5-primary);
  color: var(--h5-on-cover);
  font-size: 20px;
  box-shadow: var(--h5-shadow-float);
}

.tab-publish :deep(.van-tabbar-item__icon) {
  margin-bottom: 0;
  line-height: 0;
}

/* .iconfont 基类固定 16px，页签图标跟随 Vant 的图标档位 */
.tab-icon {
  font-size: var(--van-tabbar-item-icon-size);
  line-height: 1;
}
</style>
