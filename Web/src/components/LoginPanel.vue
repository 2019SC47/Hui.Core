<script setup lang="ts">
import { computed, onBeforeUnmount, reactive, ref, watch } from 'vue';
import { ElMessage } from 'element-plus';
import type { FormInstance, FormRules } from 'element-plus';
import { ArrowDown, Hide, Lock, Phone, User, View } from '@element-plus/icons-vue';

import { useAuthStore } from '@/stores/auth';

withDefaults(
  defineProps<{
    showAgreement?: boolean;
    variant?: 'default' | 'dialog';
  }>(),
  {
    showAgreement: false,
    variant: 'default',
  }
);

const emit = defineEmits<{
  success: [];
  eyesChange: [closed: boolean];
  modeChange: [mode: LoginMode];
}>();

const auth = useAuthStore();

type LoginMode = 'password' | 'sms' | 'register';
const mode = ref<LoginMode>('password');

const formRef = ref<FormInstance>();
const submitting = ref(false);
const smsTimer = ref(0);
let timerId: ReturnType<typeof setInterval> | null = null;

// 密码框明文/密文与聚焦状态（用于小人闭眼彩蛋联动）
const showPassword = ref(false);
const isPasswordFocused = ref(false);

const showRegPassword = ref(false);
const isRegPasswordFocused = ref(false);

const showRegConfirmPassword = ref(false);
const isRegConfirmPasswordFocused = ref(false);

const isEyesClosed = computed(() => {
  if (mode.value === 'password') {
    return showPassword.value;
  }
  if (mode.value === 'register') {
    return showRegPassword.value || showRegConfirmPassword.value;
  }
  return false;
});

watch(
  isEyesClosed,
  (val) => {
    emit('eyesChange', val);
  },
  { immediate: true }
);

const form = reactive({
  account: '',
  loginName: '',
  nickname: '',
  password: '',
  confirmPassword: '',
  phone: '',
  smsCode: '',
});

const rules = computed<FormRules>(() => {
  if (mode.value === 'register') {
    return {
      loginName: [{ required: true, message: '请输入登录名', trigger: 'blur' }],
      password: [{ required: true, min: 6, message: '密码不能少于6位', trigger: 'blur' }],
      confirmPassword: [{ required: true, message: '请再次输入密码', trigger: 'blur' }],
    };
  }
  if (mode.value === 'sms') {
    return {
      phone: [
        { required: true, message: '请输入手机号', trigger: 'blur' },
        { pattern: /^1[3-9]\d{9}$/, message: '请输入有效的11位手机号', trigger: 'blur' },
      ],
      smsCode: [{ required: true, message: '请输入验证码', trigger: 'blur' }],
    };
  }
  return {
    account: [{ required: true, message: '请输入账号 / 手机号 / 邮箱', trigger: 'blur' }],
    password: [{ required: true, message: '请输入密码', trigger: 'blur' }],
  };
});

function switchMode(target: LoginMode) {
  mode.value = target;
  emit('modeChange', target);
  formRef.value?.clearValidate();
  showPassword.value = false;
  isPasswordFocused.value = false;
  showRegPassword.value = false;
  showRegConfirmPassword.value = false;
  isRegPasswordFocused.value = false;
  isRegConfirmPasswordFocused.value = false;
}

function handleGetSmsCode() {
  if (smsTimer.value > 0) return;
  if (!form.phone || !/^1[3-9]\d{9}$/.test(form.phone)) {
    ElMessage.warning('请先输入正确的11位手机号');
    return;
  }
  smsTimer.value = 60;
  form.smsCode = '666888';
  ElMessage.success('验证码 666888 已自动填入');
  timerId = setInterval(() => {
    smsTimer.value--;
    if (smsTimer.value <= 0) {
      if (timerId) clearInterval(timerId);
      timerId = null;
    }
  }, 1000);
}

function handleForget() {
  ElMessage.info('请联系管理员或使用账号注册重置密码');
}

function handleThirdParty(name: string) {
  ElMessage.info(`「${name}」快捷登录功能接入中`);
}

