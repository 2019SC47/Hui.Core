<script setup lang="ts">
import { computed, nextTick, ref, watch } from 'vue';
import { Close } from '@element-plus/icons-vue';

import mascot22Open from '@/assets/images/22_open.png';
import mascot22Close from '@/assets/images/22_close.png';
import mascot33Open from '@/assets/images/33_open.png';
import mascot33Close from '@/assets/images/33_close.png';

import LoginPanel from './LoginPanel.vue';
import { BACKGROUND_LIST, DEFAULT_BACKGROUND } from '@/constants/backgrounds';

const currentBg = computed(() => {
  const savedBackground = localStorage.getItem('aster:theme_background');
  return BACKGROUND_LIST.find((item) => item.file === savedBackground)?.file || DEFAULT_BACKGROUND;
});

const visible = defineModel<boolean>({ default: false });
const panelRef = ref<InstanceType<typeof LoginPanel>>();
const isEyesClosed = ref(false);
const currentMode = ref<'password' | 'sms' | 'register'>('password');

function handleEyesChange(closed: boolean) {
  isEyesClosed.value = closed;
}

function handleOpen() {
  isEyesClosed.value = false;
  currentMode.value = 'password';
  nextTick(() => {
    panelRef.value?.resetToLogin();
  });
}

function handleSuccess() {
  visible.value = false;
}

watch(visible, (val) => {
  if (val) {
    isEyesClosed.value = false;
    currentMode.value = 'password';
    nextTick(() => {
      panelRef.value?.resetToLogin();
    });
  }
});
</script>

