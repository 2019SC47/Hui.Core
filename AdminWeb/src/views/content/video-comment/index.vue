<template>
  <div class="video-comment-container">
    <!-- 头部信息 -->
    <div class="page-header">
      <div class="header-info">
        <h2 class="page-title">视频评论管理</h2>
        <p class="page-desc">审核视频评论与回复，支持置顶、隐藏与彻底删除</p>
      </div>
      <div class="header-actions">
        <el-button :icon="Refresh" @click="loadData">刷新</el-button>
      </div>
    </div>

    <!-- 顶部过滤栏 -->
    <el-card shadow="never" class="search-card">
      <el-form :inline="true" :model="queryParam" class="filter-form">
        <el-form-item label="关键词">
          <el-input
            v-model="queryParam.keyword"
            placeholder="评论内容 / 作者"
            clearable
            style="width: 200px"
            @keyup.enter="handleSearch"
          />
        </el-form-item>
        <el-form-item label="视频 ID">
          <el-input v-model="queryParam.videoId" placeholder="按视频筛选" clearable style="width: 160px" @keyup.enter="handleSearch" />
        </el-form-item>
        <el-form-item label="显示状态">
          <el-select v-model="queryParam.status" placeholder="全部状态" clearable style="width: 140px" @change="handleSearch">
            <el-option label="正常显示" value="normal" />
            <el-option label="已隐藏" value="hidden" />
          </el-select>
        </el-form-item>
        <el-form-item label="仅看置顶">
          <el-switch v-model="queryParam.onlyTop" @change="handleSearch" />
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
        <GridColumnSetting grid-key="content-video-comment-index" :columns="columns" @change="columns = $event" />
      </div>
      <el-table v-loading="loading" :data="tableData" border style="width: 100%">
        <el-table-column v-if="isColVisible('评论内容')" label="评论内容" min-width="300">
          <template #default="{ row }">
            <div class="comment-cell">
              <div class="comment-head">
                <el-avatar :size="24" :src="row.authorAvatar">
                  <i class="iconfont icon-yonghu" />
                </el-avatar>
                <span class="comment-author">{{ row.authorName }}</span>
                <el-tag v-if="row.isTop" size="small" type="danger" effect="plain">置顶</el-tag>
              </div>
              <LongTextTooltip :text="row.content" />
            </div>
          </template>
        </el-table-column>
        <el-table-column v-if="isColVisible('videoTitle')" prop="videoTitle" label="所属视频" min-width="220" show-overflow-tooltip />
        <el-table-column v-if="isColVisible('互动')" label="互动" width="120" align="center">
          <template #default="{ row }">
            <div class="stat-row">
              <span><i class="iconfont icon-dianzan" /> {{ row.likeCount }}</span>
              <span><i class="iconfont icon-huifu" /> {{ row.replyCount }}</span>
            </div>
          </template>
        </el-table-column>
        <el-table-column v-if="isColVisible('status')" prop="status" label="显示状态" width="110" align="center">
          <template #default="{ row }">
            <el-tag size="small" :type="row.status === 'normal' ? 'success' : 'info'">
              {{ row.status === 'normal' ? '正常' : '已隐藏' }}
            </el-tag>
          </template>
        </el-table-column>
        <el-table-column v-if="isColVisible('createdAt')" prop="createdAt" label="发布时间" width="170" align="center" />
        <el-table-column label="操作" width="240" fixed="right" align="center">
          <template #default="{ row }">
            <el-button
              v-permission="'content.video.comment.audit'"
              type="primary"
              link
              size="small"
              @click="handleTop(row as any, !row.isTop)"
            >
              {{ row.isTop ? '取消置顶' : '置顶' }}
            </el-button>
            <el-button
              v-permission="'content.video.comment.audit'"
              :type="row.status === 'normal' ? 'warning' : 'success'"
              link
              size="small"
              @click="handleStatus(row as any, row.status === 'normal' ? 'hidden' : 'normal')"
            >
              {{ row.status === 'normal' ? '隐藏' : '恢复' }}
            </el-button>
            <el-button
              v-permission="'content.video.comment.delete'"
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
          <EmptyState v-else description="暂无视频评论数据" />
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
  </div>
