<template>
  <div class="dashboard-page">
    <header class="page-heading">
      <div>
        <p class="eyebrow">工作台 · {{ workspaceStore.current?.name || '管理平台' }}</p>
        <h1>{{ greeting }}，{{ userStore.displayName || '管理员' }}</h1>
        <p class="subtitle">从当前平台的授权菜单进入工作页面。</p>
      </div>
      <time class="date-label">{{ currentDate }}</time>
    </header>

    <section class="workspace-panel">
      <div class="panel-heading">
        <div>
          <h2>常用入口</h2>
          <p>当前平台可访问的页面</p>
        </div>
        <span class="page-count">{{ availablePages.length }} 个页面</span>
      </div>
      <div v-if="availablePages.length" class="entry-grid">
        <button v-for="page in visiblePages" :key="page.path" type="button" class="entry-item" @click="router.push(page.path)">
          <span class="entry-mark">{{ page.name.slice(0, 1) }}</span>
          <span class="entry-copy"><strong>{{ page.name }}</strong><small>{{ page.section }}</small></span>
          <el-icon><ArrowRight /></el-icon>
        </button>
      </div>
      <el-empty v-else description="当前平台暂无可访问页面" :image-size="96" />
    </section>
  </div>
</template>

<script setup lang="ts">
import { computed } from 'vue'
import { useRouter } from 'vue-router'
import { ArrowRight } from '@element-plus/icons-vue'
import { usePermissionStore } from '@/stores/permission'
import { useUserStore } from '@/stores/user'
import { useWorkspaceStore } from '@/stores/workspace'
import type { MenuItem } from '@/types/api'

const router = useRouter()
const permissionStore = usePermissionStore()
const userStore = useUserStore()
const workspaceStore = useWorkspaceStore()

const availablePages = computed(() => {
  const pages: { name: string; section: string; path: string }[] = []
  function visit(items: MenuItem[], section = '') {
    for (const item of items) {
      if (!item.enabled || !item.visible) continue
      if (item.component && item.route) {
        pages.push({ name: item.name, section: section || workspaceStore.current?.name || '页面', path: `/${item.route.replace(/^\/+/, '')}` })
      }
      if (item.children?.length) visit(item.children, section || item.name)
    }
  }
  visit(permissionStore.menus)
  return pages
})
const visiblePages = computed(() => availablePages.value.slice(0, 12))
const currentDate = new Intl.DateTimeFormat('zh-CN', { year: 'numeric', month: 'long', day: 'numeric', weekday: 'long' }).format(new Date())
const greeting = computed(() => {
  const hour = new Date().getHours()
  if (hour < 11) return '早上好'
  if (hour < 14) return '中午好'
  if (hour < 18) return '下午好'
  return '晚上好'
})
</script>

<style scoped lang="scss">
.dashboard-page { height: 100%; min-height: 0; display: flex; flex-direction: column; gap: 20px; }
.page-heading { display: flex; justify-content: space-between; align-items: flex-end; gap: 20px; padding: 6px 0 2px; }
.eyebrow { margin: 0 0 8px; color: var(--el-color-primary); font-size: 12px; font-weight: 600; }
h1 { margin: 0; color: var(--el-text-color-primary); font-size: 24px; font-weight: 650; }
.subtitle { margin: 8px 0 0; color: var(--el-text-color-secondary); font-size: 13px; }
.date-label { color: var(--el-text-color-secondary); font-size: 12px; white-space: nowrap; }
.workspace-panel { flex: 1; min-height: 0; display: flex; flex-direction: column; overflow: hidden; background: var(--el-bg-color); border: 1px solid var(--el-border-color-light); border-radius: var(--pems-radius-lg); }
.panel-heading { display: flex; justify-content: space-between; align-items: center; padding: 18px 20px; border-bottom: 1px solid var(--el-border-color-lighter); }
h2 { margin: 0; font-size: 15px; font-weight: 600; color: var(--el-text-color-primary); }
.panel-heading p { margin: 5px 0 0; color: var(--el-text-color-secondary); font-size: 12px; }
.page-count { color: var(--el-text-color-secondary); font-size: 12px; }
.entry-grid { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); align-content: start; gap: 10px; padding: 18px 20px; overflow: auto; }
.entry-item { min-width: 0; display: flex; align-items: center; gap: 12px; padding: 12px; text-align: left; background: var(--el-fill-color-blank); border: 1px solid var(--el-border-color-lighter); border-radius: var(--pems-radius); color: var(--el-text-color-regular); cursor: pointer; transition: border-color .15s, background-color .15s; }
.entry-item:hover { border-color: var(--el-color-primary-light-5); background: var(--el-color-primary-light-9); }
.entry-mark { flex: 0 0 34px; height: 34px; display: grid; place-items: center; border-radius: var(--pems-radius); background: var(--el-color-primary-light-9); color: var(--el-color-primary); font-size: 14px; font-weight: 600; }
.entry-copy { min-width: 0; flex: 1; display: flex; flex-direction: column; gap: 4px; }
.entry-copy strong, .entry-copy small { overflow: hidden; white-space: nowrap; text-overflow: ellipsis; }
.entry-copy strong { font-size: 13px; font-weight: 600; }
.entry-copy small { font-size: 11px; color: var(--el-text-color-secondary); }
@media (max-width: 1100px) { .entry-grid { grid-template-columns: repeat(2, minmax(0, 1fr)); } }
</style>
