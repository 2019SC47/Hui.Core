<template>
  <div class="domain-home">
    <header class="home-heading">
      <div>
        <p class="eyebrow">{{ title }}</p>
        <h1>{{ description }}</h1>
      </div>
      <div class="heading-side">
        <time class="date-label">{{ currentDate }}</time>
        <el-button :icon="Refresh" :loading="loading" @click="refreshAll">刷新</el-button>
      </div>
    </header>

    <el-alert
      v-if="error"
      title="部分统计加载失败，数值可能显示为 0 或「无查看权限」，请点击右上角刷新重试。"
      type="warning"
      :closable="false"
      show-icon
    />

    <el-row :gutter="16" class="home-row">
      <el-col :xs="24" :md="16">
        <section class="home-panel">
          <header class="panel-head">
            <h2>系统公告</h2>
            <span class="panel-badge">{{ notices.length }} 条</span>
          </header>
          <div v-if="notices.length" class="announce-body">
            <div class="announce-card" @click="openNotice(notices[announceIndex])">
              <span class="announce-icon">
                <el-icon><BellFilled /></el-icon>
              </span>
              <div class="announce-main">
                <strong class="announce-title">{{ notices[announceIndex].title }}</strong>
                <small class="announce-meta">
                  {{ notices[announceIndex].publishAt ? fmtDateTime(notices[announceIndex].publishAt) : '' }}
                  · 阅读 {{ notices[announceIndex].readCount }}
                </small>
              </div>
              <div class="announce-ops" @click.stop>
                <el-icon class="announce-arrow" @click="stepAnnounce(-1)"><ArrowLeft /></el-icon>
                <span class="announce-dots">
                  <i
                    v-for="(n, i) in notices"
                    :key="n.id"
                    class="announce-dot"
                    :class="{ active: i === announceIndex }"
                    @click="announceIndex = i"
                  />
                </span>
                <el-icon class="announce-arrow" @click="stepAnnounce(1)"><ArrowRight /></el-icon>
              </div>
            </div>
          </div>
          <div v-else-if="noticesError" class="announce-body">
            <el-alert title="系统公告加载失败，请稍后重试。" type="error" :closable="false" show-icon />
            <el-button size="small" class="announce-retry" @click="loadNotices">重新加载</el-button>
          </div>
          <el-empty v-else :description="loading ? '公告加载中' : '暂无系统公告'" :image-size="72" />
        </section>
      </el-col>

      <el-col :xs="24" :md="8">
        <section class="home-panel recent-panel">
          <header class="panel-head">
            <h2>最近打开</h2>
          </header>
          <div v-if="recentVisits.length" class="recent-body">
            <button v-for="(item, i) in recentVisits" :key="item.path" type="button" class="recent-item" @click="router.push(item.path)">
              <span class="recent-dot" :style="{ background: dotColor(i) }" />
              <span class="recent-name">{{ item.name }}</span>
              <small class="recent-time">{{ fmtTime(item.visitedAt) }}</small>
            </button>
          </div>
          <el-empty v-else description="暂无最近打开，从菜单进入页面后自动记录" :image-size="72" />
        </section>
      </el-col>
    </el-row>

    <section class="home-panel">
      <header class="panel-head">
        <h2>常用功能</h2>
        <div class="panel-head-ops">
          <span v-if="!editMode" class="panel-badge">{{ commonEntries.length }} 个</span>
          <el-button link type="primary" @click="editMode = !editMode">
            {{ editMode ? '完成' : '编辑' }}
          </el-button>
        </div>
      </header>
      <div v-if="commonEntries.length" class="common-grid">
        <button v-for="item in commonEntries" :key="item.code" type="button" class="common-card" @click="router.push(item.path)">
          <span class="common-icon" :style="{ background: dotColor(item.code.length), color: '#fff' }">
            {{ item.name.slice(0, 1) }}
          </span>
          <span class="common-name">{{ item.name }}</span>
          <el-icon v-if="editMode" class="common-remove" @click.stop="removeCommon(item)"><Close /></el-icon>
        </button>
      </div>
      <el-empty v-else description="还没有常用功能，点击右上角「编辑」挑选" :image-size="72" />
      <div v-if="editMode && commonEntries.length < maxCommon" class="common-add">
        <el-button :icon="Plus" plain @click="pickerVisible = true">添加功能</el-button>
      </div>
    </section>

    <el-row v-if="$slots.insights || todos.length" :gutter="16" class="home-row">
      <el-col v-if="todos.length" :xs="24" :md="9">
        <section class="home-panel todo-panel">
          <header class="panel-head">
            <h2>待办提醒</h2>
          </header>
          <div class="todo-body">
            <button v-for="item in todos" :key="item.label" type="button" class="todo-item" :disabled="item.denied || !item.to" @click="item.to && router.push(item.to)">
              <span class="todo-label">{{ item.label }}</span>
              <span v-if="item.denied" class="todo-denied">无查看权限</span>
              <el-skeleton v-else-if="item.loading" :rows="1" class="todo-skeleton" />
              <span v-else class="todo-count" :class="{ danger: item.danger, zero: item.value === 0 }">{{ item.value ?? 0 }}</span>
              <el-icon v-if="item.to && !item.denied" class="todo-arrow"><ArrowRight /></el-icon>
            </button>
          </div>
        </section>
      </el-col>
      <el-col v-if="$slots.insights" :xs="24" :md="todos.length ? 15 : 24">
        <section class="home-panel insight-panel">
          <slot name="insights" />
        </section>
      </el-col>
    </el-row>

    <!-- 常用功能挑选 -->
    <el-dialog v-model="pickerVisible" title="添加常用功能" width="560px" destroy-on-close>
      <el-input v-model="pickerKeyword" placeholder="搜索功能名称" clearable class="picker-search" />
      <el-checkbox-group v-model="pickerSelection" class="picker-list">
        <el-checkbox v-for="page in pickerCandidates" :key="page.code" :value="page.code" :label="page.name">
          {{ page.name }}
        </el-checkbox>
      </el-checkbox-group>
      <el-empty v-if="!pickerCandidates.length" description="没有匹配的功能" :image-size="64" />
      <template #footer>
        <el-button @click="pickerVisible = false">取消</el-button>
        <el-button type="primary" :disabled="!pickerSelection.length" @click="confirmPicker">
          添加 {{ pickerSelection.length }} 项
        </el-button>
      </template>
    </el-dialog>

    <!-- 公告详情 -->
    <el-dialog v-model="noticeVisible" :title="noticeDetail?.title || '公告详情'" width="640px" destroy-on-close>
      <div v-if="noticeDetail" class="notice-detail">
        <small class="notice-meta">
          发布时间：{{ noticeDetail.publishAt ? fmtDateTime(noticeDetail.publishAt) : '—' }} · 阅读 {{ noticeDetail.readCount }}
        </small>
        <div class="notice-content">{{ noticeDetail.content || '（无正文）' }}</div>
      </div>
      <div v-else-if="noticeDetailError" class="notice-error">
        <el-alert title="公告详情加载失败，请稍后重试。" type="error" :closable="false" show-icon />
        <el-button size="small" @click="retryNotice">重新加载</el-button>
      </div>
      <el-skeleton v-else :rows="5" />
      <template #footer>
        <el-button @click="noticeVisible = false">关闭</el-button>
      </template>
    </el-dialog>
  </div>
