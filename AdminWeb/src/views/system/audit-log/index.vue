<template>
  <div class="audit-log-container">
    <el-card shadow="never" class="search-card">
      <el-form :inline="true" :model="queryForm" class="search-form">
        <el-form-item label="模糊搜索">
          <el-input
            v-model="queryForm.keyword"
            placeholder="搜索操作动作/模块/操作人"
            clearable
            style="width: 220px;"
            @keyup.enter="handleSearch"
          />
        </el-form-item>
        <el-form-item label="所属模块">
          <el-select v-model="queryForm.module" placeholder="全部模块" clearable style="width: 160px;">
            <el-option label="系统用户 (System:User)" value="System:User" />
            <el-option label="工作流 (Workflow)" value="Workflow" />
            <el-option label="存储池 (Storage)" value="Storage" />
            <el-option label="安全黑名单 (System:Blacklist)" value="System:Blacklist" />
            <el-option label="配置中心 (System:Config)" value="System:Config" />
          </el-select>
        </el-form-item>
        <el-form-item label="HTTP 方法">
          <el-select v-model="queryForm.httpMethod" placeholder="全部方法" clearable style="width: 120px;">
            <el-option label="POST" value="POST" />
            <el-option label="PUT" value="PUT" />
            <el-option label="DELETE" value="DELETE" />
            <el-option label="GET" value="GET" />
          </el-select>
        </el-form-item>
        <el-form-item label="执行结果">
          <el-select v-model="queryForm.success" placeholder="全部" clearable style="width: 110px;">
            <el-option label="成功" :value="true" />
            <el-option label="失败" :value="false" />
          </el-select>
        </el-form-item>
        <el-form-item>
          <el-button type="primary" :icon="Search" @click="handleSearch">查询</el-button>
          <el-button :icon="Refresh" @click="handleReset">重置</el-button>
        </el-form-item>
      </el-form>
    </el-card>

    <el-card shadow="never" class="table-card">
      <div class="table-header">
        <div class="left-actions">
          <span class="table-title">操作日志与安全审计流水</span>
          <el-tag size="small" type="info" effect="plain">自动记录 API 关键变更行为</el-tag>
        </div>
        <div class="right-actions">
          <el-button :icon="Download" :disabled="!logList.length" @click="handleExport">
            导出数据
          </el-button>
          <GridColumnSetting
            grid-key="system-audit-log"
            :columns="columns"
            @change="columns = $event"
          />
        </div>
      </div>

      <el-table v-loading="loading" :data="logList" border stripe style="width: 100%;">
        <el-table-column
          v-if="isColVisible('creationTime')"
          prop="creationTime"
          label="操作时间"
          width="170"
          align="center"
        />
        <el-table-column
          v-if="isColVisible('operator')"
          label="操作人员"
          width="160"
        >
          <template #default="{ row }">
            <div class="user-cell">
              <span class="user-name">{{ (row as any).userName }}</span>
              <span class="user-account">({{ (row as any).userAccount }})</span>
            </div>
          </template>
        </el-table-column>
        <el-table-column
          v-if="isColVisible('module')"
          prop="module"
          label="所属模块"
          width="160"
          show-overflow-tooltip
        />
        <el-table-column
          v-if="isColVisible('action')"
          prop="action"
          label="操作动作"
          width="160"
          show-overflow-tooltip
        />
        <el-table-column
          v-if="isColVisible('httpMethod')"
          prop="httpMethod"
          label="方法"
          width="90"
          align="center"
        >
          <template #default="{ row }">
            <el-tag
              size="small"
              :type="(row as any).httpMethod === 'POST' ? 'primary' : (row as any).httpMethod === 'DELETE' ? 'danger' : 'warning'"
              effect="dark"
            >
              {{ (row as any).httpMethod }}
            </el-tag>
          </template>
        </el-table-column>
        <el-table-column
          v-if="isColVisible('requestUrl')"
          prop="requestUrl"
          label="请求路由"
          min-width="220"
          show-overflow-tooltip
        />
        <el-table-column
          v-if="isColVisible('clientIp')"
          prop="clientIp"
          label="客户端 IP"
          width="130"
          align="center"
        />
        <el-table-column
          v-if="isColVisible('durationMs')"
          prop="durationMs"
          label="耗时"
          width="90"
          align="center"
        >
          <template #default="{ row }">
            <span :class="(row as any).durationMs > 200 ? 'duration-high' : 'duration-normal'">
              {{ (row as any).durationMs }} ms
            </span>
          </template>
        </el-table-column>
        <el-table-column
          v-if="isColVisible('success')"
          prop="success"
          label="状态"
          width="90"
          align="center"
        >
          <template #default="{ row }">
            <el-tag size="small" :type="(row as any).success ? 'success' : 'danger'" effect="plain">
              {{ (row as any).success ? '成功' : '失败' }}
            </el-tag>
          </template>
        </el-table-column>
        <el-table-column label="操作" width="90" align="center" fixed="right">
          <template #default="{ row }">
            <el-button link type="primary" size="small" @click="handleViewDetail(row as any)">
              详情
            </el-button>
          </template>
        </el-table-column>
        <template #empty>
          <ErrorState v-if="loadError" @retry="fetchData" />
          <EmptyState v-else description="暂无操作日志" />
        </template>
      </el-table>

      <div class="pagination-container">
        <el-pagination
          v-model:current-page="pagination.pageIndex"
          v-model:page-size="pagination.pageSize"
          :total="totalCount"
          :page-sizes="[10, 20, 50, 100]"
          layout="total, sizes, prev, pager, next, jumper"
          @size-change="fetchData"
          @current-change="fetchData"
        />
      </div>
    </el-card>

    <!-- 详情抽屉 -->
    <el-drawer v-model="detailVisible" title="操作日志审计快照" size="500px">
      <div v-if="currentDetail" class="detail-content">
        <el-descriptions :column="1" border size="default">
          <el-descriptions-item label="日志 ID">{{ currentDetail.id }}</el-descriptions-item>
          <el-descriptions-item label="链路追踪 (TraceId)">
            <code>{{ currentDetail.traceId }}</code>
          </el-descriptions-item>
          <el-descriptions-item label="操作人">
            {{ currentDetail.userName }} ({{ currentDetail.userAccount }})
          </el-descriptions-item>
          <el-descriptions-item label="所属模块">{{ currentDetail.module }}</el-descriptions-item>
          <el-descriptions-item label="执行动作">{{ currentDetail.action }}</el-descriptions-item>
          <el-descriptions-item label="HTTP 路由">
            <el-tag size="small">{{ currentDetail.httpMethod }}</el-tag>
            {{ currentDetail.requestUrl }}
          </el-descriptions-item>
          <el-descriptions-item label="客户端 IP">{{ currentDetail.clientIp }}</el-descriptions-item>
          <el-descriptions-item label="执行耗时">{{ currentDetail.durationMs }} ms</el-descriptions-item>
          <el-descriptions-item label="执行结果">
            <el-tag :type="currentDetail.success ? 'success' : 'danger'">
              {{ currentDetail.success ? '执行成功' : '执行失败' }}
            </el-tag>
          </el-descriptions-item>
          <el-descriptions-item label="记录时间">{{ currentDetail.creationTime }}</el-descriptions-item>
          <el-descriptions-item v-if="!currentDetail.success" label="异常告警堆栈">
            <div class="error-box">{{ currentDetail.errorMessage }}</div>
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
import { getOperationLogsApi, type OperationLogItem, type OperationLogQueryRequest } from '@/api/auditLog'
import type { GridColumnItem } from '@/components/common/GridColumnSetting.vue'
import { exportToCsv } from '@/utils/export'