</template>

<script setup lang="ts">
import GridColumnSetting, { type GridColumnItem } from '@/components/common/GridColumnSetting.vue'
import { useRoute } from 'vue-router'
import PaginationBar from '@/components/common/PaginationBar.vue'
import LongTextTooltip from '@/components/common/LongTextTooltip.vue'
import { ref, reactive, onMounted } from 'vue'
import { Search, Refresh } from '@element-plus/icons-vue'
import { ElMessage, ElMessageBox } from 'element-plus'
import {
  getVideoCommentsApi,
  toggleVideoCommentTopApi,
  toggleVideoCommentStatusApi,
  deleteVideoCommentApi,
  type VideoCommentItem,
  type VideoCommentQueryRequest
} from '@/api/video'

const loading = ref(false)
const loadError = ref(false)
const tableData = ref<VideoCommentItem[]>([])
const total = ref(0)

const route = useRoute()
const queryParam = reactive<VideoCommentQueryRequest>({
  pageIndex: 1,
  pageSize: 20,
  keyword: '',
  videoId: '',
  status: route.query.status === 'normal' || route.query.status === 'hidden'
    ? route.query.status
    : undefined,
  onlyTop: false
})

async function loadData() {
  loading.value = true
  loadError.value = false
  try {
    const res = await getVideoCommentsApi(queryParam)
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
  queryParam.videoId = ''
  queryParam.status = undefined
  queryParam.onlyTop = false
  queryParam.pageIndex = 1
  loadData()
}

function handlePageChange(page: { pageIndex: number; pageSize: number }) {
  queryParam.pageIndex = page.pageIndex
  queryParam.pageSize = page.pageSize
  loadData()
}

async function handleTop(row: VideoCommentItem, isTop: boolean) {
  await toggleVideoCommentTopApi(row.id, isTop)
  ElMessage.success(isTop ? '已置顶该评论' : '已取消置顶')
  loadData()
}

async function handleStatus(row: VideoCommentItem, status: 'normal' | 'hidden') {
  await toggleVideoCommentStatusApi(row.id, status)
  ElMessage.success(status === 'hidden' ? '评论已隐藏' : '评论已恢复显示')
  loadData()
}

async function handleDelete(row: VideoCommentItem) {
  try {
    await ElMessageBox.confirm(`确认彻底删除该评论（${row.authorName}）吗？`, '删除确认', {
      type: 'warning',
      confirmButtonText: '确认删除',
      cancelButtonText: '取消'
    })
    await deleteVideoCommentApi(row.id)
    ElMessage.success('评论已删除')
    loadData()
  } catch (err) {
    if (err !== 'cancel') {
      console.error(err)
    }
  }
}

const columns = ref<GridColumnItem[]>([
  { prop: '评论内容', label: '评论内容', visible: true },
  { prop: 'videoTitle', label: '所属视频', visible: true },
  { prop: '互动', label: '互动', visible: true },
  { prop: 'status', label: '显示状态', visible: true },
  { prop: 'createdAt', label: '发布时间', visible: true },
])

function isColVisible(prop: string): boolean {
  const item = columns.value.find((c: GridColumnItem) => c.prop === prop)
  return item ? item.visible : true
}

onMounted(() => {
  loadData()
})
</script>

<style scoped>
.video-comment-container {
  padding: 16px;
  display: flex;
  flex-direction: column;
  gap: 16px;
}

.comment-cell {
  display: flex;
  flex-direction: column;
  gap: 6px;
}

.comment-head {
  display: flex;
  align-items: center;
  gap: 8px;
}

.comment-author {
  font-size: 13px;
  font-weight: 500;
  color: var(--el-text-color-primary);
}

.comment-text {
  font-size: 13px;
  color: var(--el-text-color-regular);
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
