<template>
  <view class="mention">
    <view v-if="loading" class="mention__tip">搜索用户中…</view>
    <view v-else-if="failed" class="mention__tip">搜索用户失败，再输入一个字重试</view>
    <view v-else-if="!users.length" class="mention__tip">没有匹配的用户</view>

    <scroll-view v-else class="mention__list" scroll-y>
      <view
        v-for="item in users"
        :key="item.userId"
        class="mention__row"
        hover-class="hui-press"
        @tap="$emit('pick', item)"
      >
        <user-avatar class="mention__avatar" :user-id="item.userId" :src="avatars[item.userId]" :name="nameOf(item)" :size="56" />
        <view class="mention__main">
          <text class="mention__name hui-ellipsis">{{ nameOf(item) }}</text>
          <text class="mention__account hui-ellipsis">@{{ item.account }}</text>
        </view>
      </view>
    </scroll-view>
  </view>
</template>

<script setup lang="ts">
import type { SocialUser } from '@/api/social';
import { mentionLabel } from '@/utils/mention';

/**
 * @ 候选列表：内联在输入框下方，不做浮层。
 * textarea 在小程序里是原生控件，覆盖在它上面的绝对定位层会被压住，
 * 而这一页的输入区本来就是随展开出现的弹层，占位在正文下方更稳。
 */
defineProps<{
  users: SocialUser[];
  loading: boolean;
  failed: boolean;
  /** userId → 已拼绝对地址的头像，来自候选查询结果本身，不再查 users/batch。 */
  avatars: Record<string, string>;
}>();

defineEmits<{ (event: 'pick', user: SocialUser): void }>();

function nameOf(user: SocialUser): string {
  return mentionLabel(user);
}
</script>

<style lang="scss" scoped>
.mention {
  margin-top: $hui-spacing-sm;
  background: $hui-bg-color;
  border: $hui-hairline;
  border-radius: $hui-radius-base;

  &__tip {
    padding: $hui-spacing-sm $hui-spacing-base;
    font-size: $hui-font-size-xs;
    color: $hui-text-color-secondary;
  }

  &__list {
    max-height: 396rpx;
  }

  &__row {
    display: flex;
    align-items: center;
    min-height: $hui-tap-height;
    padding: $hui-spacing-sm $hui-spacing-base;
  }

  &__main {
    flex: 1;
    min-width: 0;
    margin-left: $hui-spacing-sm;
  }

  &__name {
    display: block;
    font-size: $hui-font-size-sm;
    line-height: $hui-line-height-tight;
    color: $hui-text-color;
  }

  &__account {
    display: block;
    margin-top: 2rpx;
    font-size: $hui-font-size-xs;
    color: $hui-text-color-secondary;
  }
}
</style>
