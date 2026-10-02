<template>
  <view class="page">
    <view class="hero" :class="{ 'hero--guest': !authStore.isLogin }">
      <view class="hero__row">
        <user-avatar v-if="authStore.isLogin" :user-id="authStore.userId" :size="120" class="hero__avatar" />
        <view v-else class="hero__avatar hero__avatar--empty">
          <view class="hui-icon is-lg hui-icon--user is-inverse" />
        </view>
        <view class="hero__info">
          <text class="hero__name">{{ displayName }}</text>
          <text class="hero__meta">{{ displayMeta }}</text>
        </view>
        <view v-if="authStore.isLogin" class="hero__edit" hover-class="hui-press-dark" @tap="goProfileEdit">
          编辑资料
        </view>
        <view v-else class="hero__edit" hover-class="hui-press-dark" @tap="goLogin">去登录</view>
      </view>
    </view>

    <view class="nav nav--hero">
      <text class="nav__caption">我的内容</text>
      <view class="nav__row" hover-class="hui-press" @tap="goMyPosts">
        <view class="hui-icon nav__icon hui-icon--doc" />
        <text class="nav__text">我的博客</text>
        <view class="hui-icon is-sm nav__arrow hui-icon--chevron-right" />
      </view>
      <view class="nav__row" hover-class="hui-press" @tap="goDrafts">
        <view class="hui-icon nav__icon hui-icon--edit" />
        <text class="nav__text">全部草稿</text>
        <view class="hui-icon is-sm nav__arrow hui-icon--chevron-right" />
      </view>
      <view class="nav__row" hover-class="hui-press" @tap="goMyTopics">
        <view class="hui-icon nav__icon hui-icon--forum" />
        <text class="nav__text">我的主题</text>
        <view class="hui-icon is-sm nav__arrow hui-icon--chevron-right" />
      </view>
      <view class="nav__row" hover-class="hui-press" @tap="goBlogFavorites">
        <view class="hui-icon nav__icon hui-icon--collect" />
        <text class="nav__text">收藏的博客</text>
        <view class="hui-icon is-sm nav__arrow hui-icon--chevron-right" />
      </view>
      <view class="nav__row" hover-class="hui-press" @tap="goForumFavorites">
        <view class="hui-icon nav__icon hui-icon--collect" />
        <text class="nav__text">收藏的主题</text>
        <view class="hui-icon is-sm nav__arrow hui-icon--chevron-right" />
      </view>
      <view class="nav__row" hover-class="hui-press" @tap="goMySpace">
        <view class="hui-icon nav__icon hui-icon--image" />
        <text class="nav__text">我的动态</text>
        <view class="hui-icon is-sm nav__arrow hui-icon--chevron-right" />
      </view>
      <view class="nav__row" hover-class="hui-press" @tap="goMyPodcasts">
        <view class="hui-icon nav__icon hui-icon--audio" />
        <text class="nav__text">我的播客</text>
        <view class="hui-icon is-sm nav__arrow hui-icon--chevron-right" />
      </view>
      <view class="nav__row" hover-class="hui-press" @tap="goPodcastSubs">
        <view class="hui-icon nav__icon hui-icon--users" />
        <text class="nav__text">播客订阅</text>
        <text v-if="podcastBrief" class="nav__sub hui-ellipsis">{{ podcastBrief }}</text>
        <view class="hui-icon is-sm nav__arrow hui-icon--chevron-right" />
      </view>
      <view class="nav__row" hover-class="hui-press" @tap="goMyVideos">
        <view class="hui-icon nav__icon hui-icon--video" />
        <text class="nav__text">我的视频</text>
        <view class="hui-icon is-sm nav__arrow hui-icon--chevron-right" />
      </view>
      <view class="nav__row" hover-class="hui-press" @tap="goVideoFavorites">
        <view class="hui-icon nav__icon hui-icon--collect" />
        <text class="nav__text">视频收藏</text>
        <view class="hui-icon is-sm nav__arrow hui-icon--chevron-right" />
      </view>
      <view class="nav__row" hover-class="hui-press" @tap="goActivity('likes')">
        <view class="hui-icon nav__icon hui-icon--like" />
        <text class="nav__text">我的点赞</text>
        <text v-if="likeBadge" class="nav__badge">{{ likeBadge }}</text>
        <view class="hui-icon is-sm nav__arrow hui-icon--chevron-right" />
      </view>
      <view class="nav__row" hover-class="hui-press" @tap="goActivity('favorites')">
        <view class="hui-icon nav__icon hui-icon--collect" />
        <text class="nav__text">我的收藏</text>
        <text v-if="favoriteBadge" class="nav__badge">{{ favoriteBadge }}</text>
        <view class="hui-icon is-sm nav__arrow hui-icon--chevron-right" />
      </view>
      <view class="nav__row" hover-class="hui-press" @tap="goFolders">
        <view class="hui-icon nav__icon hui-icon--folder" />
        <text class="nav__text">收藏夹</text>
        <view class="hui-icon is-sm nav__arrow hui-icon--chevron-right" />
      </view>
      <view class="nav__row" hover-class="hui-press" @tap="goActivity('history')">
        <view class="hui-icon nav__icon hui-icon--clock" />
        <text class="nav__text">浏览历史</text>
        <text v-if="historyBadge" class="nav__badge">{{ historyBadge }}</text>
        <view class="hui-icon is-sm nav__arrow hui-icon--chevron-right" />
      </view>
      <view class="nav__row" hover-class="hui-press" @tap="goReplies">
        <view class="hui-icon nav__icon hui-icon--comment" />
        <text class="nav__text">我的回复</text>
        <text v-if="replyBadge" class="nav__badge">{{ replyBadge }}</text>
        <view class="hui-icon is-sm nav__arrow hui-icon--chevron-right" />
      </view>
      <view class="nav__row" hover-class="hui-press" @tap="goBoards">
        <view class="hui-icon nav__icon hui-icon--forum" />
        <text class="nav__text">论坛专区</text>
        <view class="hui-icon is-sm nav__arrow hui-icon--chevron-right" />
      </view>
    </view>

    <view class="nav">
      <text class="nav__caption">会员与商城</text>
      <view class="nav__row" hover-class="hui-press" @tap="goMember">
        <view class="hui-icon nav__icon hui-icon--user" />
        <text class="nav__text">会员中心</text>
        <text v-if="memberBrief" class="nav__sub hui-ellipsis">{{ memberBrief }}</text>
        <view class="hui-icon is-sm nav__arrow hui-icon--chevron-right" />
      </view>
      <view class="nav__row" hover-class="hui-press" @tap="goMall">
        <view class="hui-glyph nav__glyph icon-shangcheng" />
        <text class="nav__text">商城首页</text>
        <view class="hui-icon is-sm nav__arrow hui-icon--chevron-right" />
      </view>
      <view class="nav__row" hover-class="hui-press" @tap="goMallOrders">
        <view class="hui-icon nav__icon hui-icon--doc" />
        <text class="nav__text">我的订单</text>
        <view class="hui-icon is-sm nav__arrow hui-icon--chevron-right" />
      </view>
      <view class="nav__row" hover-class="hui-press" @tap="goMallAfterSales">
        <view class="hui-icon nav__icon hui-icon--undo" />
        <text class="nav__text">售后记录</text>
        <view class="hui-icon is-sm nav__arrow hui-icon--chevron-right" />
      </view>
      <view class="nav__row" hover-class="hui-press" @tap="goMallCart">
        <view class="hui-icon nav__icon hui-icon--cart" />
        <text class="nav__text">购物车</text>
        <view class="hui-icon is-sm nav__arrow hui-icon--chevron-right" />
      </view>
      <view class="nav__row" hover-class="hui-press" @tap="goMallFavorites">
        <view class="hui-icon nav__icon hui-icon--collect" />
        <text class="nav__text">商品收藏</text>
        <view class="hui-icon is-sm nav__arrow hui-icon--chevron-right" />
      </view>
      <view class="nav__row" hover-class="hui-press" @tap="goMallAddresses">
        <view class="hui-glyph nav__glyph icon-weizhi" />
        <text class="nav__text">我的收货地址</text>
        <view class="hui-icon is-sm nav__arrow hui-icon--chevron-right" />
      </view>
    </view>

    <view class="nav">
      <text class="nav__caption">关系与发现</text>
      <view class="nav__row" hover-class="hui-press" @tap="goFriends">
        <view class="hui-icon nav__icon hui-icon--users" />
        <text class="nav__text">好友</text>
        <view class="hui-icon is-sm nav__arrow hui-icon--chevron-right" />
      </view>
      <view class="nav__row" hover-class="hui-press" @tap="goContactGroups">
        <view class="hui-icon nav__icon hui-icon--setting" />
        <text class="nav__text">联系人分组</text>
        <view class="hui-icon is-sm nav__arrow hui-icon--chevron-right" />
      </view>
      <view class="nav__row" hover-class="hui-press" @tap="goFriendRequests">
        <view class="hui-icon nav__icon hui-icon--user-add" />
        <text class="nav__text">好友申请</text>
        <view class="hui-icon is-sm nav__arrow hui-icon--chevron-right" />
      </view>
      <view class="nav__row" hover-class="hui-press" @tap="goFindUsers">
        <view class="hui-icon nav__icon hui-icon--user-add" />
        <text class="nav__text">发现用户</text>
        <view class="hui-icon is-sm nav__arrow hui-icon--chevron-right" />
      </view>
      <view class="nav__row" hover-class="hui-press" @tap="goBlogIndex">
        <view class="hui-icon nav__icon hui-icon--doc" />
        <text class="nav__text">博客</text>
        <view class="hui-icon is-sm nav__arrow hui-icon--chevron-right" />
      </view>
      <view class="nav__row" hover-class="hui-press" @tap="goDiscover">
        <view class="hui-icon nav__icon hui-icon--hot" />
        <text class="nav__text">推荐内容</text>
        <view class="hui-icon is-sm nav__arrow hui-icon--chevron-right" />
      </view>
      <view class="nav__row" hover-class="hui-press" @tap="goBlocks">
        <view class="hui-icon nav__icon hui-icon--lock" />
        <text class="nav__text">黑名单</text>
        <view class="hui-icon is-sm nav__arrow hui-icon--chevron-right" />
      </view>
    </view>

    <view class="nav">
      <text class="nav__caption">网盘文件</text>
      <view class="nav__row" hover-class="hui-press" @tap="goDisk">
        <view class="hui-icon nav__icon hui-icon--folder" />
        <text class="nav__text">我的网盘</text>
        <view class="hui-icon is-sm nav__arrow hui-icon--chevron-right" />
      </view>
      <view class="nav__row" hover-class="hui-press" @tap="goShares">
        <view class="hui-glyph nav__glyph icon-fenxiang" />
        <text class="nav__text">我的分享</text>
        <view class="hui-icon is-sm nav__arrow hui-icon--chevron-right" />
      </view>
      <view class="nav__row" hover-class="hui-press" @tap="goShareExtract">
        <view class="hui-glyph nav__glyph icon-down" />
        <text class="nav__text">分享提取</text>
        <view class="hui-icon is-sm nav__arrow hui-icon--chevron-right" />
      </view>
      <view class="nav__row" hover-class="hui-press" @tap="goRecycleBin">
        <view class="hui-glyph nav__glyph icon-shanchu" />
        <text class="nav__text">回收站</text>
        <view class="hui-icon is-sm nav__arrow hui-icon--chevron-right" />
      </view>
    </view>

    <view class="nav">
      <text class="nav__caption">消息与账号</text>
      <view class="nav__row" hover-class="hui-press" @tap="goNotifications">
        <view class="hui-icon nav__icon hui-icon--bell" />
        <text class="nav__text">通知中心</text>
        <text v-if="unreadText" class="nav__badge">{{ unreadText }}</text>
        <view class="hui-icon is-sm nav__arrow hui-icon--chevron-right" />
      </view>
      <view class="nav__row" hover-class="hui-press" @tap="goRooms">
        <view class="hui-icon nav__icon hui-icon--mail" />
        <text class="nav__text">聊天室广场</text>
        <view class="hui-icon is-sm nav__arrow hui-icon--chevron-right" />
      </view>
      <view class="nav__row" hover-class="hui-press" @tap="goProfileEdit">
        <view class="hui-icon nav__icon hui-icon--user" />
        <text class="nav__text">个人资料</text>
        <view class="hui-icon is-sm nav__arrow hui-icon--chevron-right" />
      </view>
      <view class="nav__row" hover-class="hui-press" @tap="goSecurity">
        <view class="hui-icon nav__icon hui-icon--lock" />
        <text class="nav__text">账号安全</text>
        <view class="hui-icon is-sm nav__arrow hui-icon--chevron-right" />
      </view>
      <view class="nav__row" hover-class="hui-press" @tap="goDiagnose">
        <view class="hui-icon nav__icon hui-icon--refresh" />
        <text class="nav__text">开发环境诊断</text>
        <view class="hui-icon is-sm nav__arrow hui-icon--chevron-right" />
      </view>
    </view>

    <view class="panel">
      <view class="panel__head">
        <view class="hui-icon is-sm panel__head-icon hui-icon--setting" />
        <text class="panel__title">会话与环境</text>
      </view>
      <view class="panel__row">
        <text class="panel__label">Access Token</text>
        <text class="panel__value">{{ accessTokenMask }}</text>
      </view>
      <view class="panel__row">
        <text class="panel__label">Access 到期</text>
        <text class="panel__value">{{ formatTime(authStore.accessTokenExpiresAt) }}</text>
      </view>
      <view class="panel__row">
        <text class="panel__label">Refresh 到期</text>
        <text class="panel__value">{{ formatTime(authStore.refreshTokenExpiresAt) }}</text>
      </view>
      <view class="panel__row">
        <text class="panel__label">环境</text>
        <text class="panel__value">{{ ENV_NAME }}</text>
      </view>
      <view class="panel__row">
        <text class="panel__label">API 地址</text>
        <text class="panel__value">{{ API_BASE_URL || '未配置' }}</text>
      </view>
      <view class="panel__row">
        <text class="panel__label">运行平台</text>
        <text class="panel__value">{{ PLATFORM }}</text>
      </view>
    </view>

    <template v-if="authStore.isLogin">
      <button class="action" :loading="refreshing" @tap="onRefresh">刷新 Token</button>
      <button class="action action--danger" @tap="onLogout">退出登录</button>
    </template>
  </view>
