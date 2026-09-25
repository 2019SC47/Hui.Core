<template>
  <view class="friends">
    <state-block
      :state="state"
      :error-text="errorText"
      empty-text="还没有好友"
      empty-hint="在发现页向认识的人发起好友申请"
      @retry="loadList"
    >
      <view class="friends__list">
        <view v-for="item in list" :key="item.userId" class="row">
          <user-avatar class="row__avatar" :user-id="item.userId" :size="72" @tap="openProfile(item.userId)" />
          <view class="row__main" hover-class="hui-press" @tap="openProfile(item.userId)">
            <text class="row__name hui-ellipsis">{{ displayName(item) }}</text>
            <text class="row__sub hui-ellipsis">
              @{{ item.account }}<text v-if="item.remark"> · 备注 {{ item.remark }}</text>
            </text>
          </view>
          <view class="row__op" hover-class="hui-press" @tap="editRemark(item)">备注</view>
          <view class="row__op row__op--danger" hover-class="hui-press" @tap="remove(item)">删除</view>
        </view>
      </view>

      <view class="friends__foot">
        <view class="friends__link" hover-class="hui-press" @tap="toFind">
          <view class="hui-icon is-sm friends__link-icon hui-icon--user-add" />
          <text>去添加好友</text>
        </view>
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
    padding: $hui-spacing-lg 0;
    text-align: center;
  }

  &__link {
    display: inline-flex;
    align-items: center;
    justify-content: center;
    height: $hui-tap-height;
    padding: 0 $hui-spacing-base;
    font-size: $hui-font-size-sm;
    font-weight: $hui-font-weight-medium;
    color: $hui-color-primary-text;
    background: $hui-color-primary-light;
    border-radius: $hui-radius-pill;
  }

  &__link-icon {
    margin-right: $hui-spacing-xs;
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

  &__op {
    display: flex;
    align-items: center;
    height: $hui-tap-height;
    flex-shrink: 0;
    padding: 0 $hui-spacing-xs 0 $hui-spacing-base;
    font-size: $hui-font-size-sm;
    color: $hui-text-color-secondary;
    border-radius: $hui-radius-pill;

    &--danger {
      color: $hui-color-danger;
    }
  }
}
</style>
