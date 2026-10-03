<template>
  <view class="find">
    <view class="find__header">
      <view class="search">
        <view class="hui-icon is-sm search__icon hui-icon--search" />
        <input
          v-model="keywordInput"
          class="search__input"
          type="text"
          placeholder="搜索账号或昵称"
          placeholder-class="search__placeholder"
          confirm-type="search"
          @confirm="applySearch"
        />
        <view v-if="keywordInput" class="search__clear" hover-class="hui-press" @tap="clearSearch">
          <view class="hui-icon is-sm hui-icon--close" />
        </view>
        <view class="search__action" hover-class="hui-press" @tap="applySearch">搜索</view>
      </view>
    </view>

    <state-block
      :state="state"
      :error-text="errorText"
      empty-text="没有匹配的用户"
      empty-hint="换个账号或昵称关键词再试试"
      @retry="reload"
    >
      <view class="find__list">
        <view v-for="item in items" :key="item.userId" class="row">
          <user-avatar class="row__avatar" :user-id="item.userId" :size="72" @tap="openProfile(item.userId)" />
          <view class="row__main" hover-class="hui-press" @tap="openProfile(item.userId)">
            <view class="row__name-line">
              <text class="row__name hui-ellipsis">{{ users.nameOf(item.userId) }}</text>
              <text v-if="item.isFriend" class="row__tag hui-chip is-accent">好友</text>
              <text v-if="item.isFollowedBy" class="row__tag hui-chip">已关注你</text>
            </view>
            <text class="row__account hui-ellipsis">@{{ item.account }}</text>
          </view>

          <view class="row__ops">
            <view
              class="row__follow"
              :class="{
                'row__follow--on': item.isFollowing && !item.isFollowedBy,
                'row__follow--mutual': item.isFollowing && item.isFollowedBy,
                'row__follow--busy': busyId === item.userId,
              }"
              hover-class="hui-press-dark"
              @tap="toggleFollow(item)"
            >
              {{
                busyId === item.userId
                  ? '处理中…'
                  : item.isFollowing
                    ? item.isFollowedBy
                      ? '互相关注'
                      : '已关注'
                    : '+ 关注'
              }}
            </view>
            <view
              v-if="!item.isFriend"
              class="row__add"
              :class="{ 'row__add--muted': item.hasPendingRequestFromMe }"
              hover-class="hui-press"
              @tap="onAddTap(item)"
            >
              <view class="hui-icon is-sm row__add-icon hui-icon--user-add" />
              <text>{{ addText(item) }}</text>
            </view>
          </view>
        </view>

        <view v-if="loadingMore" class="find__hint">加载中…</view>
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

/** 行内好友入口按服务端内联的申请方向给文案，不用本次浏览的本地记录猜。 */
function addText(item: SocialUser): string {
  if (item.hasPendingRequestFromMe) {
    return '已申请';
  }

  return item.hasPendingRequestToMe ? '去处理' : '加好友';
}

function onAddTap(item: SocialUser): void {
  if (item.hasPendingRequestFromMe) {
    return;
  }

  if (item.hasPendingRequestToMe) {
    navigateTo('/pages/social/requests');
    return;
  }

  void addFriend(item);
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
    item.hasPendingRequestFromMe = true;
    item.hasPendingRequestToMe = false;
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
    border-bottom: $hui-hairline;
  }

  &__list {
    background: $hui-bg-color;
  }

  &__hint {
    padding: $hui-spacing-base 0;
    font-size: $hui-font-size-xs;
    text-align: center;
    color: $hui-text-color-secondary;
  }
}

.search {
  display: flex;
  align-items: center;
  height: $hui-tap-height;
  margin: 0 $hui-gap-page-x;
  padding: 0 $hui-spacing-base;
  background: $hui-bg-color-page;
  border-radius: $hui-radius-pill;

  &__icon {
    margin-right: $hui-spacing-sm;
  }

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
    display: flex;
    align-items: center;
    height: 100%;
    padding: 0 $hui-spacing-xs 0 $hui-spacing-sm;
    font-size: $hui-font-size-sm;
    color: $hui-color-primary-text;
    border-radius: $hui-radius-pill;
  }

  &__clear {
    color: $hui-text-color-placeholder;
  }
}

.row {
  display: flex;
  align-items: center;
  min-height: calc(#{$hui-tap-height} + #{$hui-spacing-base});
  padding: $hui-spacing-base $hui-gap-page-x;
  border-bottom: $hui-hairline;

  &__main {
    flex: 1;
    min-width: 0;
    margin-left: $hui-spacing-sm;
    padding: $hui-spacing-xs 0;
    border-radius: $hui-radius-sm;
  }

  &__name-line {
    display: flex;
    align-items: center;
  }

  &__name {
    max-width: 60%;
    font-size: $hui-font-size-md;
    font-weight: $hui-font-weight-semibold;
    line-height: $hui-line-height-tight;
    color: $hui-text-color;
  }

  &__tag {
    flex-shrink: 0;
    margin-left: $hui-spacing-xs;
  }

  &__account {
    display: block;
    margin-top: $hui-spacing-xs;
    font-size: $hui-font-size-xs;
    color: $hui-text-color-secondary;
  }

  &__ops {
    display: flex;
    align-items: center;
    flex-shrink: 0;
    margin-left: $hui-spacing-sm;
  }

  &__follow {
    display: flex;
    align-items: center;
    justify-content: center;
    height: $hui-tap-height;
    min-width: 160rpx;
    padding: 0 $hui-spacing-base;
    font-size: $hui-font-size-sm;
    font-weight: $hui-font-weight-medium;
    color: $hui-text-color-inverse;
    background: $hui-color-primary;
    border: 2rpx solid transparent;
    border-radius: $hui-radius-pill;

    &--on {
      font-weight: $hui-font-weight-regular;
      color: $hui-text-color-secondary;
      background: $hui-bg-color-subtle;
    }

    /* 相互关注：主色浅底 + 描边，介于实底与灰底之间的第三态 */
    &--mutual {
      font-weight: $hui-font-weight-regular;
      color: $hui-color-primary-text;
      background: $hui-color-primary-light;
      border-color: $hui-color-primary-border;
    }

    &--busy {
      color: $hui-text-color-inverse;
      background: $hui-color-primary-dark;
    }

    &--busy#{&}--on,
    &--busy#{&}--mutual {
      color: $hui-text-color-disabled;
      background: $hui-bg-color-subtle;
      border-color: transparent;
    }
  }

  &__add {
    display: flex;
    align-items: center;
    justify-content: center;
    height: $hui-tap-height;
    margin-left: $hui-spacing-xs;
    padding: 0 $hui-spacing-xs;
    font-size: $hui-font-size-sm;
    color: $hui-color-primary-text;
    border-radius: $hui-radius-pill;
  }

  /* 已发出的申请不可重复提交，退成中性灰，和「好友」标记同一口径 */
  &__add--muted {
    color: $hui-text-color-secondary;
    background: $hui-fill;
  }

  &__add-icon {
    margin-right: 4rpx;
  }
}
</style>