async function handleSubmit() {
  if (submitting.value) return;
  const valid = await formRef.value?.validate().catch(() => false);
  if (!valid) {
    return;
  }

  submitting.value = true;
  try {
    if (mode.value === 'register') {
      if (form.password !== form.confirmPassword) {
        ElMessage.warning('两次输入的密码不一致');
        return;
      }
      await auth.register(form.loginName, form.password, form.nickname);
      ElMessage.success('注册成功，已自动登录');
      emit('success');
    } else if (mode.value === 'sms') {
      // 演示环境：若为演示码或填入手机号，引导快捷切换或提示
      ElMessage.info('短信登录网关未接入，已自动填入账号切至密码登录');
      mode.value = 'password';
      form.account = form.phone;
    } else {
      await auth.login(form.account, form.password);
      ElMessage.success('欢迎回来');
      emit('success');
    }
  } catch (error) {
    const status = (error as { response?: { status?: number } })?.response?.status;
    if (status === 401) {
      ElMessage.error('账号或密码错误');
    } else {
      ElMessage.error('登录失败，请检查网络或稍后重试');
    }
  } finally {
    submitting.value = false;
  }
}

// 供父组件（如 LoginDialog）强制重置为默认“密码登录”状态
function resetToLogin() {
  mode.value = 'password';
  emit('modeChange', 'password');
  form.account = '';
  form.loginName = '';
  form.nickname = '';
  form.password = '';
  form.confirmPassword = '';
  form.phone = '';
  form.smsCode = '';
  showPassword.value = false;
  isPasswordFocused.value = false;
  showRegPassword.value = false;
  showRegConfirmPassword.value = false;
  isRegPasswordFocused.value = false;
  isRegConfirmPasswordFocused.value = false;
  if (timerId) {
    clearInterval(timerId);
    timerId = null;
  }
  smsTimer.value = 0;
  formRef.value?.clearValidate();
}

onBeforeUnmount(() => {
  if (timerId) clearInterval(timerId);
});

defineExpose({
  resetToLogin,
  switchMode,
  mode,
});
</script>

