<script setup lang="ts">
import { computed, ref, watch } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import { House, Switch } from '@element-plus/icons-vue';

import LoginPanel from '@/components/LoginPanel.vue';
import QrLoginPanel from '@/components/QrLoginPanel.vue';
import BackgroundPicker from '@/components/BackgroundPicker.vue';
import DoubleSliderLogin from '@/components/DoubleSliderLogin.vue';
import { BACKGROUND_LIST, DEFAULT_BACKGROUND } from '@/constants/backgrounds';

const route = useRoute();
const router = useRouter();

const THEME_BG_KEY = 'aster:theme_background';
const savedBg = localStorage.getItem(THEME_BG_KEY);
const isSavedValid = BACKGROUND_LIST.some((item) => item.file === savedBg);
const currentBg = ref(isSavedValid && savedBg ? savedBg : DEFAULT_BACKGROUND);
if (!isSavedValid) {
  localStorage.setItem(THEME_BG_KEY, DEFAULT_BACKGROUND);
}

const currentBackground = computed(() => BACKGROUND_LIST.find((item) => item.file === currentBg.value));
const isDoubleSlider = ref(false);
const backgroundPickerVisible = ref(false);
/** 经典卡片内的登录方式：账号密码 / 扫码，与顶栏弹窗保持一致 */
const loginMethod = ref<'password' | 'qr'>('password');

watch(currentBackground, (background) => {
  isDoubleSlider.value = background?.loginLayout !== 'single';
}, { immediate: true });

watch(currentBg, (background) => {
  localStorage.setItem(THEME_BG_KEY, background);
});

function toggleFormMode() {
  isDoubleSlider.value = !isDoubleSlider.value;
}

function toggleLoginMethod() {
  loginMethod.value = loginMethod.value === 'qr' ? 'password' : 'qr';
}

function handleSuccess() {
  const redirect = typeof route.query.redirect === 'string' ? route.query.redirect : '/';
  router.replace(redirect);
}

function goHome() {
  router.push('/');
}
</script>

<template>
  <div class="login-page">
    <div
      class="page-bg-layer"
      :style="{ backgroundImage: `url(${currentBg})` }"
      aria-hidden="true"
    ></div>
    <div class="page-bg-overlay" aria-hidden="true"></div>
    <header class="top-nav-bar">
      <button type="button" class="nav-btn" title="返回主站" @click="goHome">
        <el-icon :size="16"><House /></el-icon>
        <span>返回首页</span>
      </button>

      <div class="nav-right">
        <button type="button" class="nav-btn" @click="backgroundPickerVisible = true">
          <span class="background-button-mark" aria-hidden="true"></span>
          <span>切换背景</span>
        </button>
        <button
          type="button"
          class="nav-btn mode-switch-btn"
          :title="`当前模式：${isDoubleSlider ? '双栏登录' : '经典单卡片'}`"
          @click="toggleFormMode"
        >
          <el-icon :size="15"><Switch /></el-icon>
          <span>{{ isDoubleSlider ? '切换经典卡片' : '切换双栏登录' }}</span>
        </button>
      </div>
    </header>
    <main class="login-main-container">
      <transition name="mode-fade" mode="out-in">
        <div v-if="isDoubleSlider" key="double-slider" class="double-slider-box">
          <DoubleSliderLogin
            :overlay-background="currentBg"
            @success="handleSuccess"
            @switch-to-classic="isDoubleSlider = false"
          />
        </div>
        <div
          v-else
          key="classic-card"
          class="classic-card-wrapper"
          :class="`form-position-${currentBackground?.loginPosition ?? 'center'}`"
        >
          <div class="classic-card">
            <div class="brand-section">
              <div class="brand-head">
                <div class="brand-logo" @click="goHome">
                  <span class="logo-text">PEMS</span>
                </div>
                <button type="button" class="qr-switch-btn" @click="toggleLoginMethod">
                  {{ loginMethod === 'qr' ? '账号登录' : '扫码登录' }}
                </button>
              </div>
              <h1 class="brand-title">欢迎登录 PEMS</h1>
              <p class="brand-subtitle">综合数字内容与协同创新社区</p>
            </div>
            <div class="form-container">
              <LoginPanel v-if="loginMethod === 'password'" @success="handleSuccess" />
              <div v-else class="qr-login-box">
                <QrLoginPanel :active="loginMethod === 'qr'" @success="handleSuccess" />
              </div>
            </div>
          </div>
        </div>
      </transition>
    </main>
    <BackgroundPicker v-model="currentBg" v-model:visible="backgroundPickerVisible" />
    <footer class="login-footer">
      <p>PEMS Content Ecosystem · 探索无限精彩内容</p>
    </footer>
  </div>
</template>

<style scoped>
.login-page {
  position: relative;
  display: flex;
  flex-direction: column;
  min-height: 100vh;
  min-height: 100svh;
  padding: 24px 40px 20px;
  color: #20385f;
  isolation: isolate;
  --el-text-color-regular: #314b72;
  --el-text-color-placeholder: #7184a1;
}

