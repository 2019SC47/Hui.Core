<script setup lang="ts">
import { reactive, ref } from 'vue';
import { ElMessage, type FormInstance, type FormRules } from 'element-plus';
import { Hide, Lock, User, View, Message } from '@element-plus/icons-vue';

import { useAuthStore } from '@/stores/auth';

defineProps<{
  overlayBackground?: string;
}>();

const emit = defineEmits<{
  success: [];
  switchToClassic: [];
}>();

const auth = useAuthStore();

const isRightActive = ref(false);

const loginFormRef = ref<FormInstance>();
const registerFormRef = ref<FormInstance>();

const loginSubmitting = ref(false);
const registerSubmitting = ref(false);

const showLoginPassword = ref(false);
const showRegPassword = ref(false);
const showRegConfirmPassword = ref(false);

const loginForm = reactive({
  account: '',
  password: '',
  rememberMe: true,
});

const registerForm = reactive({
  loginName: '',
  nickname: '',
  password: '',
  confirmPassword: '',
  agreed: true,
});

const loginRules: FormRules = {
  account: [{ required: true, message: '请输入账号 / 手机号 / 邮箱', trigger: 'blur' }],
  password: [{ required: true, message: '请输入登录密码', trigger: 'blur' }],
};

const registerRules: FormRules = {
  loginName: [
    { required: true, message: '请输入用户名', trigger: 'blur' },
    { min: 3, max: 20, message: '用户名长度需在 3 到 20 位之间', trigger: 'blur' },
  ],
  password: [
    { required: true, message: '请输入密码', trigger: 'blur' },
    { min: 6, message: '密码长度不能少于 6 位', trigger: 'blur' },
  ],
  confirmPassword: [
    { required: true, message: '请确认密码', trigger: 'blur' },
    {
      validator: (_rule, value, callback) => {
        if (value !== registerForm.password) {
          callback(new Error('两次输入的密码不一致'));
        } else {
          callback();
        }
      },
      trigger: 'blur',
    },
  ],
};

function switchToSignUp() {
  isRightActive.value = true;
  loginFormRef.value?.clearValidate();
}

function switchToSignIn() {
  isRightActive.value = false;
  registerFormRef.value?.clearValidate();
}

async function handleLogin() {
  if (loginSubmitting.value) return;
  const valid = await loginFormRef.value?.validate().catch(() => false);
  if (!valid) return;

  loginSubmitting.value = true;
  try {
    await auth.login(loginForm.account, loginForm.password);
    ElMessage.success('欢迎回来！登录成功');
    emit('success');
  } catch (error) {
    const status = (error as { response?: { status?: number } })?.response?.status;
    if (status === 401) {
      ElMessage.error('账号或密码错误，请核对后重试');
    } else {
      ElMessage.error('登录失败，请检查网络或稍后再试');
    }
  } finally {
    loginSubmitting.value = false;
  }
}

async function handleRegister() {
  if (registerSubmitting.value) return;
  if (!registerForm.agreed) {
    ElMessage.warning('请先阅读并勾选服务协议与隐私政策');
    return;
  }

  const valid = await registerFormRef.value?.validate().catch(() => false);
  if (!valid) return;

  registerSubmitting.value = true;
  try {
    await auth.register(registerForm.loginName, registerForm.password, registerForm.nickname);
    ElMessage.success('注册成功！已为您自动登录');
    emit('success');
  } catch {
    ElMessage.error('注册失败，用户名可能已存在或网络异常');
  } finally {
    registerSubmitting.value = false;
  }
}

function handleThirdParty(name: string) {
  ElMessage.info(`「${name}」快捷授权登录接入中`);
}

function handleForget() {
  ElMessage.info('忘记密码请联系系统管理员或使用注册账号重置');
}
</script>

