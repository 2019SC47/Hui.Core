<script setup lang="ts">
import LoginPanel from './LoginPanel.vue';

const visible = defineModel<boolean>({ default: false });
</script>

<template>
  <el-dialog
    v-model="visible"
    width="750px"
    align-center
    class="login-dialog"
    :append-to-body="true"
  >
    <div class="dialog-body">
      <div class="qrcode-area">
        <h3>扫描二维码登录</h3>
        <div class="qrcode-box">
          <svg viewBox="0 0 100 100" width="132" height="132">
            <rect width="100" height="100" fill="#fff" />
            <g fill="var(--text-primary)">
              <rect x="4" y="4" width="24" height="24" fill="none" stroke="var(--text-primary)" stroke-width="6" />
              <rect x="12" y="12" width="8" height="8" />
              <rect x="72" y="4" width="24" height="24" fill="none" stroke="var(--text-primary)" stroke-width="6" />
              <rect x="80" y="12" width="8" height="8" />
              <rect x="4" y="72" width="24" height="24" fill="none" stroke="var(--text-primary)" stroke-width="6" />
              <rect x="12" y="80" width="8" height="8" />
              <rect x="40" y="8" width="8" height="8" />
              <rect x="52" y="20" width="8" height="8" />
              <rect x="40" y="32" width="8" height="8" />
              <rect x="60" y="40" width="8" height="8" />
              <rect x="72" y="48" width="8" height="8" />
              <rect x="40" y="52" width="8" height="8" />
              <rect x="52" y="60" width="8" height="8" />
              <rect x="40" y="72" width="8" height="8" />
              <rect x="56" y="76" width="12" height="12" />
              <rect x="76" y="72" width="8" height="8" />
              <rect x="84" y="84" width="8" height="8" />
            </g>
          </svg>
        </div>
        <p class="qrcode-tip">请使用 PEMS App 扫码登录<br />或扫码下载 App</p>
      </div>
      <div class="form-area">
        <h3>登录后你可以：</h3>
        <ul class="benefits">
          <li>保存观看记录</li>
          <li>收藏喜欢的视频</li>
          <li>参与弹幕互动</li>
        </ul>
        <LoginPanel @success="visible = false" />
        <p class="to-full-login">
          <router-link :to="{ name: 'login' }">使用独立登录页 ></router-link>
        </p>
      </div>
    </div>
  </el-dialog>
</template>

<style scoped>
.dialog-body {
  display: flex;
  min-height: 320px;
}

.qrcode-area {
  flex: 0 0 320px;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 16px;
  padding: 24px;
  border-radius: 8px;
  background: linear-gradient(160deg, var(--el-color-primary-light-9), var(--el-color-primary-light-8));
}

.qrcode-area h3,
.form-area h3 {
  margin: 0;
  font-size: 16px;
  color: var(--el-text-color-primary);
}

.qrcode-box {
  padding: 10px;
  background: var(--bg-card);
  border-radius: 8px;
  box-shadow: 0 2px 10px rgba(0, 0, 0, 0.08);
}

.qrcode-tip {
  margin: 0;
  font-size: 13px;
  line-height: 22px;
  color: var(--el-text-color-regular);
  text-align: center;
}

.form-area {
  flex: 1;
  display: flex;
  flex-direction: column;
  justify-content: center;
  padding: 24px 8px 24px 28px;
}

.benefits {
  margin: 10px 0 20px;
  padding-left: 20px;
  color: var(--el-text-color-secondary);
  font-size: 13px;
  line-height: 24px;
}

.to-full-login {
  margin: 12px 0 0;
  font-size: 12px;
  text-align: center;
}

.to-full-login a {
  color: var(--el-text-color-secondary);
}

.to-full-login a:hover {
  color: var(--el-color-primary);
}
</style>
