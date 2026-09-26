<template>
  <view class="members" :class="{ 'members--foot': showFooter }">
    <view class="brief">
      <view class="brief__line">
        <text class="brief__name hui-ellipsis">{{ sessionTitle }}</text>
        <text v-if="typeText" class="brief__type hui-chip">{{ typeText }}</text>
      </view>
      <view v-if="members.length" class="brief__stats">
        <text class="brief__stat">共 {{ members.length }} 人</text>
        <text class="brief__dot">·</text>
        <text class="brief__stat">在线 {{ onlineCount }} 人</text>
      </view>
      <view v-if="showNicknameEntry" class="self" hover-class="hui-press" @tap="editMyNickname">
        <view class="hui-icon is-xs self__icon hui-icon--edit" />
        <text class="self__label">{{ isRoom ? '聊天室昵称' : '我的群昵称' }}</text>
        <text class="self__value hui-ellipsis" :class="{ 'self__value--empty': !myNickname }">
          {{ myNickname || '未设置' }}
        </text>
        <view class="hui-icon is-xs self__arrow hui-icon--chevron-right" />
      </view>
    </view>

    <view v-if="inviting" class="pick">
      <view class="pick__head">
        <text class="pick__title">选择要邀请的好友</text>
        <text v-if="pickedIds.length" class="pick__count hui-chip is-pill is-accent">已选 {{ pickedIds.length }}</text>
        <text class="pick__rest">还可加入 {{ remainingSeats }} 人</text>
      </view>
      <view class="pick__card">
        <checkbox-group @change="changePicked">
          <label v-for="friend in inviteFriends" :key="friend.userId" class="pick__row" hover-class="hui-press">
            <!-- checkbox 的 color 是组件属性，拿不到 SCSS 令牌，只能重复写一次强调色字面量 -->
            <checkbox :value="friend.userId" color="#fb7299" />
            <user-avatar :user-id="friend.userId" :size="72" />
            <view class="pick__main">
              <text class="pick__name hui-ellipsis">{{ friendDisplayName(friend) }}</text>
              <text class="pick__sub hui-ellipsis">@{{ friend.account }}</text>
            </view>
          </label>
        </checkbox-group>
        <text v-if="!inviteFriends.length" class="pick__empty">好友都已经在会话里了</text>
      </view>
    </view>

    <state-block
      :state="state"
      :error-text="errorText"
      empty-text="还没有成员"
      empty-hint="稍后下拉刷新再试试"
      @retry="loadAll"
    >
      <view class="list">
        <view v-for="member in members" :key="member.userId" class="row hui-row-line">
          <user-avatar :user-id="member.userId" :size="80" />
          <view class="row__main">
            <view class="row__name-line">
              <text class="row__name hui-ellipsis">{{ displayName(member) }}</text>
              <text v-if="isOwnerMember(member)" class="row__tag hui-chip is-accent">{{ ownerText }}</text>
              <text v-if="member.userId === myId" class="row__tag hui-chip">我</text>
            </view>
            <view class="row__sub">
              <view class="row__dot" :class="{ 'row__dot--on': member.isOnline }" />
              <text class="row__status">{{ member.isOnline ? '在线' : '离线' }}</text>
              <text class="row__joined">· {{ timeAgo(member.joinedAt) }}加入</text>
            </view>
          </view>
          <view
            v-if="canRemove(member)"
            class="row__op"
            :class="{ 'row__op--busy': removingId === member.userId }"
            hover-class="hui-press"
            @tap="remove(member)"
          >
            {{ removingId === member.userId ? '移除中…' : '移除' }}
          </view>
        </view>
      </view>
    </state-block>

    <view v-if="showFooter" class="foot">
      <template v-if="inviting">
        <view class="foot__ghost" hover-class="hui-press" @tap="cancelInvite">取消</view>
        <button
          class="foot__primary"
          :disabled="invitingBusy || !pickedIds.length"
          hover-class="hui-press-dark"
          @tap="confirmInvite"
        >
          {{ invitingBusy ? '邀请中…' : '确认邀请' }}
        </button>
      </template>
      <button v-else-if="isSessionOwner" class="foot__primary" hover-class="hui-press-dark" @tap="openInvite">
        邀请好友加入
      </button>
      <button v-else class="foot__danger" hover-class="hui-press" @tap="leave">退出会话</button>
    </view>
  </view>
