<template>
  <div class="login-log-container">
    <!-- 顶部过滤栏 -->
    <div class="filter-card">
      <el-form :inline="true" :model="queryParam" class="filter-form">
        <el-form-item label="账号">
          <el-input
            v-model="queryParam.account"
            placeholder="按账号模糊查询"
            clearable
            style="width: 180px"
            @keyup.enter="handleSearch"
          />
        </el-form-item>
        <el-form-item label="登录端">
          <el-select
            v-model="queryParam.platform"
            placeholder="全部端"
            clearable
            style="width: 140px"
            @change="handleSearch"
          >
            <el-option label="用户端 (public)" :value="LoginPlatforms.Public" />
            <el-option label="内部端 (internal)" :value="LoginPlatforms.Internal" />
          </el-select>
        </el-form-item>
        <el-form-item label="结果">
          <el-select
            v-model="queryParam.success"
            placeholder="全部"
            clearable
            style="width: 120px"
            @change="handleSearch"
          >
            <el-option label="成功" :value="true" />
            <el-option label="失败" :value="false" />
          </el-select>
        </el-form-item>
        <el-form-item label="时间范围">
          <el-date-picker
            v-model="dateRange"
            type="datetimerange"
            range-separator="至"
            start-placeholder="开始时间"
            end-placeholder="结束时间"
            value-format="YYYY-MM-DD HH:mm:ss"
            style="width: 340px"
            @change="handleSearch"
          />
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
          <span class="main-title">登录日志 (sys_login_log)</span>
          <span class="sub-title">记录用户端与内部端登录行为，用于安全审计与异常排查</span>
        </div>
        <el-button :icon="Refresh" circle @click="loadData" />
      </div>

      <el-table v-loading="loading" :data="tableData" border style="width: 100%">
        <el-table-column prop="createdAt" label="登录时间" width="170" align="center" />
        <el-table-column prop="account" label="账号" width="140" show-overflow-tooltip />
        <el-table-column prop="platform" label="登录端" width="120" align="center">
          <template #default="{ row }">
            <el-tag size="small" :type="row.platform === LoginPlatforms.Internal ? 'warning' : 'primary'">
              {{ row.platform }}
            </el-tag>
          </template>
        </el-table-column>
        <el-table-column prop="success" label="结果" width="90" align="center">
          <template #default="{ row }">
            <el-tag size="small" :type="row.success ? 'success' : 'danger'" effect="plain">
              {{ row.success ? '成功' : '失败' }}
            </el-tag>
          </template>
        </el-table-column>
        <el-table-column prop="failureReason" label="失败原因" min-width="180" show-overflow-tooltip>
          <template #default="{ row }">{{ row.failureReason || '-' }}</template>
        </el-table-column>
        <el-table-column prop="ip" label="IP 地址" width="150" align="center">
          <template #default="{ row }">{{ row.ip || '-' }}</template>
        </el-table-column>
        <el-table-column prop="userId" label="用户 ID" width="250" show-overflow-tooltip>
          <template #default="{ row }">
            <code v-if="row.userId" class="id-code">{{ row.userId }}</code>
            <span v-else>-</span>
          </template>
        </el-table-column>
        <el-table-column prop="userAgent" label="User-Agent" min-width="240" show-overflow-tooltip />
        <el-table-column label="操作" width="90" fixed="right" align="center">
          <template #default="{ row }">
            <el-button type="primary" link size="small" @click="handleViewDetail(row as any)">
              详情
            </el-button>
          </template>
        </el-table-column>
        <template #empty>
          <ErrorState v-if="loadError" @retry="loadData" />
          <EmptyState v-else description="暂无登录日志" />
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

    <!-- 详情抽屉 -->
    <el-drawer v-model="detailVisible" title="登录日志详情" size="480px">
      <div v-if="currentLog" class="detail-content">
        <el-descriptions :column="1" border size="default">
          <el-descriptions-item label="日志 ID">{{ currentLog.id }}</el-descriptions-item>
          <el-descriptions-item label="登录时间">{{ currentLog.createdAt }}</el-descriptions-item>
          <el-descriptions-item label="账号">{{ currentLog.account }}</el-descriptions-item>
          <el-descriptions-item label="登录端">
            <el-tag size="small" :type="currentLog.platform === LoginPlatforms.Internal ? 'warning' : 'primary'">
              {{ currentLog.platform }}
            </el-tag>
          </el-descriptions-item>
          <el-descriptions-item label="登录结果">
            <el-tag size="small" :type="currentLog.success ? 'success' : 'danger'" effect="plain">
              {{ currentLog.success ? '成功' : '失败' }}
            </el-tag>
          </el-descriptions-item>
          <el-descriptions-item label="失败原因">
            {{ currentLog.failureReason || '无' }}
          </el-descriptions-item>
          <el-descriptions-item label="IP 地址">{{ currentLog.ip || '-' }}</el-descriptions-item>
          <el-descriptions-item label="用户 ID">
            <code>{{ currentLog.userId || '未匹配到用户' }}</code>
          </el-descriptions-item>
          <el-descriptions-item label="User-Agent">
            <div class="detail-text">{{ currentLog.userAgent || '-' }}</div>
          </el-descriptions-item>
        </el-descriptions>
      </div>
    </el-drawer>
  </div>
