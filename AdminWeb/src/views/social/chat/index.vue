<template>
  <div class="chat-container">
    <!-- 头部信息 -->
    <div class="page-header">
      <div class="header-info">
        <h2 class="page-title">即时聊天与会话治理 (Chat)</h2>
        <p class="page-desc">对齐 Core Chat 模块，统一监管私聊、群聊、聊天室会话及消息流水审计</p>
      </div>
      <div class="header-actions">
        <el-button :icon="Refresh" @click="loadData">刷新</el-button>
      </div>
    </div>

    <!-- 筛选区 -->
    <div class="filter-section">
      <el-form :inline="true" :model="queryParam" class="filter-form">
        <el-form-item label="关键字">
          <el-input
            v-model="queryParam.keyword"
            placeholder="搜索会话名称"
            clearable
            style="width: 220px"
            @keyup.enter="handleSearch"
          />
        </el-form-item>
        <el-form-item label="会话类型">
          <el-select
            v-model="queryParam.type"
            placeholder="全部类型"
            clearable
            style="width: 140px"
          >
            <el-option label="私聊 (Private)" value="private" />
            <el-option label="群聊 (Group)" value="group" />
            <el-option label="聊天室 (Room)" value="room" />
          </el-select>
        </el-form-item>
        <el-form-item>
          <el-button type="primary" :icon="Search" @click="handleSearch">查询</el-button>
          <el-button :icon="Refresh" @click="handleReset">重置</el-button>
        </el-form-item>
      </el-form>
    </div>

    <!-- 表格区 -->
    <div class="table-wrapper">
      <el-table
        v-loading="loading"
        :data="tableData"
        border
        stripe
        class="compact-table"
      >
        <el-table-column label="会话实体" min-width="220">
          <template #default="{ row }">
            <div class="session-meta-cell">
              <el-avatar :size="32" :src="row.avatar || defaultAvatar" />
              <div class="session-info-text">
                <span class="font-medium text-gray-900">{{ row.name }}</span>
                <span class="text-xs text-gray-400 font-mono">{{ row.id }}</span>
              </div>
            </div>
          </template>
        </el-table-column>

        <el-table-column prop="type" label="类型" width="110" align="center">
          <template #default="{ row }">
            <el-tag :type="row.type === 'room' ? 'danger' : row.type === 'group' ? 'warning' : 'primary'" size="small">
              {{ row.type === 'room' ? '公共聊天室' : row.type === 'group' ? '多人群聊' : '点对点私聊' }}
            </el-tag>
          </template>
        </el-table-column>

        <el-table-column label="公开 / 关联" width="140" align="center">
          <template #default="{ row }">
            <div v-if="row.type === 'room'">
              <el-tag size="small" :type="row.isPublic ? 'success' : 'info'">
                {{ row.isPublic ? '公开目录' : '私密房间' }}
              </el-tag>
              <div v-if="row.bizType" class="text-xs text-gray-500 mt-1">
                {{ row.bizType === 'forum_board' ? '社区版块' : row.bizType }}
              </div>
            </div>
            <span v-else class="text-xs text-gray-400">-</span>
          </template>
        </el-table-column>

        <el-table-column label="规模统计" width="140" align="center">
          <template #default="{ row }">
            <span class="text-xs text-gray-700">
              成员 <b>{{ row.memberCount }}</b> · 消息 <b>{{ row.messageCount }}</b>
            </span>
          </template>
        </el-table-column>

        <el-table-column label="最后发言" min-width="240">
          <template #default="{ row }">
            <div class="last-msg-box">
              <span class="text-xs text-gray-800 truncate block">{{ row.lastMessageContent || '-' }}</span>
              <span class="text-xs text-gray-400">{{ row.lastMessageAt || row.createdAt }}</span>
            </div>
          </template>
        </el-table-column>

        <el-table-column prop="createdAt" label="创建时间" width="155" />

        <el-table-column label="操作" width="170" fixed="right">
          <template #default="{ row }">
            <el-button
              type="primary"
              link
              size="small"
              @click="handleAuditMessages(row as any)"
            >
              消息审计
            </el-button>
            <el-button
              type="danger"
              link
              size="small"
              @click="handleDeleteSession(row as any)"
            >
              解散会话
            </el-button>
          </template>
        </el-table-column>

        <template #empty>
          <EmptyState description="暂无符合条件的即时聊天会话" />
        </template>
      </el-table>

      <!-- 分页栏 -->
      <div class="pagination-container">
        <el-pagination
          v-model:current-page="queryParam.pageIndex"
          v-model:page-size="queryParam.pageSize"
          :page-sizes="[10, 20, 50]"
          layout="total, sizes, prev, pager, next, jumper"
          :total="total"
          @size-change="loadData"
          @current-change="loadData"
        />
      </div>
    </div>

    <!-- 抽屉：会话消息流水审计 -->
    <el-drawer
      v-model="msgDrawerVisible"
      :title="`[${activeSession?.name || ''}] 会话消息审计`"
      size="680px"
      destroy-on-close
    >
      <div class="drawer-header-actions mb-4 flex justify-between items-center">
        <el-input
          v-model="msgQueryParam.keyword"
          placeholder="搜索消息正文 / 发言人"
          clearable
          size="small"
          style="width: 240px"
          @keyup.enter="loadMessages"
        />
        <el-button size="small" :icon="Refresh" :loading="msgLoading" @click="loadMessages">
          刷新消息
        </el-button>
      </div>

      <el-table
        v-loading="msgLoading"
        :data="messageList"
        border
        stripe
        size="small"
        class="message-table"
      >
        <el-table-column label="发言人" width="130">
          <template #default="{ row }">
            <div class="user-meta-cell">
              <el-avatar :size="24" :src="row.senderAvatar || defaultAvatar" />
              <span class="text-xs font-medium text-gray-800">{{ row.senderName }}</span>
            </div>
          </template>
        </el-table-column>

        <el-table-column prop="messageType" label="类型" width="75" align="center">
          <template #default="{ row }">
            <el-tag size="small" type="info">{{ row.messageType }}</el-tag>
          </template>
        </el-table-column>

        <el-table-column label="消息正文" min-width="220">
          <template #default="{ row }">
            <div v-if="row.messageType === 'image'" class="msg-img-box">
              <el-image
                :src="row.fileUrl || row.content"
                :preview-src-list="[row.fileUrl || row.content]"
                preview-teleported
                fit="cover"
                style="width: 50px; height: 50px; border-radius: 4px;"
              />
            </div>
            <span v-else class="text-xs text-gray-800 break-words">{{ row.content }}</span>
          </template>
        </el-table-column>

        <el-table-column prop="createdAt" label="发送时间" width="150" />

        <el-table-column label="操作" width="80" align="center">
          <template #default="{ row }">
            <el-button
              type="danger"
              link
              size="small"
              @click="handleDeleteMessage(row as any)"
            >
              删除
            </el-button>
          </template>
        </el-table-column>

        <template #empty>
          <EmptyState description="该会话暂无发言记录" />
        </template>
      </el-table>

      <!-- 消息分页 -->
      <div class="pagination-container mt-4 flex justify-end">
        <el-pagination
          v-model:current-page="msgQueryParam.pageIndex"
          v-model:page-size="msgQueryParam.pageSize"
          layout="total, prev, pager, next"
          :total="msgTotal"
          @current-change="loadMessages"
        />
      </div>
    </el-drawer>
  </div>
