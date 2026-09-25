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

    <view class="nav">
      <view class="nav__row" hover-class="hui-press" @tap="goMyPosts">
        <view class="hui-icon nav__icon hui-icon--doc" />
        <text class="nav__text">我的博客</text>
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
      <view class="nav__row" hover-class="hui-press" @tap="goFriends">
        <view class="hui-icon nav__icon hui-icon--users" />
        <text class="nav__text">好友</text>
        <view class="hui-icon is-sm nav__arrow hui-icon--chevron-right" />
      </view>
      <view class="nav__row" hover-class="hui-press" @tap="goFriendRequests">
        <view class="hui-icon nav__icon hui-icon--bell" />
        <text class="nav__text">好友申请</text>
        <view class="hui-icon is-sm nav__arrow hui-icon--chevron-right" />
      </view>
      <view class="nav__row" hover-class="hui-press" @tap="goFindUsers">
        <view class="hui-icon nav__icon hui-icon--user-add" />
        <text class="nav__text">发现用户</text>
        <view class="hui-icon is-sm nav__arrow hui-icon--chevron-right" />
      </view>
      <view class="nav__row" hover-class="hui-press" @tap="goDiagnose">
        <view class="hui-icon nav__icon hui-icon--refresh" />
        <text class="nav__text">环境诊断</text>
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
import { PLATFORM } from '@/platform';
import { useAuthStore } from '@/stores/auth';
import { useUsersStore } from '@/stores/users';
import { LOGIN_PAGE, navigateTo } from '@/utils/navigate';
import { requireLogin } from '@/utils/auth-guard';
import { maskToken } from '@/utils/token';
import { showConfirm, showToast } from '@/utils/ui';

const authStore = useAuthStore();
const users = useUsersStore();
const refreshing = ref(false);
const profile = ref<UserProfile | null>(null);
const minePagePath = '/pages/mine/mine';

const accessTokenMask = computed(() => maskToken(authStore.accessToken));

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

function goProfileEdit(): void {
  if (requireLogin()) {
    navigateTo('/pages/profile/edit');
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
  showToast('已退出登录');
}

/** 编辑资料返回后要立刻看到新的昵称头像，所以每次显示都重新拉。 */
onShow(() => {
  if (authStore.isLogin) {
    void loadProfile();
  }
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
  margin: -56rpx $hui-gap-page-x $hui-spacing-sm;
  padding: 0 $hui-spacing-md;
  background-color: $hui-bg-color;
  border-radius: $hui-radius-lg;
  box-shadow: $hui-shadow-card;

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

  &__text {
    flex: 1;
    font-size: $hui-font-size-base;
    color: $hui-text-color;
  }

  &__arrow {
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
