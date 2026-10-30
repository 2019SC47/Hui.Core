<template>
  <div class="video-container">
    <!-- 头部信息 -->
    <div class="page-header">
      <div class="header-info">
        <h2 class="page-title">视频内容管理</h2>
        <p class="page-desc">审核、下架与删除平台视频内容，并查看播放、互动与弹幕数据</p>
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
            placeholder="标题 / 作者"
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
        <GridColumnSetting grid-key="content-video-index" :columns="columns" @change="columns = $event" />
      </div>
      <el-table v-loading="loading" :data="tableData" border style="width: 100%">
        <el-table-column v-if="isColVisible('视频')" label="视频" min-width="280">
          <template #default="{ row }">
            <div class="video-cell">
              <el-image :src="row.cover" fit="cover" class="video-cover">
                <template #error>
                  <div class="cover-fallback"><i class="iconfont icon-shipin" /></div>
                </template>
              </el-image>
              <div class="video-meta">
                <span class="video-title">{{ row.title }}</span>
                <span class="video-sub">{{ row.authorName }} · {{ row.category || '未分类' }}</span>
              </div>
            </div>
          </template>
        </el-table-column>
        <el-table-column v-if="isColVisible('时长')" label="时长" width="90" align="center">
          <template #default="{ row }">
            <span class="font-mono">{{ formatDuration(row.duration) }}</span>
          </template>
        </el-table-column>
        <el-table-column v-if="isColVisible('数据')" label="数据" width="220" align="center">
          <template #default="{ row }">
            <div class="stat-row">
              <span><i class="iconfont icon-chakan" /> {{ row.playCount }}</span>
              <span><i class="iconfont icon-dianzan" /> {{ row.likeCount }}</span>
              <span><i class="iconfont icon-pinglun" /> {{ row.commentCount }}</span>
              <span><i class="iconfont icon-xiaoxi" /> {{ row.danmakuCount }}</span>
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
              v-permission="'content.video.audit'"
              v-if="row.status !== 'published'"
              type="success"
              link
              size="small"
              @click="handleStatus(row as any, 'published')"
            >
              通过
            </el-button>
            <el-button
              v-permission="'content.video.audit'"
              v-if="row.status === 'auditing'"
              type="warning"
              link
              size="small"
              @click="handleStatus(row as any, 'rejected')"
            >
              驳回
            </el-button>
            <el-button
              v-permission="'content.video.audit'"
              v-if="row.status === 'published'"
              type="info"
              link
              size="small"
              @click="handleStatus(row as any, 'offline')"
            >
              下架
            </el-button>
            <el-button
              v-permission="'content.video.delete'"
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
          <EmptyState v-else description="暂无视频数据" />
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
      title="视频分类管理"
      :load-list="getVideoCategoriesApi"
      :save-item="saveVideoCategoryApi"
      :delete-item="deleteVideoCategoryApi"
      @changed="loadCategories"
    />
  </div>
</template>

<script setup lang="ts">
import GridColumnSetting, { type GridColumnItem } from '@/components/common/GridColumnSetting.vue'
import MediaCategoryDrawer from '../components/MediaCategoryDrawer.vue'
import { useRoute } from 'vue-router'
import PaginationBar from '@/components/common/PaginationBar.vue'
import { ref, reactive, onMounted } from 'vue'
import { Search, Refresh, FolderOpened } from '@element-plus/icons-vue'
import { ElMessage, ElMessageBox } from 'element-plus'
import {
  getVideosApi,
  updateVideoStatusApi,
  deleteVideoApi,
  getVideoCategoriesApi,
  saveVideoCategoryApi,
  deleteVideoCategoryApi,
  type VideoItem,
  type VideoCategoryItem,
  type VideoQueryRequest,
  type VideoStatus
} from '@/api/video'

const loading = ref(false)
const loadError = ref(false)
const tableData = ref<VideoItem[]>([])
const total = ref(0)
const categoryDrawerVisible = ref(false)
const categories = ref<VideoCategoryItem[]>([])

async function loadCategories() {
  try {
    categories.value = await getVideoCategoriesApi()
  } catch {
    categories.value = []
  }
}

const route = useRoute()
const queryParam = reactive<VideoQueryRequest>({
  pageIndex: 1,
  pageSize: 20,
  keyword: '',
  status: ['published', 'auditing', 'rejected', 'offline'].includes(String(route.query.status))
    ? (String(route.query.status) as VideoStatus)
    : undefined,
  category: ''
})

function getStatusTag(status: VideoStatus): 'success' | 'warning' | 'danger' | 'info' {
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

function getStatusLabel(status: VideoStatus): string {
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
    const res = await getVideosApi(queryParam)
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

async function handleStatus(row: VideoItem, status: VideoStatus) {
  try {
    await ElMessageBox.confirm(`确认将视频《${row.title}》设置为「${getStatusLabel(status)}」吗？`, '状态变更', {
      type: 'warning',
      confirmButtonText: '确认',
      cancelButtonText: '取消'
    })
    await updateVideoStatusApi(row.id, status)
    ElMessage.success('状态已更新')
    loadData()
  } catch (err) {
    if (err !== 'cancel') {
      console.error(err)
    }
  }
}

async function handleDelete(row: VideoItem) {
  try {
    await ElMessageBox.confirm(`确认删除视频《${row.title}》吗？该操作不可恢复。`, '删除确认', {
      type: 'warning',
      confirmButtonText: '确认删除',
      cancelButtonText: '取消'
    })
    await deleteVideoApi(row.id)
    ElMessage.success('视频已删除')
    loadData()
  } catch (err) {
    if (err !== 'cancel') {
      console.error(err)
    }
  }
}

const columns = ref<GridColumnItem[]>([
  { prop: '视频', label: '视频', visible: true },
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
.video-container {
  padding: 16px;
  display: flex;
  flex-direction: column;
  gap: 16px;
}

.video-cell {
  display: flex;
  align-items: center;
  gap: 10px;
}

.video-cover {
  width: 72px;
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

.video-meta {
  display: flex;
  flex-direction: column;
  gap: 4px;
  min-width: 0;
}

.video-title {
  font-weight: 500;
  color: var(--el-text-color-primary);
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.video-sub {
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