</template>

<script setup lang="ts">
import { ref, reactive, onMounted } from 'vue'
import { Search, Refresh } from '@element-plus/icons-vue'
import {
  getLoginLogsApi,
  LoginPlatforms,
  type LoginLogItem,
  type LoginLogQueryRequest
} from '@/api/loginLog'

const loading = ref(false)
const loadError = ref(false)
const tableData = ref<LoginLogItem[]>([])
const total = ref(0)
const dateRange = ref<[string, string] | null>(null)

const queryParam = reactive<LoginLogQueryRequest>({
  account: undefined,
  platform: undefined,
  success: undefined,
  startAt: undefined,
  endAt: undefined,
  pageIndex: 1,
  pageSize: 20
})

const detailVisible = ref(false)
const currentLog = ref<LoginLogItem | null>(null)

async function loadData() {
  loading.value = true
  loadError.value = false
  try {
    const res = await getLoginLogsApi(queryParam)
    tableData.value = res.items
    total.value = res.totalCount
  } catch {
    loadError.value = true
  } finally {
    loading.value = false
  }
}

function applyDateRange() {
  if (dateRange.value && dateRange.value.length === 2) {
    queryParam.startAt = dateRange.value[0]
    queryParam.endAt = dateRange.value[1]
  } else {
    queryParam.startAt = undefined
    queryParam.endAt = undefined
  }
}

function handleSearch() {
  applyDateRange()
  queryParam.pageIndex = 1
  loadData()
}

function handleReset() {
  queryParam.account = undefined
  queryParam.platform = undefined
  queryParam.success = undefined
  queryParam.startAt = undefined
  queryParam.endAt = undefined
  dateRange.value = null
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

function handleViewDetail(row: LoginLogItem) {
  currentLog.value = row
  detailVisible.value = true
}

onMounted(() => {
  loadData()
})
</script>

<style scoped>
.login-log-container {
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
  font-size: 16px;
  font-weight: 600;
  color: var(--el-text-color-primary);
}

.sub-title {
  font-size: 13px;
  color: var(--el-text-color-secondary);
}

.id-code {
  font-family: monospace;
  font-size: 12px;
  color: var(--el-text-color-regular);
  background-color: var(--el-fill-color-light);
  padding: 2px 6px;
  border-radius: 4px;
}

.pagination-wrapper {
  margin-top: 16px;
  display: flex;
  justify-content: flex-end;
}

.detail-content {
  code {
    background-color: var(--el-fill-color-light);
    padding: 2px 6px;
    border-radius: 4px;
    font-family: monospace;
    color: var(--el-color-primary);
  }

  .detail-text {
    line-height: 1.6;
    color: var(--el-text-color-regular);
    word-break: break-all;
  }
}
</style>
