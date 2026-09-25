<template>
  <view class="friends">
    <state-block :state="state" :error-text="errorText" empty-text="还没有好友" @retry="loadList">
      <view class="friends__list">
        <view v-for="item in list" :key="item.userId" class="row">
          <user-avatar class="row__avatar" :user-id="item.userId" :size="72" @tap="openProfile(item.userId)" />
          <view class="row__main" @tap="openProfile(item.userId)">
            <text class="row__name">{{ displayName(item) }}</text>
            <text class="row__sub">
              {{ item.account }}<text v-if="item.remark"> · 备注 {{ item.remark }}</text>
            </text>
          </view>
          <text class="row__op" @tap="editRemark(item)">备注</text>
          <text class="row__op row__op--danger" @tap="remove(item)">删除</text>
        </view>
      </view>

      <view class="friends__foot">
        <text class="friends__link" @tap="toFind">去添加好友</text>
      </view>
    </state-block>
  </view>
</template>

<script setup lang="ts">
import { ref } from 'vue';
import { onPullDownRefresh, onShow } from '@dcloudio/uni-app';
import { deleteFriend, listFriends, updateFriend, type Friend } from '@/api/social';
import { useUsersStore } from '@/stores/users';
import { currentUserId, requireLogin } from '@/utils/auth-guard';
import { navigateTo } from '@/utils/navigate';
import { promptText, showConfirm, showToast, toastError } from '@/utils/ui';

const users = useUsersStore();

const list = ref<Friend[]>([]);
const state = ref<'loading' | 'ready' | 'empty' | 'error'>('loading');
const errorText = ref('加载失败');

function displayName(friend: Friend): string {
  return friend.remark || users.nameOf(friend.userId);
}

/** 服务端已内联昵称头像，并入缓存后头像组件可直接复用。 */
function seedUsers(friends: Friend[]): void {
  friends.forEach((friend) =>
    users.merge({
      id: friend.userId,
      account: friend.account,
      nickname: friend.nickname,
      avatar: friend.avatar,
    })
  );
}

async function loadList(): Promise<void> {
  state.value = 'loading';
  try {
    const result = await listFriends();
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

function toFind(): void {
  navigateTo('/pages/social/find');
}

async function editRemark(friend: Friend): Promise<void> {
  const remark = await promptText(`设置 ${users.nameOf(friend.userId)} 的备注`, '留空即清除备注');
  if (remark === null) {
    return;
  }

  try {
    // 好友备注是整体覆盖，界面上没有的分组必须原值回填，否则会被清空。
    await updateFriend(friend.userId, { remark: remark.trim() || undefined, groupId: friend.groupId });
    showToast('已保存', 'success');
    await loadList();
  } catch (error) {
    toastError(error, '保存失败');
  }
}

async function remove(friend: Friend): Promise<void> {
  if (!(await showConfirm(`删除 ${displayName(friend)} 会同时解除双向好友关系，不影响关注。`, '删除好友'))) {
    return;
  }

  try {
    await deleteFriend(friend.userId);
    showToast('已删除', 'success');
    await loadList();
  } catch (error) {
    toastError(error, '删除失败');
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
    void loadList();
  }
});

onPullDownRefresh(async () => {
  await loadList();
  uni.stopPullDownRefresh();
});
</script>

<style lang="scss" scoped>
.friends {
  min-height: 100vh;
  background: $hui-bg-color-page;

  &__list {
    background: $hui-bg-color;
  }

  &__foot {
    padding: $hui-spacing-base 0;
    text-align: center;
  }

  &__link {
    padding: 12rpx $hui-spacing-base;
    font-size: $hui-font-size-sm;
    color: $hui-color-primary;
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

  &__op {
    flex-shrink: 0;
    padding: 12rpx 0 12rpx $hui-spacing-base;
    font-size: $hui-font-size-sm;
    color: $hui-text-color-secondary;

    &--danger {
      color: $hui-color-danger;
    }
  }
}
</style>