<template>
  <div class="double-slider-wrapper" :class="{ 'right-panel-active': isRightActive }">
    <div class="panel-container panel--signin" :inert="isRightActive" :aria-hidden="isRightActive">
      <div class="inner-form-card">
        <el-form
          ref="loginFormRef"
          :model="loginForm"
          :rules="loginRules"
          class="slider-form"
          @submit.prevent="handleLogin"
        >
          <div class="brand-badge">
            <span class="badge-icon">
              <svg viewBox="0 0 20 20" width="14" height="14" fill="none">
                <rect width="20" height="20" rx="5" fill="url(#badge-blue-grad)" />
                <path d="M6 10L10 6L14 10L10 14L6 10Z" fill="#ffffff" />
                <defs>
                  <linearGradient id="badge-blue-grad" x1="0" y1="0" x2="20" y2="20" gradientUnits="userSpaceOnUse">
                    <stop stop-color="#00c6ff" />
                    <stop offset="1" stop-color="#0072ff" />
                  </linearGradient>
                </defs>
              </svg>
            </span>
            <span class="badge-text">PEMS · ASTRO</span>
          </div>
          <h2 class="form-title">欢迎回来</h2>
          <p class="form-desc">继续你的旅程，探索更广阔的世界</p>
          <el-form-item prop="account">
            <el-input
              v-model="loginForm.account"
              aria-label="账号 / 邮箱 / 手机号" autocomplete="username"
              placeholder="账号 / 邮箱 / 手机号"
              clearable
            >
              <template #prefix>
                <el-icon class="input-icon"><User /></el-icon>
              </template>
            </el-input>
          </el-form-item>
          <el-form-item prop="password">
            <el-input
              v-model="loginForm.password"
              aria-label="密码" autocomplete="current-password"
              :type="showLoginPassword ? 'text' : 'password'"
              placeholder="密码"
            >
              <template #prefix>
                <el-icon class="input-icon"><Lock /></el-icon>
              </template>
              <template #suffix>
                <button
                  type="button"
                  class="eye-toggle-btn"
                  :aria-label="showLoginPassword ? '隐藏密码' : '显示密码'"
                  @click.stop="showLoginPassword = !showLoginPassword"
                >
                  <el-icon :size="16">
                    <View v-if="showLoginPassword" />
                    <Hide v-else />
                  </el-icon>
                </button>
              </template>
            </el-input>
          </el-form-item>
          <div class="form-options-row">
            <label class="remember-label">
              <input v-model="loginForm.rememberMe" type="checkbox" class="checkbox-input" />
              <span>记住我</span>
            </label>
            <button type="button" class="link-btn" @click="handleForget">忘记密码？</button>
          </div>
          <div class="submit-action-wrap">
            <button
              type="submit"
              class="glow-submit-btn"
              :disabled="loginSubmitting"
            >
              <span v-if="loginSubmitting" class="loading-spinner"></span>
              <span>{{ loginSubmitting ? '登录中...' : '立即登录' }}</span>
              <span class="btn-arrow">→</span>
            </button>
          </div>
          <div class="social-login-block">
            <div class="social-line">
              <span>其他方式登录</span>
            </div>
            <div class="social-list">
              <button
                type="button"
                class="social-pill github"
                title="GitHub 登录"
                @click="handleThirdParty('GitHub')"
              >
                <svg viewBox="0 0 24 24" width="18" height="18" fill="currentColor">
                  <path d="M12 0C5.37 0 0 5.37 0 12c0 5.31 3.435 9.795 8.205 11.385.6.105.825-.255.825-.57 0-.285-.015-1.23-.015-2.235-3.015.555-3.795-.735-4.035-1.41-.135-.345-.72-1.41-1.23-1.695-.42-.225-1.02-.78-.015-.795.945-.015 1.62.87 1.845 1.23 1.08 1.815 2.805 1.305 3.495.99.105-.78.42-1.305.765-1.605-2.67-.3-5.46-1.335-5.46-5.925 0-1.305.465-2.385 1.23-3.225-.12-.3-.54-1.53.12-3.18 0 0 1.005-.315 3.3 1.23.96-.27 1.98-.405 3-.405s2.04.135 3 .405c2.295-1.56 3.3-1.23 3.3-1.23.66 1.65.24 2.88.12 3.18.765.84 1.23 1.905 1.23 3.225 0 4.605-2.805 5.625-5.475 5.925.435.375.81 1.095.81 2.22 0 1.605-.015 2.895-.015 3.3 0 .315.225.69.825.57A12.02 12.02 0 0024 12c0-6.63-5.37-12-12-12z"/>
                </svg>
              </button>
              <button
                type="button"
                class="social-pill wechat"
                title="微信登录"
                @click="handleThirdParty('微信')"
              >
                <svg viewBox="0 0 24 24" width="18" height="18" fill="currentColor">
                  <path d="M8.691 2.188C3.891 2.188 0 5.478 0 9.53c0 2.212 1.17 4.203 3.002 5.55a.59.59 0 0 1 .213.665l-.39 1.48c-.019.07-.048.141-.048.213 0 .163.13.295.294.295a.326.326 0 0 0 .157-.042l1.95-1.127a.744.744 0 0 1 .555-.079c.937.262 1.944.406 2.958.406.31 0 .616-.015.918-.042a6.37 6.37 0 0 1-.225-1.67c0-3.663 3.42-6.632 7.638-6.632.32 0 .633.02.943.048C17.067 5.09 13.195 2.188 8.691 2.188zm-2.457 4.095c.573 0 1.037.464 1.037 1.037 0 .574-.464 1.038-1.037 1.038a1.038 1.038 0 0 1-1.038-1.038c0-.573.465-1.037 1.038-1.037zm4.914 0c.574 0 1.038.464 1.038 1.037 0 .574-.464 1.038-1.038 1.038a1.038 1.038 0 0 1-1.038-1.038c0-.573.464-1.037 1.038-1.037zm5.457 4.096c-3.664 0-6.633 2.502-6.633 5.589 0 1.696.897 3.22 2.302 4.254a.453.453 0 0 1 .163.51l-.299 1.135a.225.225 0 0 0-.037.163.226.226 0 0 0 .226.226.25.25 0 0 0 .12-.032l1.495-.865a.57.57 0 0 1 .426-.06 7.62 7.62 0 0 0 2.237.332c3.663 0 6.632-2.502 6.632-5.589s-2.969-5.59-6.632-5.59zm-1.884 3.143c.441 0 .798.357.798.798 0 .441-.357.798-.798.798a.798.798 0 0 1-.798-.798c0-.441.357-.798.798-.798zm3.768 0c.441 0 .798.357.798.798 0 .441-.357.798-.798.798a.798.798 0 0 1-.798-.798c0-.441.357-.798.798-.798z"/>
                </svg>
              </button>
              <button
                type="button"
                class="social-pill qq"
                title="QQ 登录"
                @click="handleThirdParty('QQ')"
              >
                <svg viewBox="0 0 24 24" width="18" height="18" fill="currentColor">
                  <path d="M12.003 2c-4.418 0-8 3.582-8 8 0 2.008.74 3.843 1.966 5.253-.146.993-.578 2.55-1.503 3.636-.145.17-.037.433.178.452 1.488.132 3.12-.415 4.148-1.026A7.95 7.95 0 0 0 12.003 18c4.418 0 8-3.582 8-8s-3.582-8-8-8z"/>
                </svg>
              </button>
            </div>
          </div>
        </el-form>
      </div>
    </div>
    <div class="panel-container panel--signup" :inert="!isRightActive" :aria-hidden="!isRightActive">
      <div class="inner-form-card">
        <el-form
          ref="registerFormRef"
          :model="registerForm"
          :rules="registerRules"
          class="slider-form"
          @submit.prevent="handleRegister"
        >
          <div class="brand-badge brand-badge-reg">
            <span class="badge-icon">
              <svg viewBox="0 0 20 20" width="14" height="14" fill="none">
                <rect width="20" height="20" rx="5" fill="url(#badge-reg-grad)" />
                <path d="M6 10L10 6L14 10L10 14L6 10Z" fill="#ffffff" />
                <defs>
                  <linearGradient id="badge-reg-grad" x1="0" y1="0" x2="20" y2="20" gradientUnits="userSpaceOnUse">
                    <stop stop-color="#8b5cf6" />
                    <stop offset="1" stop-color="#ec4899" />
                  </linearGradient>
                </defs>
              </svg>
            </span>
            <span class="badge-text">PEMS · ASTRO</span>
          </div>

          <h2 class="form-title">创建档案</h2>
          <p class="form-desc">开启属于你的数字旅程，与万千创作者同行</p>

          <el-form-item prop="loginName">
            <el-input
              v-model="registerForm.loginName"
              aria-label="用户名" autocomplete="username"
              placeholder="设置用户名 (3-20位字符)"
              clearable
            >
              <template #prefix>
                <el-icon class="input-icon"><User /></el-icon>
              </template>
            </el-input>
          </el-form-item>

          <el-form-item prop="nickname">
            <el-input
              v-model="registerForm.nickname"
              aria-label="昵称" autocomplete="nickname"
              placeholder="个性昵称 (选填)"
              clearable
            >
              <template #prefix>
                <el-icon class="input-icon"><Message /></el-icon>
              </template>
            </el-input>
          </el-form-item>

          <el-form-item prop="password">
            <el-input
              v-model="registerForm.password"
              aria-label="设置密码" autocomplete="new-password"
              :type="showRegPassword ? 'text' : 'password'"
              placeholder="密码 (不低于6位)"
            >
              <template #prefix>
                <el-icon class="input-icon"><Lock /></el-icon>
              </template>
              <template #suffix>
                <button
                  type="button"
                  class="eye-toggle-btn"
                  :aria-label="showRegPassword ? '隐藏密码' : '显示密码'"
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
              v-model="registerForm.confirmPassword"
              aria-label="确认密码" autocomplete="new-password"
              :type="showRegConfirmPassword ? 'text' : 'password'"
              placeholder="确认密码"
            >
              <template #prefix>
                <el-icon class="input-icon"><Lock /></el-icon>
              </template>
              <template #suffix>
                <button
                  type="button"
                  class="eye-toggle-btn"
                  :aria-label="showRegConfirmPassword ? '隐藏确认密码' : '显示确认密码'"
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

          <div class="form-options-row">
            <label class="remember-label">
              <input v-model="registerForm.agreed" type="checkbox" class="checkbox-input" />
              <span>我已阅读并同意 <a href="javascript:;" class="link-span">用户协议</a> 与 <a href="javascript:;" class="link-span">隐私政策</a></span>
            </label>
          </div>

          <div class="submit-action-wrap">
            <button
              type="submit"
              class="glow-submit-btn"
              :disabled="registerSubmitting"
            >
              <span v-if="registerSubmitting" class="loading-spinner"></span>
              <span>{{ registerSubmitting ? '注册中...' : '立即注册' }}</span>
              <span class="btn-arrow">→</span>
            </button>
          </div>
        </el-form>
      </div>
    </div>
    <div class="mobile-mode-switch">
      <span>{{ isRightActive ? '已有账号？' : '初次相遇？' }}</span>
      <button type="button" class="link-btn" @click="isRightActive ? switchToSignIn() : switchToSignUp()">{{ isRightActive ? '返回登录' : '立即注册 →' }}</button>
    </div>
    <div class="slider__overlay-container">
      <div
        class="slider__overlay"
        :style="overlayBackground ? { backgroundImage: `url(${overlayBackground})` } : {}"
      >
        <div class="overlay-glass-shield"></div>
        <div class="overlay__panel overlay--left" :inert="!isRightActive" :aria-hidden="!isRightActive">
          <div class="panel-content">
            <div class="sparkle-halo">
              <svg viewBox="0 0 24 24" width="32" height="32" fill="#ffffff">
                <path d="M12 0C12 6.627 6.627 12 0 12C6.627 12 12 17.373 12 24C12 17.373 17.373 12 24 12C17.373 12 12 6.627 12 0Z" />
              </svg>
            </div>
            <h3 class="overlay-heading">重逢在即？</h3>
            <p class="overlay-lead">
              探索尚未止步，精彩持续上演<br />
              即刻登录，回到你的数字世界
            </p>
            <button
              type="button"
              class="ghost-pill-btn"
              @click="switchToSignIn"
            >
              <span>立即登录</span>
              <span class="btn-arrow">→</span>
            </button>
          </div>
        </div>
        <div class="overlay__panel overlay--right" :inert="isRightActive" :aria-hidden="isRightActive">
          <div class="panel-content">
            <div class="sparkle-halo">
              <svg viewBox="0 0 24 24" width="32" height="32" fill="#ffffff">
                <path d="M12 0C12 6.627 6.627 12 0 12C6.627 12 12 17.373 12 24C12 17.373 17.373 12 24 12C17.373 12 12 6.627 12 0Z" />
              </svg>
            </div>
            <h3 class="overlay-heading">初次相遇？</h3>
            <p class="overlay-lead">
              在这里，遇见更好的创作体验<br />
              加入我们，开启属于你的数字旅程
            </p>
            <button
              type="button"
              class="ghost-pill-btn"
              @click="switchToSignUp"
            >
              <span>立即注册</span>
              <span class="btn-arrow">→</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  </div>