const loading = ref(false)
const loadError = ref(false)
const logList = ref<OperationLogItem[]>([])
const totalCount = ref(0)

const columns = ref<GridColumnItem[]>([
  { prop: 'creationTime', label: '操作时间', visible: true },
  { prop: 'operator', label: '操作人员', visible: true },
  { prop: 'module', label: '所属模块', visible: true },
  { prop: 'action', label: '操作动作', visible: true },
  { prop: 'httpMethod', label: '方法', visible: true },
  { prop: 'requestUrl', label: '请求路由', visible: true },
  { prop: 'clientIp', label: '客户端 IP', visible: true },
  { prop: 'durationMs', label: '耗时', visible: true },
  { prop: 'success', label: '状态', visible: true }
])

function isColVisible(prop: string): boolean {
  const item = columns.value.find((c: GridColumnItem) => c.prop === prop)
  return item ? item.visible : true
}

function handleExport() {
  exportToCsv(logList.value, [
    { label: '操作时间', prop: 'creationTime' },
    { label: '操作人', prop: 'userName' },
    { label: '操作账号', prop: 'userAccount' },
    { label: '所属模块', prop: 'module' },
    { label: '执行动作', prop: 'action' },
    { label: '请求方法', prop: 'httpMethod' },
    { label: '请求路由', prop: 'requestUrl' },
    { label: '客户端IP', prop: 'clientIp' },
    { label: '耗时(ms)', prop: 'durationMs' },
    { label: '执行结果', prop: 'success', formatter: row => row.success ? '成功' : '失败' },
    { label: '追踪标识', prop: 'traceId' }
  ], '系统操作审计日志')
  ElMessage.success('操作日志已成功导出！')
}

