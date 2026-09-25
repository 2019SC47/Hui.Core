<script setup lang="ts">
import { computed } from 'vue';
import { useRoute } from 'vue-router';

const route = useRoute();

// meta.tab 声明页面归属的底部导航；未声明（登录页等）不显示 Tabbar
const activeTab = computed(() => (route.meta.tab as string | undefined) ?? '');
const showTabbar = computed(() => activeTab.value !== '');
</script>

<template>
  <div class="app-shell">
    <main class="app-main">
      <RouterView />
    </main>
    <van-tabbar v-if="showTabbar" :model-value="activeTab" route safe-area-inset-bottom>
      <van-tabbar-item name="home" replace to="/home" icon="wap-home-o">首页</van-tabbar-item>
      <van-tabbar-item name="forum" replace to="/forum" icon="todo-list-o">论坛</van-tabbar-item>
      <van-tabbar-item name="chat" replace to="/chat" icon="chat-o">消息</van-tabbar-item>
      <van-tabbar-item name="profile" replace to="/profile" icon="contact">我的</van-tabbar-item>
    </van-tabbar>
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
</style>
