<template>
  <div class="forum-topic-container">
    <!-- 顶部过滤栏 -->
    <el-card shadow="never" class="search-card">
      <el-form :inline="true" :model="queryParam" class="filter-form">
        <el-form-item label="所属版块">
          <el-select
            v-model="queryParam.boardId"
            placeholder="全部版块"
            clearable
            style="width: 170px"
            @change="handleSearch"
          >
            <el-option
              v-for="b in boardOptions"
              :key="b.id"
              :label="b.name"
              :value="b.id"
            />
          </el-select>
        </el-form-item>
        <el-form-item label="帖子状态">
          <el-select
            v-model="queryParam.status"
            placeholder="全部状态"
            clearable
            style="width: 130px"
            @change="handleSearch"
          >
            <el-option label="正常互动" :value="0" />
            <el-option label="已锁定禁言" :value="1" />
          </el-select>
        </el-form-item>
        <el-form-item label="关键字">
          <el-input
            v-model="queryParam.keyword"
            placeholder="搜索帖子标题或作者"
            clearable
            style="width: 220px"
            @keyup.enter="handleSearch"
          />
        </el-form-item>
        <el-form-item>
          <el-button type="primary" :icon="Search" @click="handleSearch">查询</el-button>
          <el-button :icon="Refresh" @click="handleReset">重置</el-button>
        </el-form-item>
      </el-form>
    </el-card>

    <!-- 表格卡片 -->
    <el-card shadow="never" class="table-card">
      <div class="table-toolbar">
        <div class="toolbar-title">
          <span class="main-title">论坛主题与楼层治理 (Forum Topics)</span>
          <span class="sub-title">社区帖子内容审查、全局置顶加精、话题禁言锁定与违规回帖下架</span>
        </div>
        <div class="toolbar-actions">
          <el-button :icon="Download" :disabled="!topicList.length" @click="handleExport">
            导出主题
          </el-button>
          <GridColumnSetting
            grid-key="forum-topic"
            :columns="columns"
            @change="columns = $event"
          />
          <el-button :icon="Refresh" circle @click="loadData" />
        </div>
      </div>

      <el-table
        v-loading="loading"
        :data="topicList"
        border
        stripe
        style="width: 100%"
      >
        <el-table-column
          v-if="isColVisible('board')"
          label="所属版块"
          width="140"
          align="center"
        >
          <template #default="{ row }">
            <el-tag size="small" effect="plain">{{ (row as any).boardName || getBoardName((row as any).boardId) }}</el-tag>
          </template>
        </el-table-column>

        <el-table-column
          v-if="isColVisible('title')"
          prop="title"
          label="主题标题与特色标识"
          min-width="280"
          show-overflow-tooltip
        >
          <template #default="{ row }">
            <div class="topic-title-cell">
              <el-tag v-if="(row as any).isTop" size="small" type="danger" effect="dark" class="flag-tag">置顶</el-tag>
              <el-tag v-if="(row as any).isEssence" size="small" type="warning" effect="dark" class="flag-tag">精华</el-tag>
              <el-tag v-if="(row as any).status === 1" size="small" type="info" effect="dark" class="flag-tag">锁定</el-tag>
              <span class="title-text">{{ (row as any).title }}</span>
            </div>
          </template>
        </el-table-column>

        <el-table-column
          v-if="isColVisible('author')"
          prop="authorName"
          label="发帖作者"
          width="140"
          align="center"
        />

        <el-table-column
          v-if="isColVisible('stats')"
          label="交互数据"
          width="180"
          align="center"
        >
          <template #default="{ row }">
            <div class="stat-counts">
              <span>查: <b>{{ (row as any).viewCount }}</b></span>
              <span>评: <b>{{ (row as any).replyCount }}</b></span>
              <span>赞: <b>{{ (row as any).likeCount }}</b></span>
            </div>
          </template>
        </el-table-column>

        <el-table-column
          v-if="isColVisible('status')"
          label="状态"
          width="90"
          align="center"
        >
          <template #default="{ row }">
            <el-tag size="small" :type="(row as any).status === 0 ? 'success' : 'info'">
              {{ (row as any).status === 0 ? '正常' : '已锁定' }}
            </el-tag>
          </template>
        </el-table-column>

        <el-table-column
          v-if="isColVisible('createdAt')"
          prop="createdAt"
          label="发帖时间"
          width="160"
          align="center"
        />

        <el-table-column label="管理操作" width="260" fixed="right" align="center">
          <template #default="{ row }">
            <el-button
              link
              :type="(row as any).isTop ? 'info' : 'danger'"
              size="small"
              @click="handleToggleTop(row as any)"
            >
              {{ (row as any).isTop ? '取消置顶' : '设为置顶' }}
            </el-button>
            <el-button
              link
              :type="(row as any).isEssence ? 'info' : 'warning'"
              size="small"
              @click="handleToggleEssence(row as any)"
            >
              {{ (row as any).isEssence ? '取消精华' : '设为精华' }}
            </el-button>
            <el-button
              link
              type="primary"
              size="small"
              @click="handleOpenReplies(row as any)"
            >
              回帖({{ (row as any).replyCount }})
            </el-button>
            <el-button
              link
              type="danger"
              size="small"
              @click="handleDelete(row as any)"
            >
              删除
            </el-button>
          </template>
        </el-table-column>
        <template #empty>
          <ErrorState v-if="loadError" @retry="loadData" />
          <EmptyState v-else description="暂无论坛帖子数据" />
        </template>
      </el-table>

      <!-- 分页栏 -->
      <div class="pagination-wrapper">
        <el-pagination
          v-model:current-page="queryParam.pageIndex"
          v-model:page-size="queryParam.pageSize"
          :total="total"
          :page-sizes="[10, 20, 50]"
          layout="total, sizes, prev, pager, next, jumper"
          @size-change="loadData"
          @current-change="loadData"
        />
      </div>
    </el-card>

    <!-- 楼层回帖抽屉 -->
    <el-drawer
      v-model="repliesDrawerVisible"
      :title="`回帖楼层治理 - 【${currentTopic?.title}】`"
      size="560px"
    >
      <div v-loading="repliesLoading" class="replies-container">
        <div v-if="replyList.length" class="reply-list">
          <div v-for="(reply, idx) in replyList" :key="reply.id" class="reply-item">
            <div class="reply-header">
              <span class="floor-num">#{{ idx + 1 }} 楼</span>
              <span class="user-name">{{ reply.userName || `用户_${reply.userId.slice(0, 6)}` }}</span>
              <span class="time">{{ reply.createdAt }}</span>
              <el-button
                link
                type="danger"
                size="small"
                class="del-btn"
                @click="handleDeleteReply(reply)"
              >
                删除此楼
              </el-button>
            </div>
            <div class="reply-content">{{ reply.content }}</div>
          </div>
        </div>
        <EmptyState v-else description="该帖子暂无回复楼层" />
      </div>
    </el-drawer>
  </div>
