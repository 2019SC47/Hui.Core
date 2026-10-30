<template>
  <div class="space-container">
    <!-- 头部信息 -->
    <div class="page-header">
      <div class="header-info">
        <h2 class="page-title">空间动态管理 (Space)</h2>
        <p class="page-desc">对齐 Core Space 模块，监管与治理全平台用户个人空间动态、多图画廊与互动评论</p>
      </div>
      <div class="header-actions">
        <el-button :icon="Refresh" @click="loadData">刷新</el-button>
      </div>
    </div>

    <!-- 筛选区 -->
    <el-card shadow="never" class="search-card">
      <el-form :inline="true" :model="queryParam" class="filter-form">
        <el-form-item label="关键字">
          <el-input
            v-model="queryParam.keyword"
            placeholder="搜索动态文字内容"
            clearable
            style="width: 220px"
            @keyup.enter="handleSearch"
          />
        </el-form-item>
        <el-form-item label="可见性">
          <el-select
            v-model="queryParam.visibility"
            placeholder="全部可见范围"
            clearable
            style="width: 140px"
          >
            <el-option label="全员公开" :value="0" />
            <el-option label="仅自己可见" :value="1" />
            <el-option label="仅好友可见" :value="2" />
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
        <GridColumnSetting grid-key="content-space-index" :columns="columns" @change="columns = $event" />
      </div>
      <el-table
        v-loading="loading"
        :data="tableData"
        border
        stripe
        class="compact-table"
      >
        <el-table-column v-if="isColVisible('发布用户')" label="发布用户" width="160">
          <template #default="{ row }">
            <div class="user-meta-cell">
              <el-avatar :size="28" :src="row.userAvatar || defaultAvatar" />
              <div class="user-info-text">
                <span class="font-medium text-gray-900">{{ row.userName }}</span>
                <span class="text-xs text-gray-400 font-mono">{{ row.userId.substring(0, 8) }}...</span>
              </div>
            </div>
          </template>
        </el-table-column>

        <el-table-column v-if="isColVisible('content')" prop="content" label="动态内容与配图" min-width="320">
          <template #default="{ row }">
            <div class="post-content-cell">
              <p class="post-text"><LongTextTooltip :text="row.content" /></p>
              <div v-if="row.images && row.images.length" class="post-images-grid">
                <el-image
                  v-for="(img, idx) in row.images"
                  :key="idx"
                  :src="img"
                  :preview-src-list="row.images"
                  :initial-index="idx"
                  preview-teleported
                  fit="cover"
                  class="thumb-img"
                />
              </div>
            </div>
          </template>
        </el-table-column>

        <el-table-column v-if="isColVisible('visibility')" prop="visibility" label="可见性" width="115" align="center">
          <template #default="{ row }">
            <el-tag
              :type="row.visibility === 0 ? 'success' : row.visibility === 2 ? 'warning' : 'info'"
              size="small"
            >
              {{ row.visibility === 0 ? '全网公开' : row.visibility === 2 ? '仅好友可见' : '仅自己可见' }}
            </el-tag>
          </template>
        </el-table-column>

        <el-table-column v-if="isColVisible('互动数据')" label="互动数据" width="140" align="center">
          <template #default="{ row }">
            <div class="stats-cell text-xs text-gray-600">
              <span>赞 <b>{{ row.likeCount }}</b></span> ·
              <span>评 <b>{{ row.commentCount }}</b></span>
            </div>
          </template>
        </el-table-column>

        <el-table-column v-if="isColVisible('createdAt')" prop="createdAt" label="发布时间" width="160" />

        <el-table-column label="操作" width="160" fixed="right">
          <template #default="{ row }">
            <el-button
              type="primary"
              link
              size="small"
              @click="handleViewComments(row as any)"
            >
              查看评论
            </el-button>
            <el-button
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
          <EmptyState v-else description="暂无符合条件的动态内容" />
        </template>
      </el-table>

      <!-- 分页栏 -->
      <PaginationBar
        :page-index="queryParam.pageIndex ?? 1"
        :page-size="queryParam.pageSize ?? 20"
        :total="total"
        @change="handlePageChange"
        @refresh="loadData"
      />
    </el-card>

    <!-- 抽屉：动态评论管理 -->
    <el-drawer
      v-model="commentDrawerVisible"
      title="动态互动评论审查"
      size="560px"
      destroy-on-close
    >
      <div v-if="activePost" class="drawer-post-summary mb-4 p-3 bg-gray-50 rounded">
        <div class="text-xs text-gray-500 mb-1">动态正文：</div>
        <div class="text-sm text-gray-800">{{ activePost.content }}</div>
      </div>

      <el-table
        v-loading="commentLoading"
        :data="comments"
        border
        stripe
        size="small"
        class="comment-table"
      >
        <el-table-column prop="userName" label="评论用户" width="120" />
        <el-table-column prop="content" label="评论内容" min-width="180" />
        <el-table-column prop="createdAt" label="评论时间" width="140" />
        <el-table-column label="操作" width="80" align="center">
          <template #default="{ row }">
            <el-button
              type="danger"
              link
              size="small"
              @click="handleDeleteComment(row as any)"
            >
              删除
            </el-button>
          </template>
        </el-table-column>
        <template #empty>
          <EmptyState description="该动态暂无评论" />
        </template>
      </el-table>
    </el-drawer>
  </div>
