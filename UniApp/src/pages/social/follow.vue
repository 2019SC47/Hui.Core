<template>
  <view class="follow">
    <state-block
      :state="state"
      :error-text="errorText"
      :empty-text="emptyText"
      empty-hint="去发现页找找可能认识的人"
      @retry="reload"
    >
      <view class="follow__list">
        <view v-for="item in items" :key="item.userId" class="row" hover-class="hui-press" @tap="openProfile(item.userId)">
          <user-avatar :user-id="item.userId" :size="72" />
          <view class="row__main">
            <text class="row__name hui-ellipsis">{{ users.nameOf(item.userId) }}</text>
            <text class="row__sub hui-ellipsis">@{{ item.account }} · {{ timeAgo(item.followedAt) }}</text>
          </view>
          <view class="hui-icon is-sm row__arrow hui-icon--chevron-right" />
        </view>
      </view>
      <view v-if="loadingMore" class="follow__hint">加载中…</view>
      <view v-else-if="finished && items.length" class="follow__hint">没有更多了</view>
    </state-block>
  </view>
</template>

<script setup lang="ts">
import { computed, ref, watch } from 'vue';
import { onLoad, onReachBottom } from '@dcloudio/uni-app';
import { listFollowers, listFollowings, type FollowUser } from '@/api/social';
import { useUsersStore } from '@/stores/users';
import { usePagedList } from '@/composables/use-paged-list';
import { navigateTo } from '@/utils/navigate';
import { timeAgo } from '@/utils/format';

const users = useUsersStore();

const userId = ref('');
const type = ref<'followings' | 'followers'>('followings');

const { items, state, errorText, loadingMore, finished, load, loadMore } = usePagedList(
  (pageIndex, pageSize) =>
    type.value === 'followings'
      ? listFollowings(userId.value, { pageIndex, pageSize })
      : listFollowers(userId.value, { pageIndex, pageSize })
);

const emptyText = computed(() => (type.value === 'followings' ? '还没有关注任何人' : '还没有粉丝'));

/** 服务端已内联昵称头像，直接并入缓存，列表不再发批量用户请求。 */
watch(
  items,
  (list) => {
    list.forEach((item: FollowUser) =>
      users.merge({ id: item.userId, account: item.account, nickname: item.nickname, avatar: item.avatar })
    );
  },
  { deep: true }
);

function reload(): void {
  void load(true).catch(() => undefined);
}

function openProfile(id: string): void {
  navigateTo(`/pages/space/user?userId=${id}`);
}

onLoad((options) => {
  const id = options?.userId;
  if (!id) {
    state.value = 'error';
    errorText.value = '缺少用户 ID';
    return;
  }

  userId.value = String(id);
  type.value = options?.type === 'followers' ? 'followers' : 'followings';
  uni.setNavigationBarTitle({ title: type.value === 'followings' ? '关注' : '粉丝' });
  reload();
});

onReachBottom(() => {
  void loadMore();
});
</script>

<style lang="scss" scoped>
.follow {
  min-height: 100vh;
  background: $hui-bg-color-page;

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

  &__arrow {
    flex-shrink: 0;
    margin-left: $hui-spacing-sm;
    opacity: 0.4;
  }
}
</style>
