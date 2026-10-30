<template>
  <div class="podcast-container">
    <!-- 头部信息 -->
    <div class="page-header">
      <div class="header-info">
        <h2 class="page-title">播客内容管理</h2>
        <p class="page-desc">审核、下架与删除平台播客节目，并查看播放与订阅数据</p>
      </div>
      <div class="header-actions">
        <el-button type="primary" :icon="FolderOpened" @click="categoryDrawerVisible = true">分类管理</el-button>
        <el-button :icon="Refresh" @click="loadData">刷新</el-button>
      </div>
    </div>

    <!-- 顶部过滤栏 -->
    <el-card shadow="never" class="search-card">
      <el-form :inline="true" :model="queryParam" class="filter-form">
        <el-form-item label="关键词">
          <el-input
            v-model="queryParam.keyword"
            placeholder="播客标题 / 作者"
            clearable
            style="width: 200px"
            @keyup.enter="handleSearch"
          />
        </el-form-item>
        <el-form-item label="审核状态">
          <el-select v-model="queryParam.status" placeholder="全部状态" clearable style="width: 140px" @change="handleSearch">
            <el-option label="已发布" value="published" />
            <el-option label="审核中" value="auditing" />
            <el-option label="已驳回" value="rejected" />
            <el-option label="已下架" value="offline" />
          </el-select>
        </el-form-item>
        <el-form-item label="分类">
          <el-select
            v-model="queryParam.category"
            placeholder="全部/选择分类"
            clearable
            filterable
            allow-create
            style="width: 160px"
            @change="handleSearch"
          >
            <el-option v-for="c in categories" :key="c.id" :label="c.name" :value="c.name" />
          </el-select>
        </el-form-item>
        <el-form-item>
          <el-button type="primary" :icon="Search" @click="handleSearch">查询</el-button>
          <el-button :icon="Refresh" @click="handleReset">重置</el-button>
        </el-form-item>
      </el-form>
    </el-card>

    <!-- 表格区 -->
    <el-card shadow="never" class="table-card">

      <div style="display:flex;justify-content:flex-end;margin-bottom:8px">
        <GridColumnSetting grid-key="content-podcast-index" :columns="columns" @change="columns = $event" />
      </div>
      <el-table v-loading="loading" :data="tableData" border style="width: 100%">
        <el-table-column v-if="isColVisible('播客')" label="播客" min-width="300">
          <template #default="{ row }">
            <div class="podcast-cell">
              <el-image :src="row.cover" fit="cover" class="podcast-cover">
                <template #error>
                  <div class="cover-fallback"><i class="iconfont icon-yy" /></div>
                </template>
              </el-image>
              <div class="podcast-meta">
                <span class="podcast-title">{{ row.title }}</span>
                <span class="podcast-sub">{{ row.authorName }} · {{ row.category || '未分类' }} · {{ row.episodeCount }} 集</span>
              </div>
            </div>
          </template>
        </el-table-column>
        <el-table-column v-if="isColVisible('时长')" label="时长" width="90" align="center">
          <template #default="{ row }">
            <span class="font-mono">{{ formatDuration(row.duration) }}</span>
          </template>
        </el-table-column>
        <el-table-column v-if="isColVisible('数据')" label="数据" width="180" align="center">
          <template #default="{ row }">
            <div class="stat-row">
              <span><i class="iconfont icon-chakan" /> {{ row.playCount }}</span>
              <span><i class="iconfont icon-guanzhu" /> {{ row.subscribeCount }}</span>
            </div>
          </template>
        </el-table-column>
        <el-table-column v-if="isColVisible('status')" prop="status" label="审核状态" width="110" align="center">
          <template #default="{ row }">
            <el-tag size="small" :type="getStatusTag(row.status)">{{ getStatusLabel(row.status) }}</el-tag>
          </template>
        </el-table-column>
        <el-table-column v-if="isColVisible('createdAt')" prop="createdAt" label="提交时间" width="170" align="center" />
        <el-table-column label="操作" width="220" fixed="right" align="center">
          <template #default="{ row }">
            <el-button
              v-permission="'content.podcast.audit'"
              v-if="row.status !== 'published'"
              type="success"
              link
              size="small"
              @click="handleStatus(row as any, 'published')"
            >
              通过
            </el-button>
            <el-button
              v-permission="'content.podcast.audit'"
              v-if="row.status === 'auditing'"
              type="warning"
              link
              size="small"
              @click="handleStatus(row as any, 'rejected')"
            >
              驳回
            </el-button>
            <el-button
              v-permission="'content.podcast.audit'"
              v-if="row.status === 'published'"
              type="info"
              link
              size="small"
              @click="handleStatus(row as any, 'offline')"
            >
              下架
            </el-button>
            <el-button
              v-permission="'content.podcast.delete'"
              type="danger"
              link
              size="small"
              @click="handleDelete(row as any)"
            >
              删除
            </el-button>
          </template>
        </el-table-column>
        <template #empty>
          <ErrorState v-if="loadError" @retry="loadData" />
          <EmptyState v-else description="暂无播客数据" />
        </template>
      </el-table>

      <PaginationBar
        :page-index="queryParam.pageIndex ?? 1"
        :page-size="queryParam.pageSize ?? 20"
        :total="total"
        @change="handlePageChange"
        @refresh="loadData"
      />
    </el-card>

    <MediaCategoryDrawer
      v-model="categoryDrawerVisible"
      title="播客分类管理"
      :load-list="getPodcastCategoriesApi"
      :save-item="savePodcastCategoryApi"
      :delete-item="deletePodcastCategoryApi"
      @changed="loadCategories"
    />
  </div>
</template>

