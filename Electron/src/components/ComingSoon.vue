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
    <div class="body glass-effect">
      <span class="clock-icon">
        <i class="iconfont icon-shizhong" />
      </span>
      <p class="body-title">{{ title }}尚未开放</p>
      <p class="body-detail">{{ detail ?? '后续版本补齐，先体验消息、联系人与动态能力' }}</p>
      <span class="stage-chip">{{ stage }}</span>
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
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 10px;
  border: 1px solid var(--border-line);
  border-radius: 16px;
  text-align: center;
  padding: 32px;
}

.clock-icon {
  display: flex;
  align-items: center;
  justify-content: center;
  width: 64px;
  height: 64px;
  border-radius: 20px;
  background: var(--bg-active);
  color: var(--el-color-primary);
  margin-bottom: 4px;
}

.clock-icon .iconfont {
  font-size: 32px;
}

.body-title {
  margin: 0;
  font-size: 15px;
  font-weight: 600;
  color: var(--text-regular);
}

.body-detail {
  margin: 0;
  max-width: 360px;
  font-size: 12px;
  line-height: 1.7;
  color: var(--text-secondary);
}

.stage-chip {
  margin-top: 6px;
  padding: 3px 10px;
  border-radius: 999px;
  background: var(--bg-hover);
  border: 1px solid var(--border-line);
  font-size: 11px;
  color: var(--text-secondary);
}
</style>