</template>

<style scoped>
.double-slider-wrapper {
  position: relative;
  width: 720px;
  max-width: 100%;
  height: 492px;
  overflow: hidden;
  border: 1px solid rgba(255,255,255,.65);
  border-radius: 22px;
  background: rgba(213,230,253,.32);
  backdrop-filter: blur(18px);
  -webkit-backdrop-filter: blur(18px);
  box-shadow: 0 24px 64px rgba(28,57,104,.18), inset 0 1px 0 rgba(255,255,255,.45);
  color: #20385f;
}

.panel-container {
  position: absolute;
  inset: 0 auto 0 0;
  width: 52%;
  display: flex;
  align-items: center;
  background: rgba(238,245,255,.6);
  transition: transform .6s ease, opacity .35s ease;
}

.panel--signin {
  z-index: 2;
}

.panel--signup {
  opacity: 0;
  pointer-events: none;
}

.right-panel-active .panel--signin {
  transform: translateX(92.3077%);
  opacity: 0;
  pointer-events: none;
}

.right-panel-active .panel--signup {
  transform: translateX(92.3077%);
  opacity: 1;
  pointer-events: auto;
  z-index: 3;
}

.inner-form-card {
  width: 100%;
  padding: 32px 40px;
}

.slider-form {
  display: flex;
  flex-direction: column;
  width: 100%;
}

