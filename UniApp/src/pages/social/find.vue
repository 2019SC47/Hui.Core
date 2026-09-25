<template>
  <view class="find">
    <view class="find__header">
      <view class="search">
        <input
          v-model="keywordInput"
          class="search__input"
          type="text"
          placeholder="搜索账号或昵称"
          placeholder-class="search__placeholder"
          confirm-type="search"
          @confirm="applySearch"
        />
        <text v-if="keywordInput" class="search__clear" @tap="clearSearch">×</text>
        <text class="search__action" @tap="applySearch">搜索</text>
      </view>
    </view>

    <state-block
      :state="state"
      :error-text="errorText"
      empty-text="没有匹配的用户"
      @retry="reload"
    >
      <view class="find__list">
        <view v-for="item in items" :key="item.userId" class="row">
          <user-avatar class="row__avatar" :user-id="item.userId" :size="72" @tap="openProfile(item.userId)" />
          <view class="row__main" @tap="openProfile(item.userId)">
            <view class="row__name-line">
              <text class="row__name">{{ users.nameOf(item.userId) }}</text>
              <text v-if="item.isFriend" class="row__tag">好友</text>
              <text v-if="item.isFollowedBy" class="row__tag row__tag--plain">已关注你</text>
            </view>
            <text class="row__account">{{ item.account }}</text>
          </view>

          <view class="row__ops">
            <text
              class="row__follow"
              :class="{ 'row__follow--on': item.isFollowing }"
              @tap="toggleFollow(item)"
            >
              {{ item.isFollowing ? '已关注' : '关注' }}
            </text>
            <text v-if="!item.isFriend" class="row__add" @tap="addFriend(item)">加好友</text>
          </view>
        </view>

        <view v-if="loadingMore" class="find__hint">加载中...</view>
        <view v-else-if="finished && items.length" class="find__hint">没有更多了</view>
      </view>
    </state-block>
  </view>
</template>

<script setup lang="ts">
import { ref, watch } from 'vue';
import { onPullDownRefresh, onReachBottom, onShow } from '@dcloudio/uni-app';
import { followUser, searchUsers, sendFriendRequest, unfollowUser, type SocialUser } from '@/api/social';
import { usePagedList } from '@/composables/use-paged-list';
import { useUsersStore } from '@/stores/users';
import { currentUserId, requireLogin } from '@/utils/auth-guard';
import { navigateTo } from '@/utils/navigate';
import { promptText, showToast, toastError } from '@/utils/ui';

const users = useUsersStore();

const keywordInput = ref('');
const keyword = ref('');
const busyId = ref('');

const { items, state, errorText, loadingMore, finished, load, loadMore } = usePagedList((pageIndex, pageSize) =>
  searchUsers({ pageIndex, pageSize, keyword: keyword.value || undefined })
);

/** 搜索接口已内联昵称头像与关系标记，直接并入缓存，不再发批量用户请求。 */
watch(items, (list) =>
  list.forEach((item) =>
    users.merge({ id: item.userId, account: item.account, nickname: item.nickname, avatar: item.avatar })
  ),
  { immediate: true }
);

async function reload(): Promise<void> {
  await load(true).catch(() => undefined);
}

function applySearch(): void {
  keyword.value = keywordInput.value.trim();
  void reload();
}

function clearSearch(): void {
  keywordInput.value = '';
  applySearch();
}

function openProfile(id: string): void {
  navigateTo(`/pages/space/user?userId=${id}`);
}

async function toggleFollow(item: SocialUser): Promise<void> {
  if (!requireLogin() || busyId.value) {
    return;
  }

  if (item.userId === currentUserId()) {
    showToast('不能关注自己');
    return;
  }

  busyId.value = item.userId;
  try {
    // 服务端关注与取关都不返回状态，成功后按操作结果翻转本地标记。
    if (item.isFollowing) {
      await unfollowUser(item.userId);
    } else {
      await followUser(item.userId);
    }
    item.isFollowing = !item.isFollowing;
  } catch (error) {
    toastError(error, '操作失败');
  } finally {
    busyId.value = '';
  }
}

async function addFriend(item: SocialUser): Promise<void> {
  if (!requireLogin()) {
    return;
  }

  const message = await promptText(`发送给 ${users.nameOf(item.userId)} 的好友申请`, '介绍一下自己（可留空）');
  if (message === null) {
    return;
  }

  try {
    await sendFriendRequest(item.userId, message.trim() || undefined);
    showToast('申请已发送', 'success');
  } catch (error) {
    toastError(error, '发送失败');
  }
}

let loginChecked = false;

onShow(() => {
  if (!loginChecked) {
    loginChecked = true;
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
  void loadMore().catch(toastError);
});
</script>

<style lang="scss" scoped>
.find {
  min-height: 100vh;
  background: $hui-bg-color-page;

  &__header {
    position: sticky;
    top: 0;
    z-index: 10;
    padding: $hui-spacing-sm 0;
    background: $hui-bg-color;
    border-bottom: 2rpx solid $hui-border-color;
  }

  &__list {
    background: $hui-bg-color;
  }

  &__hint {
    padding: $hui-spacing-base 0;
    font-size: $hui-font-size-sm;
    text-align: center;
    color: $hui-text-color-placeholder;
  }
}

.search {
  display: flex;
  align-items: center;
  height: 72rpx;
  margin: 0 $hui-spacing-base;
  padding: 0 $hui-spacing-sm;
  background: $hui-bg-color-page;
  border-radius: $hui-radius-sm;

  &__input {
    flex: 1;
    height: 100%;
    font-size: $hui-font-size-base;
    color: $hui-text-color;
  }

  &__placeholder {
    color: $hui-text-color-placeholder;
  }

  &__action,
  &__clear {
    padding-left: $hui-spacing-sm;
    font-size: $hui-font-size-sm;
    color: $hui-color-primary;
  }
}

.row {
  display: flex;
  align-items: center;
  padding: $hui-spacing-sm $hui-spacing-base;
  border-bottom: 2rpx solid $hui-border-color;

  &__main {
    flex: 1;
    min-width: 0;
    margin-left: $hui-spacing-sm;
  }

  &__name-line {
    display: flex;
    align-items: center;
  }

  &__name {
    max-width: 300rpx;
    overflow: hidden;
    white-space: nowrap;
    text-overflow: ellipsis;
    font-size: $hui-font-size-base;
    color: $hui-text-color;
  }

  &__tag {
    margin-left: 12rpx;
    padding: 2rpx 10rpx;
    font-size: 20rpx;
    color: $hui-color-primary;
    background: $hui-color-primary-light;
    border-radius: $hui-radius-sm;

    &--plain {
      color: $hui-text-color-secondary;
      background: transparent;
      border: 2rpx solid $hui-border-color;
    }
  }

  &__account {
    display: block;
    margin-top: 6rpx;
    font-size: 22rpx;
    color: $hui-text-color-placeholder;
  }

  &__ops {
    display: flex;
    align-items: center;
    flex-shrink: 0;
    margin-left: $hui-spacing-sm;
  }

  &__follow {
    padding: 12rpx 24rpx;
    font-size: $hui-font-size-sm;
    color: $hui-text-color-inverse;
    background: $hui-color-primary;
    border-radius: $hui-radius-sm;

    &--on {
      color: $hui-text-color-secondary;
      background: $hui-bg-color-page;
    }
  }

  &__add {
    margin-left: $hui-spacing-sm;
    padding: 12rpx 0;
    font-size: $hui-font-size-sm;
    color: $hui-text-color-secondary;
  }
}
</style>
