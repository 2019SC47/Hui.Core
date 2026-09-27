<script setup lang="ts">
import { computed } from 'vue';
import { useRoute } from 'vue-router';
import AppHeader from '@/components/AppHeader.vue';

const route = useRoute();
const isHome = computed(() => route.name === 'home');
</script>

<template>
  <div class="layout">
    <AppHeader />
    <main class="layout-main" :class="{ 'has-header-offset': !isHome }">
      <router-view />
    </main>
    <footer class="layout-footer">© 2026 PEMS · 综合数字内容与协同门户</footer>
  </div>
</template>

<style scoped>
.layout {
  display: flex;
  flex-direction: column;
  min-height: 100vh;
}

.layout-main {
  flex: 1;
  width: 100%;
}

.layout-main.has-header-offset {
  padding-top: 64px;
}

.layout-footer {
  padding: 24px 0 28px;
  text-align: center;
  font-size: 13px;
  color: var(--el-text-color-secondary);
}
</style>