</template>

<script setup lang="ts">
import { computed, ref } from 'vue';
import { onLoad, onPullDownRefresh } from '@dcloudio/uni-app';
import {
  addMembers,
  CHAT_MEMBER_ROLE,
  CHAT_SESSION_TYPE,
  CHAT_SESSION_TYPE_TEXT,
  leaveSession,
  listMembers,
  listSessions,
  removeMember,
  updateMyNickname,
  type ChatMember,
  type ChatSession,
} from '@/api/chat';
import { listFriends, type Friend } from '@/api/social';
import { useUsersStore } from '@/stores/users';
import { currentUserId, requireLogin } from '@/utils/auth-guard';
import { switchTab } from '@/utils/navigate';
import { timeAgo } from '@/utils/format';
import { hideLoading, promptText, showConfirm, showLoading, showToast, toastError } from '@/utils/ui';

const users = useUsersStore();

const sessionId = ref('');
const queryName = ref('');
const session = ref<ChatSession>();
const members = ref<ChatMember[]>([]);
const friends = ref<Friend[]>([]);
const state = ref<'loading' | 'ready' | 'empty' | 'error'>('loading');
const errorText = ref('加载失败');
const inviting = ref(false);
const invitingBusy = ref(false);
const pickedIds = ref<string[]>([]);
const removingId = ref('');
const myId = computed(() => currentUserId());

/** 服务端第一版限制单个群聊 / 聊天室 200 人，邀请前先按当前成员数算余量。 */
const MEMBER_LIMIT = 200;
const remainingSeats = computed(() => Math.max(MEMBER_LIMIT - members.value.length, 0));

const isPrivate = computed(() => session.value?.type === CHAT_SESSION_TYPE.private);
const isRoom = computed(() => session.value?.type === CHAT_SESSION_TYPE.room);
const isSessionOwner = computed(() => members.value.some((member) => member.userId === myId.value && member.role === CHAT_MEMBER_ROLE.owner));
const myMembership = computed(() => members.value.find((member) => member.userId === myId.value));
const myNickname = computed(() => myMembership.value?.nickname ?? '');
const showNicknameEntry = computed(() => !isPrivate.value && !!myMembership.value);
const showFooter = computed(() => (inviting.value || state.value === 'ready') && !isPrivate.value);
const onlineCount = computed(() => members.value.filter((member) => member.isOnline).length);
const typeText = computed(() => (session.value ? CHAT_SESSION_TYPE_TEXT[session.value.type] ?? '' : ''));
const sessionTitle = computed(() => session.value?.name || queryName.value || (isPrivate.value ? '私聊' : '会话'));
const ownerText = computed(() => (isRoom.value ? '创建人' : '群主'));

/** 可邀请好友 = 还没在会话里的好友；成员列表由服务端一次性返回，直接在前端比对。 */
const inviteFriends = computed(() => {
  const memberIds = new Set(members.value.map((member) => member.userId));
  return friends.value.filter((friend) => !memberIds.has(friend.userId));
});

function isOwnerMember(member: ChatMember): boolean {
  return member.role === CHAT_MEMBER_ROLE.owner;
}

/** 服务端只允许所有者移除成员，且不允许移除群主；本人行走底部退出入口。 */
function canRemove(member: ChatMember): boolean {
  return isSessionOwner.value && !isOwnerMember(member) && member.userId !== myId.value;
}

/** 展示优先群内备注，其次服务端算好的展示名。 */
function displayName(member: ChatMember): string {
  return member.nickname || member.name || users.nameOf(member.userId);
}