<template>
  <div class="login-panel" :class="{ 'is-dialog': variant === 'dialog' }">
    <!-- 顶部模式切换 Tab：密码登录 | 短信登录 -->
    <div class="tabs-header" :class="{ 'registration-header': mode === 'register' }">
      <div v-if="variant !== 'dialog' || mode !== 'register'" class="tabs-nav">
        <button
          type="button"
          class="tab-btn"
          :class="{ active: mode === 'password' }"
          @click="switchMode('password')"
        >
          密码登录
        </button>
        <span class="tab-divider">|</span>
        <button
          type="button"
          class="tab-btn"
          :class="{ active: mode === 'sms' }"
          @click="switchMode('sms')"
        >
          短信登录
        </button>
      </div>
      <h3 v-else class="register-title">注册 PEMS</h3>
      <button
        v-if="mode !== 'register' && variant !== 'dialog'"
        type="button"
        class="quick-register-link"
        @click="switchMode('register')"
      >
        快速注册
      </button>
      <button
        v-else-if="mode === 'register'"
        type="button"
        class="quick-register-link active"
        @click="switchMode('password')"
      >
        返回登录
      </button>
    </div>

    <!-- 表单主体 -->
    <el-form
      ref="formRef"
      :model="form"
      :rules="rules"
      size="large"
      @keyup.enter="handleSubmit"
    >
      <!-- 1. 密码登录表单 -->
      <template v-if="mode === 'password'">
        <div :class="{ 'credential-group': variant === 'dialog' }">
        <el-form-item prop="account">
          <el-input
            v-model="form.account"
            aria-label="账号、手机号或邮箱"
            autocomplete="username"
            placeholder="请输入账号 / 手机号 / 邮箱"
            clearable
          >
            <template #prefix>
              <span v-if="variant === 'dialog'" class="input-label">账号</span>
              <el-icon v-else class="input-icon"><User /></el-icon>
            </template>
          </el-input>
        </el-form-item>

        <el-form-item prop="password">
          <el-input
            v-model="form.password"
            aria-label="密码"
            autocomplete="current-password"
            :type="showPassword ? 'text' : 'password'"
            placeholder="请输入密码"
            @focus="isPasswordFocused = true"
            @blur="isPasswordFocused = false"
          >
            <template #prefix>
              <span v-if="variant === 'dialog'" class="input-label">密码</span>
              <el-icon v-else class="input-icon"><Lock /></el-icon>
            </template>
            <template #suffix>
              <button
                type="button"
                class="password-eye-btn"
                :title="showPassword ? '隐藏密码' : '显示密码'"
                tabindex="-1"
                @click.stop="showPassword = !showPassword"
              >
                <el-icon :size="16">
                  <View v-if="showPassword" />
                  <Hide v-else />
                </el-icon>
              </button>
              <button v-if="variant === 'dialog'" type="button" class="inline-forget" @click="handleForget">忘记密码？</button>
            </template>
          </el-input>
        </el-form-item>

        </div>
        <div v-if="variant !== 'dialog'" class="form-sub-links">
          <button type="button" class="sub-link" @click="switchMode('register')">
            还没有账号？注册
          </button>
          <button type="button" class="sub-link" @click="handleForget">
            忘记密码？
          </button>
        </div>
      </template>

      <!-- 2. 短信登录表单 -->
      <template v-else-if="mode === 'sms'">
        <el-form-item prop="phone">
          <div class="phone-input-wrap">
            <div class="area-code">
              <span>+86</span>
              <el-icon :size="12"><ArrowDown /></el-icon>
            </div>
            <div class="phone-vertical-line"></div>
            <el-input
              v-model="form.phone"
              placeholder="请输入手机号"
              clearable
              class="phone-inner-input"
            />
            <button
              type="button"
              class="sms-code-btn"
              :class="{ disabled: smsTimer > 0 }"
              :disabled="smsTimer > 0"
              @click="handleGetSmsCode"
            >
              {{ smsTimer > 0 ? `${smsTimer}s 后重发` : '获取验证码' }}
            </button>
          </div>
        </el-form-item>

        <el-form-item prop="smsCode">
          <el-input
            v-model="form.smsCode"
            placeholder="请输入验证码"
            clearable
          >
            <template #prefix>
              <el-icon class="input-icon"><Lock /></el-icon>
            </template>
          </el-input>
        </el-form-item>

        <div class="form-sub-links">
          <button type="button" class="sub-link" @click="switchMode('password')">
            使用账号密码登录
          </button>
          <button type="button" class="sub-link" @click="switchMode('register')">
            注册新账号
          </button>
        </div>
      </template>

      <!-- 3. 注册表单 -->
      <template v-else>
        <el-form-item prop="loginName">
          <el-input
            v-model="form.loginName"
            placeholder="请输入登录名 (3-32位)"
            clearable
          >
            <template #prefix>
              <el-icon class="input-icon"><User /></el-icon>
            </template>
          </el-input>
        </el-form-item>

        <el-form-item prop="nickname">
          <el-input
            v-model="form.nickname"
            placeholder="请输入昵称（可选）"
            clearable
          />
        </el-form-item>

        <el-form-item prop="password">
          <el-input
            v-model="form.password"
            :type="showRegPassword ? 'text' : 'password'"
            placeholder="请输入密码 (至少6位)"
            @focus="isRegPasswordFocused = true"
            @blur="isRegPasswordFocused = false"
          >
            <template #prefix>
              <el-icon class="input-icon"><Lock /></el-icon>
            </template>
            <template #suffix>
              <button
                type="button"
                class="password-eye-btn"
                :title="showRegPassword ? '隐藏密码' : '显示密码'"
                tabindex="-1"
                @click.stop="showRegPassword = !showRegPassword"
              >
                <el-icon :size="16">
                  <View v-if="showRegPassword" />
                  <Hide v-else />
                </el-icon>
              </button>
            </template>
          </el-input>
        </el-form-item>

        <el-form-item prop="confirmPassword">
          <el-input
            v-model="form.confirmPassword"
            :type="showRegConfirmPassword ? 'text' : 'password'"
            placeholder="请再次输入密码"
            @focus="isRegConfirmPasswordFocused = true"
            @blur="isRegConfirmPasswordFocused = false"
          >
            <template #prefix>
              <el-icon class="input-icon"><Lock /></el-icon>
            </template>
            <template #suffix>
              <button
                type="button"
                class="password-eye-btn"
                :title="showRegConfirmPassword ? '隐藏密码' : '显示密码'"
                tabindex="-1"
                @click.stop="showRegConfirmPassword = !showRegConfirmPassword"
              >
                <el-icon :size="16">
                  <View v-if="showRegConfirmPassword" />
                  <Hide v-else />
                </el-icon>
              </button>
            </template>
          </el-input>
        </el-form-item>

        <div class="form-sub-links">
          <button type="button" class="sub-link" @click="switchMode('password')">
            已有账号，返回登录
          </button>
        </div>
      </template>

      <div class="submit-actions">
        <button v-if="variant === 'dialog' && mode !== 'register'" type="button" class="register-btn" @click="switchMode('register')">注册</button>
      <button
        type="button"
        class="bili-submit-btn"
        :disabled="submitting"
        @click="handleSubmit"
      >
        <span v-if="submitting">处理中...</span>
        <span v-else-if="mode === 'register'">注册并登录</span>
        <span v-else-if="mode === 'sms'">登录 / 注册</span>
        <span v-else>登 录</span>
      </button>
      </div>
    </el-form>

    <!-- 其他方式登录（仅在登录模式下展示） -->
    <div v-if="mode !== 'register'" class="social-login-section">
      <div class="social-divider">
        <span class="line"></span>
        <span class="title">其他方式登录</span>
        <span class="line"></span>
      </div>
      <div class="social-icons">
        <button
          type="button"
          class="social-btn wechat"
          title="微信登录"
          @click="handleThirdParty('微信')"
        >
          <div class="icon-circle">
            <svg viewBox="0 0 28 28" width="18" height="18" fill="#fff">
              <path d="M10.8 4C5.9 4 2 7.3 2 11.4c0 2.4 1.4 4.5 3.5 5.8l-.9 2.7 3.2-1.6c.9.3 2 .4 3 .4.4 0 .7 0 1.1-.1-.3-.8-.5-1.7-.5-2.6 0-4.3 4.2-7.8 9.3-7.8.6 0 1.2.1 1.8.2C21.7 6.2 16.7 4 10.8 4zm-2.6 4.6c.7 0 1.3.6 1.3 1.3s-.6 1.3-1.3 1.3-1.3-.6-1.3-1.3.6-1.3 1.3-1.3zm5.2 0c.7 0 1.3.6 1.3 1.3s-.6 1.3-1.3 1.3-1.3-.6-1.3-1.3.6-1.3 1.3-1.3zm4.5 5.7c-4.2 0-7.6 2.8-7.6 6.3 0 1.9 1.1 3.7 2.8 4.8l-.7 2.2 2.6-1.3c.9.3 1.8.4 2.8.4 4.2 0 7.6-2.8 7.6-6.3.1-3.6-3.3-6.1-7.5-6.1zm-2.6 3.5c.5 0 1 .4 1 1s-.4 1-1 1-1-.4-1-1 .5-1 1-1zm4.6 0c.5 0 1 .4 1 1s-.4 1-1 1-1-.4-1-1 .4-1 1-1z" />
            </svg>
          </div>
          <span>微信登录</span>
        </button>

        <button
          type="button"
          class="social-btn weibo"
          title="微博登录"
          @click="handleThirdParty('微博')"
        >
          <div class="icon-circle">
            <svg viewBox="0 0 28 28" width="18" height="18" fill="#fff">
              <path d="M19.7 13.9c-.3-.1-.5-.2-.5-.4 0-.3.4-.6.8-.9 1.2-1.1 1.7-2.3 1.2-3.1-.7-1-2.9-.9-5.5.3 0 0-.8.4-.6-.3.4-1.3.4-2.6-.1-3.3-1.2-1.6-4.6-.3-7.5 2.8C5.2 12 3.5 14.8 3.5 17c0 3.8 4.9 6.2 10.4 6.2 6.9 0 11.4-3.9 11.4-7 0-1.9-1.5-3.1-3.6-3.7-.6.5-1.3 1-2 1.4zm-6.2 7.7c-4 0-7.2-2.1-7.2-4.6s3.2-4.6 7.2-4.6 7.2 2.1 7.2 4.6-3.2 4.6-7.2 4.6zm6.8-12.7c-.5-.2-.9.1-1 .6-.1.4.1.8.6.9 1 .3 1.7 1.2 1.7 2.2 0 .5.4.9.9.9s.9-.4.9-.9c0-1.7-1.2-3.2-3.1-3.7zm2.4-2.5c-1.3-.6-2.8-.7-4.1-.3-.5.1-.8.6-.7 1.1.1.5.6.8 1.1.7 1-.3 2.1-.2 3.1.2 1.6.7 2.6 2.1 2.8 3.8.1.5.5.9 1 .8.5-.1.9-.5.8-1-.3-2.3-1.7-4.2-4-5.3z" />
            </svg>
          </div>
          <span>微博登录</span>
        </button>

        <button
          type="button"
          class="social-btn qq"
          title="QQ登录"
          @click="handleThirdParty('QQ')"
        >
          <div class="icon-circle">
            <svg viewBox="0 0 28 28" width="18" height="18" fill="#fff">
              <path d="M22.5 17.5c-.8-1.5-1.9-2.7-2.1-4.2-.4-3.1-.4-6-2.5-7.7-2.3-1.8-5.5-1.8-7.8 0-2.1 1.7-2.1 4.6-2.5 7.7-.2 1.5-1.3 2.7-2.1 4.2-.7 1.3-.7 2.7-.1 3.5.7.9 2 1.1 3.2.7.2.9.8 1.6 1.7 1.9 1.5.5 3.3.6 4.7.6s3.2-.1 4.7-.6c.9-.3 1.5-1 1.7-1.9 1.2.4 2.5.2 3.2-.7.6-.8.6-2.2-.1-3.5z" />
            </svg>
          </div>
          <span>QQ登录</span>
        </button>
      </div>
    </div>

    <!-- 底部协议说明（默认弹窗模式下由外层弹窗全局居中展示；如独立页面使用可通过 showAgreement 开启） -->
    <div v-if="showAgreement" class="agreement-area">
      <p class="sms-note" :class="{ 'sms-note-visible': mode === 'sms' }">
        未注册过账号的手机号，我们将自动帮你注册账号
      </p>
      <p class="agreement-text">
        登录或完成注册即代表你同意
        <a href="javascript:;" class="link">用户协议</a>
        和
        <a href="javascript:;" class="link">隐私政策</a>
      </p>
    </div>
  </div>