</template>

<script setup lang="ts">
import { computed, ref } from 'vue';
import { onShow } from '@dcloudio/uni-app';
import { API_BASE_URL, ENV_NAME } from '@/config';
import { getProfile, type UserProfile } from '@/api/user';
import { getMemberProfile } from '@/api/member';
import { listSubscriptions } from '@/api/podcast';
import { formatMoney } from '@/utils/mall';
import { useActivityCounts } from '@/composables/use-activity-counts';
import { formatActivityBadge, totalOf } from '@/utils/activity-count';
import { useNotificationBadge } from '@/composables/use-notification-badge';
import { PLATFORM } from '@/platform';
import { useAuthStore } from '@/stores/auth';
import { useUsersStore } from '@/stores/users';
import { LOGIN_PAGE, navigateTo, switchTab } from '@/utils/navigate';
import { requireLogin } from '@/utils/auth-guard';
import { maskToken } from '@/utils/token';
import { showConfirm, showToast } from '@/utils/ui';

const authStore = useAuthStore();
const users = useUsersStore();
const { unreadCount, refreshBadge } = useNotificationBadge();
const { likes, favorites, history, replies, loadCounts, reset: resetActivityCounts } = useActivityCounts();
const refreshing = ref(false);
const profile = ref<UserProfile | null>(null);
const memberBrief = ref('');
/** 播客订阅摘要，入口副标题用；取 subscriptions 最小页的总数，不拉整列表。 */
const podcastBrief = ref('');
const minePagePath = '/pages/mine/mine';