</template>

<script setup lang="ts">
import GridColumnSetting, { type GridColumnItem } from '@/components/common/GridColumnSetting.vue'
import PaginationBar from '@/components/common/PaginationBar.vue'
import LongTextTooltip from '@/components/common/LongTextTooltip.vue'
import { ref, reactive, onMounted } from 'vue'
import { Search, Refresh } from '@element-plus/icons-vue'
import { ElMessage, ElMessageBox } from 'element-plus'
import {
  getAdminSpacePostsApi,
  deleteAdminSpacePostApi,
  getAdminSpaceCommentsApi,
  deleteAdminSpaceCommentApi,
  type SpacePostItem,
  type SpacePostQueryRequest,
  type SpaceCommentItem
} from '@/api/space'

import defaultAvatar from '@/assets/default-avatar.svg'

const loading = ref<boolean>(false)
const loadError = ref<boolean>(false)
const tableData = ref<SpacePostItem[]>([])
const total = ref<number>(0)

const queryParam = reactive<SpacePostQueryRequest>({
  pageIndex: 1,
  pageSize: 20,
  keyword: '',
  visibility: undefined
})

// 评论抽屉
const commentDrawerVisible = ref<boolean>(false)
const commentLoading = ref<boolean>(false)
const activePost = ref<SpacePostItem | null>(null)
const comments = ref<SpaceCommentItem[]>([])

async function loadData() {
  loading.value = true
  loadError.value = false
  try {
    const res = await getAdminSpacePostsApi(queryParam)
    tableData.value = res.items
    total.value = res.totalCount
  } catch {
    loadError.value = true
    tableData.value = []
    total.value = 0
  } finally {
    loading.value = false
  }
}

function handlePageChange(page: { pageIndex: number; pageSize: number }) {
  queryParam.pageIndex = page.pageIndex
  queryParam.pageSize = page.pageSize
  loadData()
}

function handleSearch() {
  queryParam.pageIndex = 1
  loadData()
}

function handleReset() {
  queryParam.keyword = ''
  queryParam.visibility = undefined
  handleSearch()
}

function handleDelete(row: SpacePostItem) {
  ElMessageBox.confirm(`确定要彻底删除该动态吗？包含的所有配图与评论将一并移除。`, '删除确认', {
    confirmButtonText: '确定删除',
    cancelButtonText: '取消',
    type: 'warning'
  }).then(async () => {
    await deleteAdminSpacePostApi(row.id)
    ElMessage.success('动态已删除')
    await loadData()
  })
}

async function handleViewComments(row: SpacePostItem) {
  activePost.value = row
  commentDrawerVisible.value = true
  await loadComments()
}

async function loadComments() {
  if (!activePost.value) return
  commentLoading.value = true
  try {
    comments.value = await getAdminSpaceCommentsApi(activePost.value.id)
  } finally {
    commentLoading.value = false
  }
}

function handleDeleteComment(row: SpaceCommentItem) {
  ElMessageBox.confirm(`确定要删除此条评论吗？`, '删除确认', {
    confirmButtonText: '确定删除',
    cancelButtonText: '取消',
    type: 'warning'
  }).then(async () => {
    await deleteAdminSpaceCommentApi(row.id)
    ElMessage.success('评论已删除')
    await loadComments()
    if (activePost.value) {
      activePost.value.commentCount = Math.max(0, activePost.value.commentCount - 1)
    }
  })
}

const columns = ref<GridColumnItem[]>([
  { prop: '发布用户', label: '发布用户', visible: true },
  { prop: 'content', label: '动态内容与配图', visible: true },
  { prop: 'visibility', label: '可见性', visible: true },
  { prop: '互动数据', label: '互动数据', visible: true },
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

<style scoped lang="scss">
.space-container {
  .search-card {
    margin-bottom: 16px;

    .filter-form {
      :deep(.el-form-item) {
        margin-bottom: 0;
        margin-right: 16px;
      }
    }
  }

  .table-card {
    .compact-table {
      width: 100%;
    }

    .user-meta-cell {
      display: flex;
      align-items: center;
      gap: 8px;

      .user-info-text {
        display: flex;
        flex-direction: column;
        line-height: 1.3;
      }
    }

    .post-content-cell {
      .post-text {
        margin: 0 0 6px;
        font-size: 13px;
        color: var(--el-text-color-regular);
        line-height: 1.5;
      }

      .post-images-grid {
        display: flex;
        flex-wrap: wrap;
        gap: 6px;

        .thumb-img {
          width: 56px;
          height: 56px;
          border-radius: var(--pems-radius-sm);
          border: 1px solid var(--el-border-color-light);
        }
      }
    }

    .pagination-container {
      margin-top: 16px;
      display: flex;
      justify-content: flex-end;
    }
  }
}
</style>