<script setup lang="ts">
import GridColumnSetting, { type GridColumnItem } from '@/components/common/GridColumnSetting.vue'
import MediaCategoryDrawer from '../components/MediaCategoryDrawer.vue'
import PaginationBar from '@/components/common/PaginationBar.vue'
import { ref, reactive, onMounted } from 'vue'
import { Search, Refresh, FolderOpened } from '@element-plus/icons-vue'
import { ElMessage, ElMessageBox } from 'element-plus'
import {
  getPodcastsApi,
  updatePodcastStatusApi,
  deletePodcastApi,
  getPodcastCategoriesApi,
  savePodcastCategoryApi,
  deletePodcastCategoryApi,
  type PodcastItem,
  type PodcastCategoryItem,
  type PodcastQueryRequest,
  type PodcastStatus
} from '@/api/podcast'

const loading = ref(false)
const loadError = ref(false)
const tableData = ref<PodcastItem[]>([])
const total = ref(0)
const categoryDrawerVisible = ref(false)
const categories = ref<PodcastCategoryItem[]>([])

async function loadCategories() {
  try {
    categories.value = await getPodcastCategoriesApi()
  } catch {
    categories.value = []
  }
}

const queryParam = reactive<PodcastQueryRequest>({
  pageIndex: 1,
  pageSize: 20,
  keyword: '',
  status: undefined,
  category: ''
})

function getStatusTag(status: PodcastStatus): 'success' | 'warning' | 'danger' | 'info' {
  switch (status) {
    case 'published':
      return 'success'
    case 'auditing':
      return 'warning'
    case 'rejected':
      return 'danger'
    default:
      return 'info'
  }
}

function getStatusLabel(status: PodcastStatus): string {
  switch (status) {
    case 'published':
      return '已发布'
    case 'auditing':
      return '审核中'
    case 'rejected':
      return '已驳回'
    case 'offline':
      return '已下架'
    default:
      return status
  }
}

function formatDuration(seconds: number): string {
  const total = Math.max(0, Math.floor(seconds || 0))
  const h = Math.floor(total / 3600)
  const m = Math.floor((total % 3600) / 60)
  const s = total % 60
  const pad = (n: number) => n.toString().padStart(2, '0')
  return h > 0 ? `${h}:${pad(m)}:${pad(s)}` : `${m}:${pad(s)}`
}

async function loadData() {
  loading.value = true
  loadError.value = false
  try {
    const res = await getPodcastsApi(queryParam)
    tableData.value = res.items
    total.value = res.totalCount
  } catch {
    loadError.value = true
  } finally {
    loading.value = false
  }
}

function handleSearch() {
  queryParam.pageIndex = 1
  loadData()
}

function handleReset() {
  queryParam.keyword = ''
  queryParam.status = undefined
  queryParam.category = ''
  queryParam.pageIndex = 1
  loadData()
}

function handlePageChange(page: { pageIndex: number; pageSize: number }) {
  queryParam.pageIndex = page.pageIndex
  queryParam.pageSize = page.pageSize
  loadData()
}

async function handleStatus(row: PodcastItem, status: PodcastStatus) {
  try {
    await ElMessageBox.confirm(`确认将播客《${row.title}》设置为「${getStatusLabel(status)}」吗？`, '状态变更', {
      type: 'warning',
      confirmButtonText: '确认',
      cancelButtonText: '取消'
    })
    await updatePodcastStatusApi(row.id, status)
    ElMessage.success('状态已更新')
    loadData()
  } catch (err) {
    if (err !== 'cancel') {
      console.error(err)
    }
  }
}

async function handleDelete(row: PodcastItem) {
  try {
    await ElMessageBox.confirm(`确认删除播客《${row.title}》吗？该操作不可恢复。`, '删除确认', {
      type: 'warning',
      confirmButtonText: '确认删除',
      cancelButtonText: '取消'
    })
    await deletePodcastApi(row.id)
    ElMessage.success('播客已删除')
    loadData()
  } catch (err) {
    if (err !== 'cancel') {
      console.error(err)
    }
  }
}

const columns = ref<GridColumnItem[]>([
  { prop: '播客', label: '播客', visible: true },
  { prop: '时长', label: '时长', visible: true },
  { prop: '数据', label: '数据', visible: true },
  { prop: 'status', label: '审核状态', visible: true },
  { prop: 'createdAt', label: '提交时间', visible: true },
])

function isColVisible(prop: string): boolean {
  const item = columns.value.find((c: GridColumnItem) => c.prop === prop)
  return item ? item.visible : true
}

onMounted(() => {
  loadData()
  loadCategories()
})
</script>

<style scoped>
.podcast-container {
  padding: 16px;
  display: flex;
  flex-direction: column;
  gap: 16px;
}

.podcast-cell {
  display: flex;
  align-items: center;
  gap: 10px;
}

.podcast-cover {
  width: 44px;
  height: 44px;
  border-radius: var(--pems-radius-sm);
  flex-shrink: 0;
  background: var(--el-fill-color-light);
}

.cover-fallback {
  display: flex;
  align-items: center;
  justify-content: center;
  width: 100%;
  height: 100%;
  color: var(--el-text-color-placeholder);
}

.podcast-meta {
  display: flex;
  flex-direction: column;
  gap: 4px;
  min-width: 0;
}

.podcast-title {
  font-weight: 500;
  color: var(--el-text-color-primary);
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.podcast-sub {
  font-size: 12px;
  color: var(--el-text-color-secondary);
}

.stat-row {
  display: flex;
  justify-content: center;
  gap: 12px;
  font-size: 12px;
  color: var(--el-text-color-secondary);
}

.stat-row span {
  display: inline-flex;
  align-items: center;
  gap: 3px;
}

.pagination-wrapper {
  margin-top: 16px;
  display: flex;
  justify-content: flex-end;
}
</style>