</template>

<style scoped>
.login-panel {
  display: flex;
  flex-direction: column;
  justify-content: space-between;
  width: 100%;
  height: 100%;
  box-sizing: border-box;
}

/* 顶部 Tab 栏 */
.tabs-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  margin-bottom: 20px;
}

.tabs-nav {
  display: flex;
  align-items: center;
  gap: 12px;
}

.tab-btn {
  padding: 0;
  border: none;
  background: transparent;
  font-size: 18px;
  font-weight: 500;
  color: #334155;
  cursor: pointer;
  transition: color 0.2s;
}

.tab-btn:hover {
  color: #00aeec;
}

.tab-btn.active {
  color: #00aeec;
  font-weight: 600;
}

.tab-divider {
  font-size: 14px;
  color: #e3e5e7;
  user-select: none;
}

.quick-register-link {
  padding: 0;
  border: none;
  background: transparent;
  font-size: 13px;
  color: #9499a0;
  cursor: pointer;
  transition: color 0.2s;
}

.quick-register-link:hover,
.quick-register-link.active {
  color: #00aeec;
}

/* 输入框样式定制 */
.input-icon {
  color: #9499a0;
  font-size: 16px;
}

.password-eye-btn {
  display: flex;
  align-items: center;
  justify-content: center;
  width: 24px;
  height: 24px;
  padding: 0;
  border: none;
  background: transparent;
  color: #9499a0;
  cursor: pointer;
  transition: color 0.2s;
}