</template>

<script setup lang="ts">
import { ref, reactive, onMounted } from 'vue'
import { Search, Refresh } from '@element-plus/icons-vue'
import { ElMessage, ElMessageBox } from 'element-plus'
import {
  getAdminChatSessionsApi,
  deleteAdminChatSessionApi,
  getAdminChatMessagesApi,
  deleteAdminChatMessageApi,
  type AdminChatSessionItem,
  type AdminChatSessionQuery,
  type AdminChatMessageItem,
  type AdminChatMessageQuery
} from '@/api/chat'

const defaultAvatar = 'https://images.unsplash.com/photo-1535713875002-d1d0cf377fde?w=120&q=80'

const loading = ref<boolean>(false)
const tableData = ref<AdminChatSessionItem[]>([])
const total = ref<number>(0)

const queryParam = reactive<AdminChatSessionQuery>({
  pageIndex: 1,
  pageSize: 20,
  keyword: '',
  type: undefined
})

// 消息审计抽屉
const msgDrawerVisible = ref<boolean>(false)
const msgLoading = ref<boolean>(false)
const activeSession = ref<AdminChatSessionItem | null>(null)
const messageList = ref<AdminChatMessageItem[]>([])
const msgTotal = ref<number>(0)
const msgQueryParam = reactive<AdminChatMessageQuery>({
  pageIndex: 1,
  pageSize: 20,
  sessionId: undefined,
  keyword: ''
})

