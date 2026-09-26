<template>
  <view class="filter-bar">
    <view
      v-for="option in FORUM_TOPIC_SORTS"
      :key="option.value"
      class="filter-bar__tab"
      :class="{ 'is-on': sort === option.value }"
      hover-class="hui-press"
      @tap="pickSort(option.value)"
    >
      <text class="filter-bar__text">{{ option.label }}</text>
      <view class="filter-bar__mark" />
    </view>

    <view class="filter-bar__gap" />
    <view
      class="filter-bar__switch"
      :class="{ 'is-on': essenceOnly }"
      hover-class="hui-press"
      @tap="toggleEssence"
    >
      <view class="hui-icon is-xs filter-bar__icon hui-icon--collect" :class="{ 'is-inverse': essenceOnly }" />
      <text class="filter-bar__text">只看精华</text>
    </view>
  </view>
</template>

<script setup lang="ts">
import { FORUM_TOPIC_SORTS, type ForumTopicSort } from '@/api/forum';

const props = defineProps<{ sort: ForumTopicSort; essenceOnly: boolean }>();

const emit = defineEmits<{
  change: [value: { sort: ForumTopicSort; essenceOnly: boolean }];
}>();

/** 排序和精华属于同一组筛选状态，合并成一次 change，页面只需重载一次。 */
function pickSort(value: ForumTopicSort): void {
  emit('change', { sort: value, essenceOnly: props.essenceOnly });
}

function toggleEssence(): void {
  emit('change', { sort: props.sort, essenceOnly: !props.essenceOnly });
}
</script>

<style lang="scss" scoped>
.filter-bar {
  display: flex;
  align-items: stretch;
  height: $hui-tap-height;
  background: $hui-bg-color;

  &__tab {
    display: flex;
    flex-direction: column;
    align-items: center;
    justify-content: center;
    min-width: 148rpx;
    color: $hui-text-color-secondary;

    &.is-on {
      color: $hui-color-primary-text;

      .filter-bar__mark {
        background: $hui-color-primary;
      }
    }
  }

  &__text {
    font-size: $hui-font-size-sm;
    line-height: $hui-line-height-tight;
  }

  /* 选中态用底部短横线，和上一行的版块胶囊条区分层级 */
  &__mark {
    width: 40rpx;
    height: 6rpx;
    margin-top: 6rpx;
    border-radius: $hui-radius-pill;
  }

  &__gap {
    flex: 1;
  }

  &__switch {
    display: flex;
    align-items: center;
    justify-content: center;
    height: $hui-badge-height;
    padding: 0 $hui-spacing-sm;
    color: $hui-text-color-secondary;
    background: $hui-bg-color-subtle;
    border-radius: $hui-radius-pill;

    &.is-on {
      color: $hui-text-color-inverse;
      background: $hui-color-primary;
    }
  }

  &__icon {
    margin-right: $hui-spacing-xs;
  }
}
</style>