.password-eye-btn:hover {
  color: #334155;
}

:deep(.el-input__wrapper) {
  border-radius: 8px;
  box-shadow: 0 0 0 1px #e3e5e7 inset;
  background-color: #f6f7f8;
  transition: all 0.2s;
  padding: 1px 14px;
  height: 40px;
}

:deep(.el-input__wrapper:hover) {
  box-shadow: 0 0 0 1px #c9ccd0 inset;
  background-color: #fff;
}

:deep(.el-input__wrapper.is-focus) {
  box-shadow: 0 0 0 1px #00aeec inset;
  background-color: #fff;
}

:deep(.el-input__inner) {
  font-size: 14px;
  color: #334155;
}

:deep(.el-form-item) {
  margin-bottom: 18px;
  position: relative;
}

:deep(.el-form-item.is-error) {
  margin-bottom: 24px;
}

:deep(.el-form-item__error) {
  padding-top: 3px;
  font-size: 12px;
  line-height: 14px;
}

/* 短信登录组合框 */
.phone-input-wrap {
  display: flex;
  align-items: center;
  width: 100%;
  height: 40px;
  border: 1px solid #e3e5e7;
  border-radius: 8px;
  background-color: #f6f7f8;
  overflow: hidden;
  transition: border-color 0.2s, background-color 0.2s;
}

