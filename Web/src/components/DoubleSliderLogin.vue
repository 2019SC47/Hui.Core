<script setup lang="ts">
import { reactive, ref } from 'vue';
import { ElMessage, type FormInstance, type FormRules } from 'element-plus';
import { Hide, Lock, User, View, Message, Check } from '@element-plus/icons-vue';

import { useAuthStore } from '@/stores/auth';

const props = defineProps<{
  overlayBackground?: string;
}>();

const emit = defineEmits<{
  success: [];
  switchToClassic: [];
}>();

const auth = useAuthStore();

// 控制左右面板视差滑动的核心状态：true 表示注册（覆盖层滑到左侧，右侧显露注册表单）；false 表示登录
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
  } catch (error) {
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
    <!-- 1. 登录表单区域（左侧默认可见，切换时右滑淡出） -->
    <div class="panel-container panel--signin">
      <el-form
        ref="loginFormRef"
        :model="loginForm"
        :rules="loginRules"
        class="slider-form"
        size="large"
        @keyup.enter="handleLogin"
      >
        <div class="form-header">
          <div class="brand-badge">
            <span class="badge-dot"></span>
            <span>PEMS · ASTRO</span>
          </div>
          <h2 class="form-title">欢迎回归</h2>
          <p class="form-desc">重逢在浩瀚星海，探索无限精彩世界</p>
        </div>

        <el-form-item prop="account">
          <el-input
            v-model="loginForm.account"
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
                tabindex="-1"
                @click.stop="showLoginPassword = !showLoginPassword"
              >
                <el-icon :size="15">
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
            type="button"
            class="glow-submit-btn"
            :disabled="loginSubmitting"
            @click="handleLogin"
          >
            <span v-if="loginSubmitting" class="loading-spinner"></span>
            <span>{{ loginSubmitting ? '登录中...' : '即 刻 登 录' }}</span>
          </button>
        </div>

        <!-- 移动端或小屏下的快速切换入口 -->
        <div class="mobile-switch-link">
          <span>还没有账号？</span>
          <button type="button" class="mobile-link-accent" @click="switchToSignUp">立即注册</button>
        </div>

        <!-- 社交快捷登录 -->
        <div class="social-login-block">
          <div class="social-line">
            <span>其他方式快速进入</span>
          </div>
          <div class="social-list">
            <button
              type="button"
              class="social-pill wechat"
              title="微信登录"
              @click="handleThirdParty('微信')"
            >
              <svg viewBox="0 0 28 28" width="16" height="16" fill="currentColor">
                <path d="M10.8 4C5.9 4 2 7.3 2 11.4c0 2.4 1.4 4.5 3.5 5.8l-.9 2.7 3.2-1.6c.9.3 2 .4 3 .4.4 0 .7 0 1.1-.1-.3-.8-.5-1.7-.5-2.6 0-4.3 4.2-7.8 9.3-7.8.6 0 1.2.1 1.8.2C21.7 6.2 16.7 4 10.8 4zm-2.6 4.6c.7 0 1.3.6 1.3 1.3s-.6 1.3-1.3 1.3-1.3-.6-1.3-1.3.6-1.3 1.3-1.3zm5.2 0c.7 0 1.3.6 1.3 1.3s-.6 1.3-1.3 1.3-1.3-.6-1.3-1.3.6-1.3 1.3-1.3zm4.5 5.7c-4.2 0-7.6 2.8-7.6 6.3 0 1.9 1.1 3.7 2.8 4.8l-.7 2.2 2.6-1.3c.9.3 1.8.4 2.8.4 4.2 0 7.6-2.8 7.6-6.3.1-3.6-3.3-6.1-7.5-6.1zm-2.6 3.5c.5 0 1 .4 1 1s-.4 1-1 1-1-.4-1-1 .5-1 1-1zm4.6 0c.5 0 1 .4 1 1s-.4 1-1 1-1-.4-1-1 .4-1 1-1z" />
              </svg>
            </button>
            <button
              type="button"
              class="social-pill weibo"
              title="微博登录"
              @click="handleThirdParty('微博')"
            >
              <svg viewBox="0 0 28 28" width="16" height="16" fill="currentColor">
                <path d="M19.7 13.9c-.3-.1-.5-.2-.5-.4 0-.3.4-.6.8-.9 1.2-1.1 1.7-2.3 1.2-3.1-.7-1-2.9-.9-5.5.3 0 0-.8.4-.6-.3.4-1.3.4-2.6-.1-3.3-1.2-1.6-4.6-.3-7.5 2.8C5.2 12 3.5 14.8 3.5 17c0 3.8 4.9 6.2 10.4 6.2 6.9 0 11.4-3.9 11.4-7 0-1.9-1.5-3.1-3.6-3.7-.6.5-1.3 1-2 1.4zm-6.2 7.7c-4 0-7.2-2.1-7.2-4.6s3.2-4.6 7.2-4.6 7.2 2.1 7.2 4.6-3.2 4.6-7.2 4.6zm6.8-12.7c-.5-.2-.9.1-1 .6-.1.4.1.8.6.9 1 .3 1.7 1.2 1.7 2.2 0 .5.4.9.9.9s.9-.4.9-.9c0-1.7-1.2-3.2-3.1-3.7zm2.4-2.5c-1.3-.6-2.8-.7-4.1-.3-.5.1-.8.6-.7 1.1.1.5.6.8 1.1.7 1-.3 2.1-.2 3.1.2 1.6.7 2.6 2.1 2.8 3.8.1.5.5.9 1 .8.5-.1.9-.5.8-1-.3-2.3-1.7-4.2-4-5.3z" />
              </svg>
            </button>
            <button
              type="button"
              class="social-pill qq"
              title="QQ登录"
              @click="handleThirdParty('QQ')"
            >
              <svg viewBox="0 0 28 28" width="16" height="16" fill="currentColor">
                <path d="M22.5 17.5c-.8-1.5-1.9-2.7-2.1-4.2-.4-3.1-.4-6-2.5-7.7-2.3-1.8-5.5-1.8-7.8 0-2.1 1.7-2.1 4.6-2.5 7.7-.2 1.5-1.3 2.7-2.1 4.2-.7 1.3-.7 2.7-.1 3.5.7.9 2 1.1 3.2.7.2.9.8 1.6 1.7 1.9 1.5.5 3.3.6 4.7.6s3.2-.1 4.7-.6c.9-.3 1.5-1 1.7-1.9 1.2.4 2.5.2 3.2-.7.6-.8.6-2.2-.1-3.5z" />
              </svg>
            </button>
          </div>
        </div>
      </el-form>
    </div>

    <!-- 2. 注册表单区域（初始置于底层，切换时滑向右侧显露） -->
    <div class="panel-container panel--signup">
      <el-form
        ref="registerFormRef"
        :model="registerForm"
        :rules="registerRules"
        class="slider-form"
        size="large"
        @keyup.enter="handleRegister"
      >
        <div class="form-header">
          <div class="brand-badge brand-badge-reg">
            <span class="badge-dot badge-dot-reg"></span>
            <span>NEW EXPLORER</span>
          </div>
          <h2 class="form-title">创建档案</h2>
          <p class="form-desc">开启未知奇旅，登记你的专属探索者身份</p>
        </div>

        <el-form-item prop="loginName">
          <el-input
            v-model="registerForm.loginName"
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
            placeholder="个性昵称 (选填，支持中英文)"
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
                tabindex="-1"
                @click.stop="showRegPassword = !showRegPassword"
              >
                <el-icon :size="15">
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
                tabindex="-1"
                @click.stop="showRegConfirmPassword = !showRegConfirmPassword"
              >
                <el-icon :size="15">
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
            type="button"
            class="glow-submit-btn glow-submit-reg"
            :disabled="registerSubmitting"
            @click="handleRegister"
          >
            <span v-if="registerSubmitting" class="loading-spinner"></span>
            <span>{{ registerSubmitting ? '注册中...' : '注 册 并 启 程' }}</span>
          </button>
        </div>

        <!-- 移动端下的切换入口 -->
        <div class="mobile-switch-link">
          <span>已有账号？</span>
          <button type="button" class="mobile-link-accent" @click="switchToSignIn">立即登录</button>
        </div>
      </el-form>
    </div>

    <!-- 3. 核心视差滑动覆盖层（参考 Hui-Web 的双层视差架构） -->
    <div class="slider__overlay-container">
      <div
        class="slider__overlay"
        :style="overlayBackground ? { backgroundImage: `url(${overlayBackground})` } : {}"
      >
        <!-- 覆盖层半透明晶体光泽蒙层 -->
        <div class="overlay-glass-shield"></div>

        <!-- 左侧覆盖面板（当进入注册模式时展现：提示返回登录） -->
        <div class="overlay__panel overlay--left">
          <div class="panel-content">
            <div class="symbol-ring">
              <el-icon :size="24"><Check /></el-icon>
            </div>
            <h3 class="overlay-heading">重逢在即？</h3>
            <p class="overlay-lead">
              浩瀚星辰，旅人归来。<br />
              请输入您的身份凭证，与伙伴重聚！
            </p>
            <button
              type="button"
              class="ghost-switch-btn"
              @click="switchToSignIn"
            >
              返 回 登 录
            </button>
          </div>
        </div>

        <!-- 右侧覆盖面板（默认登录模式时展现：提示去注册） -->
        <div class="overlay__panel overlay--right">
          <div class="panel-content">
            <div class="symbol-ring">
              <span class="symbol-text">★</span>
            </div>
            <h3 class="overlay-heading">初次相遇？</h3>
            <p class="overlay-lead">
              每一段奇妙征程都始于一次驻足。<br />
              创建专属档案，开启沉浸式数字体验！
            </p>
            <button
              type="button"
              class="ghost-switch-btn"
              @click="switchToSignUp"
            >
              立 即 注 册
            </button>
          </div>
        </div>
      </div>
    </div>
  </div>
</template>

<style scoped>
/* 整个双滑块容器：极致通透亚克力毛玻璃质感，让水之都壁纸清晰透出 */
.double-slider-wrapper {
  position: relative;
  width: 860px;
  max-width: 95vw;
  height: 520px;
  border-radius: 24px;
  background: rgba(255, 255, 255, 0.12);
  backdrop-filter: blur(8px) saturate(130%);
  -webkit-backdrop-filter: blur(8px) saturate(130%);
  border: 1px solid rgba(255, 255, 255, 0.35);
  box-shadow:
    0 24px 60px rgba(0, 0, 0, 0.2),
    0 4px 16px rgba(0, 0, 0, 0.08),
    inset 0 1px 2px rgba(255, 255, 255, 0.65);
  overflow: hidden;
  box-sizing: border-box;
  transition: all 0.3s ease;
}

/* 表单公共面板容器 */
.panel-container {
  position: absolute;
  top: 0;
  height: 100%;
  width: 50%;
  transition: all 0.65s cubic-bezier(0.65, 0, 0.35, 1);
  box-sizing: border-box;
  display: flex;
  align-items: center;
  justify-content: center;
}

/* 登录面板位于左半区 */
.panel--signin {
  left: 0;
  z-index: 2;
  opacity: 1;
}

/* 注册面板初始隐藏并位于左边等待平移展示 */
.panel--signup {
  left: 0;
  opacity: 0;
  z-index: 1;
}

/* 当激活状态时：登录面板滑出隐藏，注册面板滑入居中并淡入 */
.double-slider-wrapper.right-panel-active .panel--signin {
  transform: translateX(100%);
  opacity: 0;
  z-index: 1;
  pointer-events: none;
}

.double-slider-wrapper.right-panel-active .panel--signup {
  transform: translateX(100%);
  opacity: 1;
  z-index: 5;
  animation: panelFadeIn 0.65s;
}

@keyframes panelFadeIn {
  0%, 49.9% {
    opacity: 0;
    z-index: 1;
  }
  50%, 100% {
    opacity: 1;
    z-index: 5;
  }
}

/* 表单主体样式 */
.slider-form {
  width: 100%;
  max-width: 330px;
  padding: 0 16px;
  display: flex;
  flex-direction: column;
  justify-content: center;
  box-sizing: border-box;
}

/* 标题去死黑去粗重，转为科技感二次元微渐变 */
.form-header {
  text-align: left;
  margin-bottom: 20px;
}

.brand-badge {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  padding: 3px 10px;
  border-radius: 20px;
  background: rgba(255, 255, 255, 0.2);
  border: 1px solid rgba(255, 255, 255, 0.4);
  font-size: 11px;
  font-weight: 600;
  color: #ffffff;
  letter-spacing: 1px;
  margin-bottom: 8px;
  text-shadow: 0 1px 3px rgba(0, 0, 0, 0.4);
}

.brand-badge-reg {
  background: rgba(192, 132, 252, 0.2);
  border-color: rgba(192, 132, 252, 0.4);
  color: #ffffff;
}

.badge-dot {
  width: 6px;
  height: 6px;
  border-radius: 50%;
  background: #38bdf8;
  box-shadow: 0 0 6px #38bdf8;
}

.badge-dot-reg {
  background: #c084fc;
  box-shadow: 0 0 6px #c084fc;
}

.form-title {
  margin: 0 0 4px;
  font-size: 25px;
  font-weight: 600;
  background: linear-gradient(135deg, #ffffff 0%, #38bdf8 50%, #c084fc 100%);
  -webkit-background-clip: text;
  -webkit-text-fill-color: transparent;
  letter-spacing: 0.5px;
  filter: drop-shadow(0 2px 8px rgba(0, 0, 0, 0.5));
}

.form-desc {
  margin: 0;
  font-size: 13px;
  color: rgba(255, 255, 255, 0.92);
  text-shadow: 0 1px 4px rgba(0, 0, 0, 0.6);
  letter-spacing: 0.2px;
}

/* 输入框定制：高透光超轻晶体 */
:deep(.el-form-item) {
  margin-bottom: 15px;
}

:deep(.el-input__wrapper) {
  background-color: rgba(255, 255, 255, 0.18) !important;
  box-shadow: 0 0 0 1px rgba(255, 255, 255, 0.4) inset, 0 2px 6px rgba(0, 0, 0, 0.08) !important;
  backdrop-filter: blur(6px);
  border-radius: 12px !important;
  padding: 4px 12px !important;
  transition: all 0.25s ease;
}

:deep(.el-input__wrapper:hover) {
  background-color: rgba(255, 255, 255, 0.3) !important;
  box-shadow: 0 0 0 1px rgba(56, 189, 248, 0.6) inset !important;
}

:deep(.el-input__wrapper.is-focus) {
  background-color: rgba(255, 255, 255, 0.38) !important;
  box-shadow: 0 0 0 1.5px #38bdf8 inset, 0 4px 16px rgba(56, 189, 248, 0.3) !important;
}

:deep(.el-input__inner) {
  color: #ffffff;
  font-size: 14px;
  text-shadow: 0 1px 2px rgba(0, 0, 0, 0.5);
}

:deep(.el-input__inner::placeholder) {
  color: rgba(255, 255, 255, 0.65);
  font-size: 13px;
  text-shadow: 0 1px 2px rgba(0, 0, 0, 0.4);
}

.input-icon {
  font-size: 15px;
  color: rgba(255, 255, 255, 0.85);
}

.eye-toggle-btn {
  display: flex;
  align-items: center;
  justify-content: center;
  padding: 0;
  border: none;
  background: transparent;
  color: rgba(255, 255, 255, 0.8);
  cursor: pointer;
  transition: color 0.2s;
}

.eye-toggle-btn:hover {
  color: #38bdf8;
}

/* 辅助选项行 */
.form-options-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  margin-bottom: 16px;
  font-size: 13px;
  color: rgba(255, 255, 255, 0.9);
  text-shadow: 0 1px 3px rgba(0, 0, 0, 0.5);
}

.remember-label {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  cursor: pointer;
  user-select: none;
}

.checkbox-input {
  accent-color: #38bdf8;
  cursor: pointer;
}

.link-btn {
  border: none;
  background: transparent;
  padding: 0;
  font-size: 13px;
  color: #7dd3fc;
  cursor: pointer;
  transition: opacity 0.2s;
  text-shadow: 0 1px 3px rgba(0, 0, 0, 0.5);
}

.link-btn:hover {
  color: #bae6fd;
  text-decoration: underline;
}

.link-span {
  color: #7dd3fc;
  text-decoration: none;
}

.link-span:hover {
  text-decoration: underline;
}

/* 炫光提交按钮 */
.submit-action-wrap {
  width: 100%;
  margin-bottom: 14px;
}

.glow-submit-btn {
  width: 100%;
  height: 42px;
  border: none;
  border-radius: 12px;
  background: linear-gradient(135deg, #0284c7 0%, #2563eb 50%, #4f46e5 100%);
  color: #ffffff;
  font-size: 14px;
  font-weight: 600;
  letter-spacing: 1px;
  cursor: pointer;
  box-shadow: 0 4px 18px rgba(37, 99, 235, 0.4);
  transition: all 0.25s cubic-bezier(0.4, 0, 0.2, 1);
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 8px;
}

.glow-submit-btn:hover {
  transform: translateY(-2px);
  box-shadow: 0 6px 24px rgba(37, 99, 235, 0.55);
}

.glow-submit-btn:active {
  transform: translateY(0);
}

.glow-submit-reg {
  background: linear-gradient(135deg, #7c3aed 0%, #9333ea 50%, #c026d3 100%);
  box-shadow: 0 4px 18px rgba(147, 51, 234, 0.4);
}

.glow-submit-reg:hover {
  box-shadow: 0 6px 24px rgba(147, 51, 234, 0.55);
}

.loading-spinner {
  width: 16px;
  height: 16px;
  border: 2px solid rgba(255, 255, 255, 0.3);
  border-top-color: #ffffff;
  border-radius: 50%;
  animation: spin 0.8s linear infinite;
}

@keyframes spin {
  to {
    transform: rotate(360deg);
  }
}

/* 社交登录与分隔线 */
.social-login-block {
  margin-top: 4px;
}

.social-line {
  position: relative;
  text-align: center;
  margin-bottom: 12px;
}

.social-line::before {
  content: '';
  position: absolute;
  top: 50%;
  left: 0;
  right: 0;
  height: 1px;
  background: rgba(148, 163, 184, 0.3);
  z-index: 1;
}

.social-line span {
  position: relative;
  z-index: 2;
  background: rgba(255, 255, 255, 0.2);
  padding: 0 10px;
  font-size: 11.5px;
  color: rgba(255, 255, 255, 0.85);
  border-radius: 8px;
  text-shadow: 0 1px 3px rgba(0, 0, 0, 0.5);
}

.social-list {
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 14px;
}

.social-pill {
  width: 36px;
  height: 36px;
  border-radius: 50%;
  border: 1px solid rgba(255, 255, 255, 0.4);
  background: rgba(255, 255, 255, 0.18);
  backdrop-filter: blur(6px);
  display: flex;
  align-items: center;
  justify-content: center;
  cursor: pointer;
  color: #ffffff;
  box-shadow: 0 2px 6px rgba(0, 0, 0, 0.1);
  transition: all 0.2s ease;
}

.social-pill:hover {
  transform: translateY(-2px);
  background: rgba(255, 255, 255, 0.35);
  color: #38bdf8;
  box-shadow: 0 4px 12px rgba(56, 189, 248, 0.3);
}

.mobile-switch-link {
  display: none;
  align-items: center;
  justify-content: center;
  gap: 6px;
  margin: 10px 0;
  font-size: 13px;
  color: rgba(255, 255, 255, 0.85);
}

.mobile-link-accent {
  border: none;
  background: transparent;
  color: #38bdf8;
  font-weight: 600;
  cursor: pointer;
}

/* ================= 核心视差滑动覆盖层架构 ================= */
.slider__overlay-container {
  position: absolute;
  top: 0;
  left: 50%;
  width: 50%;
  height: 100%;
  overflow: hidden;
  z-index: 100;
  transition: transform 0.65s cubic-bezier(0.65, 0, 0.35, 1);
}

.double-slider-wrapper.right-panel-active .slider__overlay-container {
  transform: translateX(-100%);
}

.slider__overlay {
  position: relative;
  left: -100%;
  width: 200%;
  height: 100%;
  background-size: cover;
  background-position: center;
  background-repeat: no-repeat;
  transition: transform 0.65s cubic-bezier(0.65, 0, 0.35, 1);
}

.double-slider-wrapper.right-panel-active .slider__overlay {
  transform: translateX(50%);
}

/* 覆盖层微光亚克力滤镜：超透轻纱，水之都高清原貌展现 */
.overlay-glass-shield {
  position: absolute;
  inset: 0;
  background: radial-gradient(circle at center, rgba(15, 23, 42, 0.05) 0%, rgba(15, 23, 42, 0.28) 100%);
  backdrop-filter: blur(1.5px);
  pointer-events: none;
}

.overlay__panel {
  position: absolute;
  top: 0;
  width: 50%;
  height: 100%;
  display: flex;
  align-items: center;
  justify-content: center;
  text-align: center;
  padding: 0 36px;
  box-sizing: border-box;
  transition: transform 0.65s cubic-bezier(0.65, 0, 0.35, 1);
}

.panel-content {
  position: relative;
  z-index: 2;
  display: flex;
  flex-direction: column;
  align-items: center;
}

.symbol-ring {
  width: 48px;
  height: 48px;
  border-radius: 50%;
  border: 1px solid rgba(255, 255, 255, 0.6);
  background: rgba(255, 255, 255, 0.15);
  backdrop-filter: blur(8px);
  display: flex;
  align-items: center;
  justify-content: center;
  color: #ffffff;
  margin-bottom: 16px;
  box-shadow: 0 4px 16px rgba(0, 0, 0, 0.2);
}

.symbol-text {
  font-size: 20px;
  line-height: 1;
}

.overlay-heading {
  margin: 0 0 10px;
  font-size: 26px;
  font-weight: 700;
  color: #ffffff;
  letter-spacing: 1px;
  text-shadow: 0 2px 12px rgba(0, 0, 0, 0.5);
}

.overlay-lead {
  margin: 0 0 26px;
  font-size: 13.5px;
  line-height: 1.6;
  color: rgba(255, 255, 255, 0.88);
  text-shadow: 0 1px 6px rgba(0, 0, 0, 0.6);
}

/* 高雅镂空半磨砂胶囊按钮 */
.ghost-switch-btn {
  height: 40px;
  padding: 0 32px;
  border-radius: 20px;
  border: 1.5px solid rgba(255, 255, 255, 0.85);
  background: rgba(255, 255, 255, 0.18);
  backdrop-filter: blur(8px);
  color: #ffffff;
  font-size: 13.5px;
  font-weight: 600;
  letter-spacing: 2px;
  cursor: pointer;
  box-shadow: 0 4px 16px rgba(0, 0, 0, 0.25);
  transition: all 0.25s ease;
}

.ghost-switch-btn:hover {
  background: rgba(255, 255, 255, 0.35);
  border-color: #ffffff;
  transform: translateY(-2px) scale(1.03);
  box-shadow: 0 6px 20px rgba(255, 255, 255, 0.3);
}

.ghost-switch-btn:active {
  transform: translateY(0) scale(1);
}

.overlay--left {
  left: 0;
  transform: translateX(-20%);
}

.double-slider-wrapper.right-panel-active .overlay--left {
  transform: translateX(0);
}

.overlay--right {
  right: 0;
  transform: translateX(0);
}

.double-slider-wrapper.right-panel-active .overlay--right {
  transform: translateX(20%);
}

/* 响应式支持：极小屏幕自适应回退 */
@media (max-width: 768px) {
  .double-slider-wrapper {
    height: auto;
    min-height: 520px;
    padding: 24px 16px;
  }

  .slider__overlay-container {
    display: none;
  }

  .panel-container {
    position: relative;
    width: 100%;
    left: 0 !important;
    transform: none !important;
  }

  .panel--signup {
    display: none;
  }

  .double-slider-wrapper.right-panel-active .panel--signin {
    display: none;
  }

  .double-slider-wrapper.right-panel-active .panel--signup {
    display: flex;
    opacity: 1;
    animation: none;
  }

  .mobile-switch-link {
    display: flex;
  }
}
</style>
