<script setup lang="ts">
import { computed } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { clearTokens } from '../auth'

const route = useRoute()
const router = useRouter()
const activePath = computed(() => route.path)

function logout(): void {
  clearTokens()
  router.push('/login')
}
</script>

<template>
  <div class="shell">
    <header class="topbar">
      <div class="brand">
        <span class="mark">WMS</span>
        <div>
          <div class="brand-title">仓储作业</div>
          <div class="brand-sub">库位与上架事实</div>
        </div>
      </div>
      <nav class="nav">
        <RouterLink class="nav-link" :class="{ active: activePath === '/locations' }" to="/locations">库位管理</RouterLink>
        <RouterLink class="nav-link" :class="{ active: activePath === '/putaway-tasks' }" to="/putaway-tasks">待上架任务</RouterLink>
      </nav>
      <el-button text @click="logout">退出登录</el-button>
    </header>
    <main class="content">
      <RouterView />
    </main>
  </div>
</template>

<style scoped>
.shell { min-height: 100vh; }
.topbar {
  display: flex;
  align-items: center;
  gap: 32px;
  height: 60px;
  padding: 0 24px;
  background: var(--wms-panel);
  border-bottom: 1px solid var(--wms-line);
  position: sticky;
  top: 0;
  z-index: 10;
}
.brand { display: flex; align-items: center; gap: 10px; }
.mark {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 34px;
  height: 34px;
  border-radius: 8px;
  background: var(--wms-primary-soft);
  color: var(--wms-primary);
  font-size: 12px;
  font-weight: 700;
  letter-spacing: 0.4px;
}
.brand-title { font-size: 15px; font-weight: 600; line-height: 1.3; }
.brand-sub { font-size: 12px; color: var(--wms-muted); line-height: 1.3; }
.nav { display: flex; gap: 4px; flex: 1; }
.nav-link {
  padding: 6px 12px;
  border-radius: 6px;
  color: var(--wms-muted);
  text-decoration: none;
  font-size: 14px;
}
.nav-link:hover { color: var(--wms-text); background: #f2f5f9; }
.nav-link.active { color: var(--wms-primary); background: var(--wms-primary-soft); font-weight: 600; }
.content { max-width: 1280px; margin: 0 auto; padding: 24px; }
</style>