.phone-input-wrap:focus-within {
  border-color: #00aeec;
  background-color: #fff;
}

.area-code {
  display: flex;
  align-items: center;
  gap: 4px;
  padding: 0 12px;
  font-size: 14px;
  color: #334155;
  cursor: pointer;
  user-select: none;
}

.phone-vertical-line {
  width: 1px;
  height: 20px;
  background-color: #e3e5e7;
}

.phone-inner-input {
  flex: 1;
}

.phone-inner-input :deep(.el-input__wrapper) {
  background-color: transparent !important;
  box-shadow: none !important;
  height: 38px;
  padding: 0 10px;
}

.sms-code-btn {
  padding: 0 14px;
  border: none;
  background: transparent;
  font-size: 13px;
  color: #00aeec;
  cursor: pointer;
  white-space: nowrap;
  transition: color 0.2s;
}

.sms-code-btn:hover:not(.disabled) {
  color: #33bdec;
}

.sms-code-btn.disabled {
  color: #9499a0;
  cursor: not-allowed;
}

/* 辅助跳转行 */
.form-sub-links {
  display: flex;
  align-items: center;
  justify-content: space-between;
  margin: 6px 0 18px;
}

.sub-link {
  padding: 0;
  border: none;
  background: transparent;
  font-size: 12px;
  color: #9499a0;
  cursor: pointer;
  transition: color 0.2s;
}

.sub-link:hover {
  color: #00aeec;
}

/* B站主登录按钮 */
.bili-submit-btn {
  width: 100%;
  height: 42px;
  margin-top: 4px;
  border: none;
  border-radius: 8px;
  background: #00aeec;
  color: #ffffff;
  font-size: 15px;
  font-weight: 500;
  cursor: pointer;
  transition: background-color 0.2s, opacity 0.2s;
  display: flex;
  align-items: center;
  justify-content: center;
}

.bili-submit-btn:hover:not(:disabled) {
  background: #33bdec;
}

.bili-submit-btn:active:not(:disabled) {
  background: #009cd3;
}

.bili-submit-btn:disabled {
  opacity: 0.6;
  cursor: not-allowed;
}

/* 其他方式登录 */
.social-login-section {
  margin-top: 14px;
}

.social-divider {
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 12px;
  margin-bottom: 12px;
}

.social-divider .line {
  flex: 1;
  height: 1px;
  background-color: #e3e5e7;
}

