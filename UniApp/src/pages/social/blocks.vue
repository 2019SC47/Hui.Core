<template>
  <view class="blocks">
    <view class="blocks__note">
      <view class="hui-icon is-xs blocks__note-icon hui-icon--lock" />
      <text class="blocks__note-text">
        拉黑后，对方无法再关注你或向你发起好友申请，已有的双向关注与待处理申请会解除；好友关系和对方已发布的内容不受影响，需要断开的联系请再单独删除好友。
      </text>
    </view>

    <state-block
      :state="state"
      :error-text="errorText"
      empty-text="黑名单是空的"
      empty-hint="在好友列表或个人主页的「更多」里，可以把对方加入黑名单"
      @retry="reload"
    >
      <text class="blocks__count">共 {{ totalCount }} 人</text>
      <view class="blocks__list">
        <view v-for="item in items" :key="item.userId" class="row">
          <user-avatar class="row__avatar" :user-id="item.userId" :size="72" @tap="openProfile(item.userId)" />
          <view class="row__main" hover-class="hui-press" @tap="openProfile(item.userId)">
            <text class="row__name hui-ellipsis">{{ displayName(item) }}</text>
            <text class="row__sub hui-ellipsis">
              @{{ item.account }} · 拉黑于 {{ timeAgo(item.createdAt) }}
            </text>
          </view>
          <view
            class="row__action"
            :class="{ 'row__action--busy': busyId === item.userId }"
            hover-class="hui-press"
            @tap="unblock(item)"
          >
            {{ busyId === item.userId ? '处理中…' : '取消拉黑' }}
          </view>
        </view>

        <view v-if="loadingMore" class="blocks__hint">加载中…</view>
        <view v-else-if="finished && items.length" class="blocks__hint">没有更多了</view>
      </view>
    </state-block>
  </view>
</template>

<script setup lang="ts">
import { ref } from 'vue';
import { onPullDownRefresh, onReachBottom, onShow } from '@dcloudio/uni-app';
import { listBlockedUsersPage, unblockUser, type BlockedUser } from '@/api/social';
import { usePagedList } from '@/composables/use-paged-list';
import { useUsersStore } from '@/stores/users';
import { currentUserId, requireLogin } from '@/utils/auth-guard';
import { navigateTo } from '@/utils/navigate';
import { timeAgo } from '@/utils/format';
import { showConfirm, showToast, toastError } from '@/utils/ui';

const users = useUsersStore();

const busyId = ref('');

const { items, state, errorText, loadingMore, finished, totalCount, load, loadMore } = usePagedList(
  async (pageIndex, pageSize) => {
    const result = await listBlockedUsersPage({ pageIndex, pageSize });

    seedUsers(result.items);
    return result;
  }
);

function displayName(item: BlockedUser): string {
  return users.nameOf(item.userId);
}

/** 黑名单接口自带昵称头像，并入缓存后头像组件可直接复用。 */
function seedUsers(items: BlockedUser[]): void {
  items.forEach((item) =>
    users.merge({ id: item.userId, account: item.account, nickname: item.nickname, avatar: item.avatar })
  );
}

async function reload(): Promise<void> {
  try {
    await load(true);
  } catch {
    /* 请求层已提示 */
  }
}

function openProfile(id: string): void {
  navigateTo(`/pages/space/user?userId=${id}`);
}

async function unblock(item: BlockedUser): Promise<void> {
  if (busyId.value) {
    return;
  }

  if (!(await showConfirm(`取消拉黑 ${displayName(item)} 后，对方可以重新关注你或发起好友申请。`, '取消拉黑'))) {
    return;
  }

  busyId.value = item.userId;
  try {
    await unblockUser(item.userId);
    showToast('已取消拉黑', 'success');
    await reload();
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
    void reload();
  }
});

onPullDownRefresh(async () => {
  await reload();
  uni.stopPullDownRefresh();
});

onReachBottom(() => {
  void loadMore();
});
</script>

<style lang="scss" scoped>
.blocks {
  min-height: 100vh;
  padding-bottom: $hui-spacing-lg;
  background: $hui-bg-color-page;

  &__note {
    display: flex;
    align-items: flex-start;
    padding: $hui-spacing-sm $hui-gap-page-x;
    background: $hui-color-primary-light;
  }

  &__note-icon {
    flex-shrink: 0;
    margin-top: 4rpx;
    margin-right: $hui-spacing-xs;
  }

  &__note-text {
    flex: 1;
    min-width: 0;
    font-size: $hui-font-size-xs;
    line-height: $hui-line-height-base;
    color: $hui-color-primary-text;
  }

  &__count {
    display: block;
    padding: $hui-spacing-sm $hui-gap-page-x;
    font-size: $hui-font-size-xs;
    color: $hui-text-color-secondary;
  }

  &__list {
    background: $hui-bg-color;
  }

  &__hint {
    padding: $hui-spacing-base $hui-gap-page-x;
    font-size: $hui-font-size-xs;
    text-align: center;
    color: $hui-text-color-secondary;
  }
}

.row {
  display: flex;
  align-items: center;
  min-height: calc(#{$hui-tap-height} + #{$hui-spacing-base});
  padding: $hui-spacing-base $hui-gap-page-x;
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

  &__action {
    display: flex;
    align-items: center;
    justify-content: center;
    height: $hui-tap-height;
    flex-shrink: 0;
    margin-left: $hui-spacing-sm;
    padding: 0 $hui-spacing-base;
    font-size: $hui-font-size-sm;
    color: $hui-color-primary-text;
    background: $hui-color-primary-light;
    border-radius: $hui-radius-pill;

    &--busy {
      color: $hui-text-color-disabled;
      background: $hui-bg-color-subtle;
    }
  }
}
</style>
