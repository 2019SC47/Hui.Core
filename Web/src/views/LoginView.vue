<script setup lang="ts">
import { computed, ref } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import { House, Picture, Refresh, Switch } from '@element-plus/icons-vue';
import { ElMessage } from 'element-plus';

import LoginPanel from '@/components/LoginPanel.vue';
import DoubleSliderLogin from '@/components/DoubleSliderLogin.vue';
import { BACKGROUND_LIST, DEFAULT_BACKGROUND, type BackgroundOption } from '@/constants/backgrounds';

const route = useRoute();
const router = useRouter();

const THEME_BG_KEY = 'aster:theme_background';
const savedBg = localStorage.getItem(THEME_BG_KEY);
const isSavedValid = BACKGROUND_LIST.some((item) => item.file === savedBg);
const currentBg = ref(isSavedValid && savedBg ? savedBg : DEFAULT_BACKGROUND);
if (!isSavedValid) {
  localStorage.setItem(THEME_BG_KEY, DEFAULT_BACKGROUND);
}

// 登录表单呈现形态：true 为全新双面板视差滑动动效模式（默认推荐），false 为经典单卡片模式
const isDoubleSlider = ref(true);

function toggleFormMode() {
  isDoubleSlider.value = !isDoubleSlider.value;
  ElMessage.info(isDoubleSlider.value ? '已切换至：双面板视差滑动模式' : '已切换至：经典单卡片模式');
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
    <!-- 全屏沉浸式超清二次元背景层（水之都，自然缩放无拉伸） -->
    <div
      class="page-bg-layer"
      :style="{ backgroundImage: `url(${currentBg})` }"
      aria-hidden="true"
    ></div>

    <!-- 柔光微暗对比度保护蒙层（超高通透，让水之都尽收眼底） -->
    <div class="page-bg-overlay" aria-hidden="true"></div>

    <!-- 顶部浮动工具条：返回首页与形态切换 -->
    <header class="top-nav-bar">
      <button type="button" class="nav-btn" title="返回主站" @click="goHome">
        <el-icon :size="16"><House /></el-icon>
        <span>返回首页</span>
      </button>

      <div class="nav-right">
        <!-- 切换表单风格：双面视差动效 / 经典卡片 -->
        <button
          type="button"
          class="nav-btn mode-switch-btn"
          :title="`当前模式：${isDoubleSlider ? '双面板视差滑动' : '经典单卡片'}`"
          @click="toggleFormMode"
        >
          <el-icon :size="15"><Switch /></el-icon>
          <span>{{ isDoubleSlider ? '切至经典卡片' : '切至双面视差' }}</span>
        </button>

        <!-- 水之都壁纸标识徽章 -->
        <div class="nav-btn bg-badge">
          <el-icon :size="15"><Picture /></el-icon>
          <span>水之都 · 4K超清原画</span>
        </div>
      </div>
    </header>

    <!-- 中央核心区域 -->
    <main class="login-main-container">
      <transition name="mode-fade" mode="out-in">
        <!-- 模式一：全新双面板视差滑动切换表单（参考 Hui-Web 视差滑动结构） -->
        <div v-if="isDoubleSlider" key="double-slider" class="double-slider-box">
          <DoubleSliderLogin
            :overlay-background="currentBg"
            @success="handleSuccess"
            @switch-to-classic="isDoubleSlider = false"
          />
        </div>

        <!-- 模式二：保留的经典单卡片表单（全面去黑粗、通透亚克力毛玻璃升级） -->
        <div v-else key="classic-card" class="classic-card-wrapper">
          <div class="classic-card">
            <!-- 品牌标识与标题（告别纯黑粗体，改为科技微渐变文字） -->
            <div class="brand-section">
              <div class="brand-logo" @click="goHome">
                <span class="logo-text">PEMS</span>
              </div>
              <h1 class="brand-title">欢迎登录 PEMS</h1>
              <p class="brand-subtitle">综合数字内容与协同创新社区</p>
            </div>

            <!-- 登录面板组件 -->
            <div class="form-container">
              <LoginPanel @success="handleSuccess" />
            </div>
          </div>
        </div>
      </transition>
    </main>

    <!-- 页脚版权与友好声明 -->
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
  align-items: center;
  justify-content: space-between;
  min-height: 100vh;
  padding: 20px 24px;
  box-sizing: border-box;
  overflow-x: hidden;
  overflow-y: auto;
}

/* 全屏大背景层 */
.page-bg-layer {
  position: fixed;
  inset: 0;
  z-index: 0;
  background-size: cover;
  background-position: center center;
  background-repeat: no-repeat;
  transition: background-image 0.5s cubic-bezier(0.4, 0, 0.2, 1);
  transform: scale(1.02);
}

/* 渐变遮罩保护层（超高通透，让水之都背景原汁原味尽收眼底） */
.page-bg-overlay {
  position: fixed;
  inset: 0;
  z-index: 1;
  background: radial-gradient(circle at center, transparent 0%, rgba(0, 0, 0, 0.12) 100%);
  pointer-events: none;
}

