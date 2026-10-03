<template>
  <view class="requests">
    <view class="entry" hover-class="hui-press" @tap="toNotifications">
      <view class="hui-icon is-sm hui-icon--bell" />
      <text class="entry__text">通知中心</text>
      <view class="hui-icon is-sm hui-icon--chevron-right" />
    </view>

    <state-block
      :state="state"
      :error-text="errorText"
      empty-text="还没有好友申请"
      empty-hint="在发现页找人发起申请"
      @retry="loadAll"
    >
      <view v-if="received.length" class="group">
        <view class="group__title">收到的申请</view>
        <view v-for="item in received" :key="item.id" class="row">
          <user-avatar class="row__avatar" :user-id="item.userId" :size="72" @tap="openProfile(item.userId)" />
          <view class="row__main" hover-class="hui-press" @tap="openProfile(item.userId)">
            <text class="row__name hui-ellipsis">{{ users.nameOf(item.userId) }}</text>
            <text class="row__sub hui-ellipsis">{{ item.account }} · {{ timeAgo(item.createdAt) }}</text>
            <text v-if="item.message" class="row__msg hui-clamp-2">{{ item.message }}</text>
          </view>
          <view class="row__ops">
            <template v-if="item.status === FRIEND_REQUEST_STATUS.pending">
              <view
                class="row__accept"
                :class="{ 'row__accept--busy': busyId === item.id }"
                hover-class="hui-press-dark"
                @tap="handle(item, 'accept')"
              >
                {{ busyId === item.id ? '处理中…' : '接受' }}
              </view>
              <view
                class="row__reject"
                :class="{ 'row__reject--busy': busyId === item.id }"
                hover-class="hui-press"
                @tap="handle(item, 'reject')"
              >
                拒绝
              </view>
            </template>
            <text
              v-else
              class="row__done hui-chip is-pill"
              :class="statusClass(item.status)"
            >
              {{ FRIEND_REQUEST_STATUS_TEXT[item.status] }}
            </text>
          </view>
        </view>
      </view>

      <view v-if="sent.length" class="group">
        <view class="group__title">我发出的申请</view>
        <view v-for="item in sent" :key="item.id" class="row">
          <user-avatar class="row__avatar" :user-id="item.userId" :size="72" @tap="openProfile(item.userId)" />
          <view class="row__main" hover-class="hui-press" @tap="openProfile(item.userId)">
            <text class="row__name hui-ellipsis">{{ users.nameOf(item.userId) }}</text>
            <text class="row__sub hui-ellipsis">{{ item.account }} · {{ timeAgo(item.createdAt) }}</text>
          </view>
          <view class="row__ops">
            <!-- 发出方向：待处理的可撤回，其余状态由对方处理，只展示结果 -->
            <view
              v-if="item.status === FRIEND_REQUEST_STATUS.pending"
              class="row__reject"
              :class="{ 'row__reject--busy': busyId === item.id }"
              hover-class="hui-press"
              @tap="handle(item, 'cancel')"
            >
              {{ busyId === item.id ? '处理中…' : '撤回' }}
            </view>
            <text
              v-else
              class="row__done hui-chip is-pill"
              :class="statusClass(item.status)"
            >
              {{ FRIEND_REQUEST_STATUS_TEXT[item.status] }}
            </text>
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
const busyId = ref('');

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

function toNotifications(): void {
  navigateTo('/pages/notification/index');
}

/** 申请状态只用语义色表达：待处理警示、已拒绝危险、已撤回中性、已接受走页面内的成功色。 */
function statusClass(status: number): string {
  if (status === FRIEND_REQUEST_STATUS.accepted) {
    return 'row__done--accepted';
  }

  if (status === FRIEND_REQUEST_STATUS.rejected) {
    return 'is-top';
  }

  return status === FRIEND_REQUEST_STATUS.pending ? 'is-warn' : 'is-outline';
}

