<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, reactive, ref } from 'vue';
import { useRouter } from 'vue-router';
import { ElMessage, ElMessageBox } from 'element-plus';

import { changePassword } from '@/api/modules/auth';
import { normalizeApiOrigin } from '@/config/runtime';
import type { DesktopUpdateState } from '@shared/bridge';
import {
  checkForUpdates,
  desktopPlatform,
  installUpdate,
  isDesktop,
  onUpdateStateChanged,
  pickDirectory,
  showNotification,
} from '@/platform/desktop';
import { useAppStore } from '@/stores/app';
import { useAuthStore } from '@/stores/auth';
import { useChatStore } from '@/stores/chat';
import { THEME_PRESET_COLORS } from '@/utils/theme';

const router = useRouter();
const app = useAppStore();
const auth = useAuthStore();
const chat = useChatStore();

const apiOriginInput = ref(app.apiOrigin);
const savingApiOrigin = ref(false);
const updateState = ref<DesktopUpdateState>({ status: 'idle' });
let disposeUpdateState: () => void = () => {};

async function saveApiOrigin() {
  const normalized = normalizeApiOrigin(apiOriginInput.value);
  if (!normalized) {
    ElMessage.error('请输入有效地址，例如 http://localhost:5000');
    return;
  }
  savingApiOrigin.value = true;
  try {
    await app.setApiOrigin(normalized);
    apiOriginInput.value = normalized;
    ElMessage.success('接口地址已保存，后续请求立即生效');
  } finally {
    savingApiOrigin.value = false;
  }
}

async function refreshProfile() {
  await auth.loadProfile();
  ElMessage.success(auth.profile ? '资料已更新' : '资料获取失败，请稍后重试');
}

async function handleLogout() {
  await chat.teardown();
  await auth.logout();
  await router.replace({ name: 'login' });
}

const showPasswordForm = ref(false);
const changingPassword = ref(false);
const passwordForm = reactive({ current: '', next: '', confirm: '' });

async function submitChangePassword() {
  if (changingPassword.value) return;
  if (!passwordForm.current || !passwordForm.next) {
    ElMessage.warning('请填写当前密码与新密码');
    return;
  }
  if (passwordForm.next.length < 6) {
    ElMessage.warning('新密码至少 6 位');
    return;
  }
  if (passwordForm.next !== passwordForm.confirm) {
    ElMessage.warning('两次输入的新密码不一致');
    return;
  }
  changingPassword.value = true;
  try {
    await changePassword({
      currentPassword: passwordForm.current,
      newPassword: passwordForm.next,
    });
    ElMessage.success('密码已修改，请使用新密码重新登录');
    showPasswordForm.value = false;
    passwordForm.current = '';
    passwordForm.next = '';
    passwordForm.confirm = '';
    await chat.teardown();
    await auth.clearLocal();
    await router.replace({ name: 'login' });
  } finally {
    changingPassword.value = false;
  }
}

async function handleLogoutAllDevices() {
  try {
    await ElMessageBox.confirm(
      '将吊销该账号所有设备的登录状态，包括本机，确认执行？',
      '退出所有设备',
      { type: 'warning', confirmButtonText: '退出', cancelButtonText: '取消' },
    );
  } catch {
    return;
  }
  await chat.teardown();
  await auth.logoutAllDevices();
  await router.replace({ name: 'login' });
}

async function testNotification() {
  if (!app.notifications) {
    ElMessage.warning('请先开启桌面通知');
    return;
  }
  await showNotification({ title: 'PEMS 通知测试', body: '看到这条通知说明桌面通知可用。' });
  ElMessage.success('已发送测试通知');
}

/** 下载目录为空时每次下载都会弹保存对话框 */
async function chooseDownloadDir() {
  const directory = await pickDirectory('选择默认下载目录');
  if (!directory) {
    return;
  }
  await app.setDownloadDir(directory);
  ElMessage.success(`下载目录已设为 ${directory}`);
}

