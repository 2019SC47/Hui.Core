<script setup lang="ts">
import { ref } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { loginWithOrg, prepareLogin, type LoginOrg } from '@/api/auth'
import { setTokens } from '@/api/http'
import { useSessionStore } from '@/stores/session'

const account = ref('')
const password = ref('')
const ticket = ref('')
const organizations = ref<LoginOrg[]>([])
const loading = ref(false)
const route = useRoute()
const router = useRouter()
const session = useSessionStore()
const error = ref(route.query.reason === 'expired' ? '登录已过期，请重新登录' : '')

async function prepare() {
  loading.value = true
  error.value = ''
  try {
    const result = await prepareLogin(account.value, password.value)
    ticket.value = result.loginTicket
    organizations.value = result.organizations
    if (result.organizations.length === 1) await login(result.organizations[0].orgId)
  } catch (cause) {
    error.value = cause instanceof Error ? cause.message : '登录失败'
  } finally {
    loading.value = false
  }
}

async function login(orgId: string) {
  loading.value = true
  error.value = ''
  try {
    const token = await loginWithOrg(ticket.value, orgId)
    setTokens(token.accessToken, token.refreshToken)
    await session.initialize()
    const redirect = typeof route.query.redirect === 'string' ? route.query.redirect : session.availableScreens[0]?.path || '/executive'
    await router.replace(redirect)
  } catch (cause) {
    error.value = cause instanceof Error ? cause.message : '登录失败'
  } finally {
    loading.value = false
  }
}
</script>

<template>
  <main class="login-page">
    <section class="login-intro">
      <div class="login-mark">A</div>
      <p class="eyebrow">ASTER · OPERATIONS VISUAL CENTER</p>
      <h1>把复杂运营状态，<br>压缩成一眼能读懂的画面。</h1>
      <p>经营、供应链与制造现场统一展示。大屏只读取真实业务 Snapshot，不复制业务事实。</p>
      <div class="login-feature-row">
        <span>1920×1080 基准画布</span><span>权限裁剪</span><span>UTC 时间口径</span>
      </div>
    </section>

    <section class="login-panel">
      <div class="login-panel__top"><span>内部访问</span><strong>Aster BigScreen</strong></div>
      <form v-if="organizations.length === 0" @submit.prevent="prepare">
        <label>账号<input v-model="account" autocomplete="username" placeholder="请输入内部账号" /></label>
        <label>密码<input v-model="password" type="password" autocomplete="current-password" placeholder="请输入密码" /></label>
        <button class="primary-button" :disabled="loading || !account || !password">{{ loading ? '正在验证…' : '继续' }}</button>
      </form>
      <div v-else class="org-select-list">
        <p>选择本次展示所使用的组织上下文</p>
        <button v-for="org in organizations" :key="org.orgId" :disabled="loading" @click="login(org.orgId)">
          <span><strong>{{ org.orgName }}</strong><small>{{ org.deptName || org.jobTitle || '内部员工' }}</small></span>
          <i>进入</i>
        </button>
        <button class="text-button" @click="organizations = []; ticket = ''">返回账号验证</button>
      </div>
      <p v-if="error" class="form-error">{{ error }}</p>
      <footer>只读可视化客户端 · 不提供业务写操作</footer>
    </section>
  </main>
</template>
