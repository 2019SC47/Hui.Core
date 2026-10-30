<template>
  <view class="security">
    <view class="card">
      <text class="card__title">修改密码</text>
      <view class="field hui-row-line">
        <text class="field__label">当前密码</text>
        <input
          v-model="currentPassword"
          class="field__input"
          :password="true"
          placeholder="请输入当前密码"
          placeholder-class="field__placeholder"
        />
      </view>
      <view class="field hui-row-line">
        <text class="field__label">新密码</text>
        <input
          v-model="newPassword"
          class="field__input"
          :password="true"
          :maxlength="PASSWORD_MAX_LENGTH"
          placeholder="6～128 位"
          placeholder-class="field__placeholder"
        />
      </view>
      <view class="field">
        <text class="field__label">确认新密码</text>
        <input
          v-model="confirmPassword"
          class="field__input"
          :password="true"
          :maxlength="PASSWORD_MAX_LENGTH"
          placeholder="再次输入新密码"
          placeholder-class="field__placeholder"
        />
      </view>

      <!-- 校验错误靠近字段显示，不只弹 toast -->
      <text v-if="passwordError" class="card__error">{{ passwordError }}</text>

      <view
        class="submit"
        :class="{ 'submit--busy': changing }"
        hover-class="hui-press-dark"
        @tap="submitChangePassword"
      >
        {{ changing ? '提交中…' : '修改密码' }}
      </view>
    </view>

    <view class="card">
      <view class="cell" hover-class="hui-press" @tap="submitLogoutAll">
        <view class="cell__main">
          <text class="cell__title">下线其他设备</text>
          <text class="cell__hint">撤销所有设备的登录续期；其他设备会立刻失效，当前设备在本次会话到期前仍可正常使用，到期后需重新登录。</text>
        </view>
        <text class="cell__action" :class="{ 'cell__action--busy': loggingOut }">
          {{ loggingOut ? '处理中…' : '下线' }}
        </text>
      </view>
    </view>

    <view class="card">
      <text class="card__title">注销账号</text>
      <view class="field">
        <text class="field__label">当前密码</text>
        <input
          v-model="deactivatePassword"
          class="field__input"
          :password="true"
          placeholder="输入当前密码以确认注销"
          placeholder-class="field__placeholder"
        />
      </view>

      <text v-if="deactivateError" class="card__error">{{ deactivateError }}</text>
      <!-- 内部工作账号被服务端拒绝、且没有用户端恢复接口，这两条边界要写在按钮之前 -->
      <text class="card__note">仅互联网账号可在用户端注销；内部工作账号会被服务端拒绝，请联系管理员。注销后无法在本端自助恢复。</text>

      <view
        class="submit submit--danger"
        :class="{ 'submit--busy': deactivating }"
        hover-class="hui-press-dark"
        @tap="submitDeactivate"
      >
        {{ deactivating ? '提交中…' : '注销账号' }}
      </view>
    </view>
  </view>
</template>

<script setup lang="ts">
import { ref } from 'vue';
import { onLoad } from '@dcloudio/uni-app';
import { changePassword, deactivateAccount, logoutAll } from '@/api/auth';
import { useAuthStore } from '@/stores/auth';
import { LOGIN_PAGE, navigateBack } from '@/utils/navigate';
import { requireLogin } from '@/utils/auth-guard';
import { showConfirm, showToast, toastError } from '@/utils/ui';
import { clearNotificationBadge } from '@/utils/notification-badge';
import { DEACTIVATE_NOTICE, PASSWORD_MAX_LENGTH, validateChangePassword } from '@/utils/security';

const authStore = useAuthStore();

const currentPassword = ref('');
const newPassword = ref('');
const confirmPassword = ref('');
const passwordError = ref('');
const changing = ref(false);
const loggingOut = ref(false);
const deactivatePassword = ref('');
const deactivateError = ref('');
const deactivating = ref(false);

onLoad(() => {
  if (!requireLogin()) {
    navigateBack();
  }
});

/**
 * Core 改密成功后会删掉该用户全部 Refresh Token（含本机），
 * 当前 Access Token 只能自然过期。所以要么现在重新登录，要么接受到期后被要求登录，
 * 提示按这个真实语义写，不给「不影响当前使用」的假保证。
 */
async function submitChangePassword(): Promise<void> {
  if (changing.value) {
    return;
  }

  const message = validateChangePassword(currentPassword.value, newPassword.value, confirmPassword.value);
  passwordError.value = message;
  if (message) {
    return;
  }

  changing.value = true;
  try {
    await changePassword(currentPassword.value, newPassword.value);
    currentPassword.value = '';
    newPassword.value = '';
    confirmPassword.value = '';

    const reloginNow = await showConfirm(
      '密码已修改。为了安全，所有设备（包括当前设备）的登录续期都已失效，当前会话到期后需要重新登录。是否立即重新登录？',
      '修改成功'
    );
    if (reloginNow) {
      await authStore.logout();
      clearNotificationBadge();
      uni.reLaunch({ url: LOGIN_PAGE });
    } else {
      showToast('修改成功，会话到期后需重新登录', 'success');
    }
  } catch (error) {
    toastError(error, '修改失败');
  } finally {
    changing.value = false;
  }
}