function friendDisplayName(friend: Friend): string {
  return friend.remark || friend.nickname || friend.name || friend.account;
}

/** 成员接口没返回 account，已有批量资料时不能被空账号覆盖，所以只补缺失的。 */
function seedMembers(rows: ChatMember[]): void {
  rows.forEach((member) => {
    if (users.profiles[member.userId]) {
      return;
    }
    users.merge({ id: member.userId, account: '', nickname: member.name, avatar: member.avatar });
  });
}

function seedFriends(rows: Friend[]): void {
  rows.forEach((friend) =>
    users.merge({ id: friend.userId, account: friend.account, nickname: friend.nickname, avatar: friend.avatar })
  );
}

async function loadAll(): Promise<void> {
  state.value = 'loading';
  try {
    const [memberRows, sessionRows] = await Promise.all([listMembers(sessionId.value), listSessions()]);
    members.value = memberRows;
    session.value = sessionRows.find((row) => row.id === sessionId.value);
    seedMembers(memberRows);
    state.value = memberRows.length ? 'ready' : 'empty';
  } catch (error) {
    errorText.value = error instanceof Error && error.message ? error.message : '加载失败';
    state.value = 'error';
  }
}

async function loadFriendsOnce(): Promise<void> {
  if (friends.value.length) {
    return;
  }
  try {
    const rows = await listFriends();
    friends.value = rows;
    seedFriends(rows);
  } catch (error) {
    toastError(error, '好友加载失败');
  }
}

async function openInvite(): Promise<void> {
  pickedIds.value = [];
  inviting.value = true;
  await loadFriendsOnce();
}

function changePicked(event: { detail: { value: string[] } }): void {
  pickedIds.value = event.detail.value;
}

function cancelInvite(): void {
  inviting.value = false;
  pickedIds.value = [];
}

async function confirmInvite(): Promise<void> {
  if (invitingBusy.value || !pickedIds.value.length) {
    return;
  }
  if (pickedIds.value.length > remainingSeats.value) {
    showToast(`单个会话最多 ${MEMBER_LIMIT} 人，请减少选择`);
    return;
  }

  invitingBusy.value = true;
  showLoading('邀请中…');
  const selectedIds = [...pickedIds.value];
  let added = 0;
  try {
    const result = await addMembers(sessionId.value, selectedIds);
    added = result;
  } catch (error) {
    hideLoading();
    invitingBusy.value = false;
    toastError(error, '邀请失败');
    return;
  }

  hideLoading();
  invitingBusy.value = false;
  await loadAll();
  inviting.value = false;
  pickedIds.value = [];

  const skipped = selectedIds.length - added;
  showToast(added ? `已邀请 ${added} 人加入${skipped ? `，${skipped} 人已在会话中` : ''}` : '所选好友都已在会话中');
}

async function remove(member: ChatMember): Promise<void> {
  if (removingId.value) {
    return;
  }
  if (!(await showConfirm(`移除 ${displayName(member)} 后，对方不再接收本会话消息，也不会看到历史记录提示。`, '移除成员'))) {
    return;
  }

  removingId.value = member.userId;
  try {
    await removeMember(sessionId.value, member.userId);
    members.value = members.value.filter((row) => row.userId !== member.userId);
    showToast('已移除', 'success');
  } catch (error) {
    toastError(error, '移除失败');
  } finally {
    removingId.value = '';
  }
}

async function editMyNickname(): Promise<void> {
  const input = await promptText(isRoom.value ? '聊天室昵称' : '群昵称', '留空则恢复显示账号名', myNickname.value);
  if (input === null) {
    return;
  }

  const nickname = input.trim();
  if (nickname.length > 100) {
    showToast('群昵称最多 100 个字符');
    return;
  }

  try {
    await updateMyNickname(sessionId.value, nickname);
    if (myMembership.value) {
      myMembership.value.nickname = nickname;
    }
    showToast(nickname ? '已设置' : '已清除', 'success');
  } catch (error) {
    toastError(error, '设置失败');
  }
}

