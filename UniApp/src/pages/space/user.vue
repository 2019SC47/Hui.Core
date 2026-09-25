<template>
  <view class="profile">
    <view class="cover" />

    <view class="head">
      <view class="head__top">
        <user-avatar class="head__avatar" :user-id="userId" :size="120" />
        <view class="head__main">
          <text class="head__name hui-ellipsis">{{ users.nameOf(userId) }}</text>
          <view class="head__sub">
            <text v-if="account" class="head__account hui-ellipsis">@{{ account }}</text>
            <text v-if="followState?.isFollowedBy" class="head__tag hui-chip is-accent">已关注你</text>
          </view>
        </view>
        <view v-if="isSelf" class="head__edit" hover-class="hui-press" @tap="toEdit">编辑资料</view>
        <view
          v-else-if="followState"
          class="head__follow"
          :class="{ 'head__follow--on': followState.isFollowing, 'head__follow--busy': busy }"
          hover-class="hui-press-dark"
          @tap="toggleFollow"
        >
          {{ busy ? '处理中…' : followState.isFollowing ? '已关注' : '+ 关注' }}
        </view>
      </view>

      <view class="stats">
        <view class="stats__item" hover-class="hui-press" @tap="openFollowList('followings')">
          <text class="stats__value">{{ stats?.followingCount ?? 0 }}</text>
          <text class="stats__label">关注</text>
        </view>
        <view class="stats__item" hover-class="hui-press" @tap="openFollowList('followers')">
          <text class="stats__value">{{ stats?.followerCount ?? 0 }}</text>
          <text class="stats__label">粉丝</text>
        </view>
        <view class="stats__item">
          <text class="stats__value">{{ total }}</text>
          <text class="stats__label">动态</text>
        </view>
      </view>
    </view>

    <state-block
      :state="state"
      :error-text="errorText"
      :empty-text="emptyText"
      :empty-hint="emptyHint"
      @retry="reload"
    >
      <view class="profile__list">
        <space-post-card v-for="post in items" :key="post.id" :post="post" @open="openPost" />
        <view v-if="loadingMore" class="profile__hint">加载中…</view>
        <view v-else-if="finished && items.length" class="profile__hint">没有更多了</view>
      </view>
    </state-block>
  </view>
</template>

<script setup lang="ts">
import { computed, ref, watch } from 'vue';
import { onLoad, onPullDownRefresh, onReachBottom } from '@dcloudio/uni-app';
import {
  followUser,
  getFollowState,
  getFollowStats,
  unfollowUser,
  type FollowState,
  type FollowStats,
} from '@/api/social';
import { listPosts } from '@/api/space';
import { usePagedList } from '@/composables/use-paged-list';
import { useUsersStore } from '@/stores/users';
import { currentUserId, requireLogin } from '@/utils/auth-guard';
import { navigateTo } from '@/utils/navigate';
import { toastError } from '@/utils/ui';

const users = useUsersStore();

const userId = ref('');
const stats = ref<FollowStats | null>(null);
const followState = ref<FollowState | null>(null);
const busy = ref(false);
const total = ref(0);

const { items, state, errorText, loadingMore, finished, load, loadMore } = usePagedList(
  async (pageIndex, pageSize) => {
    const result = await listPosts({ pageIndex, pageSize, userId: userId.value });
    total.value = result.totalCount;

    return result;
  }
);

watch(items, (list) => users.ensure(list.map((post) => post.userId)), { immediate: true });

const isSelf = computed(() => Boolean(userId.value) && userId.value === currentUserId());
const account = computed(() => users.profiles[userId.value]?.account ?? '');

// 私密与好友可见动态只有本人或部分人能看到，列表为空更可能是无权查看而不是没有内容。
const emptyText = computed(() => (isSelf.value ? '还没有发布过动态' : '暂时没有可见的动态'));
const emptyHint = computed(() =>
  isSelf.value ? '到动态首页点右下角 + 发布第一条' : '对方可能只发布了仅自己或好友可见的动态'
);

async function reload(): Promise<void> {
  await load(true).catch(() => undefined);
}

function openPost(id: string): void {
  navigateTo(`/pages/space/detail?id=${id}`);
}

function openFollowList(type: 'followings' | 'followers'): void {
  navigateTo(`/pages/social/follow?userId=${userId.value}&type=${type}`);
}

function toEdit(): void {
  navigateTo('/pages/profile/edit');
}

async function loadStats(): Promise<void> {
  try {
    stats.value = await getFollowStats(userId.value);
  } catch {
    /* 计数只是头部信息，失败时保留 0，不阻塞动态列表 */
  }
}

/** 关注状态要登录才能查，未登录时不请求，登录守卫会在点击时接管。 */
async function loadFollowState(): Promise<void> {
  if (isSelf.value || !currentUserId()) {
    followState.value = null;
    return;
  }

  try {
    followState.value = await getFollowState(userId.value);
  } catch {
    /* 接口是 [Authorize]，Token 失效等场景下按未关注渲染，不做猜测 */
    followState.value = null;
  }
}

