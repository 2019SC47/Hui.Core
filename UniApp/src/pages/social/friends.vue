<template>
  <view class="friends">
    <view class="friends__header">
      <scroll-view class="group-bar" scroll-x :show-scrollbar="false">
        <view class="group-bar__inner">
          <view
            v-for="filter in groupFilters"
            :key="filter.key"
            class="hui-chip is-pill group-bar__item"
            :class="{ 'is-on': activeGroupId === filter.key }"
            hover-class="hui-press"
            @tap="selectGroup(filter.key)"
          >
            <text>{{ filter.name }}</text>
            <text v-if="filter.count !== undefined" class="group-bar__count">{{ filter.count }}</text>
          </view>

          <view class="hui-chip is-pill is-outline group-bar__item" hover-class="hui-press" @tap="toGroups">
            <view class="hui-icon is-xs group-bar__entry-icon hui-icon--users" />
            <text>管理分组</text>
          </view>
          <view class="hui-chip is-pill is-outline group-bar__item" hover-class="hui-press" @tap="toBlocks">
            <view class="hui-icon is-xs group-bar__entry-icon hui-icon--lock" />
            <text>黑名单</text>
          </view>
        </view>
      </scroll-view>
      <text class="friends__summary">{{ activeGroupName }} · 共 {{ totalCount }} 位好友</text>
    </view>

    <state-block
      :state="state"
      :error-text="errorText"
      :empty-text="emptyText"
      :empty-hint="emptyHint"
      @retry="reload"
    >
      <view class="friends__list">
        <view v-for="item in items" :key="item.userId" class="row">
          <user-avatar class="row__avatar" :user-id="item.userId" :size="72" @tap="openProfile(item.userId)" />
          <view class="row__main" hover-class="hui-press" @tap="openProfile(item.userId)">
            <view class="row__name-line">
              <text class="row__name hui-ellipsis">{{ displayName(item) }}</text>
              <text v-if="groupName(item.groupId)" class="row__tag hui-chip is-pill">{{ groupName(item.groupId) }}</text>
            </view>
            <text class="row__sub hui-ellipsis">
              @{{ item.account }}<text v-if="item.remark"> · 备注 {{ item.remark }}</text>
            </text>
          </view>
          <view class="row__more" hover-class="hui-press" @tap="openActions(item)">
            <view class="hui-icon hui-icon--more" />
          </view>
        </view>

        <view v-if="loadingMore" class="friends__hint">加载中…</view>
        <view v-else-if="finished && items.length" class="friends__hint">没有更多了</view>
      </view>

      <view class="friends__foot">
        <view class="friends__link" hover-class="hui-press" @tap="toFind">
          <view class="hui-icon is-sm friends__link-icon hui-icon--user-add" />
          <text>去添加好友</text>
        </view>
      </view>
    </state-block>

    <view v-if="sheetFriend" class="sheet">
      <view class="sheet__scrim" @tap="closeSheet" />
      <view class="sheet__panel">
        <template v-if="sheetMode === 'actions'">
          <text class="sheet__title hui-ellipsis">{{ displayName(sheetFriend) }}</text>
          <text class="sheet__sub hui-ellipsis">@{{ sheetFriend.account }}</text>
          <view class="sheet__item" hover-class="hui-press" @tap="showGroupPicker">设置分组</view>
          <view class="sheet__item" hover-class="hui-press" @tap="editRemark(sheetFriend)">修改备注</view>
          <view class="sheet__item" hover-class="hui-press" @tap="sendMsg(sheetFriend)">发送消息</view>
          <view class="sheet__item sheet__item--danger" hover-class="hui-press" @tap="remove(sheetFriend)">删除好友</view>
          <view class="sheet__item sheet__item--danger" hover-class="hui-press" @tap="block(sheetFriend)">加入黑名单</view>
        </template>

        <template v-else>
          <view class="sheet__head">
            <view class="sheet__back" hover-class="hui-press" @tap="sheetMode = 'actions'">
              <view class="hui-icon is-sm hui-icon--back" />
            </view>
            <text class="sheet__title">设置分组</text>
          </view>

          <scroll-view scroll-y class="sheet__scroll" :style="groupScrollStyle">
            <view
              v-for="option in groupOptions"
              :key="option.key"
              class="sheet__item"
              :class="{ 'sheet__item--on': option.key === sheetFriend.groupId || (!option.key && !sheetFriend.groupId) }"
              hover-class="hui-press"
              @tap="setGroup(option.key)"
            >
              {{ option.name }}
            </view>
          </scroll-view>

          <view class="sheet__item sheet__item--foot" hover-class="hui-press" @tap="toGroups">新建或改名请进入分组管理</view>
        </template>

        <view class="sheet__item sheet__item--cancel" hover-class="hui-press" @tap="closeSheet">取消</view>
      </view>
    </view>
  </view>