.brand-badge {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  align-self: flex-start;
  padding: 5px 10px;
  margin-bottom: 10px;
  border-radius: 20px;
  background: rgba(255,255,255,.7);
}

.badge-icon {
  display: flex;
}

.badge-text {
  color: #3a5682;
  font-size: 10px;
  font-weight: 600;
  letter-spacing: .4px;
}

.form-title {
  margin: 0 0 8px;
  font-size: 26px;
  line-height: 1.3;
  font-weight: 600;
  color: #172f59;
}

.form-desc {
  margin: 0 0 24px;
  color: #536d92;
  font-size: 12px;
  line-height: 1.6;
}

:deep(.el-form-item) {
  margin-bottom: 20px;
}

:deep(.el-form-item.is-error) {
  margin-bottom: 26px;
}

.double-slider-wrapper.right-panel-active:has(.panel--signup .is-error) {
  height: 540px;
}

:deep(.el-input__wrapper) {
  min-height: 42px;
  padding: 1px 12px;
  background: rgba(248,251,255,.8);
  border-radius: 8px;
  box-shadow: 0 0 0 1px rgba(255,255,255,.62) inset;
}

:deep(.el-input__wrapper:hover) {
  box-shadow: 0 0 0 1px #9bbbe6 inset;
}

:deep(.el-input__wrapper.is-focus) {
  box-shadow: 0 0 0 2px #4a89ed inset;
  background: #f8fbff;
}

