<template>
  <div class="chat-container">
    <div class="page-header">
      <div class="header-info">
        <h2 class="page-title">即时聊天与会话治理</h2>
        <p class="page-desc">私聊、群聊、聊天室会话及消息流水审计</p>
      </div>
    </div>

    <el-card shadow="never" class="search-card">
      <el-form :inline="true" :model="queryParam" class="search-form">
        <el-form-item label="会话检索">
          <el-input
            v-model="queryParam.keyword"
            placeholder="搜索会话名称"
            clearable
            style="width: 200px"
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
    </el-card>

    <el-card shadow="never" class="table-card">
      <div style="display:flex;justify-content:flex-end;margin-bottom:8px">
        <GridColumnSetting grid-key="social-chat-index" :columns="columns" @change="columns = $event" />
      </div>
      <el-table
        v-loading="loading"
        :data="tableData"
        border
        stripe
        style="width: 100%;"
      >
        <el-table-column v-if="isColVisible('会话实体')" label="会话实体" min-width="200">
          <template #default="{ row }">
            <div class="session-meta-cell">
              <el-avatar :size="32" :src="(row as any).avatar || defaultAvatar" />
              <div class="session-info-text">
                <span class="session-name">{{ (row as any).name }}</span>
                <span class="session-id">{{ (row as any).id }}</span>
              </div>
            </div>
          </template>
        </el-table-column>

        <el-table-column v-if="isColVisible('type')" prop="type" label="类型" width="110" align="center">
          <template #default="{ row }">
            <el-tag :type="(row as any).type === 'room' ? 'danger' : (row as any).type === 'group' ? 'warning' : 'primary'" size="small">
              {{ (row as any).type === 'room' ? '公共聊天室' : (row as any).type === 'group' ? '多人群聊' : '点对点私聊' }}
            </el-tag>
          </template>
        </el-table-column>

        <el-table-column v-if="isColVisible('公开关联')" label="公开 / 关联" width="130" align="center">
          <template #default="{ row }">
            <div v-if="(row as any).type === 'room'">
              <el-tag size="small" :type="(row as any).isPublic ? 'success' : 'info'">
                {{ (row as any).isPublic ? '公开目录' : '私密房间' }}
              </el-tag>
              <div v-if="(row as any).bizType" class="sub-biz-tag">
                {{ (row as any).bizType === 'forum_board' ? '社区版块' : (row as any).bizType }}
              </div>
            </div>
            <span v-else class="text-muted">-</span>
          </template>
        </el-table-column>

        <el-table-column v-if="isColVisible('规模统计')" label="规模统计" width="140" align="center">
          <template #default="{ row }">
            <span class="stat-text">
              成员 <b>{{ (row as any).memberCount }}</b> · 消息 <b>{{ (row as any).messageCount }}</b>
            </span>
          </template>
        </el-table-column>

        <el-table-column v-if="isColVisible('最后发言')" label="最后发言" min-width="220">
          <template #default="{ row }">
            <div class="last-msg-box">
              <span class="msg-content">{{ (row as any).lastMessageContent || '-' }}</span>
              <span class="msg-time">{{ (row as any).lastMessageAt || (row as any).createdAt }}</span>
            </div>
          </template>
        </el-table-column>

        <el-table-column v-if="isColVisible('createdAt')" prop="createdAt" label="创建时间" width="160" align="center" />

        <el-table-column label="操作" width="160" align="center" fixed="right">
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
          <ErrorState v-if="loadError" @retry="loadData" />
          <EmptyState v-else description="暂无符合条件的即时聊天会话" />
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

    <!-- 抽屉：会话消息流水审计 -->
    <el-drawer
      v-model="msgDrawerVisible"
      :title="`[${activeSession?.name || ''}] 会话消息审计`"
      size="680px"
      destroy-on-close
    >
      <div class="drawer-header-actions">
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
        style="width: 100%; margin-top: 12px;"
      >
        <el-table-column label="发言人" width="130">
          <template #default="{ row }">
            <div class="user-meta-cell">
              <el-avatar :size="24" :src="(row as any).senderAvatar || defaultAvatar" />
              <span class="user-name">{{ (row as any).senderName }}</span>
            </div>
          </template>
        </el-table-column>

        <el-table-column prop="messageType" label="类型" width="75" align="center">
          <template #default="{ row }">
            <el-tag size="small" type="info">{{ (row as any).messageType }}</el-tag>
          </template>
        </el-table-column>

        <el-table-column label="消息正文" min-width="220">
          <template #default="{ row }">
            <div v-if="(row as any).messageType === 'image'" class="msg-img-box">
              <el-image
                :src="(row as any).fileUrl || (row as any).content"
                :preview-src-list="[(row as any).fileUrl || (row as any).content]"
                preview-teleported
                fit="cover"
                style="width: 50px; height: 50px; border-radius: var(--pems-radius-sm);"
              />
            </div>
            <span v-else class="text-break">{{ (row as any).content }}</span>
          </template>
        </el-table-column>

        <el-table-column prop="createdAt" label="发送时间" width="150" align="center" />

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
          <ErrorState v-if="msgLoadError" @retry="loadMessages" />
          <EmptyState v-else description="该会话暂无发言记录" />
        </template>
      </el-table>

      <!-- 消息分页 -->
      <PaginationBar
        :page-index="msgQueryParam.pageIndex ?? 1"
        :page-size="msgQueryParam.pageSize ?? 20"
        :total="msgTotal"
        @change="handleMsgPageChange"
        @refresh="loadMessages"
      />
    </el-drawer>
  </div>