</template>

<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import { useRouter } from 'vue-router'
import { ArrowLeft, ArrowRight, BellFilled, Close, Plus, Refresh } from '@element-plus/icons-vue'
import { usePermissionStore } from '@/stores/permission'
import type { MenuItem } from '@/types/api'
import { fmtDateTime } from '@/views/erp/purchase/shared'
import { getNoticeApi, getNoticesApi, type OaNotice } from '@/api/oa'
import { readCommonMenus, readRecentVisits, saveCommonMenus, type HomeMenuItemRef, type HomeVisitRecord } from '@/composables/homePanels'

export interface HomeTodo {
  label: string
  value?: number
  to?: string
  danger?: boolean
  loading?: boolean
  denied?: boolean
}

const props = withDefaults(
  defineProps<{
    title: string
    description: string
    todos?: HomeTodo[]
    loading?: boolean
    error?: boolean
  }>(),
  {
    todos: () => [],
    loading: false,
    error: false
  }
)

const emit = defineEmits<{ (e: 'refresh'): void }>()

const DOT_COLORS = ['#157fcc', '#e53935', '#ff9800', '#009688', '#3f51b5', '#8e44ad']
const maxCommon = 16

const router = useRouter()
const permissionStore = usePermissionStore()

const currentDate = new Intl.DateTimeFormat('zh-CN', { year: 'numeric', month: 'long', day: 'numeric', weekday: 'long' }).format(new Date())