/* 顶部导航条 */
.top-nav-bar {
  position: relative;
  z-index: 10;
  display: flex;
  align-items: center;
  justify-content: space-between;
  width: 100%;
  max-width: 1200px;
  padding: 8px 0;
}

.nav-right {
  display: flex;
  align-items: center;
  gap: 10px;
}

.nav-btn {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  height: 36px;
  padding: 0 14px;
  border: 1px solid rgba(255, 255, 255, 0.35);
  border-radius: 18px;
  background: rgba(255, 255, 255, 0.15);
  backdrop-filter: blur(8px);
  -webkit-backdrop-filter: blur(8px);
  color: #ffffff;
  font-size: 13px;
  font-weight: 500;
  cursor: pointer;
  box-shadow: 0 2px 10px rgba(0, 0, 0, 0.15);
  transition: all 0.25s ease;
  user-select: none;
  text-shadow: 0 1px 3px rgba(0, 0, 0, 0.4);
}

.nav-btn:hover {
  background: rgba(255, 255, 255, 0.28);
  border-color: rgba(255, 255, 255, 0.6);
  transform: translateY(-1px);
}

.nav-btn:active {
  transform: translateY(0);
}

.mode-switch-btn {
  background: linear-gradient(135deg, rgba(2, 132, 199, 0.35) 0%, rgba(124, 58, 237, 0.35) 100%);
  border-color: rgba(255, 255, 255, 0.45);
}

.mode-switch-btn:hover {
  background: linear-gradient(135deg, rgba(2, 132, 199, 0.5) 0%, rgba(124, 58, 237, 0.5) 100%);
}

/* 主体内容容器 */
.login-main-container {
  position: relative;
  z-index: 10;
  display: flex;
  align-items: center;
  justify-content: center;
  width: 100%;
  margin: auto 0;
  padding: 16px 0;
}

/* 模式切换过渡动效 */
.mode-fade-enter-active,
.mode-fade-leave-active {
  transition: opacity 0.3s ease, transform 0.3s ease;
}

.mode-fade-enter-from {
  opacity: 0;
  transform: scale(0.97) translateY(8px);
}

.mode-fade-leave-to {
  opacity: 0;
  transform: scale(0.97) translateY(-8px);
}

.double-slider-box {
  display: flex;
  justify-content: center;
  align-items: center;
  width: 100%;
}

/* 经典卡片容器与晶透亚克力样式（极致透明，水之都原画清晰可见） */
.classic-card-wrapper {
  display: flex;
  align-items: center;
  justify-content: center;
  width: 100%;
  max-width: 440px;
}

.classic-card {
  position: relative;
  width: 100%;
  padding: 34px 38px 28px;
  background: rgba(255, 255, 255, 0.12);
  backdrop-filter: blur(8px) saturate(130%);
  -webkit-backdrop-filter: blur(8px) saturate(130%);
  border-radius: 22px;
  border: 1px solid rgba(255, 255, 255, 0.35);
  box-shadow:
    0 24px 60px rgba(0, 0, 0, 0.2),
    0 4px 16px rgba(0, 0, 0, 0.06),
    inset 0 1px 1.5px rgba(255, 255, 255, 0.65);
  box-sizing: border-box;
  transition: transform 0.25s ease, box-shadow 0.25s ease;
}

/* 品牌头部 */
.brand-section {
  display: flex;
  flex-direction: column;
  align-items: center;
  text-align: center;
  margin-bottom: 22px;
}

