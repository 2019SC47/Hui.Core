<template>
  <div class="social-container">
    <!-- 头部信息 -->
    <div class="page-header">
      <div class="header-info">
        <h2 class="page-title">社交与好友关系治理 (Social)</h2>
        <p class="page-desc">对齐 Core Social 模块，监管平台用户定向好友拓扑网络、双向关系与好友申请审计</p>
      </div>
      <div class="header-actions">
        <el-button :icon="Refresh" @click="handleRefreshCurrent">刷新</el-button>
      </div>
    </div>

    <!-- 标签页切换 -->
    <el-tabs v-model="activeTab" type="card" class="social-tabs" @tab-change="handleTabChange">
      <!-- Tab 1: 好友关系网络 -->
      <el-tab-pane label="好友关系拓扑网络" name="friends">
        <!-- 筛选区 -->
        <div class="filter-section">
          <el-form :inline="true" :model="friendQuery" class="filter-form">
            <el-form-item label="关键字">
              <el-input
                v-model="friendQuery.keyword"
                placeholder="搜索用户姓名 / 好友备注"
                clearable
                style="width: 220px"
                @keyup.enter="loadFriends"
              />
            </el-form-item>
            <el-form-item>
              <el-button type="primary" :icon="Search" @click="loadFriends">查询</el-button>
              <el-button :icon="Refresh" @click="resetFriendQuery">重置</el-button>
            </el-form-item>
          </el-form>
        </div>

        <!-- 好友关系表格 -->
        <div class="table-wrapper">
          <el-table
            v-loading="friendLoading"
            :data="friendList"
            border
            stripe
            class="compact-table"
          >
            <el-table-column label="所属用户 (主体)" min-width="180">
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

            <el-table-column label="关联方向" width="90" align="center">
              <template #default>
                <el-tag size="small" type="info">→</el-tag>
              </template>
            </el-table-column>

            <el-table-column label="目标好友 (客体)" min-width="180">
              <template #default="{ row }">
                <div class="user-meta-cell">
                  <el-avatar :size="28" :src="row.friendAvatar || defaultAvatar" />
                  <div class="user-info-text">
                    <span class="font-medium text-gray-900">{{ row.friendName }}</span>
                    <span class="text-xs text-gray-400 font-mono">{{ row.friendId.substring(0, 8) }}...</span>
                  </div>
                </div>
              </template>
            </el-table-column>

            <el-table-column prop="remark" label="专属备注" width="130">
              <template #default="{ row }">
                <span v-if="row.remark" class="text-gray-800 font-medium">{{ row.remark }}</span>
                <span v-else class="text-xs text-gray-400">无备注</span>
              </template>
            </el-table-column>

            <el-table-column prop="groupName" label="联系人分组" width="120" align="center">
              <template #default="{ row }">
                <el-tag v-if="row.groupName" size="small" type="primary">{{ row.groupName }}</el-tag>
                <span v-else class="text-xs text-gray-400">默认分组</span>
              </template>
            </el-table-column>

            <el-table-column prop="createdAt" label="建立时间" width="160" />

            <el-table-column label="管理操作" width="130" fixed="right" align="center">
              <template #default="{ row }">
                <el-button
                  type="danger"
                  link
                  size="small"
                  @click="handleRemoveFriend(row as any)"
                >
                  解除好友关系
                </el-button>
              </template>
            </el-table-column>

            <template #empty>
              <EmptyState description="暂无符合条件的好友关系记录" />
            </template>
          </el-table>

          <!-- 分页 -->
          <div class="pagination-container">
            <el-pagination
              v-model:current-page="friendQuery.pageIndex"
              v-model:page-size="friendQuery.pageSize"
              :page-sizes="[10, 20, 50]"
              layout="total, sizes, prev, pager, next, jumper"
              :total="friendTotal"
              @size-change="loadFriends"
              @current-change="loadFriends"
            />
          </div>
        </div>
      </el-tab-pane>

      <!-- Tab 2: 好友申请记录 -->
      <el-tab-pane label="好友申请流转审计" name="requests">
        <!-- 筛选区 -->
        <div class="filter-section">
          <el-form :inline="true" :model="requestQuery" class="filter-form">
            <el-form-item label="申请状态">
              <el-select
                v-model="requestQuery.status"
                placeholder="全部状态"
                clearable
                style="width: 140px"
              >
                <el-option label="待处理 (Pending)" :value="0" />
                <el-option label="已同意 (Accepted)" :value="1" />
                <el-option label="已拒绝 (Rejected)" :value="2" />
              </el-select>
            </el-form-item>
            <el-form-item>
              <el-button type="primary" :icon="Search" @click="loadRequests">查询</el-button>
              <el-button :icon="Refresh" @click="resetRequestQuery">重置</el-button>
            </el-form-item>
          </el-form>
        </div>

        <!-- 申请表格 -->
        <div class="table-wrapper">
          <el-table
            v-loading="requestLoading"
            :data="requestList"
            border
            stripe
            class="compact-table"
          >
            <el-table-column label="发起人" min-width="160">
              <template #default="{ row }">
                <div class="user-meta-cell">
                  <el-avatar :size="28" :src="row.fromUserAvatar || defaultAvatar" />
                  <div class="user-info-text">
                    <span class="font-medium text-gray-900">{{ row.fromUserName }}</span>
                    <span class="text-xs text-gray-400 font-mono">{{ row.fromUserId.substring(0, 8) }}...</span>
                  </div>
                </div>
              </template>
            </el-table-column>

            <el-table-column label="接收人" min-width="160">
              <template #default="{ row }">
                <div class="user-meta-cell">
                  <el-avatar :size="28" :src="row.toUserAvatar || defaultAvatar" />
                  <div class="user-info-text">
                    <span class="font-medium text-gray-900">{{ row.toUserName }}</span>
                    <span class="text-xs text-gray-400 font-mono">{{ row.toUserId.substring(0, 8) }}...</span>
                  </div>
                </div>
              </template>
            </el-table-column>

            <el-table-column prop="message" label="申请附言 / 留言" min-width="220">
              <template #default="{ row }">
                <span v-if="row.message" class="text-xs text-gray-800">{{ row.message }}</span>
                <span v-else class="text-xs text-gray-400">无留言</span>
              </template>
            </el-table-column>

            <el-table-column prop="status" label="流转状态" width="110" align="center">
              <template #default="{ row }">
                <el-tag
                  :type="row.status === 1 ? 'success' : row.status === 2 ? 'danger' : 'warning'"
                  size="small"
                >
                  {{ row.status === 1 ? '已同意' : row.status === 2 ? '已拒绝' : '待处理' }}
                </el-tag>
              </template>
            </el-table-column>

            <el-table-column prop="createdAt" label="申请时间" width="160" />
            <el-table-column prop="handledAt" label="处理时间" width="160">
              <template #default="{ row }">
                <span>{{ row.handledAt || '-' }}</span>
              </template>
            </el-table-column>

            <template #empty>
              <EmptyState description="暂无好友申请流转记录" />
            </template>
          </el-table>

          <!-- 分页 -->
          <div class="pagination-container">
            <el-pagination
              v-model:current-page="requestQuery.pageIndex"
              v-model:page-size="requestQuery.pageSize"
              :page-sizes="[10, 20, 50]"
              layout="total, sizes, prev, pager, next, jumper"
              :total="requestTotal"
              @size-change="loadRequests"
              @current-change="loadRequests"
            />
          </div>
        </div>
      </el-tab-pane>
    </el-tabs>
  </div>
