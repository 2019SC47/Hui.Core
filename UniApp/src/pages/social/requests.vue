<template>
  <view class="requests">
    <state-block :state="state" :error-text="errorText" empty-text="还没有好友申请" @retry="loadAll">
      <view v-if="received.length" class="group">
        <text class="group__title">收到的申请</text>
        <view v-for="item in received" :key="item.id" class="row">
          <user-avatar class="row__avatar" :user-id="item.userId" :size="72" @tap="openProfile(item.userId)" />
          <view class="row__main">
            <text class="row__name">{{ users.nameOf(item.userId) }}</text>
            <text class="row__sub">{{ item.account }} · {{ timeAgo(item.createdAt) }}</text>
            <text v-if="item.message" class="row__msg">{{ item.message }}</text>
          </view>
          <view class="row__ops">
            <template v-if="item.status === FRIEND_REQUEST_STATUS.pending">
              <text class="row__accept" @tap="handle(item, 'accept')">接受</text>
              <text class="row__reject" @tap="handle(item, 'reject')">拒绝</text>
            </template>
            <text v-else class="row__done">{{ FRIEND_REQUEST_STATUS_TEXT[item.status] }}</text>
          </view>
        </view>
      </view>

      <view v-if="sent.length" class="group">
        <text class="group__title">我发出的申请</text>
        <view v-for="item in sent" :key="item.id" class="row">
          <user-avatar class="row__avatar" :user-id="item.userId" :size="72" @tap="openProfile(item.userId)" />
          <view class="row__main">
            <text class="row__name">{{ users.nameOf(item.userId) }}</text>
            <text class="row__sub">{{ item.account }} · {{ timeAgo(item.createdAt) }}</text>
          </view>
          <view class="row__ops">
            <text class="row__done">{{ FRIEND_REQUEST_STATUS_TEXT[item.status] }}</text>
          </view>
        </view>
      </view>
    </state-block>
  </view>
</template>

<script setup lang="ts">
import { ref } from 'vue';
import { onPullDownRefresh, onShow } from '@dcloudio/uni-app';
import {
  FRIEND_REQUEST_STATUS,
  FRIEND_REQUEST_STATUS_TEXT,
  handleFriendRequest,
  listReceivedRequests,
  listSentRequests,
  type FriendRequest,
} from '@/api/social';
import { useUsersStore } from '@/stores/users';
import { currentUserId, requireLogin } from '@/utils/auth-guard';
import { navigateTo } from '@/utils/navigate';
import { timeAgo } from '@/utils/format';
import { showConfirm, showToast, toastError } from '@/utils/ui';

const users = useUsersStore();

const received = ref<FriendRequest[]>([]);
const sent = ref<FriendRequest[]>([]);
const state = ref<'loading' | 'ready' | 'empty' | 'error'>('loading');
const errorText = ref('加载失败');

function seedUsers(items: FriendRequest[]): void {
  items.forEach((item) =>
    users.merge({ id: item.userId, account: item.account, nickname: item.nickname, avatar: item.avatar })
  );
}

async function loadAll(): Promise<void> {
  state.value = 'loading';
  try {
    // 两个列表互不依赖，一次并发取回，避免串行之后再刷一次。
    const [incoming, outgoing] = await Promise.all([listReceivedRequests(), listSentRequests()]);
    received.value = incoming;
    sent.value = outgoing;
    seedUsers(incoming);
    seedUsers(outgoing);
    state.value = incoming.length || outgoing.length ? 'ready' : 'empty';
  } catch (error) {
    errorText.value = error instanceof Error && error.message ? error.message : '加载失败';
    state.value = 'error';
  }
}

function openProfile(id: string): void {
  navigateTo(`/pages/space/user?userId=${id}`);
}

async function handle(item: FriendRequest, action: 'accept' | 'reject'): Promise<void> {
  if (action === 'reject' && !(await showConfirm('拒绝后对方需要重新发送申请。', '拒绝申请'))) {
    return;
  }

  try {
    await handleFriendRequest(item.id, action);
    showToast(action === 'accept' ? '已成为好友' : '已拒绝', 'success');
    await loadAll();
  } catch (error) {
    toastError(error, '操作失败');
  }
}

let loaded = false;

onShow(() => {
  if (!loaded) {
    loaded = true;
    if (!requireLogin()) {
      return;
    }
  }

  if (currentUserId()) {
    void loadAll();
  }
});

onPullDownRefresh(async () => {
  await loadAll();
  uni.stopPullDownRefresh();
});
</script>

<style lang="scss" scoped>
.requests {
  min-height: 100vh;
  padding: $hui-spacing-sm 0 0;
  background: $hui-bg-color-page;
}

.group {
  margin-bottom: $hui-spacing-sm;
  background: $hui-bg-color;

  &__title {
    display: block;
    padding: $hui-spacing-sm $hui-spacing-base 0;
    font-size: $hui-font-size-sm;
    color: $hui-text-color-secondary;
  }
}

.row {
  display: flex;
  align-items: center;
  min-height: 112rpx;
  padding: $hui-spacing-sm $hui-spacing-base;
  border-bottom: 2rpx solid $hui-border-color;

  &__main {
    flex: 1;
    min-width: 0;
    margin-left: $hui-spacing-sm;
  }

  &__name {
    display: block;
    font-size: $hui-font-size-base;
    color: $hui-text-color;
  }

  &__sub {
    display: block;
    margin-top: 4rpx;
    font-size: 22rpx;
    color: $hui-text-color-placeholder;
  }

  &__msg {
    display: block;
    margin-top: 6rpx;
    font-size: 22rpx;
    line-height: 1.5;
    color: $hui-text-color-secondary;
  }

  &__ops {
    display: flex;
    align-items: center;
    flex-shrink: 0;
    margin-left: $hui-spacing-sm;
  }

  &__accept {
    padding: 12rpx 24rpx;
    font-size: $hui-font-size-sm;
    color: $hui-text-color-inverse;
    background: $hui-color-primary;
    border-radius: $hui-radius-sm;
  }

  &__reject {
    margin-left: $hui-spacing-sm;
    padding: 12rpx 0;
    font-size: $hui-font-size-sm;
    color: $hui-text-color-secondary;
  }

  &__done {
    font-size: $hui-font-size-sm;
    color: $hui-text-color-placeholder;
  }
}
</style>