async function clearDownloadDir() {
  await app.setDownloadDir('');
  ElMessage.success('已恢复为每次下载弹出保存对话框');
}

async function runUpdateCheck() {
  const state = await checkForUpdates();
  if (state) {
    updateState.value = state;
  }
}

function runInstall() {
  void installUpdate();
}

const updateText = computed(() => {
  const state = updateState.value;
  if (!state || state.status === 'idle') {
    return '未检查';
  }
  if (state.status === 'checking') {
    return '正在检查...';
  }
  if (state.status === 'available') {
    return `发现新版本 ${state.version ?? ''}`;
  }
  if (state.status === 'downloading') {
    return `下载中 ${state.percent ?? 0}%`;
  }
  if (state.status === 'downloaded') {
    return '更新已下载，重启后生效';
  }
  if (state.status === 'latest') {
    return '当前已是最新版本';
  }
  return state.message || '检查更新失败';
});

function handlePrimaryChange(value: string | null) {
  if (value) {
    void app.setPrimary(value);
  }
}

onMounted(() => {
  disposeUpdateState = onUpdateStateChanged((state) => {
    updateState.value = state;
  });
});

onBeforeUnmount(() => disposeUpdateState());
</script>

<template>
  <div class="settings">
    <div class="inner">
      <header class="head">
        <h2 class="page-title">设置</h2>
        <p class="page-subtitle">配置外观、网络、桌面行为与账号信息</p>
      </header>

      <section class="panel block">
        <header class="block-head">
          <span class="block-icon"><i class="iconfont" :class="app.isDark ? 'icon-Moon' : 'icon-Sun'" /></span>
          <div class="block-titles">
            <h3>外观</h3>
            <p class="block-desc">主题模式与品牌色，切换后立即生效</p>
          </div>
        </header>
        <div class="row">
          <span class="label">深色模式</span>
          <el-switch :model-value="app.isDark" @update:model-value="app.toggleDark()" />
        </div>
        <div class="row">
          <span class="label">主题色</span>
          <div class="colors">
            <button
              v-for="color in THEME_PRESET_COLORS"
              :key="color.value"
              type="button"
              class="swatch"
              :class="{ active: app.primary.toLowerCase() === color.value.toLowerCase() }"
              :style="{ background: color.value }"
              :title="color.name"
              @click="app.setPrimary(color.value)"
            />
            <el-color-picker :model-value="app.primary" size="small" @change="handlePrimaryChange" />
          </div>
        </div>
      </section>

      <section class="panel block">
        <header class="block-head">
          <span class="block-icon"><i class="iconfont icon-lianjiehebing" /></span>
          <div class="block-titles">
            <h3>网络</h3>
            <p class="block-desc">Core 接口地址，打包版本请求的实际来源</p>
          </div>
        </header>
        <div class="row column">
          <span class="label">Core 接口地址</span>
          <div class="field">
            <el-input v-model="apiOriginInput" placeholder="http://localhost:5000" />
            <el-button type="primary" :loading="savingApiOrigin" @click="saveApiOrigin">保存</el-button>
          </div>
          <p class="tip">
            开发态由本地 Vite 代理转发，这里的地址只在打包版本生效。填写 Core Host 源地址，不需要带 /api。
          </p>
        </div>
      </section>

      <section class="panel block">
        <header class="block-head">
          <span class="block-icon"><i class="iconfont icon-renwu" /></span>
          <div class="block-titles">
            <h3>桌面行为</h3>
            <p class="block-desc">托盘、开机自启与桌面通知</p>
          </div>
        </header>
        <div class="row">
          <span class="label">关闭窗口时最小化到托盘</span>
          <el-switch
            :model-value="app.closeToTray"
            :disabled="!isDesktop"
            @update:model-value="app.setCloseToTray(!!$event)"
          />
        </div>
        <div class="row">
          <span class="label">开机自动启动</span>
          <el-switch
            :model-value="app.startAtLogin"
            :disabled="!isDesktop"
            @update:model-value="app.setAutoStart(!!$event)"
          />
        </div>
        <div class="row">
          <span class="label">桌面通知</span>
          <div class="field">
            <el-switch
              :model-value="app.notifications"
              @update:model-value="app.setNotifications(!!$event)"
            />
            <el-button size="small" @click="testNotification">发送测试通知</el-button>
          </div>
        </div>
        <div class="row">
          <span class="label">默认下载目录</span>
          <div class="field">
            <span class="value ellipsis-1">{{ app.downloadDir || '未设置（每次询问）' }}</span>
            <el-button size="small" :disabled="!isDesktop" @click="chooseDownloadDir">选择</el-button>
            <el-button size="small" :disabled="!app.downloadDir" @click="clearDownloadDir">
              清除
            </el-button>
          </div>
        </div>
        <p class="tip">
          {{ isDesktop ? '上述能力通过 IPC 白名单通道调用主进程。' : '浏览器调试模式下桌面能力不可用。' }}
        </p>
      </section>

      <section class="panel block">
        <header class="block-head">
          <span class="block-icon"><i class="iconfont icon-yonghu" /></span>
          <div class="block-titles">
            <h3>账号</h3>
            <p class="block-desc">当前登录身份与个人资料</p>
          </div>
        </header>
        <div class="row">
          <span class="label">昵称</span>
          <span class="value">{{ auth.displayName }}</span>
        </div>
        <div class="row">
          <span class="label">账号</span>
          <span class="value">{{ auth.account || '—' }}</span>
        </div>
        <div class="row">
          <span class="label">用户 Id</span>
          <span class="value mono">{{ auth.userId || '—' }}</span>
        </div>
        <div class="row">
          <span class="label">个人签名</span>
          <span class="value">{{ auth.profile?.bio || '未设置' }}</span>
        </div>

        <div class="row">
          <span class="label">登录密码</span>
          <el-button size="small" @click="showPasswordForm = !showPasswordForm">
            {{ showPasswordForm ? '收起' : '修改密码' }}
          </el-button>
        </div>
        <div v-if="showPasswordForm" class="password-form">
          <el-input
            v-model="passwordForm.current"
            type="password"
            show-password
            placeholder="当前密码"
          />
          <el-input
            v-model="passwordForm.next"
            type="password"
            show-password
            maxlength="128"
            placeholder="新密码（至少 6 位）"
          />
          <el-input
            v-model="passwordForm.confirm"
            type="password"
            show-password
            maxlength="128"
            placeholder="确认新密码"
            @keyup.enter="submitChangePassword"
          />
          <el-button
            type="primary"
            :loading="changingPassword"
            @click="submitChangePassword"
          >
            确认修改
          </el-button>
        </div>

        <div class="row actions">
          <el-button size="small" @click="refreshProfile">刷新资料</el-button>
          <el-button size="small" type="warning" plain @click="handleLogoutAllDevices">
            退出所有设备
          </el-button>
          <el-button size="small" type="danger" plain @click="handleLogout">退出登录</el-button>
        </div>
        <p class="tip">修改密码或退出所有设备后，所有登录状态会被吊销，需要重新登录。</p>
      </section>

      <section class="panel block">
        <header class="block-head">
          <span class="block-icon"><i class="iconfont icon-chakan" /></span>
          <div class="block-titles">
            <h3>关于</h3>
            <p class="block-desc">版本号与运行环境信息</p>
          </div>
        </header>
        <div class="row">
          <span class="label">应用</span>
          <span class="value">{{ app.info?.name ?? 'PEMS' }} {{ app.info?.version ?? '' }}</span>
        </div>
        <div class="row">
          <span class="label">运行环境</span>
          <span class="value">
            {{ app.info ? `Electron ${app.info.electron} · Chromium ${app.info.chrome} · Node ${app.info.node}` : '浏览器调试模式' }}
          </span>
        </div>
        <div class="row">
          <span class="label">平台</span>
          <span class="value">
            {{ desktopPlatform }} / {{ app.info?.arch ?? '—' }}
            {{ app.info ? (app.info.packaged ? ' · 打包版本' : ' · 开发版本') : '' }}
          </span>
        </div>
        <div v-if="app.info" class="row">
          <span class="label">凭据保护</span>
          <span class="value">
            {{ app.info.secretStorageAvailable ? '系统密钥加密存储' : '系统加密不可用，登录凭据仅本次会话内存保存，重启后需重新登录' }}
          </span>
        </div>
        <div class="row">
          <span class="label">检查更新</span>
          <div class="field">
            <span class="value">{{ updateText }}</span>
            <el-button size="small" :disabled="!isDesktop" @click="runUpdateCheck">检查</el-button>
            <el-button
              v-if="updateState.status === 'available' || updateState.status === 'downloaded'"
              size="small"
              type="primary"
              @click="runInstall"
            >
              {{ updateState.status === 'downloaded' ? '重启安装' : '下载更新' }}
            </el-button>
          </div>
        </div>
        <p class="tip">
          更新走 electron-updater，仅打包版本生效。交互与接口约定见 docs/开发路线-Electron.md 与 docs/UI设计规范.md。
        </p>
      </section>
    </div>
  </div>