</template>

<script setup lang="ts">
import { computed, ref } from 'vue';
import { onLoad, onPullDownRefresh, onReachBottom, onShow } from '@dcloudio/uni-app';
import { createPrivate } from '@/api/chat';
import {
  blockUser,
  deleteFriend,
  getGroupSummary,
  listFriendsPage,
  updateFriend,
  type ContactGroup,
  type Friend,
} from '@/api/social';
import { usePagedList } from '@/composables/use-paged-list';
import { useUsersStore } from '@/stores/users';
import { currentUserId, requireLogin } from '@/utils/auth-guard';
import { navigateTo } from '@/utils/navigate';
import { promptText, showConfirm, showToast, toastError } from '@/utils/ui';

const OPTION_ROWS_BEFORE_SCROLL = 6;
const OPTION_ROW_HEIGHT = 96;

/** 未分组不是一个分组 ID，用固定档位值表示，避免和真实 Guid 撞车。 */
const UNGROUPED_KEY = 'ungrouped';

const users = useUsersStore();

const groups = ref<ContactGroup[]>([]);
const ungroupedCount = ref(0);
const activeGroupId = ref('');
const busy = ref(false);

const sheetFriend = ref<Friend | null>(null);
const sheetMode = ref<'actions' | 'group'>('actions');

const { items, state, errorText, loadingMore, finished, totalCount, load, loadMore } = usePagedList(
  async (pageIndex, pageSize) => {
    const isUngrouped = activeGroupId.value === UNGROUPED_KEY;
    const result = await listFriendsPage({
      pageIndex,
      pageSize,
      groupId: !isUngrouped && activeGroupId.value ? activeGroupId.value : undefined,
      ungrouped: isUngrouped || undefined,
    });

    seedUsers(result.items);
    return result;
  }
);

const groupNameMap = computed(() => new Map(groups.value.map((group) => [group.id, group.name])));

/** 筛选档位一律走服务端：分组传 groupId、未分组传 ungrouped，人数取 groups/summary 的内联计数。 */
const groupFilters = computed(() => [
  { key: '', name: '全部', count: undefined as number | undefined },
  { key: UNGROUPED_KEY, name: '未分组', count: ungroupedCount.value },
  ...groups.value.map((group) => ({ key: group.id, name: group.name, count: group.friendCount })),
]);

const activeGroupName = computed(() => {
  if (activeGroupId.value === UNGROUPED_KEY) {
    return '未分组';
  }

  return activeGroupId.value ? groupNameMap.value.get(activeGroupId.value) ?? '分组' : '全部好友';
});

const emptyText = computed(() => {
  if (!activeGroupId.value) {
    return '还没有好友';
  }

  return activeGroupId.value === UNGROUPED_KEY ? '好友都已经分组' : `${activeGroupName.value}里还没有好友`;
});

const emptyHint = computed(() =>
  activeGroupId.value ? '在好友的「更多」里可以设置分组' : '在发现页向认识的人发起好友申请'
);

const groupOptions = computed(() => [
  { key: '', name: '未分组' },
  ...groups.value.map((group) => ({ key: group.id, name: group.name })),
]);

/** 小程序里 scroll-view 只有 max-height 时不滚动，条目超过一屏才给固定高度。 */
const groupScrollStyle = computed(() =>
  groupOptions.value.length > OPTION_ROWS_BEFORE_SCROLL ? { height: `${OPTION_ROWS_BEFORE_SCROLL * OPTION_ROW_HEIGHT}rpx` } : {}
);

