<script setup lang="ts">
import { computed, reactive, ref } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import { ElMessage } from 'element-plus';
import type { FormInstance, FormRules } from 'element-plus';

import { desktopPlatform, isDesktop } from '@/platform/desktop';
import { normalizeApiOrigin } from '@/config/runtime';
import { useAppStore } from '@/stores/app';
import { useAuthStore } from '@/stores/auth';

const route = useRoute();
const router = useRouter();
const app = useAppStore();
const auth = useAuthStore();

const isMac = desktopPlatform === 'darwin';
const mode = ref<'login' | 'register'>('login');
const submitting = ref(false);
const formRef = ref<FormInstance>();
const apiDialogVisible = ref(false);
const apiOriginInput = ref(app.apiOrigin);

const form = reactive({
  account: app.lastAccount,
  password: '',
  nickname: '',
});

const rules = computed<FormRules>(() => ({
  account: [{ required: true, message: '请输入账号', trigger: 'blur' }],
  password: [
    { required: true, message: '请输入密码', trigger: 'blur' },
    ...(mode.value === 'register'
      ? [{ min: 6, max: 128, message: '密码长度 6-128 位', trigger: 'blur' }]
      : []),
  ],
  nickname:
    mode.value === 'register'
      ? [{ required: true, message: '请输入昵称', trigger: 'blur' }, { max: 64, message: '昵称不超过 64 字', trigger: 'blur' }]
      : [],
}));

function switchMode(value: 'login' | 'register') {
  mode.value = value;
  formRef.value?.clearValidate();
}

async function handleSubmit() {
  const valid = await formRef.value?.validate().catch(() => false);
  if (!valid) {
    return;
  }
  submitting.value = true;
  try {
    if (mode.value === 'login') {
      await auth.login(form.account.trim(), form.password);
      ElMessage.success('欢迎回来');
    } else {
      // 注册成功直接返回 TokenDto，不再二次登录
      await auth.register(form.account.trim(), form.password, form.nickname.trim());
      ElMessage.success('注册成功，已自动登录');
    }
    const redirect = typeof route.query.redirect === 'string' ? route.query.redirect : '';
    await router.replace(redirect || { name: 'messages' });
  } catch (error) {
    const status = (error as { response?: { status?: number } })?.response?.status;
    if (status === 401) {
      ElMessage.error('账号或密码错误');
    } else if (status === 409 || status === 400) {
      // 具体业务消息由请求层展示
    }
  } finally {
    submitting.value = false;
  }
}

async function saveApiOrigin() {
  const normalized = normalizeApiOrigin(apiOriginInput.value);
  if (!normalized) {
    ElMessage.error('请输入有效的接口地址，例如 http://localhost:5000');
    return;
  }
  await app.setApiOrigin(normalized);
  apiOriginInput.value = normalized;
  apiDialogVisible.value = false;
  ElMessage.success('接口地址已保存');
}
</script>

<template>
  <div class="login-page">
    <div class="drag-strip drag-region" />

    <div class="card">
      <div class="brand">
        <span class="brand-mark">H</span>
        <div class="brand-text">
          <h1>Hui 桌面端</h1>
          <p>登录后同步消息、联系人与动态</p>
        </div>
      </div>

      <el-radio-group v-model="mode" class="mode-switch" @change="formRef?.clearValidate()">
        <el-radio-button value="login">登录</el-radio-button>
        <el-radio-button value="register">注册</el-radio-button>
      </el-radio-group>

      <el-form ref="formRef" :model="form" :rules="rules" label-position="top" @keyup.enter="handleSubmit">
        <el-form-item :label="mode === 'login' ? '账号' : '登录名'" prop="account">
          <el-input v-model="form.account" :placeholder="mode === 'login' ? '账号 / 登录名' : '3-64 位登录名'" clearable />
        </el-form-item>
        <el-form-item v-if="mode === 'register'" label="昵称" prop="nickname">
          <el-input v-model="form.nickname" placeholder="对外显示的昵称" clearable />
        </el-form-item>
        <el-form-item label="密码" prop="password">
          <el-input v-model="form.password" type="password" show-password placeholder="请输入密码" />
        </el-form-item>
        <el-button type="primary" class="submit" :loading="submitting" @click="handleSubmit">
          {{ mode === 'login' ? '登录' : '注册并登录' }}
        </el-button>
      </el-form>

      <div class="footer">
        <el-tooltip content="Core Host 地址，仅打包版本使用；开发态走本地代理" placement="top">
          <button type="button" class="api-link" @click="apiDialogVisible = true">
            接口地址：{{ app.apiOrigin || '未设置' }}
          </button>
        </el-tooltip>
        <span v-if="!isDesktop" class="web-hint">浏览器调试模式</span>
      </div>
    </div>

    <el-dialog v-model="apiDialogVisible" title="设置 Core 接口地址" width="420px">
      <el-input v-model="apiOriginInput" placeholder="http://localhost:5000" />
      <p class="dialog-tip">填写 Core Host 的源地址，不需要带 /api 前缀。</p>
      <template #footer>
        <el-button @click="apiDialogVisible = false">取消</el-button>
        <el-button type="primary" @click="saveApiOrigin">保存</el-button>
      </template>
    </el-dialog>
  </div>
</template>

<style scoped>
.login-page {
  position: relative;
  display: flex;
  align-items: center;
  justify-content: center;
  height: 100vh;
  background: var(--bg-app);
}

.drag-strip {
  position: absolute;
  top: 0;
  left: 0;
  right: 0;
  height: var(--titlebar-height);
}

.card {
  width: 400px;
  padding: 32px 34px 22px;
  background: var(--bg-panel);
  border: 1px solid var(--border-line);
  border-radius: 10px;
  box-shadow: var(--shadow-panel);
}

.brand {
  display: flex;
  align-items: center;
  gap: 12px;
  margin-bottom: 24px;
}

.brand-mark {
  display: flex;
  align-items: center;
  justify-content: center;
  width: 42px;
  height: 42px;
  border-radius: 11px;
  background: var(--el-color-primary);
  color: #fff;
  font-size: 19px;
  font-weight: 700;
}

.brand-text h1 {
  margin: 0;
  font-size: 19px;
  font-weight: 600;
  letter-spacing: -0.2px;
}

.brand-text p {
  margin: 3px 0 0;
  font-size: 12px;
  color: var(--text-secondary);
}

.mode-switch {
  margin-bottom: 18px;
}

.submit {
  width: 100%;
}

.footer {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  margin-top: 16px;
  font-size: 12px;
  color: var(--text-secondary);
}

.api-link {
  max-width: 240px;
  padding: 0;
  border: 0;
  background: transparent;
  color: var(--text-secondary);
  font-size: 12px;
  overflow: hidden;
  white-space: nowrap;
  text-overflow: ellipsis;
  cursor: pointer;
}

.api-link:hover {
  color: var(--el-color-primary);
}

.web-hint {
  flex: none;
  color: var(--text-placeholder);
}

.dialog-tip {
  margin: 8px 0 0;
  font-size: 12px;
  color: var(--text-secondary);
}
</style>
