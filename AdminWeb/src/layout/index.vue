<template>
  <div class="app-wrapper">
    <!-- 左侧菜单栏 -->
    <Sidebar />

    <!-- 右侧主体内容容器 -->
    <div class="main-container">
      <!-- 顶栏 -->
      <Header />

      <!-- 标签页栏 -->
      <Tabs />

      <!-- 内容视窗 -->
      <AppMain />
    </div>
  </div>
</template>

<script setup lang="ts">
import Sidebar from './components/Sidebar/index.vue'
import Header from './components/Header/index.vue'
import Tabs from './components/Tabs/index.vue'
import AppMain from './components/AppMain.vue'
</script>

<style scoped lang="scss">
.app-wrapper {
  display: flex;
  width: 100%;
  height: 100vh;
  height: 100dvh;
  overflow: hidden;

  .main-container {
    flex: 1;
    min-width: 0;
    min-height: 0;
    display: flex;
    flex-direction: column;
    height: 100%;
    overflow: hidden;
    position: relative;
  }
}
</style>