async function handle(item: FriendRequest, action: 'accept' | 'reject' | 'cancel'): Promise<void> {
  if (busyId.value) {
    return;
  }

  if (action === 'reject' && !(await showConfirm('拒绝后对方需要重新发送申请。', '拒绝申请'))) {
    return;
  }

  if (action === 'cancel' && !(await showConfirm('撤回后对方需要重新发送申请。', '撤回申请'))) {
    return;
  }

  busyId.value = item.id;
  try {
    await handleFriendRequest(item.id, action);
    showToast(action === 'accept' ? '已成为好友' : action === 'cancel' ? '已撤回' : '已拒绝', 'success');
    await loadAll();
  } catch (error) {
    toastError(error, '操作失败');
  } finally {
    busyId.value = '';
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
  padding: $hui-spacing-sm 0 $hui-spacing-lg;
  background: $hui-bg-color-page;
}

.entry {
  display: flex;
  align-items: center;
  min-height: calc(#{$hui-tap-height} + #{$hui-spacing-base});
  margin: 0 $hui-gap-page-x $hui-spacing-sm;
  padding: 0 $hui-spacing-base;
  background: $hui-bg-color;
  border: $hui-hairline;
  border-radius: $hui-radius-lg;

  &__text {
    flex: 1;
    min-width: 0;
    margin: 0 $hui-spacing-sm;
    font-size: $hui-font-size-base;
    color: $hui-text-color;
  }
}

.group {
  margin: 0 $hui-gap-page-x $hui-spacing-sm;
  background: $hui-bg-color;
  border: $hui-hairline;
  border-radius: $hui-radius-lg;
  overflow: hidden;

  &__title {
    position: relative;
    display: flex;
    align-items: center;
    padding: $hui-spacing-base $hui-spacing-base $hui-spacing-sm;
    font-size: $hui-font-size-md;
    font-weight: $hui-font-weight-semibold;
    color: $hui-text-color;
    border-bottom: $hui-hairline;

    &::before {
      content: '';
      width: $hui-spacing-xs;
      height: $hui-font-size-md;
      margin-right: $hui-spacing-xs;
      background: $hui-color-primary;
      border-radius: $hui-radius-sm;
    }
  }
}

.row {
  display: flex;
  align-items: center;
  min-height: calc(#{$hui-tap-height} + #{$hui-spacing-base});
  padding: $hui-spacing-base;
  border-bottom: $hui-hairline;

  &:last-child {
    border-bottom: none;
  }

  &__main {
    flex: 1;
    min-width: 0;
    margin-left: $hui-spacing-sm;
    padding: $hui-spacing-xs 0;
    border-radius: $hui-radius-sm;
  }

  &__name {
    font-size: $hui-font-size-md;
    font-weight: $hui-font-weight-semibold;
    line-height: $hui-line-height-tight;
    color: $hui-text-color;
  }

  &__sub {
    display: block;
    margin-top: $hui-spacing-xs;
    font-size: $hui-font-size-xs;
    color: $hui-text-color-secondary;
  }

  &__msg {
    display: block;
    margin-top: $hui-spacing-xs;
    font-size: $hui-font-size-sm;
    line-height: $hui-line-height-base;
    color: $hui-text-color-secondary;
  }

  &__ops {
    display: flex;
    align-items: center;
    flex-shrink: 0;
    margin-left: $hui-spacing-sm;
  }

  &__accept {
    display: flex;
    align-items: center;
    justify-content: center;
    height: $hui-tap-height;
    min-width: 128rpx;
    padding: 0 $hui-spacing-base;
    font-size: $hui-font-size-sm;
    font-weight: $hui-font-weight-medium;
    color: $hui-text-color-inverse;
    background: $hui-color-primary;
    border-radius: $hui-radius-pill;

    &--busy {
      background: $hui-color-primary-dark;
    }
  }

  &__reject {
    display: flex;
    align-items: center;
    justify-content: center;
    height: $hui-tap-height;
    margin-left: $hui-spacing-sm;
    padding: 0 $hui-spacing-xs;
    font-size: $hui-font-size-sm;
    color: $hui-text-color-secondary;
    border-radius: $hui-radius-pill;

    &--busy {
      color: $hui-text-color-disabled;
      background: $hui-bg-color-subtle;
    }
  }

  &__done {
    &--accepted {
      color: $hui-color-success;
      background-color: $hui-color-success-light;
    }
  }
}
</style>
