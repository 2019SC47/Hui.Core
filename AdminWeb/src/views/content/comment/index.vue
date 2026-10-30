<template>
  <div class="comment-container">
    <!-- 头部信息 -->
    <div class="page-header">
      <div class="header-info">
        <h2 class="page-title">评论审核与管理</h2>
        <p class="page-desc">审核并管理博客文章及论坛帖子下的互动回复与违规内容</p>
      </div>
      <div class="header-actions">
        <el-button :icon="Refresh" @click="loadData">刷新评论列表</el-button>
      </div>
    </div>

    <!-- 表格区 -->
    <el-card shadow="never" class="table-card">
      <div style="display:flex;justify-content:flex-end;margin-bottom:8px">
        <GridColumnSetting grid-key="content-comment-index" :columns="columns" @change="columns = $event" />
      </div>
      <el-table
        v-loading="loading"
        :data="list"
        border
        stripe
        class="compact-table"
      >
        <el-table-column v-if="isColVisible('postTitle')" prop="postTitle" label="所属文章 / 帖子" min-width="200" show-overflow-tooltip>
          <template #default="{ row }">
            <span class="font-medium text-gray-800">{{ row.postTitle }}</span>
          </template>
        </el-table-column>
        <el-table-column v-if="isColVisible('authorName')" prop="authorName" label="评论用户" width="130" />
        <el-table-column v-if="isColVisible('content')" prop="content" label="评论内容" min-width="260" show-overflow-tooltip>
          <template #default="{ row }">
            <span :class="{ 'text-gray-400 line-through': row.status === 'hidden' }">
              {{ row.content }}
            </span>
          </template>
        </el-table-column>
        <el-table-column v-if="isColVisible('status')" prop="status" label="状态" width="100" align="center">
          <template #default="{ row }">
            <el-tag :type="row.status === 'normal' ? 'success' : 'danger'" size="small">
              {{ row.status === 'normal' ? '正常显示' : '已屏蔽' }}
            </el-tag>
          </template>
        </el-table-column>
        <el-table-column v-if="isColVisible('createdAt')" prop="createdAt" label="评论时间" width="160" />
        <el-table-column label="操作" width="160" fixed="right">
          <template #default="{ row }">
            <el-button
              v-if="row.status === 'normal'"
              v-permission="'content.comment.audit'"
              type="warning"
              link
              size="small"
              :loading="actingId === row.id"
              @click="toggleStatus(row as any, 'hidden')"
            >
              屏蔽隐藏
            </el-button>
            <el-button
              v-else
              v-permission="'content.comment.audit'"
              type="success"
              link
              size="small"
              :loading="actingId === row.id"
              @click="toggleStatus(row as any, 'normal')"
            >
              恢复显示
            </el-button>
            <el-button
              v-permission="'content.comment.delete'"
              type="danger"
              link
              size="small"
              :disabled="actingId === row.id"
              @click="handleDelete(row as any)"
            >
              彻底删除
            </el-button>
          </template>
        </el-table-column>
        <template #empty>
          <ErrorState v-if="loadError" @retry="loadData" />
          <EmptyState v-else description="暂无评论数据" />
        </template>
      </el-table>
    </el-card>
  </div>
</template>

<script setup lang="ts">
import GridColumnSetting, { type GridColumnItem } from '@/components/common/GridColumnSetting.vue'
import EmptyState from '@/components/common/EmptyState.vue'
import ErrorState from '@/components/common/ErrorState.vue'
import { ref, onMounted } from 'vue'
import { Refresh } from '@element-plus/icons-vue'
import { ElMessage, ElMessageBox } from 'element-plus'
import {
  getCommentsApi,
  toggleCommentStatusApi,
  deleteCommentApi,
  type CommentItem
} from '@/api/content'

const loading = ref<boolean>(false)
const loadError = ref<boolean>(false)
const actingId = ref<string | null>(null)
const list = ref<CommentItem[]>([])

async function loadData() {
  loading.value = true
  loadError.value = false
  try {
    list.value = await getCommentsApi()
  } catch {
    loadError.value = true
    list.value = []
  } finally {
    loading.value = false
  }
}

async function toggleStatus(row: CommentItem, newStatus: 'normal' | 'hidden') {
  if (actingId.value) return
  actingId.value = row.id
  try {
    await toggleCommentStatusApi(row.id, newStatus)
    row.status = newStatus
    ElMessage.success(newStatus === 'normal' ? '已恢复显示' : '已屏蔽该评论')
  } finally {
    actingId.value = null
  }
}

function handleDelete(row: CommentItem) {
  if (actingId.value) return
  ElMessageBox.confirm('确定要彻底删除该评论记录吗？', '删除确认', {
    confirmButtonText: '删除',
    cancelButtonText: '取消',
    type: 'warning'
  }).then(async () => {
    actingId.value = row.id
    try {
      await deleteCommentApi(row.id)
      ElMessage.success('评论已彻底删除')
      await loadData()
    } finally {
      actingId.value = null
    }
  })
}

const columns = ref<GridColumnItem[]>([
  { prop: 'postTitle', label: '所属文章 / 帖子', visible: true },
  { prop: 'authorName', label: '评论用户', visible: true },
  { prop: 'content', label: '评论内容', visible: true },
  { prop: 'status', label: '状态', visible: true },
  { prop: 'createdAt', label: '评论时间', visible: true },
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
.comment-container {
  .compact-table {
    width: 100%;
  }
}
</style>
