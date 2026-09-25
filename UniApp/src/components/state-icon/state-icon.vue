<template>
  <view class="state-icon" :class="{ 'state-icon--tight': !showCount }" hover-class="hui-press" @tap="emit('tap')">
    <view class="hui-icon" :class="[`hui-icon--${name}`, sizeClass, { 'is-on': active }]" />
    <text v-if="showCount" class="state-icon__count" :class="{ 'state-icon__count--on': active }">
      {{ countText }}
    </text>
  </view>
</template>

<script setup lang="ts">
import { computed } from 'vue';

const props = withDefaults(
  defineProps<{
    /** uni.scss 里 $hui-icons 的键名，如 like / collect / comment */
    name: string;
    active?: boolean;
    count?: number;
    size?: 'xs' | 'sm' | '' | 'md' | 'lg';
  }>(),
  { active: false, count: undefined, size: '' }
);

const emit = defineEmits<{ tap: [] }>();

const sizeClass = computed(() => (props.size ? `is-${props.size}` : ''));
const showCount = computed(() => props.count !== undefined);
const countText = computed(() => (props.count && props.count > 0 ? String(props.count) : '0'));
</script>

<style lang="scss" scoped>
.state-icon {
  display: inline-flex;
  align-items: center;
  min-width: $hui-tap-height;
  min-height: $hui-tap-height;
  padding: 0 $hui-spacing-xs;
  flex-direction: column;
  justify-content: center;

  &--tight {
    min-width: $hui-tap-height;
  }

  &__count {
    margin-top: 2rpx;
    font-size: $hui-font-size-xs;
    line-height: 1.2;
    color: $hui-text-color-secondary;

    &--on {
      color: $hui-color-primary-text;
      font-weight: $hui-font-weight-medium;
    }
  }
}
</style>
