<template>
  <div class="srm-app">
    <header v-if="showHeader" class="srm-header">
      <div class="srm-header-title">
        <span class="srm-header-name">SRM 供应商协作</span>
        <span class="srm-header-sub">资质与准入</span>
      </div>
      <nav class="srm-header-nav">
        <RouterLink to="/qualifications" :class="{ active: isActive('/qualifications') }">供应商资质</RouterLink>
        <RouterLink to="/review-drafts" :class="{ active: isActive('/review-drafts') }">评审草稿</RouterLink>
      </nav>
      <div class="srm-header-actions">
        <span class="srm-header-user">{{ orgName }}</span>
        <el-button text size="small" @click="handleLogout">退出</el-button>
      </div>
    </header>
    <main class="srm-main">
      <RouterView />
    </main>
  </div>
</template>

<script setup lang="ts">
import { computed, ref } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { isLoggedIn } from './auth/token'
import { logoutApi } from './api/auth'
import { clearToken } from './auth/token'

const route = useRoute()
const router = useRouter()

const showHeader = computed(() => route.name !== 'login' && isLoggedIn())
const orgName = ref(localStorage.getItem('aster_srm_org_name') || '')

function isActive(path: string): boolean {
  return route.path.startsWith(path)
}

async function handleLogout(): Promise<void> {
  try {
    const refreshToken = localStorage.getItem('aster_srm_refresh_token')
    if (refreshToken) await logoutApi(refreshToken)
  } catch {
    // 服务端登出失败不阻断本地退出
  }
  clearToken()
  localStorage.removeItem('aster_srm_org_name')
  await router.replace({ name: 'login' })
}
</script>

<style scoped>
.srm-app { min-height: 100vh; display: flex; flex-direction: column; }
.srm-header {
  display: flex; align-items: center; gap: 24px;
  height: 52px; padding: 0 24px;
  background: #fff; border-bottom: 1px solid #e4e9f0;
}
.srm-header-title { display: flex; align-items: baseline; gap: 8px; }
.srm-header-name { font-size: 16px; font-weight: 600; color: #263446; }
.srm-header-sub { font-size: 12px; color: #7b8a9c; }
.srm-header-nav { display: flex; gap: 4px; flex: 1; }
.srm-header-nav a {
  padding: 6px 12px; border-radius: 6px;
  font-size: 14px; color: #4a5a6c; text-decoration: none;
}
.srm-header-nav a.active { color: #1f5eff; background: #eef3ff; font-weight: 500; }
.srm-header-actions { display: flex; align-items: center; gap: 8px; }
.srm-header-user { font-size: 13px; color: #7b8a9c; }
.srm-main { flex: 1; padding: 20px 24px; max-width: 1200px; width: 100%; margin: 0 auto; box-sizing: border-box; }
</style>
