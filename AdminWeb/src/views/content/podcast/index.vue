<template>
  <div class="podcast-container">
    <!-- 顶部过滤栏 -->
    <div class="filter-card">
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
          <el-input v-model="queryParam.category" placeholder="播客分类" clearable style="width: 140px" @keyup.enter="handleSearch" />
        </el-form-item>
        <el-form-item>
          <el-button type="primary" :icon="Search" @click="handleSearch">查询</el-button>
          <el-button :icon="Refresh" @click="handleReset">重置</el-button>
        </el-form-item>
      </el-form>
    </div>

    <!-- 表格卡片 -->
    <div class="table-card">
      <div class="table-toolbar">
        <div class="toolbar-title">
          <span class="main-title">
            <i class="iconfont icon-yy toolbar-icon" />播客内容管理
          </span>
          <span class="sub-title">审核、下架与删除平台播客节目，并查看播放与订阅数据</span>
        </div>
        <div class="toolbar-actions">
          <el-button :icon="Refresh" circle @click="loadData" />
        </div>
      </div>

      <el-table v-loading="loading" :data="tableData" border style="width: 100%">
        <el-table-column label="播客" min-width="300">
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
        <el-table-column label="时长" width="90" align="center">
          <template #default="{ row }">
            <span class="font-mono">{{ formatDuration(row.duration) }}</span>
          </template>
        </el-table-column>
        <el-table-column label="数据" width="180" align="center">
          <template #default="{ row }">
            <div class="stat-row">
              <span><i class="iconfont icon-chakan" /> {{ row.playCount }}</span>
              <span><i class="iconfont icon-guanzhu" /> {{ row.subscribeCount }}</span>
            </div>
          </template>
        </el-table-column>
        <el-table-column prop="status" label="审核状态" width="110" align="center">
          <template #default="{ row }">
            <el-tag size="small" :type="getStatusTag(row.status)">{{ getStatusLabel(row.status) }}</el-tag>
          </template>
        </el-table-column>
        <el-table-column prop="createdAt" label="提交时间" width="170" align="center" />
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

      <div class="pagination-wrapper">
        <el-pagination
          v-model:current-page="queryParam.pageIndex"
          v-model:page-size="queryParam.pageSize"
          :total="total"
          :page-sizes="[10, 20, 50, 100]"
          layout="total, sizes, prev, pager, next, jumper"
          @size-change="handleSizeChange"
          @current-change="handlePageChange"
        />
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
import { ref, reactive, onMounted } from 'vue'
import { Search, Refresh } from '@element-plus/icons-vue'
import { ElMessage, ElMessageBox } from 'element-plus'
import {
  getPodcastsApi,
  updatePodcastStatusApi,
  deletePodcastApi,
  type PodcastItem,
  type PodcastQueryRequest,
  type PodcastStatus
} from '@/api/podcast'

const loading = ref(false)
const loadError = ref(false)
const tableData = ref<PodcastItem[]>([])
const total = ref(0)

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

function handleSizeChange(val: number) {
  queryParam.pageSize = val
  loadData()
}

function handlePageChange(val: number) {
  queryParam.pageIndex = val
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

onMounted(() => {
  loadData()
})
</script>

<style scoped>
.podcast-container {
  padding: 16px;
  display: flex;
  flex-direction: column;
  gap: 16px;
}

.filter-card,
.table-card {
  background: var(--el-bg-color);
  border: 1px solid var(--el-border-color-light);
  border-radius: 6px;
  padding: 16px;
}

.table-toolbar {
  display: flex;
  justify-content: space-between;
  align-items: center;
  margin-bottom: 16px;
}

.toolbar-title {
  display: flex;
  flex-direction: column;
  gap: 4px;
}

.main-title {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  font-size: 16px;
  font-weight: 600;
  color: var(--el-text-color-primary);
}

.toolbar-icon {
  color: var(--el-color-primary);
}

.sub-title {
  font-size: 13px;
  color: var(--el-text-color-secondary);
}

.podcast-cell {
  display: flex;
  align-items: center;
  gap: 10px;
}

.podcast-cover {
  width: 44px;
  height: 44px;
  border-radius: 4px;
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
