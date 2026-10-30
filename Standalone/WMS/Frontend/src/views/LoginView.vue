<script setup lang="ts">
import { ref } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { errorMessage } from '../api/client'
import { internalLoginApi, prepareInternalAuthApi, type WmsLoginOrg } from '../api/wms'
import { setTokens } from '../auth'

const route = useRoute()
const router = useRouter()
const account = ref('')
const password = ref('')
const loading = ref(false)
const errorText = ref('')
const step = ref<'credentials' | 'org'>('credentials')
const loginTicket = ref('')
const organizations = ref<WmsLoginOrg[]>([])
const selectedOrgId = ref('')

async function submitCredentials(): Promise<void> {
  errorText.value = ''
  if (!account.value.trim()) {
    errorText.value = '请填写账号。'
    return
  }
  if (!password.value) {
    errorText.value = '请填写密码。'
    return
  }
  loading.value = true
  try {
    const prepared = await prepareInternalAuthApi(account.value.trim(), password.value)
    loginTicket.value = prepared.loginTicket
    organizations.value = prepared.organizations
    if (prepared.organizations.length === 0) {
      errorText.value = '当前账号没有可用的组织身份，请联系管理员。'
      return
    }
    selectedOrgId.value = prepared.organizations[0].orgId
    if (prepared.organizations.length === 1) {
      await finishLogin()
      return
    }
    step.value = 'org'
  } catch (error) {
    errorText.value = errorMessage(error)
  } finally {
    loading.value = false
  }
}

async function submitOrg(): Promise<void> {
  errorText.value = ''
  if (!selectedOrgId.value) {
    errorText.value = '请选择组织。'
    return
  }
  loading.value = true
  try {
    await finishLogin()
  } catch (error) {
    errorText.value = errorMessage(error)
  } finally {
    loading.value = false
  }
}

async function finishLogin(): Promise<void> {
  const token = await internalLoginApi(loginTicket.value, selectedOrgId.value)
  setTokens(token)
  const redirect = typeof route.query.redirect === 'string' ? route.query.redirect : '/locations'
  await router.replace(redirect)
}

function backToCredentials(): void {
  loginTicket.value = ''
  organizations.value = []
  selectedOrgId.value = ''
  errorText.value = ''
  step.value = 'credentials'
}
</script>

<template>
  <div class="login-page">
    <div class="login-card">
      <div class="login-head">
        <span class="mark">WMS</span>
        <h1>仓储作业</h1>
        <p>库位维护与待上架事实查询</p>
      </div>
      <el-alert v-if="errorText" :title="errorText" type="error" :closable="false" show-icon class="login-error" />

      <el-form v-if="step === 'credentials'" label-position="top" @submit.prevent="submitCredentials">
        <el-form-item label="账号">
          <el-input v-model="account" placeholder="请输入企业账号" autocomplete="username" @keyup.enter="submitCredentials" />
        </el-form-item>
        <el-form-item label="密码">
          <el-input v-model="password" type="password" placeholder="请输入密码" autocomplete="current-password" show-password @keyup.enter="submitCredentials" />
        </el-form-item>
        <el-button type="primary" class="login-button" :loading="loading" @click="submitCredentials">下一步</el-button>
      </el-form>

      <el-form v-else label-position="top" @submit.prevent="submitOrg">
        <el-form-item label="登录组织">
          <el-radio-group v-model="selectedOrgId" class="org-list">
            <el-radio v-for="org in organizations" :key="org.orgId" :value="org.orgId" class="org-item">
              <span class="org-name">{{ org.orgName }}</span>
              <span class="org-dept">{{ org.topDeptName }} / {{ org.deptName }}</span>
            </el-radio>
          </el-radio-group>
        </el-form-item>
        <el-button type="primary" class="login-button" :loading="loading" @click="submitOrg">进入仓储作业</el-button>
        <el-button text class="login-back" :disabled="loading" @click="backToCredentials">重新输入账号密码</el-button>
      </el-form>

      <p class="login-note">使用企业账号登录。没有仓储权限时请联系管理员分配。</p>
    </div>
  </div>
</template>

<style scoped>
.login-page {
  min-height: 100vh;
  display: flex;
  align-items: center;
  justify-content: center;
  padding: 24px;
}
.login-card {
  width: 380px;
  background: var(--wms-panel);
  border: 1px solid var(--wms-line);
  border-radius: var(--wms-radius-lg);
  padding: 32px;
}
.login-head { margin-bottom: 24px; }
.mark {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 40px;
  height: 40px;
  border-radius: 10px;
  background: var(--wms-primary-soft);
  color: var(--wms-primary);
  font-size: 13px;
  font-weight: 700;
}
.login-head h1 { margin: 14px 0 4px; font-size: 22px; font-weight: 600; }
.login-head p { margin: 0; color: var(--wms-muted); font-size: 13px; }
.login-error { margin-bottom: 16px; }
.login-button { width: 100%; height: 36px; }
.login-back { width: 100%; margin: 8px 0 0; }
.org-list { display: flex; flex-direction: column; gap: 8px; width: 100%; }
.org-item {
  width: 100%;
  height: auto;
  margin: 0;
  padding: 10px 12px;
  border: 1px solid var(--wms-line);
  border-radius: var(--wms-radius);
  align-items: flex-start;
}
.org-name { display: block; font-size: 13px; color: var(--wms-text); }
.org-dept { display: block; font-size: 12px; color: var(--wms-muted); }
.login-note { margin: 20px 0 0; color: var(--wms-muted); font-size: 12px; line-height: 1.6; }
</style>