</template>

<script setup lang="ts">
import GridColumnSetting, { type GridColumnItem } from '@/components/common/GridColumnSetting.vue'
import PaginationBar from '@/components/common/PaginationBar.vue'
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

import defaultAvatar from '@/assets/default-avatar.svg'

const loading = ref<boolean>(false)
const loadError = ref<boolean>(false)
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
const msgLoadError = ref<boolean>(false)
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
  loadError.value = false
  try {
    const res = await getAdminChatSessionsApi(queryParam)
    tableData.value = res.items
    total.value = res.totalCount
  } catch {
    loadError.value = true
  } finally {
    loading.value = false
  }
}

function handlePageChange(page: { pageIndex: number; pageSize: number }) {
  queryParam.pageIndex = page.pageIndex
  queryParam.pageSize = page.pageSize
  loadData()
}

function handleMsgPageChange(page: { pageIndex: number; pageSize: number }) {
  msgQueryParam.pageIndex = page.pageIndex
  msgQueryParam.pageSize = page.pageSize
  loadMessages()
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
  msgLoadError.value = false
  try {
    const res = await getAdminChatMessagesApi(msgQueryParam)
    messageList.value = res.items
    msgTotal.value = res.totalCount
  } catch {
    msgLoadError.value = true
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

const columns = ref<GridColumnItem[]>([
  { prop: '会话实体', label: '会话实体', visible: true },
  { prop: 'type', label: '类型', visible: true },
  { prop: '公开关联', label: '公开 / 关联', visible: true },
  { prop: '规模统计', label: '规模统计', visible: true },
  { prop: '最后发言', label: '最后发言', visible: true },
  { prop: 'createdAt', label: '创建时间', visible: true },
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
.chat-container {
  display: flex;
  flex-direction: column;
  gap: 16px;

  .search-card {
    :deep(.el-card__body) {
      padding-bottom: 2px;
    }
  }

  .table-card {
    .session-meta-cell {
      display: flex;
      align-items: center;
      gap: 10px;

      .session-info-text {
        display: flex;
        flex-direction: column;
        line-height: 1.3;

        .session-name {
          font-size: 13px;
          font-weight: 500;
          color: var(--el-text-color-primary);
        }

        .session-id {
          font-size: 11px;
          color: var(--el-text-color-placeholder);
          font-family: monospace;
        }
      }
    }

    .last-msg-box {
      display: flex;
      flex-direction: column;
      line-height: 1.4;

      .msg-content {
        font-size: 12px;
        color: var(--el-text-color-regular);
        overflow: hidden;
        text-overflow: ellipsis;
        white-space: nowrap;
      }

      .msg-time {
        font-size: 11px;
        color: var(--el-text-color-placeholder);
      }
    }

    .sub-biz-tag {
      font-size: 11px;
      color: var(--el-text-color-secondary);
      margin-top: 2px;
    }

    .stat-text {
      font-size: 12px;
      color: var(--el-text-color-regular);
    }

    .pagination-container {
      margin-top: 16px;
      display: flex;
      justify-content: flex-end;
    }
  }

  .drawer-header-actions {
    display: flex;
    justify-content: space-between;
    align-items: center;
  }

  .user-meta-cell {
    display: flex;
    align-items: center;
    gap: 6px;

    .user-name {
      font-size: 12px;
      font-weight: 500;
      color: var(--el-text-color-primary);
    }
  }

  .text-break {
    font-size: 12px;
    word-break: break-all;
    color: var(--el-text-color-regular);
  }

  .text-muted {
    font-size: 12px;
    color: var(--el-text-color-placeholder);
  }
}
</style>