.page-bg-layer, .page-bg-overlay {
  position: fixed;
  inset: 0;
  z-index: -1;
  pointer-events: none;
}

.page-bg-layer {
  background-size: cover;
  background-position: center;
  background-color: #9bbce9;
}

.page-bg-overlay {
  background: linear-gradient(110deg,rgba(33,63,111,.08),rgba(217,232,255,.12));
}

.top-nav-bar {
  display: flex;
  justify-content: space-between;
  align-items: center;
  gap: 12px;
  width: 100%;
}

.nav-right {
  display: flex;
  align-items: center;
  gap: 8px;
}

.background-button-mark {
  width: 15px;
  height: 15px;
  border: 1px solid currentColor;
  border-radius: 4px;
  background: linear-gradient(145deg, transparent 45%, rgba(255,255,255,.6) 46%, rgba(255,255,255,.6) 55%, transparent 56%);
}

.nav-btn {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 8px;
  min-height: 36px;
  padding: 0 16px;
  border: 1px solid rgba(255,255,255,.5);
  border-radius: 24px;
  background: rgba(39,71,125,.36);
  color: #fff;
  backdrop-filter: blur(12px);
  font-size: 12px;
  cursor: pointer;
  transition: background .2s;
}

.nav-btn:hover {
  background: rgba(39,71,125,.55);
}

button:focus-visible {
  outline: 3px solid #2563eb;
  outline-offset: 4px;
}

.login-main-container {
  display: flex;
  flex: 1;
  align-items: center;
  justify-content: center;
  width: 100%;
  padding: 36px 0;
}

.classic-card-wrapper.form-position-left {
  margin-left: clamp(0px, calc(10vw - 40px), 120px);
  margin-right: auto;
}

.classic-card-wrapper.form-position-right {
  margin-right: clamp(0px, calc(10vw - 40px), 120px);
  margin-left: auto;
}

.double-slider-box {
  width: 100%;
  display: flex;
  justify-content: center;
}

.classic-card-wrapper {
  width: min(100%,420px);
}

.classic-card {
  padding: 32px;
  border: 1px solid rgba(255,255,255,.65);
  border-radius: 20px;
  background: rgba(233,242,255,.78);
  backdrop-filter: blur(20px);
  box-shadow: 0 20px 60px rgba(27,56,107,.18);
}

.brand-section {
  margin-bottom: 24px;
}

.brand-head {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 12px;
}

.qr-switch-btn {
  padding: 4px 12px;
  border: 1px solid rgba(56,85,130,.35);
  border-radius: 14px;
  background: rgba(255,255,255,.6);
  color: #385582;
  font-size: 12px;
  cursor: pointer;
  white-space: nowrap;
  transition: border-color .2s, background .2s;
}

.qr-switch-btn:hover {
  border-color: #2563eb;
  background: rgba(255,255,255,.9);
}

.qr-login-box {
  padding-top: 8px;
}

.brand-logo {
  display: inline-flex;
  margin-bottom: 12px;
  padding: 5px 12px;
  border-radius: 20px;
  background: rgba(255,255,255,.72);
}

.logo-text {
  font-size: 12px;
  font-weight: 600;
  letter-spacing: 1px;
  color: #385582;
}

.brand-title {
  margin: 0 0 8px;
  color: #18315b;
  font-size: 24px;
  font-weight: 600;
}

.brand-subtitle {
  margin: 0;
  color: #536d92;
  font-size: 13px;
}

.classic-card :deep(.el-input__wrapper) {
  background: rgba(255,255,255,.72);
}

.classic-card :deep(.el-input__inner) {
  color: #20385f;
}

.classic-card :deep(.tab-btn) {
  font-size: 16px;
}

.classic-card :deep(.agreement-area) {
  padding: 0;
}

.classic-card :deep(.bili-submit-btn) {
  background: linear-gradient(110deg,#04bbee,#5045f5);
}

.login-footer {
  text-align: center;
}

.login-footer p {
  margin: 0;
  color: #304f7b;
  font-size: 11px;
}

.mode-fade-enter-active, .mode-fade-leave-active {
  transition: opacity .16s ease;
}

.mode-fade-enter-from, .mode-fade-leave-to {
  opacity: 0;
}

@media (max-width: 760px) {
  .classic-card-wrapper.form-position-left,
  .classic-card-wrapper.form-position-right {
    margin-inline: auto;
  }
}

@media (max-width: 600px) {
  .top-nav-bar {
    flex-wrap: wrap;
  }
  .nav-right {
    margin-left: auto;
  }
  .login-page {
    padding: 16px 16px max(16px,env(safe-area-inset-bottom));
  }
  .page-bg-layer {
    background-position: 38% center;
  }
  .nav-btn {
    min-height: 44px;
    padding: 0 12px;
  }
  .login-main-container {
    padding: 24px 0;
  }
  .classic-card {
    padding: 28px 24px;
  }
}

@media (prefers-reduced-motion: reduce) {
  .mode-fade-enter-active, .mode-fade-leave-active, .nav-btn {
    transition: none;
  }
}
</style>
