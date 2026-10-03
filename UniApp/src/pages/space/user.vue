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
        <view v-if="!isSelf" class="head__more" hover-class="hui-press" @tap="moreOpen = true">
          <view class="hui-icon hui-icon--more" />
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

    <view v-if="moreOpen" class="sheet">
      <view class="sheet__scrim" @tap="moreOpen = false" />
      <view class="sheet__panel">
        <text class="sheet__title hui-ellipsis">{{ users.nameOf(userId) }}</text>
        <text class="sheet__sub hui-ellipsis">@{{ account }}</text>
        <view class="sheet__item" hover-class="hui-press" @tap="sendMessage">发送消息</view>
        <view
          v-for="action in friendActions"
          :key="action"
          class="sheet__item"
          hover-class="hui-press"
          @tap="runFriendAction(action)"
        >
          {{ FRIEND_ACTION_TEXT[action] }}
        </view>
        <view v-if="followState" class="sheet__item" hover-class="hui-press" @tap="toggleFollow">
          {{ followState.isFollowing ? '取消关注' : '关注' }}
        </view>
        <view class="sheet__item sheet__item--danger" hover-class="hui-press" @tap="addToBlocks">加入黑名单</view>
        <view class="sheet__item sheet__item--cancel" hover-class="hui-press" @tap="goBack">返回</view>
      </view>
    </view>
  </view>
</template>

<script setup lang="ts">
import { computed, ref, watch } from 'vue';
import { onLoad, onPullDownRefresh, onReachBottom } from '@dcloudio/uni-app';
import { createPrivate } from '@/api/chat';
import {
  blockUser,
  deleteFriend,
  followUser,
  getFollowState,
  getFollowStats,
  getFriendState,
  handleFriendRequest,
  sendFriendRequest,
  unfollowUser,
  type FriendState,
  type FollowState,
  type FollowStats,
} from '@/api/social';
import { listPosts } from '@/api/space';
import { usePagedList } from '@/composables/use-paged-list';
import { useUsersStore } from '@/stores/users';
import { currentUserId, requireLogin } from '@/utils/auth-guard';
import { navigateBack, navigateTo } from '@/utils/navigate';
import { promptText, showConfirm, showToast, toastError } from '@/utils/ui';

const users = useUsersStore();

const userId = ref('');
const stats = ref<FollowStats | null>(null);
const followState = ref<FollowState | null>(null);
const friendState = ref<FriendState | null>(null);
const moreOpen = ref(false);
const busy = ref(false);
/** 打开私聊与关注按钮共用 busy 会让头部按钮误显示「处理中」，单独一档。 */
const sendingMsg = ref(false);
const total = ref(0);

const { items, state, errorText, loadingMore, finished, load, loadMore } = usePagedList(
  async (pageIndex, pageSize) => {
    const result = await listPosts({ pageIndex, pageSize, userId: userId.value });
    total.value = result.totalCount;

    return result;
  }
);

watch(items, (list) => users.seedAuthors(list), { immediate: true });

const isSelf = computed(() => Boolean(userId.value) && userId.value === currentUserId());
const account = computed(() => users.profiles[userId.value]?.account ?? '');

type FriendActionKey = 'add' | 'accept' | 'cancel' | 'remove';

const FRIEND_ACTION_TEXT: Record<FriendActionKey, string> = {
  add: '加好友',
  accept: '接受申请',
  cancel: '撤回申请',
  remove: '删除好友',
};

/**
 * 面板里只出一个好友操作，顺序按服务端给的单向标记决定：
 * 已是好友才让删，我发出的申请只能撤回，对方发来的才轮到接受。
 */
const friendActions = computed<FriendActionKey[]>(() => {
  if (isSelf.value) {
    return [];
  }

  const state = friendState.value;
  if (state?.isFriend) {
    return ['remove'];
  }

  if (state?.hasPendingRequestFromMe) {
    return ['cancel'];
  }

  if (state?.hasPendingRequestToMe) {
    return ['accept'];
  }

  return ['add'];
});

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

/**
 * 好友关系用单条查询判定，不再拉全量好友列表。
 * 查询失败（含未登录）时留 null，面板按「加好友」渲染，点下去由登录守卫接管，不做猜测。
 */
async function loadFriendState(): Promise<void> {
  if (isSelf.value || !currentUserId()) {
    friendState.value = null;
    return;
  }

  try {
    friendState.value = await getFriendState(userId.value);
  } catch {
    friendState.value = null;
  }

  users.ensure([userId.value]);
}

function goBack(): void {
  moreOpen.value = false;
  navigateBack();
}

async function sendMessage(): Promise<void> {
  moreOpen.value = false;
  if (sendingMsg.value || !requireLogin()) {
    return;
  }

  sendingMsg.value = true;
  try {
    navigateTo(`/pages/chat/detail?sessionId=${await createPrivate(userId.value)}`);
  } catch (error) {
    toastError(error, '打开私聊失败');
  } finally {
    sendingMsg.value = false;
  }
}

