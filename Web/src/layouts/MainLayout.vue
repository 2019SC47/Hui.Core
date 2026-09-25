<script setup lang="ts">
import AppHeader from '@/components/AppHeader.vue';
</script>

<template>
  <div class="layout">
    <AppHeader />
    <main class="layout-main">
      <router-view />
    </main>
    <footer class="layout-footer">© 2026 PEMS · 演示门户，页面内容为模拟数据</footer>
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
  max-width: 1400px;
  margin: 0 auto;
  padding: 60px 24px 0;
}

.layout-footer {
  padding: 24px 0 28px;
  text-align: center;
  font-size: 13px;
  color: var(--el-text-color-secondary);
}
</style>
