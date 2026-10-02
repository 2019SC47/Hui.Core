<script setup lang="ts">
import AppHeader from '@/components/AppHeader.vue';
import GlobalAudioPlayer from '@/components/GlobalAudioPlayer.vue';
</script>

<template>
  <div class="layout">
    <AppHeader />
    <main class="layout-main">
      <router-view />
    </main>
    <footer class="layout-footer">© 2026 PEMS · 内容、社区与协作</footer>
    <GlobalAudioPlayer />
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
  padding-top: 64px;
}

.layout-footer {
  padding: 22px 24px 26px;
  border-top: 1px solid var(--border-line);
  text-align: center;
  font-size: 13px;
  color: var(--text-secondary);
}
</style>
