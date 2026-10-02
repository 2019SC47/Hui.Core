<template>
  <main class="app-main">
    <router-view v-slot="{ Component, route }">
      <transition name="fade-transform" mode="out-in">
        <keep-alive :include="tabsStore.cachedViews">
          <component :is="Component" :key="`${tabsStore.currentCode}:${route.fullPath}`" />
        </keep-alive>
      </transition>
    </router-view>
  </main>
</template>

<script setup lang="ts">
import { useTabsStore } from '@/stores/tabs'

const tabsStore = useTabsStore()
</script>

<style scoped lang="scss">
.app-main {
  flex: 1;
  min-height: 0;
  min-width: 0;
  width: 100%;
  overflow: auto;
  padding: 20px 24px;
  position: relative;
  background-color: var(--el-bg-color-page);
}

@media (max-width: 1024px) {
  .app-main { padding: 16px; }
}
</style>