function dotColor(seed: number): string {
  return DOT_COLORS[Math.abs(seed) % DOT_COLORS.length]
}

function fmtTime(ts: number): string {
  const d = new Date(ts)
  return `${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')} ${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`
}

/** 当前业务系统全部可见页面（供常用功能挑选与最近访问过滤） */
const menuPages = computed<HomeMenuItemRef[]>(() => {
  const pages: HomeMenuItemRef[] = []
  function visit(items: MenuItem[]) {
    for (const item of items) {
      if (!item.enabled || !item.visible) continue
      if (item.component && item.route) {
        pages.push({ code: item.code, name: item.name, path: `/${item.route.replace(/^\/+/, '')}` })
      }
      if (item.children?.length) visit(item.children)
    }
  }
  visit(permissionStore.menus)
  return pages
})

// —— 最近打开 ——
const recentVisits = ref<HomeVisitRecord[]>([])

function reloadRecent() {
  const validPaths = new Set(menuPages.value.map(page => page.path))
  recentVisits.value = readRecentVisits().filter(item => validPaths.has(item.path)).slice(0, 8)
}

// —— 常用功能 ——
const editMode = ref(false)
const pickerVisible = ref(false)
const pickerKeyword = ref('')
const pickerSelection = ref<string[]>([])
const commonMenus = ref<HomeMenuItemRef[]>([])

const commonEntries = computed(() => {
  const byCode = new Map(menuPages.value.map(page => [page.code, page]))
  return commonMenus.value.filter(item => byCode.has(item.code)).map(item => byCode.get(item.code)!)
})

const pickerCandidates = computed(() =>
  menuPages.value.filter(page =>
    !commonEntries.value.some(entry => entry.code === page.code) &&
    (!pickerKeyword.value || page.name.includes(pickerKeyword.value.trim()))
  )
)

function reloadCommon() {
  commonMenus.value = readCommonMenus()
}

function removeCommon(item: HomeMenuItemRef) {
  commonMenus.value = commonMenus.value.filter(entry => entry.code !== item.code)
  saveCommonMenus(commonMenus.value)
}

function confirmPicker() {
  const byCode = new Map(menuPages.value.map(page => [page.code, page]))
  const picked = pickerSelection.value.map(code => byCode.get(code)).filter(page => !!page) as HomeMenuItemRef[]
  commonMenus.value = [...commonMenus.value, ...picked].slice(0, maxCommon)
  saveCommonMenus(commonMenus.value)
  pickerSelection.value = []
  pickerKeyword.value = ''
  pickerVisible.value = false
}

// —— 系统公告（全站公告由 OA 域维护，各首页共用同一数据源） ——
const notices = ref<OaNotice[]>([])
const noticesError = ref(false)
const announceIndex = ref(0)
let announceTimer: ReturnType<typeof setInterval> | null = null
const noticeVisible = ref(false)
const noticeDetail = ref<OaNotice & { content?: string } | null>(null)
const noticeDetailError = ref(false)
const noticeSource = ref<OaNotice | null>(null)

async function loadNotices() {
  noticesError.value = false
  try {
    const result = await getNoticesApi({ pageIndex: 1, pageSize: 5, status: 1 })
    notices.value = result.items
    announceIndex.value = 0
  } catch {
    notices.value = []
    noticesError.value = true
  }
}

