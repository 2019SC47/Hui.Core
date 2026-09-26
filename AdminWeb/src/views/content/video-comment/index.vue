<template>
  <div class="video-comment-container">
    <!-- 顶部过滤栏 -->
    <div class="filter-card">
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
    </div>

    <!-- 表格卡片 -->
    <div class="table-card">
      <div class="table-toolbar">
        <div class="toolbar-title">
          <span class="main-title">
            <i class="iconfont icon-pinglun toolbar-icon" />视频评论管理
          </span>
          <span class="sub-title">审核视频评论与回复，支持置顶、隐藏与彻底删除</span>
        </div>
        <div class="toolbar-actions">
          <el-button :icon="Refresh" circle @click="loadData" />
        </div>
      </div>

      <el-table v-loading="loading" :data="tableData" border style="width: 100%">
        <el-table-column label="评论内容" min-width="300">
          <template #default="{ row }">
            <div class="comment-cell">
              <div class="comment-head">
                <el-avatar :size="24" :src="row.authorAvatar">
                  <i class="iconfont icon-yonghu" />
                </el-avatar>
                <span class="comment-author">{{ row.authorName }}</span>
                <el-tag v-if="row.isTop" size="small" type="danger" effect="plain">置顶</el-tag>
              </div>
              <span class="comment-text">{{ row.content }}</span>
            </div>
          </template>
        </el-table-column>
        <el-table-column prop="videoTitle" label="所属视频" min-width="220" show-overflow-tooltip />
        <el-table-column label="互动" width="120" align="center">
          <template #default="{ row }">
            <div class="stat-row">
              <span><i class="iconfont icon-dianzan" /> {{ row.likeCount }}</span>
              <span><i class="iconfont icon-huifu" /> {{ row.replyCount }}</span>
            </div>
          </template>
        </el-table-column>
        <el-table-column prop="status" label="显示状态" width="110" align="center">
          <template #default="{ row }">
            <el-tag size="small" :type="row.status === 'normal' ? 'success' : 'info'">
              {{ row.status === 'normal' ? '正常' : '已隐藏' }}
            </el-tag>
          </template>
        </el-table-column>
        <el-table-column prop="createdAt" label="发布时间" width="170" align="center" />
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

const queryParam = reactive<VideoCommentQueryRequest>({
  pageIndex: 1,
  pageSize: 20,
  keyword: '',
  videoId: '',
  status: undefined,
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

function handleSizeChange(val: number) {
  queryParam.pageSize = val
  loadData()
}

function handlePageChange(val: number) {
  queryParam.pageIndex = val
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