</template>

<style scoped>
.settings {
  height: 100%;
  overflow: auto;
  background: var(--bg-app);
}

.inner {
  display: flex;
  flex-direction: column;
  gap: 16px;
  max-width: 720px;
  margin: 0 auto;
  padding: 20px 24px 32px;
}

.head h2 {
  margin: 0;
}

.block {
  display: flex;
  flex-direction: column;
  gap: 12px;
  padding: 16px 18px;
}

.block-head {
  display: flex;
  align-items: center;
  gap: 12px;
  padding-bottom: 10px;
  border-bottom: 1px solid var(--border-subtle);
}

.block-icon {
  display: flex;
  align-items: center;
  justify-content: center;
  flex: none;
  width: 34px;
  height: 34px;
  border-radius: 10px;
  background: var(--bg-active);
  color: var(--el-color-primary);
}

.block-icon .iconfont {
  font-size: 17px;
}

.block-titles h3 {
  margin: 0;
  font-size: 14px;
  font-weight: 600;
}

.block-desc {
  margin: 2px 0 0;
  font-size: 11px;
  color: var(--text-secondary);
}

.row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 16px;
  padding: 4px 2px;
  border-radius: 8px;
  transition: background 0.15s;
}

.row:hover {
  background: var(--bg-hover);
}