function stepAnnounce(step: number) {
  if (!notices.value.length) return
  announceIndex.value = (announceIndex.value + step + notices.value.length) % notices.value.length
}

function startAnnounceTimer() {
  stopAnnounceTimer()
  announceTimer = setInterval(() => stepAnnounce(1), 6000)
}

function stopAnnounceTimer() {
  if (announceTimer) {
    clearInterval(announceTimer)
    announceTimer = null
  }
}

async function openNotice(item: OaNotice) {
  noticeSource.value = item
  noticeVisible.value = true
  noticeDetail.value = null
  noticeDetailError.value = false
  try {
    noticeDetail.value = await getNoticeApi(item.id)
  } catch {
    noticeDetailError.value = true
  }
}

function retryNotice() {
  if (noticeSource.value) openNotice(noticeSource.value)
}

function refreshAll() {
  loadNotices()
  reloadRecent()
  reloadCommon()
  emit('refresh')
}

watch(editMode, editing => {
  if (editing) {
    pickerSelection.value = []
    pickerKeyword.value = ''
  }
})

onMounted(() => {
  loadNotices()
  reloadRecent()
  reloadCommon()
  startAnnounceTimer()
})

onBeforeUnmount(stopAnnounceTimer)
</script>

<style scoped lang="scss">
.domain-home { min-height: 0; display: flex; flex-direction: column; gap: 16px; }
.home-row + .home-row { margin-top: 0; }

.home-heading { display: flex; justify-content: space-between; align-items: flex-end; gap: 20px; padding: 6px 0 2px; }
.eyebrow { margin: 0 0 8px; color: var(--el-color-primary); font-size: 12px; font-weight: 600; }
h1 { margin: 0; color: var(--el-text-color-primary); font-size: 22px; font-weight: 650; }
.heading-side { display: flex; align-items: center; gap: 14px; }
.date-label { color: var(--el-text-color-secondary); font-size: 12px; white-space: nowrap; }

.home-panel {
  height: 100%;
  background: var(--el-bg-color);
  border: 1px solid var(--el-border-color-light);
  border-radius: var(--pems-radius-lg);
  overflow: hidden;
  display: flex;
  flex-direction: column;
}
.panel-head {
  flex: 0 0 auto;
  display: flex; justify-content: space-between; align-items: center;
  padding: 13px 20px;
  border-bottom: 1px solid var(--el-border-color-lighter);
  h2 { margin: 0; font-size: 14px; font-weight: 600; color: var(--el-text-color-primary); }
}
.panel-head-ops { display: flex; align-items: center; gap: 10px; }
.panel-badge { font-size: 12px; color: var(--el-text-color-secondary); }

// 系统公告
.announce-body { padding: 14px 20px 16px; }
.announce-retry { margin-top: 10px; }
.announce-card {
  display: flex; align-items: center; gap: 14px;
  padding: 14px 16px; cursor: pointer;
  background: var(--el-color-primary-light-9);
  border: 1px solid var(--el-color-primary-light-7);
  border-radius: var(--pems-radius);
  transition: border-color .15s;
  &:hover { border-color: var(--el-color-primary-light-5); }
}
.announce-icon {
  flex: 0 0 42px; height: 42px; display: grid; place-items: center;
  border-radius: var(--pems-radius);
  background: var(--el-color-primary); color: #fff; font-size: 20px;
}
.announce-main { min-width: 0; flex: 1; display: flex; flex-direction: column; gap: 4px; }
.announce-title { overflow: hidden; white-space: nowrap; text-overflow: ellipsis; font-size: 14px; color: var(--el-text-color-primary); }
.announce-meta { color: var(--el-text-color-secondary); font-size: 12px; }
.announce-ops { display: flex; align-items: center; gap: 8px; flex: 0 0 auto; }
.announce-arrow { color: var(--el-text-color-secondary); cursor: pointer; &:hover { color: var(--el-color-primary); } }
.announce-dots { display: flex; align-items: center; gap: 5px; }
.announce-dot {
  width: 7px; height: 7px; border-radius: 50%;
  background: var(--el-border-color); cursor: pointer;
  &.active { background: var(--el-color-primary); }
}