async function addFriend(): Promise<void> {
  moreOpen.value = false;
  if (!requireLogin()) {
    return;
  }

  const message = await promptText(`发送给 ${users.nameOf(userId.value)} 的好友申请`, '介绍一下自己（可留空）');
  if (message === null) {
    return;
  }

  try {
    const requestId = await sendFriendRequest(userId.value, message.trim() || undefined);
    // 服务端返回新建申请的 id，本地直接切到「撤回申请」，不用再回查一次关系。
    friendState.value = {
      userId: userId.value,
      isFriend: false,
      pendingRequestId: requestId,
      hasPendingRequestFromMe: true,
      hasPendingRequestToMe: false,
    };
    showToast('申请已发送', 'success');
  } catch (error) {
    toastError(error, '发送失败');
  }
}

async function cancelPendingRequest(): Promise<void> {
  const pendingRequestId = friendState.value?.pendingRequestId;
  if (!pendingRequestId) {
    return;
  }

  if (!(await showConfirm('撤回后对方需要重新发送申请。', '撤回申请'))) {
    return;
  }

  try {
    await handleFriendRequest(pendingRequestId, 'cancel');
    showToast('已撤回', 'success');
    await loadFriendState();
  } catch (error) {
    toastError(error, '撤回失败');
  }
}

async function acceptPendingRequest(): Promise<void> {
  const pendingRequestId = friendState.value?.pendingRequestId;
  if (!pendingRequestId) {
    return;
  }

  try {
    await handleFriendRequest(pendingRequestId, 'accept');
    showToast('已成为好友', 'success');
    await loadFriendState();
  } catch (error) {
    toastError(error, '接受失败');
  }
}

async function removeFriend(): Promise<void> {
  if (!friendState.value?.isFriend) {
    return;
  }

  if (!(await showConfirm(`删除 ${users.nameOf(userId.value)} 会同时解除双向好友关系，不影响关注。`, '删除好友'))) {
    return;
  }

  try {
    await deleteFriend(userId.value);
    // 服务端删好友连带清理双向申请，本地按同一口径写成完整空态，不残留旧的方向标记。
    friendState.value = {
      userId: userId.value,
      isFriend: false,
      pendingRequestId: null,
      hasPendingRequestFromMe: false,
      hasPendingRequestToMe: false,
    };
    showToast('已删除', 'success');
  } catch (error) {
    toastError(error, '删除失败');
  }
}

function runFriendAction(action: FriendActionKey): void {
  moreOpen.value = false;
  if (action === 'add') {
    void addFriend();
    return;
  }

  if (action === 'cancel') {
    void cancelPendingRequest();
    return;
  }

  if (action === 'accept') {
    void acceptPendingRequest();
    return;
  }

  void removeFriend();
}

async function addToBlocks(): Promise<void> {
  moreOpen.value = false;
  if (!requireLogin()) {
    return;
  }

  const accepted = await showConfirm(
    `拉黑 ${users.nameOf(userId.value)} 后，双方的关注和待处理的好友申请会解除，好友关系仍会保留，对方依旧能看到你公开的内容。需要断开的联系要再单独删除好友。`,
    '加入黑名单'
  );
  if (!accepted) {
    return;
  }

  try {
    await blockUser(userId.value);
    // 服务端拉黑连带删除双向关注与双向待处理申请，本地按结果翻转，不额外回查。
    if (followState.value) {
      followState.value = { ...followState.value, isFollowing: false, isFollowedBy: false };
    }
    if (friendState.value) {
      friendState.value = {
        ...friendState.value,
        pendingRequestId: null,
        hasPendingRequestFromMe: false,
        hasPendingRequestToMe: false,
      };
    }
    void loadStats();
    showToast('已拉黑，已同时解除双向关注');
  } catch (error) {
    toastError(error, '操作失败');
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
  void loadFriendState();
  void reload();
});

onPullDownRefresh(async () => {
  await reload();
  void loadStats();
  void loadFollowState();
  void loadFriendState();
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

  &__more {
    display: flex;
    align-items: center;
    justify-content: center;
    flex-shrink: 0;
    width: $hui-tap-height;
    height: $hui-tap-height;
    margin-left: $hui-spacing-xs;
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

  &__title {
    display: block;
    padding: $hui-spacing-sm $hui-spacing-base 0;
    font-size: $hui-font-size-md;
    font-weight: $hui-font-weight-semibold;
    color: $hui-text-color;
  }

  &__sub {
    display: block;
    padding: 4rpx $hui-spacing-base $hui-spacing-sm;
    font-size: $hui-font-size-xs;
    color: $hui-text-color-secondary;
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

    &--cancel {
      margin-top: $hui-spacing-xs;
      color: $hui-text-color-secondary;
      background: $hui-bg-color-page;
      border-bottom: none;
    }
  }
}
</style>
