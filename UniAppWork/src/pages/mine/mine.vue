<template>
  <view class="mine">
    <view class="hui-cover mine__cover">
      <text class="hui-cover__title">{{ authStore.isLogin ? authStore.account : '未登录' }}</text>
      <text class="hui-cover__sub mine__sub">内部身份 · {{ ENV_TEXT }}</text>
    </view>

    <view class="hui-sheet mine__sheet">
      <view class="info hui-row-line" v-for="row in infoRows" :key="row.label">
        <text class="info__label">{{ row.label }}</text>
        <text class="info__value">{{ row.value || '—' }}</text>
      </view>

      <view v-if="orgs.length" class="section">
        <text class="section__title">组织归属</text>
        <view
          v-for="org in orgs"
          :key="org.orgId"
          class="org hui-row-line"
          hover-class="hui-press"
          @tap="switchTo(org)"
        >
          <view class="org__meta">
            <text class="org__name hui-ellipsis">{{ org.orgName }}</text>
            <text class="org__dept hui-ellipsis">{{ org.topDeptName }} / {{ org.deptName }}</text>
          </view>
          <text v-if="isCurrentOrg(org)" class="hui-chip is-on">当前</text>
          <text v-else class="org__switch">切换</text>
        </view>
      </view>

      <view v-if="authStore.isLogin" class="section">
        <text class="section__title">账号安全</text>
        <view class="org hui-row-line" hover-class="hui-press" @tap="changeMyPassword">
          <text class="org__name">修改密码</text>
          <view class="hui-icon is-xs hui-icon--chevron-right" />
        </view>
        <view class="org hui-row-line" hover-class="hui-press" @tap="logoutOtherDevices">
          <text class="org__name">下线其他设备</text>
          <view class="hui-icon is-xs hui-icon--chevron-right" />
        </view>
      </view>

      <view v-if="authStore.isLogin" class="actions">
        <button class="actions__btn" hover-class="hui-press" @tap="refreshSession">刷新 Token</button>
        <button class="actions__btn actions__btn--danger" hover-class="hui-press" @tap="logout">
          退出登录
        </button>
      </view>
      <view v-else class="actions">
        <button class="actions__btn" hover-class="hui-press" @tap="gotoLogin()">去登录</button>
      </view>
    </view>

    <text class="mine__version">HuiWork v{{ version }}</text>
  </view>
</template>

<script setup lang="ts">
import { computed, ref } from 'vue';
import { onShow } from '@dcloudio/uni-app';
import { ENV_NAME } from '@/config';
import { getProfile, type UserProfile } from '@/api/user';
import { getAuthMe, listMyOrgs, switchOrg, type AuthMe, type InternalOrg } from '@/api/system';
import { changePassword, logoutAll } from '@/api/auth';
import { promptText } from '@/utils/ui';
import { gotoLogin, relaunchHome } from '@/utils/navigate';
import { showToast, toastError, showConfirm } from '@/utils/ui';
import { useAuthStore } from '@/stores/auth';
import type { AuthTokens } from '@/api/types';

const authStore = useAuthStore();

const version = '0.1.0';
const loginName = ref('');
const orgs = ref<InternalOrg[]>([]);
const switching = ref(false);
const me = ref<AuthMe | null>(null);
const API_BASE_URL_TEXT = ENV_NAME === 'development' ? '本地代理 /api' : '服务端配置地址';

function isCurrentOrg(org: InternalOrg): boolean {
  return org.orgId === me.value?.orgId;
}

const ENV_TEXT = computed(() => (ENV_NAME === 'production' ? '生产环境' : ENV_NAME === 'test' ? '测试环境' : '开发环境'));

const infoRows = computed(() => [
  { label: '账号', value: authStore.account },
  { label: '登录名', value: loginName.value },
  { label: '用户 ID', value: authStore.userId },
  { label: 'API 地址', value: API_BASE_URL_TEXT },
]);

onShow(() => {
  if (!authStore.isLogin) {
    loginName.value = '';
    orgs.value = [];
    me.value = null;
    return;
  }

  void getProfile()
    .then((profile: UserProfile) => {
      loginName.value = profile.loginName;
    })
    .catch(() => {
      // 资料拿不到不影响本页，账号信息来自本地会话。
    });

  void getAuthMe()
    .then((value: AuthMe) => {
      me.value = value;
    })
    .catch(() => {
      me.value = null;
    });

  // 组织归属只有内部身份才有：公开账号 403 时保持空列表即可
  void listMyOrgs()
    .then((list) => {
      orgs.value = list;
    })
    .catch(() => {
      orgs.value = [];
    });
});

/**
 * 修改密码：服务端会撤销全部 Refresh Token（含本机），改完强制回登录页。
 */