</template>

<script setup lang="ts">
import { ref, reactive, onMounted } from 'vue'
import { Search, Refresh } from '@element-plus/icons-vue'
import { ElMessage, ElMessageBox } from 'element-plus'
import {
  getAdminFriendsApi,
  deleteAdminFriendApi,
  getAdminFriendRequestsApi,
  type AdminFriendItem,
  type AdminFriendQueryRequest,
  type AdminFriendRequestItem,
  type AdminFriendRequestQuery
} from '@/api/social'

const defaultAvatar = 'https://images.unsplash.com/photo-1535713875002-d1d0cf377fde?w=120&q=80'

const activeTab = ref<'friends' | 'requests'>('friends')

// Tab 1: Friends
const friendLoading = ref<boolean>(false)
const friendList = ref<AdminFriendItem[]>([])
const friendTotal = ref<number>(0)
const friendQuery = reactive<AdminFriendQueryRequest>({
  pageIndex: 1,
  pageSize: 20,
  keyword: ''
})

// Tab 2: Requests
const requestLoading = ref<boolean>(false)
const requestList = ref<AdminFriendRequestItem[]>([])
const requestTotal = ref<number>(0)
const requestQuery = reactive<AdminFriendRequestQuery>({
  pageIndex: 1,
  pageSize: 20,
  status: undefined
})

async function loadFriends() {
  friendLoading.value = true
  try {
    const res = await getAdminFriendsApi(friendQuery)
    friendList.value = res.items
    friendTotal.value = res.totalCount
  } finally {
    friendLoading.value = false
  }
}

function resetFriendQuery() {
  friendQuery.keyword = ''
  friendQuery.pageIndex = 1
  loadFriends()
}

function handleRemoveFriend(row: AdminFriendItem) {
  ElMessageBox.confirm(
    `确定要解除 "${row.userName}" 与 "${row.friendName}" 之间的好友关系吗？此操作将同步级联清理双方记录。`,
    '解除确认',
    {
      confirmButtonText: '确定解除',
      cancelButtonText: '取消',
      type: 'warning'
    }
  ).then(async () => {
    await deleteAdminFriendApi(row.userId, row.friendId)
    ElMessage.success('好友关系已解除')
    await loadFriends()
  })
}

async function loadRequests() {
  requestLoading.value = true
  try {
    const res = await getAdminFriendRequestsApi(requestQuery)
    requestList.value = res.items
    requestTotal.value = res.totalCount
  } finally {
    requestLoading.value = false
  }
}

function resetRequestQuery() {
  requestQuery.status = undefined
  requestQuery.pageIndex = 1
  loadRequests()
}

function handleTabChange(tabName: string | number) {
  if (tabName === 'friends') {
    loadFriends()
  } else {
    loadRequests()
  }
}

function handleRefreshCurrent() {
  if (activeTab.value === 'friends') {
    loadFriends()
  } else {
    loadRequests()
  }
}

onMounted(() => {
  loadFriends()
})
</script>

<style scoped lang="scss">
.social-container {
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

  .social-tabs {
    margin-top: 8px;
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

    .pagination-container {
      margin-top: 16px;
      display: flex;
      justify-content: flex-end;
    }
  }
}
</style>