async function loadData() {
  loading.value = true
  try {
    const res = await getAdminChatSessionsApi(queryParam)
    tableData.value = res.items
    total.value = res.totalCount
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
  queryParam.type = undefined
  handleSearch()
}

function handleDeleteSession(row: AdminChatSessionItem) {
  ElMessageBox.confirm(`确定要彻底解散/删除会话 "${row.name}" 吗？该会话下全部消息将一并清理。`, '解散确认', {
    confirmButtonText: '确定解散',
    cancelButtonText: '取消',
    type: 'warning'
  }).then(async () => {
    await deleteAdminChatSessionApi(row.id)
    ElMessage.success('会话已解散移除')
    await loadData()
  })
}

async function handleAuditMessages(row: AdminChatSessionItem) {
  activeSession.value = row
  msgQueryParam.sessionId = row.id
  msgQueryParam.pageIndex = 1
  msgQueryParam.keyword = ''
  msgDrawerVisible.value = true
  await loadMessages()
}

async function loadMessages() {
  if (!activeSession.value) return
  msgLoading.value = true
  try {
    const res = await getAdminChatMessagesApi(msgQueryParam)
    messageList.value = res.items
    msgTotal.value = res.totalCount
  } finally {
    msgLoading.value = false
  }
}

function handleDeleteMessage(row: AdminChatMessageItem) {
  ElMessageBox.confirm(`确定要删除此条违规发言吗？`, '删除确认', {
    confirmButtonText: '确定删除',
    cancelButtonText: '取消',
    type: 'warning'
  }).then(async () => {
    await deleteAdminChatMessageApi(row.id)
    ElMessage.success('消息已删除')
    await loadMessages()
    if (activeSession.value) {
      activeSession.value.messageCount = Math.max(0, activeSession.value.messageCount - 1)
    }
  })
}

onMounted(() => {
  loadData()
})
</script>

<style scoped lang="scss">
.chat-container {
  padding: 20px;
  background-color: #ffffff;
  border-radius: 6px;
  border: 1px solid #e5e7eb;

  .page-header {
    display: flex;
    justify-content: space-between;
    align-items: flex-start;
    margin-bottom: 16px;
    padding-bottom: 16px;
    border-bottom: 1px solid #f3f4f6;

    .header-info {
      .page-title {
        font-size: 18px;
        font-weight: 600;
        color: #111827;
        margin: 0 0 4px;
      }
      .page-desc {
        font-size: 13px;
        color: #6b7280;
        margin: 0;
      }
    }
  }

  .filter-section {
    margin-bottom: 16px;
    background-color: #f9fafb;
    padding: 12px 16px 0;
    border-radius: 4px;

    .filter-form {
      .el-form-item {
        margin-bottom: 12px;
      }
    }
  }

  .table-wrapper {
    .compact-table {
      width: 100%;
    }

    .session-meta-cell {
      display: flex;
      align-items: center;
      gap: 10px;

      .session-info-text {
        display: flex;
        flex-direction: column;
        line-height: 1.3;
      }
    }

    .last-msg-box {
      line-height: 1.4;
    }

    .pagination-container {
      margin-top: 16px;
      display: flex;
      justify-content: flex-end;
    }
  }
}

.user-meta-cell {
  display: flex;
  align-items: center;
  gap: 6px;
}
</style>