</template>

<script setup lang="ts">
import { ref, reactive, onMounted } from 'vue'
import { Search, Refresh, Download } from '@element-plus/icons-vue'
import { ElMessage, ElMessageBox } from 'element-plus'
import {
  getForumBoardsApi,
  getForumTopicsApi,
  changeForumTopicApi,
  deleteForumTopicApi,
  getForumRepliesPageApi,
  deleteForumReplyApi,
  type ForumBoardItem,
  type ForumTopicItem,
  type ForumTopicQueryRequest,
  type ForumReplyItem
} from '@/api/forum'
import type { GridColumnItem } from '@/components/common/GridColumnSetting.vue'
import { exportToCsv } from '@/utils/export'

const loading = ref(false)
const loadError = ref(false)
const topicList = ref<ForumTopicItem[]>([])
const boardOptions = ref<ForumBoardItem[]>([])
const total = ref(0)

const columns = ref<GridColumnItem[]>([
  { prop: 'board', label: '所属版块', visible: true },
  { prop: 'title', label: '主题标题', visible: true },
  { prop: 'author', label: '发帖作者', visible: true },
  { prop: 'stats', label: '交互数据', visible: true },
  { prop: 'status', label: '状态', visible: true },
  { prop: 'createdAt', label: '发帖时间', visible: true }
])

function isColVisible(prop: string): boolean {
  const item = columns.value.find((c: GridColumnItem) => c.prop === prop)
  return item ? item.visible : true
}

function getBoardName(boardId: string): string {
  const b = boardOptions.value.find(x => x.id === boardId)
  return b ? b.name : '公共讨论区'
}

function handleExport() {
  exportToCsv(topicList.value, [
    { label: '所属版块', prop: 'boardId', formatter: row => row.boardName || getBoardName(row.boardId) },
    { label: '主题标题', prop: 'title' },
    { label: '发帖作者', prop: 'authorName' },
    { label: '浏览量', prop: 'viewCount' },
    { label: '回帖数', prop: 'replyCount' },
    { label: '置顶状态', prop: 'isTop', formatter: row => row.isTop ? '是' : '否' },
    { label: '精华状态', prop: 'isEssence', formatter: row => row.isEssence ? '是' : '否' },
    { label: '发帖时间', prop: 'createdAt' }
  ], '论坛主题帖子台账')
  ElMessage.success('主题数据已成功导出！')
}

const queryParam = reactive<ForumTopicQueryRequest>({
  pageIndex: 1,
  pageSize: 20,
  boardId: undefined,
  status: undefined,
  keyword: ''
})

async function loadData() {
  loading.value = true
  loadError.value = false
  try {
    const res = await getForumTopicsApi(queryParam)
    topicList.value = res.items
    total.value = res.totalCount
  } catch {
    loadError.value = true
  } finally {
    loading.value = false
  }
}

async function loadBoards() {
  try {
    boardOptions.value = await getForumBoardsApi()
  } catch {
    // ignore
  }
}