/** logout-all 撤销的是全部 Refresh Token，文案不能承诺「当前设备不受影响」。 */
async function submitLogoutAll(): Promise<void> {
  if (loggingOut.value) {
    return;
  }

  const accepted = await showConfirm(
    '所有设备的登录续期都会失效：其他设备无法继续使用；当前设备在本次登录凭据到期前仍可正常使用，到期后需要重新登录。',
    '下线其他设备'
  );
  if (!accepted) {
    return;
  }

  loggingOut.value = true;
  try {
    await logoutAll();
    showToast('已下线所有设备的登录续期', 'success');
  } catch (error) {
    toastError(error, '操作失败');
  } finally {
    loggingOut.value = false;
  }
}

/**
 * 注销只改状态、撤销 Refresh Token 并移出搜索索引，当前 Access Token 还会有效到自然过期，
 * 所以本机登录态必须由页面自己清掉并跳回登录页，不能等请求层报 401 再处理。
 */
async function submitDeactivate(): Promise<void> {
  if (deactivating.value) {
    return;
  }

  if (!deactivatePassword.value) {
    deactivateError.value = '请输入当前密码';
    return;
  }

  deactivateError.value = '';

  const accepted = await showConfirm(
    '注销后账号状态变为已注销，所有设备的登录续期都会被撤销，你也会从现在起被别人搜不到。资料与已发布内容不会删除，但本端没有自助恢复入口，只能联系管理员处理。',
    '注销账号'
  );
  if (!accepted) {
    return;
  }

  deactivating.value = true;
  try {
    await deactivateAccount(deactivatePassword.value);
    deactivatePassword.value = '';
    authStore.reset();
    clearNotificationBadge();
    showToast(DEACTIVATE_NOTICE);
    uni.reLaunch({ url: LOGIN_PAGE });
  } catch (error) {
    toastError(error, '注销失败');
  } finally {
    deactivating.value = false;
  }
}
</script>

<style lang="scss" scoped>
.security {
  min-height: 100vh;
  padding: $hui-spacing-sm $hui-gap-page-x $hui-spacing-xl;
  background: $hui-bg-color-page;
}

.card {
  padding: $hui-spacing-md;
  margin-bottom: $hui-spacing-sm;
  background: $hui-bg-color;
  border-radius: $hui-radius-lg;
  box-shadow: $hui-shadow-card;

  &__title {
    display: block;
    margin-bottom: $hui-spacing-xs;
    font-size: $hui-font-size-lg;
    font-weight: $hui-font-weight-semibold;
    color: $hui-text-color;
  }

  &__error {
    display: block;
    margin-top: $hui-spacing-xs;
    font-size: $hui-font-size-xs;
    color: $hui-color-danger;
  }

  &__note {
    display: block;
    margin-top: $hui-spacing-xs;
    font-size: $hui-font-size-xs;
    line-height: $hui-line-height-base;
    color: $hui-text-color-secondary;
  }
}

.field {
  display: flex;
  align-items: center;
  min-height: $hui-tap-height;

  &__label {
    flex-shrink: 0;
    width: 200rpx;
    font-size: $hui-font-size-base;
    color: $hui-text-color;
  }

  &__input {
    flex: 1;
    min-width: 0;
    height: $hui-tap-height;
    font-size: $hui-font-size-base;
    color: $hui-text-color;
  }

  &__placeholder {
    color: $hui-text-color-placeholder;
  }
}

.submit {
  display: flex;
  align-items: center;
  justify-content: center;
  height: $hui-tap-height;
  margin-top: $hui-spacing-base;
  font-size: $hui-font-size-base;
  font-weight: $hui-font-weight-medium;
  color: $hui-text-color-inverse;
  background: $hui-color-primary;
  border-radius: $hui-radius-pill;

  &--busy {
    background: $hui-color-primary-dark;
  }

  &--danger {
    background: $hui-color-danger;
  }

  &--danger#{&}--busy {
    background: $hui-color-danger-dark;
  }
}

.cell {
  display: flex;
  align-items: center;

  &__main {
    flex: 1;
    min-width: 0;
    padding: $hui-spacing-sm 0;
  }

  &__title {
    display: block;
    font-size: $hui-font-size-base;
    font-weight: $hui-font-weight-medium;
    color: $hui-text-color;
  }

  &__hint {
    display: block;
    margin-top: $hui-spacing-xs;
    font-size: $hui-font-size-xs;
    line-height: $hui-line-height-base;
    color: $hui-text-color-secondary;
  }

  &__action {
    display: flex;
    align-items: center;
    justify-content: center;
    flex-shrink: 0;
    min-width: 128rpx;
    min-height: $hui-tap-height;
    padding: 0 $hui-spacing-base;
    font-size: $hui-font-size-base;
    font-weight: $hui-font-weight-medium;
    color: $hui-color-danger;
    border: 2rpx solid $hui-color-danger;
    border-radius: $hui-radius-pill;

    &--busy {
      opacity: 0.6;
    }
  }
}
</style>