:deep(.el-form-item.is-error .el-input__wrapper) {
  box-shadow: 0 0 0 1px #c53c51 inset;
}

:deep(.el-form-item__error) {
  color: #a3273d;
}

:deep(.el-input__inner) {
  color: #20385f;
  font-size: 12px;
}

:deep(.el-input__inner::placeholder) {
  color: #70809a;
}

.input-icon {
  color: #567199;
}

.eye-toggle-btn {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 28px;
  height: 30px;
  border: 0;
  background: transparent;
  color: #70809a;
  cursor: pointer;
}

.form-options-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  margin: -2px 0 18px;
  font-size: 11px;
}

.remember-label {
  display: flex;
  align-items: center;
  gap: 6px;
  line-height: 1.6;
  cursor: pointer;
}

.checkbox-input {
  flex-shrink: 0;
  margin: 0;
  width: 15px;
  height: 15px;
  accent-color: #2684ee;
}

.link-btn, .link-span {
  color: #2563cb;
  font-size: 11px;
}

.link-btn {
  border: 0;
  padding: 4px 0;
  background: transparent;
  cursor: pointer;
}

.link-btn:hover, .link-span:hover {
  text-decoration: underline;
}

.glow-submit-btn {
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 12px;
  width: 100%;
  height: 42px;
  border: 0;
  border-radius: 8px;
  background: linear-gradient(110deg,#00bced,#5141f5);
  color: #fff;
  font-size: 13px;
  font-weight: 600;
  letter-spacing: 3px;
  cursor: pointer;
  box-shadow: 0 6px 16px rgba(52,98,223,.2);
  transition: filter .2s;
}

.glow-submit-btn:hover:not(:disabled) {
  filter: brightness(1.08);
}

.glow-submit-btn:disabled {
  opacity: .65;
  cursor: wait;
}

.btn-arrow {
  font-size: 18px;
  font-weight: 400;
  letter-spacing: 0;
}

.social-login-block {
  margin-top: 26px;
}

.social-line {
  display: flex;
  align-items: center;
  gap: 14px;
  color: #647c9e;
  font-size: 10px;
}

.social-line::before, .social-line::after {
  content: '';
  height: 1px;
  flex: 1;
  background: rgba(91,121,165,.24);
}

.social-list {
  display: flex;
  justify-content: center;
  gap: 24px;
  margin-top: 16px;
}

.social-pill {
  display: flex;
  align-items: center;
  justify-content: center;
  width: 42px;
  height: 42px;
  border: 1px solid rgba(255,255,255,.8);
  border-radius: 50%;
  background: rgba(248,251,255,.85);
  color: #435f8a;
  cursor: pointer;
  transition: background .2s, transform .2s;
}

.social-pill:hover {
  background: #fff;
  transform: translateY(-2px);
}

.slider__overlay-container {
  position: absolute;
  inset: 0 0 0 52%;
  width: 48%;
  z-index: 4;
  border-left: 1px solid rgba(255,255,255,.5);
  transition: transform .6s ease;
  overflow: hidden;
}

.right-panel-active .slider__overlay-container {
  transform: translateX(-108.3333%);
}

.slider__overlay {
  position: relative;
  width: 100%;
  height: 100%;
  background-size: auto 100%;
  background-position: right center;
}

.overlay-glass-shield {
  position: absolute;
  inset: 0;
  background: rgba(46,87,156,.3);
  backdrop-filter: blur(5px);
}

.overlay__panel {
  position: absolute;
  inset: 0;
  display: flex;
  align-items: center;
  justify-content: center;
  padding: 28px;
  text-align: center;
  color: #fff;
  transition: opacity .3s;
}

.overlay--left {
  opacity: 0;
  pointer-events: none;
}

.right-panel-active .overlay--left {
  opacity: 1;
  pointer-events: auto;
}

.right-panel-active .overlay--right {
  opacity: 0;
  pointer-events: none;
}

.panel-content {
  display: flex;
  flex-direction: column;
  align-items: center;
}

.sparkle-halo {
  display: flex;
  align-items: center;
  justify-content: center;
  width: 50px;
  height: 50px;
  border: 1px solid rgba(255,255,255,.7);
  border-radius: 50%;
  background: rgba(255,255,255,.12);
  margin-bottom: 14px;
}

.sparkle-halo svg {
  width: 30px;
  height: 30px;
}

.overlay-heading {
  margin: 0 0 10px;
  font-size: 23px;
  font-weight: 600;
  text-shadow: 0 2px 8px rgba(27,52,91,.3);
}

.overlay-lead {
  margin: 0 0 24px;
  font-size: 12px;
  line-height: 1.9;
  text-shadow: 0 1px 4px rgba(27,52,91,.4);
}

.ghost-pill-btn {
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 12px;
  min-width: 148px;
  min-height: 44px;
  border: 1px solid rgba(255,255,255,.9);
  border-radius: 24px;
  background: rgba(255,255,255,.1);
  color: #fff;
  font-size: 12px;
  font-weight: 600;
  letter-spacing: 3px;
  cursor: pointer;
}

.ghost-pill-btn:hover {
  background: rgba(255,255,255,.25);
}

.loading-spinner {
  width: 14px;
  height: 14px;
  border: 2px solid rgba(255,255,255,.4);
  border-top-color: #fff;
  border-radius: 50%;
  animation: spin .7s linear infinite;
}

@keyframes spin {
  to {
    transform: rotate(360deg);
  }
}

button:focus-visible, input:focus-visible, a:focus-visible {
  outline: 3px solid #2563eb;
  outline-offset: 3px;
}

.mobile-mode-switch {
  display: none;
}

.panel--signup .inner-form-card {
  padding-top: 24px;
  padding-bottom: 24px;
}

.panel--signup .form-desc {
  margin-bottom: 16px;
}

@media (max-width: 600px) {
  .double-slider-wrapper.right-panel-active:has(.panel--signup .is-error) {
    height: auto;
  }
  .panel-container {
    transition: none;
  }
  .double-slider-wrapper {
    width: 400px;
    height: auto;
    border-radius: 20px;
    background: rgba(233,242,255,.8);
  }
  .panel-container {
    position: relative;
    width: 100%;
    background: transparent;
  }
  .panel--signup {
    display: none;
  }
  .right-panel-active .panel--signin {
    display: none;
  }
  .right-panel-active .panel--signup {
    display: flex;
    transform: none;
  }
  .inner-form-card, .panel--signup .inner-form-card {
    padding: 32px 28px 24px;
  }
  .slider__overlay-container {
    display: none;
  }
  .mobile-mode-switch {
    display: flex;
    justify-content: center;
    align-items: center;
    gap: 10px;
    padding: 0 24px 20px;
    font-size: 12px;
    color: #536d92;
  }
  .mobile-mode-switch .link-btn {
    min-height: 44px;
    font-size: 12px;
  }
  :deep(.el-input__wrapper), .glow-submit-btn {
    min-height: 44px;
  }
  .form-title {
    font-size: 24px;
  }
}

@media (prefers-reduced-motion: reduce) {
  *, *::before, *::after {
    transition: none !important;
  }
  .loading-spinner {
    animation: none;
  }
}
</style>