<template>
  <el-dialog
    v-model="visible"
    width="820px"
    align-center
    class="bili-login-dialog"
    :show-close="false"
    :append-to-body="true"
    @open="handleOpen"
  >
    <div class="dialog-container">
      <!-- 柔和二次元壁纸背景层（半透明通透，让弹窗富有二次元美感） -->
      <div
        class="dialog-bg-decor"
        :style="{ backgroundImage: `url(${currentBg})` }"
        aria-hidden="true"
      ></div>
      <div class="dialog-bg-mask" aria-hidden="true"></div>

      <!-- 右上角独立关闭按钮 -->
      <button
        type="button"
        class="close-btn"
        aria-label="关闭"
        @click="visible = false"
      >
        <el-icon :size="20"><Close /></el-icon>
      </button>

      <!-- 左右主体分栏区域 -->
      <div class="dialog-content-body">
        <!-- 左侧二维码扫码区域 -->
        <div class="qrcode-side">
          <h3 class="side-title">扫描二维码登录</h3>
          <div class="qrcode-card">
            <svg viewBox="0 0 160 160" width="150" height="150" class="qr-svg">
              <rect width="160" height="160" fill="#ffffff" rx="4" />
              <!-- 定位符 Top-Left -->
              <path d="M12 12 h36 v36 h-36 z M18 18 v24 h24 v-24 z M24 24 h12 v12 h-12 z" fill="#18191c" />
              <!-- 定位符 Top-Right -->
              <path d="M112 12 h36 v36 h-36 z M118 18 v24 h24 v-24 z M124 24 h12 v12 h-12 z" fill="#18191c" />
              <!-- 定位符 Bottom-Left -->
              <path d="M12 112 h36 v36 h-36 z M18 118 v24 h24 v-24 z M24 124 h12 v12 h-12 z" fill="#18191c" />
              
              <!-- 二维码矩阵数据点仿真 -->
              <g fill="#18191c">
                <rect x="56" y="14" width="8" height="8" rx="1.5" />
                <rect x="72" y="14" width="8" height="8" rx="1.5" />
                <rect x="88" y="14" width="8" height="8" rx="1.5" />
                <rect x="64" y="26" width="8" height="8" rx="1.5" />
                <rect x="80" y="26" width="8" height="8" rx="1.5" />
                <rect x="96" y="26" width="8" height="8" rx="1.5" />
                
                <rect x="56" y="42" width="8" height="8" rx="1.5" />
                <rect x="72" y="42" width="8" height="8" rx="1.5" />
                <rect x="88" y="42" width="8" height="8" rx="1.5" />

                <rect x="14" y="56" width="8" height="8" rx="1.5" />
                <rect x="30" y="56" width="8" height="8" rx="1.5" />
                <rect x="46" y="56" width="8" height="8" rx="1.5" />
                <rect x="62" y="56" width="8" height="8" rx="1.5" />
                <rect x="90" y="56" width="8" height="8" rx="1.5" />
                <rect x="106" y="56" width="8" height="8" rx="1.5" />
                <rect x="122" y="56" width="8" height="8" rx="1.5" />
                <rect x="138" y="56" width="8" height="8" rx="1.5" />

                <rect x="22" y="70" width="8" height="8" rx="1.5" />
                <rect x="38" y="70" width="8" height="8" rx="1.5" />
                <rect x="114" y="70" width="8" height="8" rx="1.5" />
                <rect x="130" y="70" width="8" height="8" rx="1.5" />

                <rect x="14" y="86" width="8" height="8" rx="1.5" />
                <rect x="30" y="86" width="8" height="8" rx="1.5" />
                <rect x="46" y="86" width="8" height="8" rx="1.5" />
                <rect x="62" y="86" width="8" height="8" rx="1.5" />
                <rect x="90" y="86" width="8" height="8" rx="1.5" />
                <rect x="106" y="86" width="8" height="8" rx="1.5" />
                <rect x="122" y="86" width="8" height="8" rx="1.5" />
                <rect x="138" y="86" width="8" height="8" rx="1.5" />

                <rect x="56" y="102" width="8" height="8" rx="1.5" />
                <rect x="72" y="102" width="8" height="8" rx="1.5" />
                <rect x="88" y="102" width="8" height="8" rx="1.5" />
                <rect x="104" y="102" width="8" height="8" rx="1.5" />

                <rect x="64" y="118" width="8" height="8" rx="1.5" />
                <rect x="80" y="118" width="8" height="8" rx="1.5" />
                <rect x="96" y="118" width="8" height="8" rx="1.5" />
                <rect x="120" y="118" width="8" height="8" rx="1.5" />
                <rect x="136" y="118" width="8" height="8" rx="1.5" />

                <rect x="56" y="134" width="8" height="8" rx="1.5" />
                <rect x="72" y="134" width="8" height="8" rx="1.5" />
                <rect x="104" y="134" width="8" height="8" rx="1.5" />
                <rect x="128" y="134" width="8" height="8" rx="1.5" />
              </g>

              <!-- 中心小电视图标白底徽标 -->
              <rect x="66" y="66" width="28" height="28" rx="6" fill="#ffffff" stroke="#e3e5e7" stroke-width="1.5" />
              <path
                d="M74 72 l2 2 h8 l2 -2 M73 75 h14 v12 h-14 z M77 79 h1 v1 h-1 z M82 79 h1 v1 h-1 z"
                fill="#00aeec"
              />
            </svg>
          </div>
          <p class="qrcode-tip">
            请使用
            <a href="javascript:;" class="link">哔哩哔哩客户端</a>
            <br />
            扫码登录或扫码下载APP
          </p>
        </div>

        <!-- 中间垂直分割线 -->
        <div class="vertical-divider"></div>

        <!-- 右侧表单区域 -->
        <div class="form-side">
          <LoginPanel
            ref="panelRef"
            :show-agreement="false"
            @mode-change="(m) => (currentMode = m)"
            @eyes-change="handleEyesChange"
            @success="handleSuccess"
          />
        </div>
      </div>

      <!-- 底部协议说明（全宽水平居中，彻底与两角吉祥物错开，物理隔离杜绝重叠） -->
      <div class="dialog-footer">
        <p class="sms-note" :class="{ 'sms-note-visible': currentMode === 'sms' }">
          未注册过账号的手机号，我们将自动帮你注册账号
        </p>
        <p class="agreement-text">
          登录或完成注册即代表你同意
          <a href="javascript:;" class="link">用户协议</a>
          和
          <a href="javascript:;" class="link">隐私政策</a>
        </p>
      </div>

      <!-- 底部左侧 22娘 装饰形象（贴齐弹窗左下圆角外框，下巴与发梢微探出） -->
      <img
        :src="isEyesClosed ? mascot22Close : mascot22Open"
        alt="22娘"
        class="mascot mascot-left"
        :class="{ 'is-closed': isEyesClosed }"
      />

      <!-- 底部右侧 33娘 装饰形象（贴齐弹窗右下圆角外框，身体斜截面对齐底角外沿） -->
      <img
        :src="isEyesClosed ? mascot33Close : mascot33Open"
        alt="33娘"
        class="mascot mascot-right"
        :class="{ 'is-closed': isEyesClosed }"
      />
    </div>
  </el-dialog>
</template>

<style scoped>
/* 整个卡片容器：高度严格固定为 480px，overflow: hidden 裁剪使吉祥物与 16px 底角圆角完美贴合 */
.dialog-container {
  position: relative;
  display: flex;
  flex-direction: column;
  width: 820px;
  height: 480px;
  min-height: 480px;
  padding: 30px 48px 20px;
  box-sizing: border-box;
  background: rgba(255, 255, 255, 0.15);
  backdrop-filter: blur(8px) saturate(130%);
  -webkit-backdrop-filter: blur(8px) saturate(130%);
  border: 1px solid rgba(255, 255, 255, 0.4);
  border-radius: 20px;
  box-shadow: 
    0 24px 60px rgba(0, 0, 0, 0.22),
    inset 0 1px 1.5px rgba(255, 255, 255, 0.65);
  overflow: hidden;
}

.dialog-bg-decor {
  position: absolute;
  inset: 0;
  z-index: 0;
  background-size: cover;
  background-position: center;
  background-repeat: no-repeat;
  opacity: 0.88;
  pointer-events: none;
}