const queryForm = reactive<OperationLogQueryRequest>({
  keyword: '',
  module: undefined,
  httpMethod: undefined,
  success: undefined
})

const pagination = reactive({
  pageIndex: 1,
  pageSize: 20
})

const detailVisible = ref(false)
const currentDetail = ref<OperationLogItem | null>(null)

async function fetchData() {
  loading.value = true
  loadError.value = false
  try {
    const res = await getOperationLogsApi({
      ...queryForm,
      pageIndex: pagination.pageIndex,
      pageSize: pagination.pageSize
    })
    logList.value = res.items
    totalCount.value = res.totalCount
  } catch {
    loadError.value = true
  } finally {
    loading.value = false
  }
}

function handleSearch() {
  pagination.pageIndex = 1
  fetchData()
}

function handleReset() {
  queryForm.keyword = ''
  queryForm.module = undefined
  queryForm.httpMethod = undefined
  queryForm.success = undefined
  pagination.pageIndex = 1
  fetchData()
}

function handleViewDetail(row: OperationLogItem) {
  currentDetail.value = row
  detailVisible.value = true
}

onMounted(() => {
  fetchData()
})
</script>

<style scoped lang="scss">
.audit-log-container {
  display: flex;
  flex-direction: column;
  gap: 16px;

  .search-card {
    :deep(.el-card__body) {
      padding-bottom: 2px;
    }
  }

  .table-card {
    .table-header {
      display: flex;
      justify-content: space-between;
      align-items: center;
      margin-bottom: 16px;

      .left-actions {
        display: flex;
        align-items: center;
        gap: 10px;

        .table-title {
          font-size: 15px;
          font-weight: 600;
          color: var(--el-text-color-primary);
        }
      }

      .right-actions {
        display: flex;
        align-items: center;
        gap: 10px;
      }
    }

    .user-cell {
      display: flex;
      gap: 4px;
      .user-name {
        font-weight: 500;
      }
      .user-account {
        color: var(--el-text-color-secondary);
        font-size: 12px;
      }
    }

    .duration-high {
      color: var(--el-color-danger);
      font-weight: 600;
    }

    .duration-normal {
      color: var(--el-color-success);
    }

    .pagination-container {
      margin-top: 16px;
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

    .error-box {
      color: var(--el-color-danger);
      font-size: 12px;
      line-height: 1.5;
      background-color: var(--el-color-danger-light-9);
      padding: 8px;
      border-radius: 4px;
    }
  }
}
</style>