const accessTokenMask = computed(() => maskToken(authStore.accessToken));

/** null 表示未读数还没拿到，此时不显示徽章而不是显示 0。 */
const unreadText = computed(() => {
  if (!unreadCount.value) {
    return '';
  }

  return unreadCount.value > 99 ? '99+' : String(unreadCount.value);
});

/** 活动入口徽章：总数一律取服务端 totalCount，缺失或为 0 留空，不自造「未读」语义。 */
const likeBadge = computed(() => formatActivityBadge(totalOf(likes.value)));
const favoriteBadge = computed(() => formatActivityBadge(totalOf(favorites.value)));
const historyBadge = computed(() => formatActivityBadge(totalOf(history.value)));
const replyBadge = computed(() => formatActivityBadge(totalOf(replies.value)));

const displayName = computed(() => profile.value?.nickname || authStore.account || '未登录');

const displayMeta = computed(() => {
  if (!authStore.isLogin) {
    return '本地没有可用会话';
  }

  return profile.value?.bio || `@${profile.value?.account || authStore.account}`;
});

async function loadProfile(): Promise<void> {
  try {
    const result = await getProfile();
    profile.value = result;
    users.merge({
      id: result.userId,
      account: result.account,
      nickname: result.nickname,
      avatar: result.avatar,
    });
  } catch {
    profile.value = null;
  }
}