.brand-logo {
  display: flex;
  align-items: center;
  justify-content: center;
  height: 38px;
  padding: 0 16px;
  border-radius: 12px;
  background: linear-gradient(135deg, #0284c7 0%, #6366f1 50%, #8b5cf6 100%);
  box-shadow: 0 4px 16px rgba(99, 102, 241, 0.4);
  cursor: pointer;
  margin-bottom: 12px;
  transition: transform 0.2s ease;
}

.brand-logo:hover {
  transform: scale(1.05);
}

.logo-text {
  font-size: 19px;
  font-weight: 800;
  color: #ffffff;
  letter-spacing: 2px;
  font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif;
}

/* 标题去死黑去粗重：星海微渐变高光艺术字 */
.brand-title {
  margin: 0 0 6px;
  font-size: 24px;
  font-weight: 600;
  background: linear-gradient(135deg, #ffffff 0%, #38bdf8 50%, #c084fc 100%);
  -webkit-background-clip: text;
  -webkit-text-fill-color: transparent;
  letter-spacing: 0.5px;
  filter: drop-shadow(0 2px 8px rgba(0, 0, 0, 0.5));
}

.brand-subtitle {
  margin: 0;
  font-size: 13px;
  color: rgba(255, 255, 255, 0.92);
  text-shadow: 0 1px 4px rgba(0, 0, 0, 0.6);
  letter-spacing: 0.3px;
}

/* 深度定制表单元素：超轻晶体水滴质感，水之都背景清晰透出 */
:deep(.el-input__wrapper) {
  background-color: rgba(255, 255, 255, 0.18) !important;
  box-shadow: 0 0 0 1px rgba(255, 255, 255, 0.4) inset, 0 2px 6px rgba(0, 0, 0, 0.08) !important;
  backdrop-filter: blur(6px);
  border-radius: 10px !important;
}

:deep(.el-input__wrapper:hover) {
  background-color: rgba(255, 255, 255, 0.3) !important;
  box-shadow: 0 0 0 1px rgba(56, 189, 248, 0.6) inset !important;
}

:deep(.el-input__wrapper.is-focus) {
  background-color: rgba(255, 255, 255, 0.38) !important;
  box-shadow: 0 0 0 1.5px #38bdf8 inset, 0 4px 14px rgba(56, 189, 248, 0.3) !important;
}

:deep(.el-input__inner) {
  color: #ffffff !important;
  text-shadow: 0 1px 2px rgba(0, 0, 0, 0.5) !important;
}

:deep(.el-input__inner::placeholder) {
  color: rgba(255, 255, 255, 0.65) !important;
}

:deep(.tab-btn) {
  color: rgba(255, 255, 255, 0.9) !important;
  text-shadow: 0 1px 3px rgba(0, 0, 0, 0.5) !important;
}

:deep(.tab-btn.active) {
  color: #38bdf8 !important;
}

:deep(.tab-divider) {
  color: rgba(255, 255, 255, 0.5) !important;
}

:deep(.quick-register-link) {
  color: rgba(255, 255, 255, 0.8) !important;
  text-shadow: 0 1px 3px rgba(0, 0, 0, 0.5) !important;
}

:deep(.quick-register-link:hover) {
  color: #38bdf8 !important;
}

:deep(.phone-input-wrap) {
  background-color: rgba(255, 255, 255, 0.18) !important;
  border: 1px solid rgba(255, 255, 255, 0.4) !important;
  backdrop-filter: blur(6px);
}

:deep(.phone-input-wrap:focus-within) {
  background-color: rgba(255, 255, 255, 0.38) !important;
  border-color: #38bdf8 !important;
}

:deep(.area-code) {
  color: #ffffff !important;
  text-shadow: 0 1px 2px rgba(0, 0, 0, 0.5) !important;
}

:deep(.bili-submit-btn) {
  background: linear-gradient(135deg, #0284c7 0%, #2563eb 50%, #4f46e5 100%) !important;
  box-shadow: 0 4px 16px rgba(37, 99, 235, 0.4) !important;
  border: none !important;
}

:deep(.bili-submit-btn:hover) {
  box-shadow: 0 6px 20px rgba(37, 99, 235, 0.55) !important;
  transform: translateY(-1px);
}

/* 页脚 */
.login-footer {
  position: relative;
  z-index: 10;
  margin-top: 14px;
  text-align: center;
}

.login-footer p {
  margin: 0;
  font-size: 12px;
  color: rgba(255, 255, 255, 0.85);
  text-shadow: 0 1px 4px rgba(0, 0, 0, 0.6);
  letter-spacing: 0.5px;
}

/* 壁纸网格选择器 */
.wallpaper-grid {
  display: grid;
  grid-template-columns: repeat(3, 1fr);
  gap: 14px;
  max-height: 480px;
  overflow-y: auto;
  padding: 4px;
}

.wallpaper-item {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 6px;
  cursor: pointer;
  border-radius: 10px;
  padding: 6px;
  border: 2px solid transparent;
  transition: all 0.2s ease;
}

.wallpaper-item:hover {
  background: rgba(0, 0, 0, 0.04);
}

.wallpaper-item.is-active {
  border-color: #0284c7;
  background: rgba(2, 132, 199, 0.08);
}

.thumb-wrap {
  position: relative;
  width: 100%;
  aspect-ratio: 16 / 9;
  border-radius: 8px;
  overflow: hidden;
  box-shadow: 0 2px 8px rgba(0, 0, 0, 0.1);
}

.thumb-wrap img {
  width: 100%;
  height: 100%;
  object-fit: cover;
  transition: transform 0.25s ease;
}

.wallpaper-item:hover .thumb-wrap img {
  transform: scale(1.06);
}

.anime-tag {
  position: absolute;
  top: 4px;
  right: 4px;
  padding: 1px 6px;
  border-radius: 4px;
  font-size: 10px;
  font-weight: 600;
  background: linear-gradient(135deg, #0284c7 0%, #7c3aed 100%);
  color: #ffffff;
}

.anime-tag.min-tag {
  background: linear-gradient(135deg, #059669 0%, #0d9488 100%);
}

.wallpaper-title {
  font-size: 12px;
  color: #1e293b;
  font-weight: 500;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
  max-width: 100%;
}

@media (max-width: 600px) {
  .top-nav-bar {
    flex-wrap: wrap;
    gap: 8px;
  }
  .classic-card {
    padding: 28px 20px 24px;
  }
  .wallpaper-grid {
    grid-template-columns: repeat(2, 1fr);
  }
}
</style>
