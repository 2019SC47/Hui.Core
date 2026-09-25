<template>
  <view class="page">
    <view class="profile">
      <user-avatar v-if="authStore.isLogin" :user-id="authStore.userId" :size="108" />
      <view class="profile__info">
        <text class="profile__name">{{ displayName }}</text>
        <text class="profile__meta">{{ displayMeta }}</text>
      </view>
      <text v-if="authStore.isLogin" class="profile__edit" @tap="goProfileEdit">编辑资料</text>
    </view>

    <view class="nav">
      <view class="nav__row" @tap="goMyPosts">
        <text class="nav__text">我的博客</text>
        <text class="nav__arrow">›</text>
      </view>
      <view class="nav__row" @tap="goMyTopics">
        <text class="nav__text">我的主题</text>
        <text class="nav__arrow">›</text>
      </view>
      <view class="nav__row" @tap="goBlogFavorites">
        <text class="nav__text">收藏的博客</text>
        <text class="nav__arrow">›</text>
      </view>
      <view class="nav__row" @tap="goForumFavorites">
        <text class="nav__text">收藏的主题</text>
        <text class="nav__arrow">›</text>
      </view>
      <view class="nav__row" @tap="goMySpace">
        <text class="nav__text">我的动态</text>
        <text class="nav__arrow">›</text>
      </view>
      <view class="nav__row" @tap="goFriends">
        <text class="nav__text">好友</text>
        <text class="nav__arrow">›</text>
      </view>
      <view class="nav__row" @tap="goFriendRequests">
        <text class="nav__text">好友申请</text>
        <text class="nav__arrow">›</text>
      </view>
      <view class="nav__row" @tap="goFindUsers">
        <text class="nav__text">发现用户</text>
        <text class="nav__arrow">›</text>
      </view>
      <view class="nav__row" @tap="goDiagnose">
        <text class="nav__text">环境诊断</text>
        <text class="nav__arrow">›</text>
      </view>
    </view>

    <view class="panel">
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

    <button v-if="!authStore.isLogin" class="action" @tap="goLogin">去登录</button>
    <template v-else>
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
  padding: $hui-spacing-base;
}

.profile {
  display: flex;
  align-items: center;
  padding: $hui-spacing-lg;
  margin-bottom: $hui-spacing-base;
  background-color: $hui-bg-color;
  border-radius: $hui-radius-base;

  &__info {
    flex: 1;
    min-width: 0;
    margin-left: $hui-spacing-base;
  }

  &__name {
    display: block;
    font-size: $hui-font-size-title;
    color: $hui-text-color;
  }

  &__meta {
    display: block;
    margin-top: $hui-spacing-sm;
    font-size: $hui-font-size-sm;
    color: $hui-text-color-secondary;
  }

  &__edit {
    margin-left: $hui-spacing-sm;
    padding: 10rpx 24rpx;
    font-size: $hui-font-size-sm;
    color: $hui-color-primary;
    background: $hui-color-primary-light;
    border-radius: $hui-radius-sm;
  }
}

.nav {
  padding: 0 $hui-spacing-base;
  margin-bottom: $hui-spacing-base;
  background-color: $hui-bg-color;
  border-radius: $hui-radius-base;

  &__row {
    display: flex;
    align-items: center;
    height: 96rpx;
    border-bottom: 2rpx solid $hui-border-color;

    &:last-child {
      border-bottom: none;
    }
  }

  &__text {
    flex: 1;
    font-size: $hui-font-size-base;
    color: $hui-text-color;
  }

  &__arrow {
    font-size: 40rpx;
    line-height: 1;
    color: $hui-text-color-placeholder;
  }
}

.panel {
  padding: 0 $hui-spacing-base;
  margin-bottom: $hui-spacing-base;
  background-color: $hui-bg-color;
  border-radius: $hui-radius-base;

  &__row {
    display: flex;
    flex-direction: row;
    justify-content: space-between;
    padding: $hui-spacing-base 0;
    border-bottom: 2rpx solid $hui-border-color;

    &:last-child {
      border-bottom: none;
    }
  }

  &__label {
    font-size: $hui-font-size-base;
    color: $hui-text-color-secondary;
  }

  &__value {
    max-width: 440rpx;
    font-size: $hui-font-size-base;
    color: $hui-text-color;
    text-align: right;
  }
}

.action {
  margin-bottom: $hui-spacing-base;
  font-size: $hui-font-size-base;
  color: $hui-text-color-inverse;
  background-color: $hui-color-primary;
  border-radius: $hui-radius-base;

  &--danger {
    color: $hui-color-danger;
    background-color: $hui-bg-color;
    border: 2rpx solid $hui-color-danger;
  }
}
</style>