.dialog-bg-mask {
  position: absolute;
  inset: 0;
  z-index: 0;
  background: radial-gradient(circle at center, transparent 0%, rgba(0, 0, 0, 0.15) 100%);
  pointer-events: none;
}

/* 左右主体分栏 */
.dialog-content-body {
  position: relative;
  z-index: 2;
  display: flex;
  flex: 1;
  align-items: stretch;
  min-height: 0;
  margin-bottom: 8px;
}

/* 右上角独立关闭按钮 */
.close-btn {
  position: absolute;
  top: 18px;
  right: 18px;
  z-index: 20;
  display: flex;
  align-items: center;
  justify-content: center;
  width: 32px;
  height: 32px;
  border: none;
  background: transparent;
  color: #9499a0;
  cursor: pointer;
  border-radius: 50%;
  transition: all 0.2s;
}

.close-btn:hover {
  background-color: rgba(255, 255, 255, 0.7);
  color: #0284c7;
}

/* 左侧二维码扫码区域：内缩 20px 与左底角吉祥物形成充裕安全间距 */
.qrcode-side {
  flex: 0 0 240px;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  padding: 0 0 0 20px;
  position: relative;
  z-index: 2;
}

.side-title {
  margin: 0 0 16px;
  font-size: 18px;
  font-weight: 600;
  background: linear-gradient(135deg, #0284c7 0%, #6366f1 100%);
  -webkit-background-clip: text;
  -webkit-text-fill-color: transparent;
  letter-spacing: 0.5px;
}

.qrcode-card {
  padding: 10px;
  background: #ffffff;
  border: 1px solid #e3e5e7;
  border-radius: 8px;
  box-shadow: 0 2px 10px rgba(0, 0, 0, 0.04);
}

.qr-svg {
  display: block;
}

.qrcode-tip {
  margin: 14px 0 0;
  font-size: 13px;
  line-height: 20px;
  color: #71767d;
  text-align: center;
}

.qrcode-tip .link {
  color: #00aeec;
  text-decoration: none;
}

.qrcode-tip .link:hover {
  text-decoration: underline;
}

/* 中间垂直细分割线 */
.vertical-divider {
  width: 1px;
  height: 280px;
  margin: 10px 42px 0;
  background-color: #e3e5e7;
  align-self: center;
  transform: scaleX(0.8);
  position: relative;
  z-index: 2;
}

/* 右侧表单区域：内缩 20px 与右底角吉祥物形成充裕安全间距 */
.form-side {
  flex: 1;
  display: flex;
  flex-direction: column;
  height: 100%;
  padding-right: 20px;
  position: relative;
  z-index: 2;
}

/* 底部协议说明：横跨弹窗底部并居中，两侧留出 110px 保护区 */
.dialog-footer {
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  width: 100%;
  padding: 0 110px;
  position: relative;
  z-index: 2;
}

.sms-note {
  margin: 0 0 3px;
  font-size: 12px;
  color: #9499a0;
  height: 16px;
  line-height: 16px;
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
  line-height: 16px;
}

.agreement-text .link {
  color: #00aeec;
  text-decoration: none;
}

.agreement-text .link:hover {
  text-decoration: underline;
}

/* 底部 22娘 与 33娘 装饰卡通立绘：尺寸精准克制，卡角对齐 */
.mascot {
  position: absolute;
  pointer-events: none;
  user-select: none;
  z-index: 1;
  transition: opacity 0.15s ease;
}

/* 左下角 22娘：严丝合缝卡在左底角，与 16px 圆角完全贴合，不遮挡二维码说明 */
.mascot-left {
  width: 104px;
  height: auto;
  left: 0;
  bottom: 0;
}

/* 右下角 33娘：严丝合缝卡在右底角，与 16px 圆角完全贴合，不遮挡第三方登录图标 */
.mascot-right {
  width: 104px;
  height: auto;
  right: 0;
  bottom: 0;
}

.dialog-container :deep(.el-input__wrapper) {
  background-color: rgba(255, 255, 255, 0.22) !important;
  box-shadow: 0 0 0 1px rgba(255, 255, 255, 0.4) inset !important;
}

.dialog-container :deep(.phone-input-wrap) {
  background-color: rgba(255, 255, 255, 0.22) !important;
  border-color: rgba(255, 255, 255, 0.4) !important;
}
</style>

<style>
/* 覆盖 Element Plus 对话框基础结构，实现无多余边距与圆角 */
.el-dialog.bili-login-dialog {
  border-radius: 16px !important;
  overflow: visible !important;
  padding: 0 !important;
  background: transparent !important;
  box-shadow: 0 12px 48px rgba(0, 0, 0, 0.16) !important;
}

.el-dialog.bili-login-dialog .el-dialog__header {
  display: none !important;
}

.el-dialog.bili-login-dialog .el-dialog__body {
  padding: 0 !important;
  overflow: visible !important;
  background: transparent !important;
}
</style>