async function toggleFollow(): Promise<void> {
  if (busy.value || !followState.value || !requireLogin()) {
    return;
  }

  const target = followState.value;
  busy.value = true;
  try {
    // 两个方法都没有响应体也不返回状态，成功后按操作结果翻转本地标记。
    if (target.isFollowing) {
      await unfollowUser(userId.value);
    } else {
      await followUser(userId.value);
    }
    target.isFollowing = !target.isFollowing;
    void loadStats();
  } catch (error) {
    toastError(error, '操作失败');
  } finally {
    busy.value = false;
  }
}

onLoad((options) => {
  const id = options?.userId;
  if (!id) {
    state.value = 'error';
    errorText.value = '缺少用户 ID';
    return;
  }

  userId.value = String(id);
  users.ensure([userId.value]);
  void loadStats();
  void loadFollowState();
  void reload();
});

onPullDownRefresh(async () => {
  await reload();
  void loadStats();
  void loadFollowState();
  uni.stopPullDownRefresh();
});

onReachBottom(() => {
  void loadMore().catch(toastError);
});
</script>

<style lang="scss" scoped>
.profile {
  min-height: 100vh;
  padding-bottom: $hui-spacing-lg;
  background: $hui-bg-color-page;
}

/* 封面带：只作装饰与层级起点，不放内容，也不做整页大面积底色 */
.cover {
  height: 240rpx;
  background-color: $hui-color-primary;
}

.head {
  margin: -120rpx $hui-gap-page-x 0;
  padding: $hui-spacing-base;
  background: $hui-bg-color;
  border-radius: $hui-radius-lg;
  box-shadow: $hui-shadow-card;

  &__top {
    display: flex;
    align-items: center;
  }

  &__avatar {
    flex-shrink: 0;
    border: 4rpx solid $hui-bg-color;
  }

  &__main {
    flex: 1;
    min-width: 0;
    margin-left: $hui-spacing-sm;
  }

  &__name {
    display: block;
    font-size: $hui-font-size-xl;
    font-weight: $hui-font-weight-semibold;
    line-height: $hui-line-height-tight;
    color: $hui-text-color;
  }

  &__sub {
    display: flex;
    align-items: center;
    margin-top: $hui-spacing-xs;
  }

  &__account {
    font-size: $hui-font-size-xs;
    color: $hui-text-color-secondary;
  }

  &__tag {
    flex-shrink: 0;
    margin-left: $hui-spacing-xs;
  }

  &__edit {
    display: flex;
    align-items: center;
    justify-content: center;
    flex-shrink: 0;
    height: $hui-tap-height;
    margin-left: $hui-spacing-sm;
    padding: 0 $hui-spacing-base;
    font-size: $hui-font-size-sm;
    color: $hui-color-primary-text;
    background: $hui-color-primary-light;
    border-radius: $hui-radius-pill;
  }

  &__follow {
    display: flex;
    align-items: center;
    justify-content: center;
    height: $hui-tap-height;
    min-width: 176rpx;
    flex-shrink: 0;
    margin-left: $hui-spacing-sm;
    padding: 0 $hui-spacing-base;
    font-size: $hui-font-size-sm;
    font-weight: $hui-font-weight-medium;
    color: $hui-text-color-inverse;
    background: $hui-color-primary;
    border-radius: $hui-radius-pill;

    &--on {
      font-weight: $hui-font-weight-regular;
      color: $hui-text-color-secondary;
      background: $hui-bg-color-subtle;
    }

    &--busy {
      color: $hui-text-color-inverse;
      background: $hui-color-primary-dark;
    }

    &--on#{&}--busy {
      color: $hui-text-color-secondary;
      background: $hui-bg-color-pressed;
    }
  }
}

.stats {
  display: flex;
  margin-top: $hui-spacing-base;
  padding-top: $hui-spacing-sm;
  border-top: $hui-hairline;

  &__item {
    display: flex;
    flex: 1;
    align-items: center;
    flex-direction: column;
    justify-content: center;
    min-height: $hui-tap-height;
    border-radius: $hui-radius-sm;

    & + & {
      border-left: $hui-hairline;
    }
  }

  &__value {
    font-size: $hui-font-size-lg;
    font-weight: $hui-font-weight-semibold;
    line-height: $hui-line-height-tight;
    color: $hui-text-color;
  }

  &__label {
    margin-top: 4rpx;
    font-size: $hui-font-size-xs;
    color: $hui-text-color-secondary;
  }
}

.profile__list {
  display: flex;
  flex-direction: column;
  padding: $hui-spacing-base $hui-gap-page-x 0;
  gap: $hui-spacing-sm;
}

.profile__hint {
  padding: $hui-spacing-base 0;
  font-size: $hui-font-size-xs;
  text-align: center;
  color: $hui-text-color-secondary;
}
</style>
