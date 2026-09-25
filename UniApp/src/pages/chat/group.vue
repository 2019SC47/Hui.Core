<template>
  <view class="group">
    <view class="group__name">
      <input v-model="name" maxlength="40" placeholder="群聊名称" />
    </view>
    <view class="group__title">选择好友</view>
    <checkbox-group @change="changeMembers">
      <label v-for="friend in friends" :key="friend.userId" class="member">
        <checkbox :value="friend.userId" color="#1677FF" />
        <user-avatar :user-id="friend.userId" :size="64" />
        <view class="member__main">
          <text class="member__name">{{ friendName(friend) }}</text>
          <text class="member__sub">@{{ friend.account }}</text>
        </view>
      </label>
    </checkbox-group>

    <view class="group__footer">
      <button class="group__submit" :disabled="submitting" @tap="submit">创建群聊</button>
    </view>
  </view>
</template>

<script setup lang="ts">
import { ref } from 'vue';
import { onLoad } from '@dcloudio/uni-app';
import { createGroup } from '@/api/chat';
import { listFriends, type Friend } from '@/api/social';
import { requireLogin } from '@/utils/auth-guard';
import { navigateTo } from '@/utils/navigate';
import { showToast, toastError } from '@/utils/ui';

const name = ref('');
const friends = ref<Friend[]>([]);
const memberIds = ref<string[]>([]);
const submitting = ref(false);

function friendName(friend: Friend): string {
  return friend.remark || friend.nickname || friend.name || friend.account;
}

function changeMembers(event: { detail: { value: string[] } }): void {
  memberIds.value = event.detail.value;
}

async function submit(): Promise<void> {
  const groupName = name.value.trim();
  if (!groupName) {
    showToast('请输入群聊名称');
    return;
  }
  if (!memberIds.value.length) {
    showToast('至少选择一个好友');
    return;
  }

  submitting.value = true;
  try {
    const sessionId = await createGroup(groupName, memberIds.value);
    navigateTo(`/pages/chat/detail?sessionId=${sessionId}`);
  } catch (error) {
    toastError(error, '创建失败');
  } finally {
    submitting.value = false;
  }
}

onLoad(async () => {
  if (!requireLogin()) return;
  try {
    friends.value = await listFriends();
  } catch (error) {
    toastError(error, '好友加载失败');
  }
});
</script>

<style lang="scss" scoped>
.group { min-height: 100vh; padding-bottom: 140rpx; background: $hui-bg-color-page; }
.group__name { padding: $hui-spacing-base; background: $hui-bg-color; border-bottom: 2rpx solid $hui-border-color; }
.group__name input { height: 72rpx; padding: 0 16rpx; border-radius: $hui-radius-sm; background: $hui-bg-color-page; font-size: $hui-font-size-base; }
.group__title { padding: 24rpx $hui-spacing-base 12rpx; font-size: $hui-font-size-sm; color: $hui-text-color-secondary; }
.member { display: flex; align-items: center; min-height: 104rpx; padding: 12rpx $hui-spacing-base; background: $hui-bg-color; border-bottom: 2rpx solid $hui-border-color; }
.member checkbox { margin-right: 16rpx; transform: scale(.8); }
.member__main { flex: 1; min-width: 0; margin-left: 16rpx; }
.member__name { display: block; font-size: $hui-font-size-base; color: $hui-text-color; }
.member__sub { display: block; margin-top: 4rpx; font-size: 22rpx; color: $hui-text-color-placeholder; }
.group__footer { position: fixed; left: 0; right: 0; bottom: 0; padding: 12rpx $hui-spacing-base calc(12rpx + env(safe-area-inset-bottom)); background: $hui-bg-color; border-top: 2rpx solid $hui-border-color; }
.group__submit { height: 76rpx; margin: 0; border-radius: $hui-radius-sm; background: $hui-color-primary; color: #fff; font-size: $hui-font-size-base; line-height: 76rpx; }
</style>