async function leave(): Promise<void> {
  const hint = isRoom.value
    ? session.value?.isPublic
      ? '退出后不再接收该聊天室消息，之后还能在聊天室广场再次进入。'
      : '退出后不再接收该聊天室消息，重新进入需要创建人邀请。'
    : '退出后不再接收该群聊消息，重新加入需要群主邀请。';
  if (!(await showConfirm(hint, '退出会话'))) {
    return;
  }

  try {
    await leaveSession(sessionId.value);
    showToast('已退出', 'success');
    switchTab('/pages/chat/index');
  } catch (error) {
    toastError(error, '退出失败');
  }
}

onLoad(async (options) => {
  if (!requireLogin()) return;
  sessionId.value = options?.sessionId ?? '';
  queryName.value = options?.name ? decodeURIComponent(options.name) : '';
  if (!sessionId.value) {
    errorText.value = '会话不存在';
    state.value = 'error';
    return;
  }
  await loadAll();
});

onPullDownRefresh(async () => {
  if (sessionId.value) {
    await loadAll();
  }
  uni.stopPullDownRefresh();
});
</script>

<style lang="scss" scoped>
.members {
  min-height: 100vh;
  padding-bottom: $hui-spacing-base;
  background: $hui-bg-color-page;

  &--foot {
    padding-bottom: calc(#{$hui-tap-height} + #{$hui-spacing-base} * 2 + env(safe-area-inset-bottom));
  }
}

.brief {
  padding: $hui-spacing-base $hui-gap-page-x;
  background: $hui-bg-color;
  border-bottom: $hui-hairline;

  &__line {
    display: flex;
    align-items: center;
  }

  &__name {
    flex: 1;
    min-width: 0;
    font-size: $hui-font-size-md;
    font-weight: $hui-font-weight-semibold;
    color: $hui-text-color;
  }

  &__type {
    flex-shrink: 0;
    margin-left: $hui-spacing-sm;
  }

  &__stats {
    display: flex;
    align-items: center;
    margin-top: $hui-spacing-xs;
  }

  &__stat {
    font-size: $hui-font-size-xs;
    color: $hui-text-color-secondary;
  }

  &__dot {
    margin: 0 $hui-spacing-xs;
    font-size: $hui-font-size-xs;
    color: $hui-text-color-placeholder;
  }
}

.self {
  display: flex;
  align-items: center;
  margin-top: $hui-spacing-sm;
  padding-top: $hui-spacing-sm;
  border-top: $hui-hairline;

  &__icon {
    flex-shrink: 0;
    margin-right: $hui-spacing-xs;
    opacity: 0.55;
  }

  &__label {
    flex-shrink: 0;
    font-size: $hui-font-size-sm;
    color: $hui-text-color-secondary;
  }

  &__value {
    flex: 1;
    min-width: 0;
    margin-left: $hui-spacing-sm;
    font-size: $hui-font-size-sm;
    text-align: right;
    color: $hui-text-color;

    &--empty {
      color: $hui-text-color-placeholder;
    }
  }

  &__arrow {
    flex-shrink: 0;
    margin-left: $hui-spacing-xs;
    opacity: 0.4;
  }
}

.list {
  margin-top: $hui-spacing-sm;
  background: $hui-bg-color;
}

.row {
  display: flex;
  align-items: center;
  min-height: calc(#{$hui-tap-height} + #{$hui-spacing-base});
  padding: $hui-spacing-base $hui-gap-page-x;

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
    max-width: 60%;
    font-size: $hui-font-size-md;
    font-weight: $hui-font-weight-medium;
    line-height: $hui-line-height-tight;
    color: $hui-text-color;
  }

  &__tag {
    flex-shrink: 0;
    margin-left: $hui-spacing-xs;
  }

  &__sub {
    display: flex;
    align-items: center;
    margin-top: $hui-spacing-xs;
  }

  &__joined {
    margin-left: 8rpx;
    font-size: $hui-font-size-xs;
    color: $hui-text-color-secondary;
  }

  &__op {
    flex-shrink: 0;
    display: flex;
    align-items: center;
    justify-content: center;
    height: $hui-control-height;
    margin-left: $hui-spacing-sm;
    padding: 0 $hui-spacing-base;
    font-size: $hui-font-size-sm;
    color: $hui-color-danger;
    background: $hui-color-danger-light;
    border-radius: $hui-radius-pill;

    &--busy {
      color: $hui-text-color-disabled;
      background: $hui-bg-color-subtle;
    }
  }

  &__dot {
    width: 12rpx;
    height: 12rpx;
    margin-right: $hui-spacing-xs;
    background: $hui-border-color-strong;
    border-radius: 50%;

    &--on {
      background: $hui-color-success;
    }
  }

  &__status {
    font-size: $hui-font-size-xs;
    color: $hui-text-color-secondary;
  }
}

.pick {
  padding: $hui-spacing-base $hui-gap-page-x 0;

  &__head {
    display: flex;
    align-items: center;
  }

  &__title {
    font-size: $hui-font-size-sm;
    font-weight: $hui-font-weight-medium;
    color: $hui-text-color-secondary;
  }

  &__count {
    margin-left: $hui-spacing-xs;
  }

  &__rest {
    flex-shrink: 0;
    margin-left: auto;
    font-size: $hui-font-size-xs;
    color: $hui-text-color-secondary;
  }

  &__card {
    margin-top: $hui-spacing-sm;
    padding: 0 $hui-spacing-base;
    background: $hui-bg-color;
    border: $hui-hairline;
    border-radius: $hui-radius-lg;
  }

  &__row {
    display: flex;
    align-items: center;
    min-height: calc(#{$hui-tap-height} + #{$hui-spacing-sm} * 2);

    & + & {
      border-top: $hui-hairline;
    }

    checkbox {
      margin-right: $hui-spacing-xs;
      transform: scale(0.8);
    }
  }

  &__main {
    flex: 1;
    min-width: 0;
    margin-left: $hui-spacing-sm;
  }

  &__name {
    display: block;
    font-size: $hui-font-size-base;
    font-weight: $hui-font-weight-medium;
    color: $hui-text-color;
  }

  &__sub {
    display: block;
    margin-top: 4rpx;
    font-size: $hui-font-size-xs;
    color: $hui-text-color-secondary;
  }

  &__empty {
    display: block;
    padding: $hui-spacing-base 0;
    font-size: $hui-font-size-sm;
    text-align: center;
    color: $hui-text-color-secondary;
  }
}

.foot {
  position: fixed;
  left: 0;
  right: 0;
  bottom: 0;
  z-index: 20;
  display: flex;
  align-items: center;
  padding: $hui-spacing-base $hui-gap-page-x;
  padding-bottom: calc(#{$hui-spacing-sm} + env(safe-area-inset-bottom));
  background: $hui-bg-color;
  box-shadow: $hui-shadow-bar;

  &__primary,
  &__danger,
  &__ghost {
    height: $hui-tap-height;
    margin: 0;
    padding: 0;
    line-height: $hui-tap-height;
    font-size: $hui-font-size-base;
    font-weight: $hui-font-weight-medium;
    text-align: center;
    border-radius: $hui-radius-pill;

    &::after {
      border: none;
    }
  }

  &__primary {
    flex: 1;
    color: $hui-text-color-inverse;
    background: $hui-color-primary;

    &[disabled] {
      color: $hui-text-color-inverse;
      background: $hui-color-primary-dark;
    }
  }

  &__danger {
    flex: 1;
    color: $hui-color-danger;
    background: $hui-bg-color;
    border: $hui-hairline;
  }

  &__ghost {
    flex: 0 0 200rpx;
    margin-right: $hui-spacing-sm;
    font-weight: $hui-font-weight-regular;
    color: $hui-text-color-secondary;
    background: $hui-bg-color-subtle;
    box-sizing: border-box;
  }
}
</style>