.social-divider .title {
  font-size: 12px;
  color: #9499a0;
  user-select: none;
}

.social-icons {
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 28px;
}

.social-btn {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 6px;
  padding: 0;
  border: none;
  background: transparent;
  cursor: pointer;
  transition: transform 0.2s;
}

.social-btn:hover {
  transform: translateY(-2px);
}

.icon-circle {
  display: flex;
  align-items: center;
  justify-content: center;
  width: 40px;
  height: 40px;
  border-radius: 50%;
  box-shadow: 0 2px 6px rgba(0, 0, 0, 0.08);
}

.social-btn.wechat .icon-circle {
  background: #07c160;
}

.social-btn.weibo .icon-circle {
  background: #eb4243;
}

.social-btn.qq .icon-circle {
  background: #1296db;
}

.social-btn span {
  font-size: 12px;
  color: #61666d;
}

/* 底部协议与提示 */
.agreement-area {
  margin-top: 12px;
  text-align: center;
  padding: 0 45px;
  box-sizing: border-box;
}

.sms-note {
  margin: 0 0 4px;
  font-size: 12px;
  color: #9499a0;
  height: 18px;
  line-height: 18px;
  visibility: hidden;
  opacity: 0;
  transition: opacity 0.2s;
}

.sms-note.sms-note-visible {
  visibility: visible;
  opacity: 1;
}

.agreement-text {
  margin: 0;
  font-size: 12px;
  color: #9499a0;
  line-height: 18px;
}

.agreement-text .link {
  color: #00aeec;
  text-decoration: none;
}

.agreement-text .link:hover {
  text-decoration: underline;
}
.is-dialog .tabs-header { justify-content: center; margin-bottom: 28px; }
.is-dialog .tabs-nav { gap: 24px; }
.is-dialog .tab-btn { font-size: 20px; font-weight: 500; }
.is-dialog :deep(.el-input__wrapper) { height: 48px; background: #fff; padding: 0 16px; box-shadow: 0 0 0 1px #e3e5e7 inset; }
.is-dialog :deep(.el-form-item) { margin-bottom: 22px; }
.input-label { color: #18191c; margin-right: 16px; font-size: 14px; }
.inline-forget { border: 0; background: transparent; color: #00aeec; padding: 0 0 0 8px; cursor: pointer; white-space: nowrap; }
.submit-actions { display: flex; gap: 12px; }
.register-btn { flex: 1; height: 44px; margin-top: 4px; border: 1px solid #e3e5e7; border-radius: 8px; background: #fff; color: #18191c; font-size: 15px; cursor: pointer; }
.is-dialog .bili-submit-btn { flex: 1; width: auto; height: 44px; }
.is-dialog .social-login-section { margin-top: 26px; }
.is-dialog .social-divider .line { display: none; }
.is-dialog .social-icons { gap: 32px; }
.is-dialog .social-divider { margin-bottom: 16px; }
@media (max-width: 600px) { .is-dialog .tabs-nav { gap: 18px; } .is-dialog .tab-btn { font-size: 18px; } .input-label { margin-right: 8px; } .is-dialog :deep(.el-input__wrapper) { padding: 0 12px; } }
.credential-group { border: 1px solid #e3e5e7; border-radius: 8px; overflow: hidden; margin-bottom: 24px; }
.is-dialog .credential-group :deep(.el-form-item) { margin-bottom: 0; }
.is-dialog .credential-group :deep(.el-form-item + .el-form-item) { border-top: 1px solid #e3e5e7; }
.is-dialog .credential-group :deep(.el-input__wrapper) { box-shadow: none; border-radius: 0; }
.is-dialog .credential-group :deep(.el-input__wrapper.is-focus) { box-shadow: 0 0 0 1px #00aeec inset; }
.is-dialog .credential-group :deep(.el-form-item__error) { position: static; width: 100%; padding: 4px 16px 8px; }
.is-dialog .registration-header { justify-content: space-between; }
.register-title { margin: 0; color: #18191c; font-size: 20px; font-weight: 500; }
</style>