function handleSearch() {
  queryParam.pageIndex = 1
  loadData()
}

function handleReset() {
  queryParam.boardId = undefined
  queryParam.status = undefined
  queryParam.keyword = ''
  queryParam.pageIndex = 1
  loadData()
}

// 置顶切换
async function handleToggleTop(row: ForumTopicItem) {
  try {
    await changeForumTopicApi(row.id, {
      status: row.status,
      isTop: !row.isTop,
      isEssence: row.isEssence
    })
    ElMessage.success(row.isTop ? '已取消置顶' : '已设为置顶')
    row.isTop = !row.isTop
  } catch (err) {
    console.error(err)
  }
}

// 精华切换
async function handleToggleEssence(row: ForumTopicItem) {
  try {
    await changeForumTopicApi(row.id, {
      status: row.status,
      isTop: row.isTop,
      isEssence: !row.isEssence
    })
    ElMessage.success(row.isEssence ? '已取消精华' : '已设为精华帖')
    row.isEssence = !row.isEssence
  } catch (err) {
    console.error(err)
  }
}

// 删帖
async function handleDelete(row: ForumTopicItem) {
  try {
    await ElMessageBox.confirm(`确认删除帖子「${row.title}」吗？此操作不可恢复！`, '删除确认', {
      type: 'warning',
      confirmButtonText: '确定删除',
      cancelButtonText: '取消'
    })
    await deleteForumTopicApi(row.id)
    ElMessage.success('帖子已成功删除')
    loadData()
  } catch {
    // cancel
  }
}

// 抽屉回帖治理
const repliesDrawerVisible = ref(false)
const repliesLoading = ref(false)
const currentTopic = ref<ForumTopicItem | null>(null)
const replyList = ref<ForumReplyItem[]>([])

async function handleOpenReplies(row: ForumTopicItem) {
  currentTopic.value = row
  repliesDrawerVisible.value = true
  repliesLoading.value = true
  try {
    const res = await getForumRepliesPageApi({ topicId: row.id, pageIndex: 1, pageSize: 100 })
    replyList.value = res.items
  } catch {
    replyList.value = []
  } finally {
    repliesLoading.value = false
  }
}

async function handleDeleteReply(reply: ForumReplyItem) {
  try {
    await ElMessageBox.confirm('确认删除该楼层回帖吗？', '删除确认', { type: 'warning' })
    await deleteForumReplyApi(reply.id)
    ElMessage.success('回帖已删除')
    if (currentTopic.value) {
      handleOpenReplies(currentTopic.value)
      currentTopic.value.replyCount = Math.max(0, currentTopic.value.replyCount - 1)
    }
  } catch {
    // cancel
  }
}

onMounted(() => {
  loadBoards()
  loadData()
})
</script>

<style scoped lang="scss">
.forum-topic-container {
  display: flex;
  flex-direction: column;
  gap: 14px;

  .search-card {
    :deep(.el-card__body) {
      padding-bottom: 2px;
    }
  }

  .table-card {
    .table-toolbar {
      display: flex;
      justify-content: space-between;
      align-items: center;
      margin-bottom: 14px;

      .toolbar-title {
        display: flex;
        flex-direction: column;
        gap: 3px;

        .main-title {
          font-size: 15px;
          font-weight: 600;
          color: var(--el-text-color-primary);
        }

        .sub-title {
          font-size: 12px;
          color: var(--el-text-color-secondary);
        }
      }

      .toolbar-actions {
        display: flex;
        align-items: center;
        gap: 10px;
      }
    }

    .topic-title-cell {
      display: flex;
      align-items: center;
      gap: 6px;

      .flag-tag {
        font-size: 11px;
        padding: 0 4px;
        height: 20px;
      }

      .title-text {
        font-weight: 500;
      }
    }

    .stat-counts {
      display: flex;
      justify-content: center;
      gap: 8px;
      font-size: 12px;
      color: var(--el-text-color-secondary);

      b {
        color: var(--el-text-color-primary);
      }
    }

    .pagination-wrapper {
      margin-top: 14px;
      display: flex;
      justify-content: flex-end;
    }
  }

  .replies-container {
    min-height: 200px;

    .reply-list {
      display: flex;
      flex-direction: column;
      gap: 12px;

      .reply-item {
        padding: 10px 12px;
        background-color: var(--el-fill-color-light);
        border-radius: 6px;

        .reply-header {
          display: flex;
          align-items: center;
          gap: 10px;
          font-size: 12px;
          margin-bottom: 6px;

          .floor-num {
            font-weight: 700;
            color: var(--el-color-primary);
          }

          .user-name {
            font-weight: 500;
            color: var(--el-text-color-primary);
          }

          .time {
            color: var(--el-text-color-placeholder);
          }

          .del-btn {
            margin-left: auto;
          }
        }

        .reply-content {
          font-size: 13px;
          color: var(--el-text-color-regular);
          line-height: 1.5;
        }
      }
    }
  }
}
</style>