.row.column {
  flex-direction: column;
  align-items: stretch;
  gap: 8px;
}

.row.actions {
  justify-content: flex-start;
}

.password-form {
  display: flex;
  flex-direction: column;
  gap: 10px;
  padding: 12px;
  border: 1px solid var(--border-subtle);
  border-radius: 10px;
  background: var(--bg-panel-subtle);
}

.password-form .el-button {
  align-self: flex-start;
}

.label {
  font-size: 13px;
  color: var(--text-regular);
}

.value {
  font-size: 13px;
  color: var(--text-primary);
  text-align: right;
  word-break: break-all;
}

.value.mono {
  font-family: ui-monospace, SFMono-Regular, Menlo, Consolas, monospace;
  font-size: 12px;
}

.field {
  display: flex;
  align-items: center;
  gap: 8px;
}

.field :deep(.el-input) {
  flex: 1;
}

.colors {
  display: flex;
  align-items: center;
  gap: 8px;
}

.swatch {
  width: 20px;
  height: 20px;
  border: 2px solid transparent;
  border-radius: 50%;
  cursor: pointer;
}

.swatch.active {
  border-color: var(--text-primary);
}

.tip {
  margin: 0;
  font-size: 12px;
  line-height: 1.6;
  color: var(--text-secondary);
}
</style>
