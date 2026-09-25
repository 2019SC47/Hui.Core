<template>
  <view class="follow">
    <state-block :state="state" :error-text="errorText" :empty-text="emptyText" @retry="loadList">
      <view class="follow__list">
        <view v-for="item in list" :key="item.userId" class="row" @tap="openProfile(item.userId)">
          <user-avatar :user-id="item.userId" :size="72" />
          <view class="row__main">
            <text class="row__name">{{ users.nameOf(item.userId) }}</text>
            <text class="row__sub">{{ item.account }} · {{ timeAgo(item.followedAt) }}</text>
          </view>
        </view>
      </view>
    </state-block>
  </view>
</template>

<script setup lang="ts">
import { computed, ref } from 'vue';
import { onLoad } from '@dcloudio/uni-app';
import { listFollowers, listFollowings, type FollowUser } from '@/api/social';
import { useUsersStore } from '@/stores/users';
import { navigateTo } from '@/utils/navigate';
import { timeAgo } from '@/utils/format';

const users = useUsersStore();

const userId = ref('');
const type = ref<'followings' | 'followers'>('followings');
const list = ref<FollowUser[]>([]);
const state = ref<'loading' | 'ready' | 'empty' | 'error'>('loading');
const errorText = ref('加载失败');

const emptyText = computed(() => (type.value === 'followings' ? '还没有关注任何人' : '还没有粉丝'));

/** 服务端已内联昵称头像，直接并入缓存，列表不再发批量用户请求。 */
function seedUsers(items: FollowUser[]): void {
  items.forEach((item) =>
    users.merge({ id: item.userId, account: item.account, nickname: item.nickname, avatar: item.avatar })
  );
}

async function loadList(): Promise<void> {
  state.value = 'loading';
  try {
    const result = type.value === 'followings' ? await listFollowings(userId.value) : await listFollowers(userId.value);
    list.value = result;
    seedUsers(result);
    state.value = result.length ? 'ready' : 'empty';
  } catch (error) {
    errorText.value = error instanceof Error && error.message ? error.message : '加载失败';
    state.value = 'error';
  }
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
  void loadList();
});
</script>

<style lang="scss" scoped>
.follow {
  min-height: 100vh;
  background: $hui-bg-color-page;

  &__list {
    background: $hui-bg-color;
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
    overflow: hidden;
    white-space: nowrap;
    text-overflow: ellipsis;
    font-size: $hui-font-size-base;
    color: $hui-text-color;
  }

  &__sub {
    display: block;
    margin-top: 6rpx;
    font-size: 22rpx;
    color: $hui-text-color-placeholder;
  }
}
</style>