function displayName(friend: Friend): string {
  return friend.remark || users.nameOf(friend.userId);
}

function groupName(groupId?: string): string {
  return groupId ? groupNameMap.value.get(groupId) ?? '' : '';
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

async function loadGroups(): Promise<void> {
  try {
    const summary = await getGroupSummary();
    groups.value = summary.groups;
    ungroupedCount.value = summary.ungroupedCount;
  } catch {
    /* 分组只影响筛选条与标签显示，失败不阻断好友列表 */
  }
}

async function reload(): Promise<void> {
  await loadGroups();

  // 分组可能在管理页被删除，选中的档位不存在时退回全部，避免列表恒空。
  if (activeGroupId.value && activeGroupId.value !== UNGROUPED_KEY && !groupNameMap.value.has(activeGroupId.value)) {
    activeGroupId.value = '';
  }

  try {
    await load(true);
  } catch {
    /* 请求层已提示 */
  }
}

function selectGroup(key: string): void {
  if (activeGroupId.value === key) {
    return;
  }

  activeGroupId.value = key;
  void reload();
}

function openProfile(id: string): void {
  navigateTo(`/pages/space/user?userId=${id}`);
}

function toFind(): void {
  navigateTo('/pages/social/find');
}

function toGroups(): void {
  navigateTo('/pages/social/groups');
}

function toBlocks(): void {
  navigateTo('/pages/social/blocks');
}

function openActions(friend: Friend): void {
  sheetFriend.value = friend;
  sheetMode.value = 'actions';
}

function closeSheet(): void {
  sheetFriend.value = null;
  sheetMode.value = 'actions';
}

function showGroupPicker(): void {
  sheetMode.value = 'group';
}

/** 好友资料是整体覆盖，弹层里没有的分组必须原值回填，否则会被清空。 */
async function applyFriendUpdate(friend: Friend, input: { remark?: string; groupId?: string }): Promise<boolean> {
  if (busy.value) {
    return false;
  }

  busy.value = true;
  try {
    await updateFriend(friend.userId, input);
    showToast('已保存', 'success');
    await reload();
    return true;
  } catch (error) {
    toastError(error, '保存失败');
    return false;
  } finally {
    busy.value = false;
  }
}

async function editRemark(friend: Friend): Promise<void> {
  const remark = await promptText(`设置 ${displayName(friend)} 的备注`, '留空即清除备注');
  if (remark === null) {
    return;
  }

  closeSheet();
  await applyFriendUpdate(friend, { remark: remark.trim() || undefined, groupId: friend.groupId });
}

async function setGroup(groupId: string): Promise<void> {
  const friend = sheetFriend.value;
  if (!friend || friend.groupId === groupId) {
    closeSheet();
    return;
  }

  if (await applyFriendUpdate(friend, { remark: friend.remark || undefined, groupId: groupId || undefined })) {
    closeSheet();
  }
}

async function sendMsg(friend: Friend): Promise<void> {
  if (busy.value) {
    return;
  }

  busy.value = true;
  closeSheet();
  try {
    navigateTo(`/pages/chat/detail?sessionId=${await createPrivate(friend.userId)}`);
  } catch (error) {
    toastError(error, '打开私聊失败');
  } finally {
    busy.value = false;
  }
}

async function remove(friend: Friend): Promise<void> {
  closeSheet();
  if (!(await showConfirm(`删除 ${displayName(friend)} 会同时解除双向好友关系，不影响关注。`, '删除好友'))) {
    return;
  }

  try {
    await deleteFriend(friend.userId);
    showToast('已删除', 'success');
    await reload();
  } catch (error) {
    toastError(error, '删除失败');
  }
}

async function block(friend: Friend): Promise<void> {
  closeSheet();
  const accepted = await showConfirm(
    `拉黑 ${displayName(friend)} 后，双方的关注和待处理的好友申请会解除，好友关系仍会保留，对方依旧能看到你公开的内容。需要断开的联系要再单独删除好友。`,
    '加入黑名单'
  );
  if (!accepted) {
    return;
  }

  try {
    await blockUser(friend.userId);
    showToast('已拉黑', 'success');
    await reload();
  } catch (error) {
    toastError(error, '操作失败');
  }
}

let loaded = false;

/** 分组管理页的「N 位好友还没有分组」直接带档位进来。 */
onLoad((query) => {
  if (query?.group === 'ungrouped') {
    activeGroupId.value = UNGROUPED_KEY;
  }
});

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
.friends {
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

  &__summary {
    display: block;
    padding: 0 $hui-gap-page-x $hui-spacing-sm;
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

  &__foot {
    padding: $hui-spacing-lg 0 220rpx;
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

.group-bar {
  white-space: nowrap;

  &__inner {
    display: inline-flex;
    padding: 0 $hui-gap-page-x;
  }

  &__item {
    flex-shrink: 0;
    height: $hui-tap-height;
    margin-right: $hui-spacing-sm;
    padding: 0 $hui-spacing-base;
    font-size: $hui-font-size-sm;
  }

  /* 入口项与筛选项同排，用 is-outline 描边 + 图标区分，避免被当成筛选误点 */
  &__entry-icon {
    margin-right: $hui-spacing-xs;
  }

  /* 人数跟随档位文字取色，选中态是粉底白字，不能写成灰色 */
  &__count {
    margin-left: $hui-spacing-xs;
    font-weight: $hui-font-weight-medium;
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

  &__sub {
    display: block;
    margin-top: $hui-spacing-xs;
    font-size: $hui-font-size-xs;
    color: $hui-text-color-secondary;
  }

  &__more {
    display: flex;
    align-items: center;
    justify-content: center;
    flex-shrink: 0;
    width: $hui-tap-height;
    height: $hui-tap-height;
    margin-left: $hui-spacing-sm;
    border-radius: $hui-radius-pill;
  }
}

.sheet {
  position: fixed;
  left: 0;
  right: 0;
  top: 0;
  bottom: 0;
  z-index: 60;
  display: flex;
  align-items: flex-end;

  /* 令牌里没有遮罩色，用正文深色 + 透明度压暗背景，不新写字面色值 */
  &__scrim {
    position: absolute;
    left: 0;
    right: 0;
    top: 0;
    bottom: 0;
    background: $hui-text-color;
    opacity: 0.42;
  }

  &__panel {
    position: relative;
    width: 100%;
    padding-bottom: env(safe-area-inset-bottom);
    background: $hui-bg-color;
    border-radius: $hui-radius-xl $hui-radius-xl 0 0;
    box-shadow: $hui-shadow-pop;
  }

  &__head {
    display: flex;
    align-items: center;
    border-bottom: $hui-hairline;
  }

  &__back {
    display: flex;
    align-items: center;
    justify-content: center;
    width: $hui-tap-height;
    height: $hui-tap-height;
    margin-left: $hui-spacing-xs;
    border-radius: $hui-radius-pill;
  }

  &__title {
    flex: 1;
    min-width: 0;
    padding: $hui-spacing-sm $hui-spacing-base 0;
    font-size: $hui-font-size-md;
    font-weight: $hui-font-weight-semibold;
    color: $hui-text-color;
  }

  &__head &__title {
    padding-bottom: $hui-spacing-sm;
  }

  &__sub {
    padding: 4rpx $hui-spacing-base $hui-spacing-sm;
    font-size: $hui-font-size-xs;
    color: $hui-text-color-secondary;
    border-bottom: $hui-hairline;
  }

  &__scroll {
    border-bottom: $hui-hairline;
  }

  &__item {
    display: flex;
    align-items: center;
    min-height: $hui-tap-height;
    padding: 0 $hui-spacing-base;
    font-size: $hui-font-size-base;
    color: $hui-text-color;
    border-bottom: $hui-hairline;

    &--danger {
      color: $hui-color-danger;
    }

    &--on {
      font-weight: $hui-font-weight-medium;
      color: $hui-color-primary-text;
    }

    &--foot {
      font-size: $hui-font-size-sm;
      color: $hui-text-color-secondary;
    }

    &--cancel {
      margin-top: $hui-spacing-xs;
      color: $hui-text-color-secondary;
      background: $hui-bg-color-page;
      border-bottom: none;
    }
  }

  &__item:last-child {
    border-bottom: none;
  }
}
</style>
