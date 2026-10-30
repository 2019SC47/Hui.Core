<template>
  <div class="login-wrap">
    <div class="login-card">
      <h1 class="login-title">SRM 供应商协作</h1>
      <p class="login-sub">内部平台账号登录，资质与准入管理</p>

      <template v-if="!prepared">
        <el-form label-position="top" @submit.prevent>
          <el-form-item label="账号">
            <el-input v-model="account" placeholder="内部平台账号" autocomplete="username" :disabled="loading" />
          </el-form-item>
          <el-form-item label="密码">
            <el-input
              v-model="password"
              type="password"
              placeholder="密码"
              autocomplete="current-password"
              show-password
              :disabled="loading"
              @keyup.enter="handlePrepare"
            />
          </el-form-item>
          <el-button type="primary" class="login-submit" :loading="loading" @click="handlePrepare">下一步</el-button>
        </el-form>
      </template>

      <template v-else>
        <el-form label-position="top" @submit.prevent>
          <el-form-item label="选择登录组织">
            <el-select v-model="selectedOrgId" placeholder="选择组织" style="width: 100%" :loading="loading">
              <el-option
                v-for="org in organizations"
                :key="org.orgId"
                :value="org.orgId"
                :label="org.orgName"
              >
                <span>{{ org.orgName }}</span>
                <span v-if="org.deptName" class="login-org-dept">{{ org.deptName }}</span>
              </el-option>
            </el-select>
          </el-form-item>
          <el-button type="primary" class="login-submit" :loading="loading" :disabled="!selectedOrgId" @click="handleLogin">
            登录
          </el-button>
          <el-button text class="login-back" :disabled="loading" @click="resetStep">返回重填账号</el-button>
        </el-form>
      </template>

      <p v-if="errorMessage" class="login-error">{{ errorMessage }}</p>
    </div>
  </div>
</template>

<script setup lang="ts">
import { ref } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { ApiError } from '../api/client'
import { internalLoginApi, prepareInternalAuthApi, type InternalAuthPrepareResult } from '../api/auth'
import { setToken } from '../auth/token'

const route = useRoute()
const router = useRouter()

const account = ref('')
const password = ref('')
const loading = ref(false)
const errorMessage = ref('')
const prepared = ref(false)
const organizations = ref<InternalAuthPrepareResult['organizations']>([])
const selectedOrgId = ref('')
let loginTicket = ''

async function handlePrepare(): Promise<void> {
  if (!account.value.trim() || !password.value) {
    errorMessage.value = '请输入账号和密码。'
    return
  }
  loading.value = true
  errorMessage.value = ''
  try {
    const result = await prepareInternalAuthApi({ account: account.value.trim(), password: password.value })
    organizations.value = result.organizations
    loginTicket = result.loginTicket
    selectedOrgId.value = result.organizations.length === 1 ? result.organizations[0].orgId : ''
    prepared.value = true
  } catch (error) {
    errorMessage.value = error instanceof ApiError ? error.message : '登录服务不可用，请稍后重试。'
  } finally {
    loading.value = false
  }
}

async function handleLogin(): Promise<void> {
  if (!selectedOrgId.value) return
  loading.value = true
  errorMessage.value = ''
  try {
    const token = await internalLoginApi({ loginTicket, orgId: selectedOrgId.value })
    const org = organizations.value.find((item) => item.orgId === selectedOrgId.value)
    setToken(token.accessToken, token.refreshToken, selectedOrgId.value)
    localStorage.setItem('aster_srm_org_name', org?.orgName ?? '')
    const redirect = typeof route.query.redirect === 'string' ? route.query.redirect : '/qualifications'
    await router.replace(redirect)
  } catch (error) {
    errorMessage.value = error instanceof ApiError ? error.message : '登录失败，请稍后重试。'
  } finally {
    loading.value = false
  }
}

function resetStep(): void {
  prepared.value = false
  organizations.value = []
  selectedOrgId.value = ''
  loginTicket = ''
  errorMessage.value = ''
}
</script>

<style scoped>
.login-wrap {
  min-height: 100vh; display: flex; align-items: center; justify-content: center;
  padding: 16px;
}
.login-card {
  width: 380px; padding: 32px;
  background: #fff; border: 1px solid #e4e9f0; border-radius: 10px;
}
.login-title { margin: 0 0 4px; font-size: 20px; font-weight: 600; color: #263446; }
.login-sub { margin: 0 0 20px; font-size: 13px; color: #7b8a9c; }
.login-submit { width: 100%; margin-top: 4px; }
.login-back { width: 100%; margin: 8px 0 0; }
.login-org-dept { float: right; font-size: 12px; color: #9aa8b8; }
.login-error {
  margin: 14px 0 0; padding: 8px 12px;
  font-size: 13px; color: #c2452d; background: #fdf1ee; border-radius: 6px;
}
</style>