async function changeMyPassword(): Promise<void> {
  const oldPassword = await promptText('修改密码', '当前密码');
  if (oldPassword === null) {
    return;
  }
  const newPassword = await promptText('修改密码', '新密码（至少 6 位）');
  if (newPassword === null) {
    return;
  }
  if (newPassword.length < 6) {
    showToast('新密码至少 6 位');
    return;
  }

  try {
    await changePassword(oldPassword, newPassword);
    showToast('密码已修改，请重新登录', 'success');
    await authStore.logout().catch(() => undefined);
    gotoLogin();
  } catch (error) {
    toastError(error, '修改失败');
  }
}

/** 下线其他设备：撤销该账号全部 Refresh Token，本机 Access Token 到期前仍可用。 */
async function logoutOtherDevices(): Promise<void> {
  if (!(await showConfirm('将撤销其他设备上的登录状态，本设备不受影响。继续吗？'))) {
    return;
  }
  try {
    await logoutAll();
    showToast('其他设备已下线', 'success');
  } catch (error) {
    toastError(error, '操作失败');
  }
}

/** 切组织 = 换发 Token；切换后整站重启，按 AT02 清掉生产业务缓存与在途请求。 */
async function switchTo(org: InternalOrg): Promise<void> {
  if (isCurrentOrg(org) || switching.value) {
    return;
  }
  if (!(await showConfirm(`切换到「${org.orgName}」？切换后当前页面数据会重新加载。`))) {
    return;
  }

  switching.value = true;
  try {
    const tokens: AuthTokens = await switchOrg(org.orgId);
    authStore.applyNewTokens(tokens);
    showToast(`已切换到 ${org.orgName}`, 'success');
    relaunchHome();
  } catch (error) {
    toastError(error, '切换失败');
  } finally {
    switching.value = false;
  }
}

async function refreshSession(): Promise<void> {
  const refreshed = await authStore.refresh();
  showToast(refreshed ? '已刷新' : '会话已失效，请重新登录', refreshed ? 'success' : 'error');
}

async function logout(): Promise<void> {
  try {
    await authStore.logout();
    loginName.value = '';
    showToast('已退出登录', 'success');
    relaunchHome();
  } catch (error) {
    toastError(error, '退出失败');
  }
}
</script>

<style lang="scss" scoped>
.mine {
  min-height: 100vh;
  padding-bottom: calc($hui-spacing-xl + env(safe-area-inset-bottom));
  background: $hui-bg-color-page;

  &__cover {
    padding-top: calc($hui-spacing-lg + env(safe-area-inset-top));
    padding-bottom: 96rpx;
  }

  &__sub {
    margin-top: $hui-spacing-xs;
  }

  &__sheet {
    margin-top: -64rpx;
    padding: $hui-spacing-sm $hui-spacing-md;
  }

  &__version {
    display: block;
    margin-top: $hui-spacing-lg;
    font-size: $hui-font-size-xs;
    line-height: 32rpx;
    text-align: center;
    color: $hui-text-color-secondary;
  }
}

.info {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: $hui-spacing-sm;
  min-height: $hui-tap-height;

  &__label {
    flex-shrink: 0;
    font-size: $hui-font-size-sm;
    color: $hui-text-color-secondary;
  }

  &__value {
    overflow: hidden;
    font-size: $hui-font-size-sm;
    color: $hui-text-color;
    text-align: right;
    text-overflow: ellipsis;
    white-space: nowrap;
  }
}

.actions {
  display: flex;
  flex-direction: column;
  gap: $hui-spacing-sm;
  margin-top: $hui-spacing-md;

  &__btn {
    margin: 0;
    height: $hui-tap-height;
    line-height: $hui-tap-height;
    font-size: $hui-font-size-md;
    color: $hui-text-color;
    background-color: $hui-fill;
    border-radius: $hui-radius-btn;

    &::after {
      border: none;
    }

    &--danger {
      color: $hui-color-danger;
      background-color: $hui-color-danger-light;
    }
  }
}

.section {
  margin-top: $hui-spacing-md;

  &__title {
    display: block;
    margin-bottom: $hui-spacing-xs;
    font-size: $hui-font-size-sm;
    color: $hui-text-color-secondary;
  }
}

.org {
  display: flex;
  align-items: center;
  gap: $hui-spacing-sm;
  min-height: $hui-tap-height;

  &__meta {
    display: flex;
    flex: 1;
    flex-direction: column;
    gap: 2rpx;
    min-width: 0;
  }

  &__name {
    font-size: $hui-font-size-sm;
    line-height: 40rpx;
    color: $hui-text-color;
  }

  &__dept {
    font-size: $hui-font-size-xs;
    line-height: 32rpx;
    color: $hui-text-color-secondary;
  }

  &__switch {
    flex-shrink: 0;
    font-size: $hui-font-size-xs;
    color: $hui-color-primary-text;
  }
}
</style>
