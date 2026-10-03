<script setup lang="ts">
import { showConfirmDialog, showToast } from 'vant';
import { ref } from 'vue';
import { useRouter } from 'vue-router';

import * as authApi from '@/api/modules/auth';
import { useNavBack } from '@/composables/useNavBack';
import { useAuthStore } from '@/stores/auth';
import {
  DEACTIVATE_NOTICE,
  LOGOUT_ALL_NOTICE,
  PASSWORD_CHANGED_NOTICE,
  PASSWORD_MAX_LENGTH,
  PASSWORD_MIN_LENGTH,
  passwordChangeError,
} from '@/utils/security';

const router = useRouter();
const goBack = useNavBack();
const auth = useAuthStore();

const currentPassword = ref('');
const newPassword = ref('');
const confirmPassword = ref('');
const passwordError = ref('');
const saving = ref(false);
const revoking = ref(false);
const deactivatePassword = ref('');
const deactivateError = ref('');
const deactivating = ref(false);

function resetForm() {
  currentPassword.value = '';
  newPassword.value = '';
  confirmPassword.value = '';
  passwordError.value = '';
}

async function savePassword() {
  if (saving.value) return;
  const error = passwordChangeError(currentPassword.value, newPassword.value)
    || (newPassword.value !== confirmPassword.value ? '两次输入的新密码不一致。' : '');
  if (error) {
    passwordError.value = error;
    return;
  }
  passwordError.value = '';
  saving.value = true;
  const changed = await authApi
    .changePassword(currentPassword.value, newPassword.value)
    .then(() => true, () => false);
  saving.value = false;
  if (!changed) return;
  // Core 改密会删掉全部 Refresh Token，本机续期同样会失败，表单必须清空不能再拿旧密码提交
  resetForm();
  showToast(PASSWORD_CHANGED_NOTICE);
}

async function logoutAll() {
  if (revoking.value) return;
  try {
    await showConfirmDialog({
      title: '下线其它设备',
      message: '撤销该账号全部登录凭证。其它设备当前页面还能用一会儿，但之后需要重新登录；本机续期时同样会被要求重新登录。',
      confirmButtonText: '确认撤销',
      confirmButtonColor: '#ee0a24',
    });
  } catch {
    return;
  }
  revoking.value = true;
  const done = await authApi.logoutAll().then(() => true, () => false);
  revoking.value = false;
  if (!done) return;
  showToast(LOGOUT_ALL_NOTICE);
}

/** 服务端按当前密码校验后只改状态、撤销刷新令牌，客户端必须自己清本地登录态并回登录页 */
async function deactivate() {
  if (deactivating.value) return;
  if (!deactivatePassword.value) {
    deactivateError.value = '请输入当前密码。';
    return;
  }
  deactivateError.value = '';
  try {
    await showConfirmDialog({
      title: '注销账号',
      message:
        '账号状态会被改为不可用并撤销全部登录凭证，你会立刻退出登录。资料、登录名和已发布内容不会被物理删除，用户端也无法自行恢复，需要找回只能联系管理员。',
      confirmButtonText: '确认注销',
      confirmButtonColor: '#ee0a24',
    });
  } catch {
    return;
  }
  deactivating.value = true;
  const done = await authApi
    .deactivateAccount(deactivatePassword.value)
    .then(() => true, () => false);
  deactivating.value = false;
  if (!done) return;
  deactivatePassword.value = '';
  auth.reset();
  showToast(DEACTIVATE_NOTICE);
  void router.replace({ name: 'login' });
}
</script>

<template>
  <div class="form-page">
    <van-nav-bar title="账号安全" left-arrow fixed placeholder @click-left="goBack" />

    <div class="form-body">
      <h2 class="section-head security-head">登录密码</h2>
      <van-field
        v-model="currentPassword"
        label="当前密码"
        type="password"
        placeholder="请输入当前密码"
        autocomplete="current-password"
      />
      <van-field
        v-model="newPassword"
        label="新密码"
        type="password"
        :maxlength="PASSWORD_MAX_LENGTH"
        :placeholder="`${PASSWORD_MIN_LENGTH}-${PASSWORD_MAX_LENGTH} 个字符`"
        autocomplete="new-password"
      />
      <van-field
        v-model="confirmPassword"
        label="确认新密码"
        type="password"
        :maxlength="PASSWORD_MAX_LENGTH"
        placeholder="再次输入新密码"
        autocomplete="new-password"
        :error-message="passwordError"
      />
      <p class="security-note">修改成功后所有设备的登录凭证都会被撤销，本机在当前登录到期后需要重新登录。</p>
      <div class="form-actions">
        <van-button round block type="primary" :loading="saving" @click="savePassword">修改密码</van-button>
      </div>

      <h2 class="section-head security-head">登录设备</h2>
      <div class="row-list">
        <div class="row">
          <div class="row__main">
            <p class="row__title">下线其它设备</p>
            <p class="row__desc">撤销该账号全部刷新令牌，用于设备遗失或怀疑密码泄露</p>
          </div>
        </div>
      </div>
      <div class="form-actions">
        <van-button round block :loading="revoking" @click="logoutAll">撤销其它设备登录</van-button>
      </div>

      <h2 class="section-head security-head">注销账号</h2>
      <van-field
        v-model="deactivatePassword"
        label="当前密码"
        type="password"
        placeholder="输入当前密码以确认注销"
        autocomplete="current-password"
        :error-message="deactivateError"
      />
      <p class="security-note">仅互联网账号可在用户端注销；内部工作账号会被服务端拒绝，请联系管理员。注销后无法在本端自助恢复。</p>
      <div class="form-actions">
        <van-button round block type="danger" :loading="deactivating" @click="deactivate">注销账号</van-button>
      </div>
    </div>
  </div>
</template>

<style scoped>
.security-head {
  margin: var(--h5-gap-lg) 0 var(--h5-gap-sm);
}

.form-body .security-head:first-child {
  margin-top: 0;
}

.security-note {
  margin: 0;
  padding: var(--h5-gap-sm) var(--h5-gap-md) 0;
  color: var(--h5-text-tertiary);
  font-size: 12px;
  line-height: 18px;
}

.form-body .row-list {
  margin-top: 0;
}

.form-body .form-actions {
  padding: var(--h5-gap-md) var(--h5-gap-md) 0;
}
</style>