// 最近打开
.recent-body { padding: 8px 12px; overflow: auto; }
.recent-item {
  width: 100%; display: flex; align-items: center; gap: 10px;
  padding: 9px 8px; border: 0; background: transparent;
  border-radius: var(--pems-radius); cursor: pointer;
  text-align: left; color: var(--el-text-color-regular);
  &:hover { background: var(--el-color-primary-light-9); }
}
.recent-dot { flex: 0 0 8px; width: 8px; height: 8px; border-radius: 50%; }
.recent-name { min-width: 0; flex: 1; overflow: hidden; white-space: nowrap; text-overflow: ellipsis; font-size: 13px; }
.recent-time { flex: 0 0 auto; color: var(--el-text-color-placeholder); font-size: 11px; }

// 常用功能
.common-grid { display: grid; grid-template-columns: repeat(auto-fill, minmax(150px, 1fr)); gap: 10px; padding: 14px 20px; }
.common-card {
  position: relative; min-width: 0;
  display: flex; flex-direction: column; align-items: center; gap: 8px;
  padding: 14px 8px; border: 1px solid var(--el-border-color-lighter);
  border-radius: var(--pems-radius); background: var(--el-fill-color-blank);
  color: var(--el-text-color-regular); cursor: pointer;
  transition: border-color .15s, background-color .15s;
  &:hover { border-color: var(--el-color-primary-light-5); background: var(--el-color-primary-light-9); }
}
.common-icon {
  width: 40px; height: 40px; display: grid; place-items: center;
  border-radius: var(--pems-radius);
  background: var(--el-color-primary-light-9); color: var(--el-color-primary);
  font-size: 16px; font-weight: 600;
}
.common-name { max-width: 100%; overflow: hidden; white-space: nowrap; text-overflow: ellipsis; font-size: 12px; }
.common-remove {
  position: absolute; right: 6px; top: 6px;
  color: var(--el-text-color-placeholder);
  &:hover { color: var(--el-color-danger); }
}
.common-add { padding: 0 20px 14px; }

// 待办提醒
.todo-body { padding: 8px 12px 12px; }
.todo-item {
  width: 100%; display: flex; align-items: center; gap: 10px;
  padding: 11px 8px; border: 0; background: transparent;
  border-radius: var(--pems-radius); cursor: pointer; text-align: left;
  color: var(--el-text-color-regular);
  &:hover:not(:disabled) { background: var(--el-color-primary-light-9); }
  &:disabled { cursor: default; }
}
.todo-label { min-width: 0; flex: 1; font-size: 13px; }
.todo-count {
  min-width: 32px; text-align: center;
  font-size: 14px; font-weight: 650; color: var(--el-text-color-primary);
  background: var(--el-fill-color); border-radius: 10px; padding: 2px 8px;
  &.danger { color: var(--el-color-danger); background: var(--el-color-danger-light-9); }
  &.zero { color: var(--el-text-color-secondary); font-weight: 500; }
}
.todo-denied { color: var(--el-text-color-placeholder); font-size: 12px; }
.todo-skeleton { width: 40px; }
.todo-arrow { color: var(--el-text-color-placeholder); }

// 公告详情
.notice-detail { display: flex; flex-direction: column; gap: 12px; }
.notice-error { display: flex; flex-direction: column; align-items: flex-start; gap: 12px; }
.notice-meta { color: var(--el-text-color-secondary); }
.notice-content {
  white-space: pre-line; line-height: 1.7;
  color: var(--el-text-color-regular); font-size: 13px;
  max-height: 320px; overflow: auto;
}

.picker-search { margin-bottom: 12px; }
.picker-list {
  display: flex; flex-direction: column; align-items: stretch;
  max-height: 320px; overflow: auto;
  :deep(.el-checkbox) { margin-right: 0; padding: 6px 8px; }
}

@media (max-width: 1100px) {
  .common-grid { grid-template-columns: repeat(auto-fill, minmax(120px, 1fr)); }
}
</style>
