<script setup lang="ts">
withDefaults(
  defineProps<{
    loading: boolean;
    error: boolean;
    empty: boolean;
    emptyText?: string;
  }>(),
  { emptyText: '暂无内容' },
);

defineEmits<{ retry: [] }>();
</script>

<!--
  §9 三态：加载中 / 失败 / 空。
  三种状态用「中性色块图标 + 一句说明 + 是否有重试动作」区分，不靠颜色，
  也不放 160px 的装饰插画；失败与空是两条独立分支，加载失败永远不会被渲染成空列表。
-->
<template>
  <div v-if="loading" class="state state--loading">
    <van-loading size="22" />
    <p class="state-text">加载中</p>
  </div>
  <div v-else-if="error" class="state">
    <span class="state-icon magnet magnet--sm magnet--muted">
      <van-icon name="warning-o" />
    </span>
    <p class="state-text">加载失败，请检查网络后重试</p>
    <van-button class="state-retry" type="primary" size="small" @click="$emit('retry')">
      重新加载
    </van-button>
  </div>
  <div v-else-if="empty" class="state">
    <span class="state-icon magnet magnet--sm magnet--muted">
      <van-icon name="info-o" />
    </span>
    <p class="state-text">{{ emptyText }}</p>
  </div>
  <slot v-else />
</template>

<style scoped>
/* 状态块居中自成一屏，但高度收紧，不用整页大插画撑开 */
.state {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: var(--h5-gap-md);
  min-height: 200px;
  padding: var(--h5-gap-xl) var(--h5-gap-lg);
}

.state-icon {
  /* 状态块不承担品牌强调，统一走中性色块 */
  margin-top: var(--h5-gap-xs);
}

/* 加载中只有转圈 + 一行字，间距收紧一档 */
.state--loading {
  gap: var(--h5-gap-sm);
}

.state-text {
  margin: 0;
  color: var(--h5-text-tertiary);
  font-size: 13px;
  line-height: 20px;
  text-align: center;
}

.state-retry {
  /* 小按钮默认 36px，重试是失败态里唯一的动作，补到 44px 触控高度 */
  min-width: 104px;
  height: 44px;
  padding: 0 var(--h5-gap-xl);
  font-size: 15px;
}
</style>
