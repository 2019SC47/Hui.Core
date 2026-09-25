<script setup lang="ts">
defineProps<{
  title: string;
  /** 对应 docs/开发路线-Electron.md 中的阶段，避免让用户以为功能已就绪 */
  stage: string;
  detail?: string;
}>();
</script>

<template>
  <div class="coming-soon">
    <div class="head">
      <h2 class="page-title">{{ title }}</h2>
      <p class="page-subtitle">该模块按 Electron 路线在{{ stage }}接入，当前版本只提供桌面壳能力</p>
    </div>
    <div class="body panel">
      <el-empty :description="detail ?? `${title}尚未开放，后续版本补齐`" />
    </div>
  </div>
</template>

<style scoped>
.coming-soon {
  display: flex;
  flex-direction: column;
  gap: 16px;
  height: 100%;
  padding: 20px 24px;
}

.head {
  flex: none;
}

.body {
  flex: 1;
  display: flex;
  align-items: center;
  justify-content: center;
}
</style>