function formatTime(millis: number): string {
  if (!millis) {
    return '未知';
  }

  const date = new Date(millis);
  const pad = (value: number) => String(value).padStart(2, '0');

  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())} ${pad(date.getHours())}:${pad(date.getMinutes())}`;
}

function goLogin(): void {
  navigateTo(`${LOGIN_PAGE}?redirect=${encodeURIComponent(minePagePath)}`);
}

function goMyPosts(): void {
  if (requireLogin()) {
    navigateTo('/pages/blog/mine');
  }
}

function goDrafts(): void {
  if (requireLogin()) {
    navigateTo('/pages/me/drafts');
  }
}

function goBoards(): void {
  navigateTo('/pages/forum/boards');
}

function goMember(): void {
  if (requireLogin()) {
    navigateTo('/pages/mine/member');
  }
}

function goMall(): void {
  navigateTo('/pages/mall/index');
}

function goMallOrders(): void {
  if (requireLogin()) {
    navigateTo('/pages/mall/orders');
  }
}

function goMallAfterSales(): void {
  if (requireLogin()) {
    navigateTo('/pages/mall/after-sales');
  }
}

function goMallCart(): void {
  if (requireLogin()) {
    navigateTo('/pages/mall/cart');
  }
}

function goMallFavorites(): void {
  if (requireLogin()) {
    navigateTo('/pages/mall/favorites');
  }
}

function goMallAddresses(): void {
  if (requireLogin()) {
    navigateTo('/pages/mall/address');
  }
}

function goContactGroups(): void {
  if (requireLogin()) {
    navigateTo('/pages/social/groups');
  }
}

function goDisk(): void {
  if (requireLogin()) {
    navigateTo('/pages/disk/index');
  }
}

function goShares(): void {
  if (requireLogin()) {
    navigateTo('/pages/disk/shares');
  }
}

/** 提取他人分享不需要登录：这里只做入口跳转，可见性由服务端的分享 token 判定。 */
function goShareExtract(): void {
  navigateTo('/pages/disk/share-extract');
}

function goRecycleBin(): void {
  if (requireLogin()) {
    navigateTo('/pages/disk/recycle');
  }
}

function goBlocks(): void {
  if (requireLogin()) {
    navigateTo('/pages/social/blocks');
  }
}

function goNotifications(): void {
  if (requireLogin()) {
    navigateTo('/pages/notification/index');
  }
}

function goRooms(): void {
  if (requireLogin()) {
    navigateTo('/pages/chat/rooms');
  }
}

function goMyTopics(): void {
  if (requireLogin()) {
    navigateTo('/pages/forum/mine');
  }
}

function goBlogFavorites(): void {
  if (requireLogin()) {
    navigateTo('/pages/blog/favorites');
  }
}

function goForumFavorites(): void {
  if (requireLogin()) {
    navigateTo('/pages/forum/favorites');
  }
}

function goMySpace(): void {
  if (requireLogin()) {
    navigateTo(`/pages/space/user?userId=${authStore.userId}`);
  }
}

function goMyPodcasts(): void {
  if (requireLogin()) {
    navigateTo('/pages/podcast/mine');
  }
}

function goPodcastSubs(): void {
  if (requireLogin()) {
    navigateTo('/pages/podcast/index?scope=subscriptions');
  }
}

function goMyVideos(): void {
  if (requireLogin()) {
    navigateTo('/pages/video/mine');
  }
}

function goVideoFavorites(): void {
  if (requireLogin()) {
    navigateTo('/pages/video/favorites');
  }
}

function goFriends(): void {
  if (requireLogin()) {
    navigateTo('/pages/social/friends');
  }
}

function goFriendRequests(): void {
  if (requireLogin()) {
    navigateTo('/pages/social/requests');
  }
}

function goFindUsers(): void {
  if (requireLogin()) {
    navigateTo('/pages/social/find');
  }
}

/** 推荐流已提为 tabBar 首页，只能用 switchTab；游客也可浏览，不再 requireLogin。 */
function goDiscover(): void {
  switchTab('/pages/discover/index');
}

/** 博客已退出 tabBar，入口保留在这里，用 navigateTo 进入。 */
function goBlogIndex(): void {
  navigateTo('/pages/blog/index');
}

/** `kind` 只决定初始页签，页面内切换不再回传，所以入口拼在 query 上。 */
function goActivity(kind: 'likes' | 'favorites' | 'history'): void {
  if (requireLogin()) {
    navigateTo(`/pages/me/activity?kind=${kind}`);
  }
}

function goFolders(): void {
  if (requireLogin()) {
    navigateTo('/pages/me/folders');
  }
}

function goReplies(): void {
  if (requireLogin()) {
    navigateTo('/pages/me/replies');
  }
}

function goProfileEdit(): void {
  if (requireLogin()) {
    navigateTo('/pages/profile/edit');
  }
}

function goSecurity(): void {
  if (requireLogin()) {
    navigateTo('/pages/mine/security');
  }
}

function goDiagnose(): void {
  navigateTo('/pages/index/index');
}

async function onRefresh(): Promise<void> {
  refreshing.value = true;

  const refreshed = await authStore.refresh();
  showToast(refreshed ? 'Token 已刷新' : '刷新失败，请重新登录');
  refreshing.value = false;
}

async function onLogout(): Promise<void> {
  const confirmed = await showConfirm('退出后需要重新登录，确认退出？');
  if (!confirmed) {
    return;
  }

  await authStore.logout();
  profile.value = null;
  resetActivityCounts();
  await refreshBadge();
  showToast('已退出登录');
}

/** 会员中心副标题只展示服务端摘要，拿不到时留空而不是显示假数据。 */
async function loadMemberBrief(): Promise<void> {
  try {
    const member = await getMemberProfile();
    memberBrief.value = `¥${formatMoney(member.balance)} · ${member.points} 积分 · ${member.checkedInToday ? '已签到' : '未签到'}`;
  } catch {
    memberBrief.value = '';
  }
}

/** 播客入口副标题对齐 H5：有订阅报数量，没有提示去订阅。 */
async function loadPodcastBrief(): Promise<void> {
  try {
    const page = await listSubscriptions(1, 1);
    podcastBrief.value = page.totalCount ? `订阅了 ${page.totalCount} 个专辑` : '还没有订阅播客';
  } catch {
    podcastBrief.value = '';
  }
}

/** 编辑资料返回后要立刻看到新的昵称头像，所以每次显示都重新拉。 */
onShow(() => {
  if (authStore.isLogin) {
    void loadProfile();
    void loadMemberBrief();
    void loadPodcastBrief();
    void loadCounts();
  } else {
    memberBrief.value = '';
    podcastBrief.value = '';
    resetActivityCounts();
  }

  void refreshBadge();
});
</script>

<style lang="scss" scoped>
.page {
  padding-bottom: $hui-spacing-xl;
}

/* 身份区用主色实底，卡片浮在它下沿上，避免整页平铺白块的观感 */
.hero {
  padding: $hui-spacing-lg $hui-gap-page-x $hui-spacing-xl;
  background-color: $hui-color-primary;

  &__row {
    display: flex;
    align-items: center;
  }

  &__avatar {
    flex-shrink: 0;
    border: 4rpx solid rgba(255, 255, 255, 0.6);

    &--empty {
      display: flex;
      align-items: center;
      justify-content: center;
      width: 120rpx;
      height: 120rpx;
      background-color: $hui-color-primary-dark;
      border-radius: 50%;
    }
  }

  &__info {
    flex: 1;
    min-width: 0;
    margin-left: $hui-spacing-base;
  }

  &__name {
    display: block;
    overflow: hidden;
    white-space: nowrap;
    text-overflow: ellipsis;
    font-size: $hui-font-size-xl;
    font-weight: $hui-font-weight-semibold;
    line-height: $hui-line-height-tight;
    color: $hui-text-color-inverse;
  }

  &__meta {
    display: block;
    overflow: hidden;
    margin-top: $hui-spacing-xs;
    font-size: $hui-font-size-sm;
    color: rgba(255, 255, 255, 0.82);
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
    font-weight: $hui-font-weight-medium;
    color: $hui-color-primary-text;
    background-color: $hui-text-color-inverse;
    border-radius: $hui-radius-pill;
  }
}

.nav {
  margin: 0 $hui-gap-page-x $hui-spacing-sm;
  padding: 0 $hui-spacing-md;
  background-color: $hui-bg-color;
  border-radius: $hui-radius-lg;
  box-shadow: $hui-shadow-card;

  /* 第一组浮在身份区下沿上 */
  &--hero {
    margin-top: -56rpx;
  }

  &__caption {
    display: block;
    padding: $hui-spacing-md 0 $hui-spacing-xs;
    font-size: $hui-font-size-xs;
    color: $hui-text-color-secondary;
  }

  &__row {
    display: flex;
    align-items: center;
    min-height: $hui-tap-height;
    border-bottom: $hui-hairline;

    &:last-child {
      border-bottom: none;
    }
  }

  &__icon {
    width: 36rpx;
    height: 36rpx;
    margin-right: $hui-spacing-sm;
  }

  /* iconfont 字形按字号缩放，和 hui-icon 的 36rpx 图形保持同一视觉重量 */
  &__glyph {
    width: 36rpx;
    margin-right: $hui-spacing-sm;
    font-size: 36rpx;
    color: $hui-text-color-secondary;
  }

  &__text {
    flex: 1;
    min-width: 0;
    font-size: $hui-font-size-base;
    color: $hui-text-color;
  }

  /* 行内副标题：余额 / 积分这类实时摘要，超长截断不挤压箭头 */
  &__sub {
    flex-shrink: 1;
    max-width: 320rpx;
    margin-right: $hui-spacing-xs;
    font-size: $hui-font-size-xs;
    text-align: right;
    color: $hui-text-color-secondary;
  }

  &__badge {
    flex-shrink: 0;
    margin-right: $hui-spacing-xs;
    padding: 0 $hui-spacing-sm;
    font-size: $hui-font-size-xs;
    line-height: $hui-badge-height;
    color: $hui-text-color-inverse;
    background-color: $hui-color-primary;
    border-radius: $hui-radius-pill;
  }

  &__arrow {
    flex-shrink: 0;
    color: $hui-text-color-placeholder;
  }
}

.panel {
  margin: 0 $hui-gap-page-x $hui-spacing-base;
  padding: $hui-spacing-md;
  background-color: $hui-bg-color;
  border-radius: $hui-radius-lg;

  &__head {
    display: flex;
    align-items: center;
    margin-bottom: $hui-spacing-xs;
  }

  &__head-icon {
    margin-right: $hui-spacing-xs;
  }

  &__title {
    font-size: $hui-font-size-lg;
    font-weight: $hui-font-weight-semibold;
    color: $hui-text-color;
  }

  &__row {
    display: flex;
    flex-direction: row;
    align-items: center;
    justify-content: space-between;
    min-height: 72rpx;
    padding: $hui-spacing-xs 0;
    border-bottom: $hui-hairline;

    &:last-child {
      border-bottom: none;
    }
  }

  &__label {
    margin-right: $hui-spacing-base;
    font-size: $hui-font-size-sm;
    color: $hui-text-color-secondary;
  }

  &__value {
    max-width: 440rpx;
    font-size: $hui-font-size-sm;
    text-align: right;
    color: $hui-text-color;
  }
}

.action {
  margin: 0 $hui-gap-page-x $hui-spacing-sm;
  height: $hui-tap-height;
  line-height: $hui-tap-height;
  font-size: $hui-font-size-base;
  font-weight: $hui-font-weight-medium;
  color: $hui-text-color-inverse;
  background-color: $hui-color-primary;
  border-radius: $hui-radius-pill;

  &::after {
    border: none;
  }

  &--danger {
    color: $hui-color-danger;
    background-color: $hui-bg-color;
    border: 2rpx solid $hui-color-danger;
  }
}
</style>
