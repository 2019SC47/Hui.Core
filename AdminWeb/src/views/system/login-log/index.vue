<template>
  <div class="login-log-container">
    <!-- 顶部过滤栏 -->
    <el-card shadow="never" class="search-card">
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
    </el-card>

    <!-- 表格卡片 -->
    <el-card shadow="never" class="table-card">
      <div class="table-toolbar">
        <div class="toolbar-title">
          <span class="main-title">登录日志 (sys_login_log)</span>
          <span class="sub-title">记录用户端与内部端登录行为，用于安全审计与异常排查</span>
        </div>
        <div class="right-actions">
          <el-button :icon="Download" :disabled="!tableData.length" @click="handleExport">
            导出数据
          </el-button>
          <GridColumnSetting
            grid-key="system-login-log"
            :columns="columns"
            @change="columns = $event"
          />
          <el-button :icon="Refresh" circle @click="loadData" />
        </div>
      </div>

      <el-table v-loading="loading" :data="tableData" border style="width: 100%">
        <el-table-column
          v-if="isColVisible('createdAt')"
          prop="createdAt"
          label="登录时间"
          width="170"
          align="center"
        />
        <el-table-column
          v-if="isColVisible('account')"
          prop="account"
          label="账号"
          width="140"
          show-overflow-tooltip
        />
        <el-table-column
          v-if="isColVisible('platform')"
          prop="platform"
          label="登录端"
          width="120"
          align="center"
        >
          <template #default="{ row }">
            <el-tag size="small" :type="(row as any).platform === LoginPlatforms.Internal ? 'warning' : 'primary'">
              {{ (row as any).platform }}
            </el-tag>
          </template>
        </el-table-column>
        <el-table-column
          v-if="isColVisible('success')"
          prop="success"
          label="结果"
          width="90"
          align="center"
        >
          <template #default="{ row }">
            <el-tag size="small" :type="(row as any).success ? 'success' : 'danger'" effect="plain">
              {{ (row as any).success ? '成功' : '失败' }}
            </el-tag>
          </template>
        </el-table-column>
        <el-table-column
          v-if="isColVisible('failureReason')"
          prop="failureReason"
          label="失败原因"
          min-width="180"
          show-overflow-tooltip
        >
          <template #default="{ row }">{{ (row as any).failureReason || '-' }}</template>
        </el-table-column>
        <el-table-column
          v-if="isColVisible('ip')"
          prop="ip"
          label="IP 地址"
          width="150"
          align="center"
        >
          <template #default="{ row }">{{ (row as any).ip || '-' }}</template>
        </el-table-column>
        <el-table-column
          v-if="isColVisible('userId')"
          prop="userId"
          label="用户 ID"
          width="250"
          show-overflow-tooltip
        >
          <template #default="{ row }">
            <code v-if="(row as any).userId" class="id-code">{{ (row as any).userId }}</code>
            <span v-else>-</span>
          </template>
        </el-table-column>
        <el-table-column
          v-if="isColVisible('userAgent')"
          prop="userAgent"
          label="User-Agent"
          min-width="240"
          show-overflow-tooltip
        />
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
    </el-card>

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
import { Search, Refresh, Download } from '@element-plus/icons-vue'
import { ElMessage } from 'element-plus'
import {
  getLoginLogsApi,
  LoginPlatforms,
  type LoginLogItem,
  type LoginLogQueryRequest
} from '@/api/loginLog'
import type { GridColumnItem } from '@/components/common/GridColumnSetting.vue'
import { exportToCsv } from '@/utils/export'

const loading = ref(false)
const loadError = ref(false)
const tableData = ref<LoginLogItem[]>([])
const total = ref(0)
const dateRange = ref<[string, string] | null>(null)

const columns = ref<GridColumnItem[]>([
  { prop: 'createdAt', label: '登录时间', visible: true },
  { prop: 'account', label: '账号', visible: true },
  { prop: 'platform', label: '登录端', visible: true },
  { prop: 'success', label: '结果', visible: true },
  { prop: 'failureReason', label: '失败原因', visible: true },
  { prop: 'ip', label: 'IP 地址', visible: true },
  { prop: 'userId', label: '用户 ID', visible: true },
  { prop: 'userAgent', label: 'User-Agent', visible: true }
])

function isColVisible(prop: string): boolean {
  const item = columns.value.find((c: GridColumnItem) => c.prop === prop)
  return item ? item.visible : true
}

function handleExport() {
  exportToCsv(tableData.value, [
    { label: '登录时间', prop: 'createdAt' },
    { label: '账号', prop: 'account' },
    { label: '登录端', prop: 'platform' },
    { label: '登录结果', prop: 'success', formatter: row => row.success ? '成功' : '失败' },
    { label: '失败原因', prop: 'failureReason' },
    { label: '客户端IP', prop: 'ip' },
    { label: '用户ID', prop: 'userId' },
    { label: 'UserAgent', prop: 'userAgent' }
  ], '系统登录审计日志')
  ElMessage.success('登录日志已成功导出！')
}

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

<style scoped lang="scss">
.login-log-container {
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

      .right-actions {
        display: flex;
        align-items: center;
        gap: 10px;
      }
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
      margin-top: 14px;
      display: flex;
      justify-content: flex-end;
    }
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
}
</style>
