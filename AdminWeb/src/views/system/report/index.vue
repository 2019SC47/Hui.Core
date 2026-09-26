<template>
  <div class="report-manage-container">
    <!-- 顶部过滤栏 -->
    <el-card shadow="never" class="search-card">
      <el-form :inline="true" :model="queryParam" class="filter-form">
        <el-form-item label="举报目标">
          <el-select
            v-model="queryParam.targetType"
            placeholder="全部类型"
            clearable
            filterable
            allow-create
            style="width: 160px"
            @change="handleSearch"
          >
            <el-option label="博客 (blog)" value="blog" />
            <el-option label="论坛 (forum)" value="forum" />
            <el-option label="空间动态 (space)" value="space" />
            <el-option label="聊天消息 (chat)" value="chat" />
            <el-option label="用户 (user)" value="user" />
          </el-select>
        </el-form-item>
        <el-form-item label="处理状态">
          <el-select
            v-model="queryParam.status"
            placeholder="全部状态"
            clearable
            style="width: 140px"
            @change="handleSearch"
          >
            <el-option label="待处理" :value="ReportStatuses.Pending" />
            <el-option label="已解决" :value="ReportStatuses.Resolved" />
            <el-option label="已驳回" :value="ReportStatuses.Rejected" />
          </el-select>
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
          <span class="main-title">平台举报治理工单 (sys_report)</span>
          <span class="sub-title">统一受理用户举报，按工单流转核查处置；内容实际下架仍由各业务模块管理接口执行</span>
        </div>
        <div class="toolbar-actions">
          <el-button :icon="Download" :disabled="!tableData.length" @click="handleExport">
            导出工单
          </el-button>
          <GridColumnSetting
            grid-key="system-report"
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
          label="举报时间"
          width="170"
          align="center"
        />
        <el-table-column
          v-if="isColVisible('reporterUserId')"
          prop="reporterUserId"
          label="举报人 ID"
          width="250"
          show-overflow-tooltip
        >
          <template #default="{ row }">
            <code class="id-code">{{ (row as any).reporterUserId }}</code>
          </template>
        </el-table-column>
        <el-table-column
          v-if="isColVisible('targetType')"
          prop="targetType"
          label="目标类型"
          width="120"
          align="center"
        >
          <template #default="{ row }">
            <el-tag size="small">{{ (row as any).targetType }}</el-tag>
          </template>
        </el-table-column>
        <el-table-column
          v-if="isColVisible('targetId')"
          prop="targetId"
          label="目标内容 ID"
          width="250"
          show-overflow-tooltip
        >
          <template #default="{ row }">
            <code class="id-code">{{ (row as any).targetId }}</code>
          </template>
        </el-table-column>
        <el-table-column
          v-if="isColVisible('reason')"
          prop="reason"
          label="举报理由"
          min-width="220"
          show-overflow-tooltip
        />
        <el-table-column
          v-if="isColVisible('status')"
          prop="status"
          label="处理状态"
          width="110"
          align="center"
        >
          <template #default="{ row }">
            <el-tag size="small" :type="getStatusTag((row as any).status)">
              {{ getStatusLabel((row as any).status) }}
            </el-tag>
          </template>
        </el-table-column>
        <el-table-column label="操作" width="160" fixed="right" align="center">
          <template #default="{ row }">
            <el-button type="primary" link size="small" @click="handleViewDetail(row as any)">
              详情
            </el-button>
            <el-button
              v-if="(row as any).status === ReportStatuses.Pending"
              v-permission="'system.report.handle'"
              type="warning"
              link
              size="small"
              @click="handleOpenHandle(row as any)"
            >
              处理
            </el-button>
          </template>
        </el-table-column>
        <template #empty>
          <ErrorState v-if="loadError" @retry="loadData" />
          <EmptyState v-else description="暂无举报工单记录" />
        </template>
      </el-table>

      <div class="pagination-wrapper">
        <el-pagination
          v-model:current-page="queryParam.pageIndex"
          v-model:page-size="queryParam.pageSize"
          :total="total"
          :page-sizes="[10, 20, 50]"
          layout="total, sizes, prev, pager, next, jumper"
          @size-change="handleSizeChange"
          @current-change="handlePageChange"
        />
      </div>
    </el-card>

    <!-- 详情抽屉 -->
    <el-drawer v-model="detailVisible" title="举报工单详情" size="480px">
      <div v-if="currentReport" class="detail-content">
        <el-descriptions :column="1" border size="default">
          <el-descriptions-item label="工单 ID">{{ currentReport.id }}</el-descriptions-item>
          <el-descriptions-item label="举报时间">{{ currentReport.createdAt }}</el-descriptions-item>
          <el-descriptions-item label="举报人 ID">
            <code>{{ currentReport.reporterUserId }}</code>
          </el-descriptions-item>
          <el-descriptions-item label="目标类型">
            <el-tag size="small">{{ currentReport.targetType }}</el-tag>
          </el-descriptions-item>
          <el-descriptions-item label="目标内容 ID">
            <code>{{ currentReport.targetId }}</code>
          </el-descriptions-item>
          <el-descriptions-item label="举报理由">
            <div class="detail-text">{{ currentReport.reason }}</div>
          </el-descriptions-item>
          <el-descriptions-item label="当前状态">
            <el-tag size="small" :type="getStatusTag(currentReport.status)">
              {{ getStatusLabel(currentReport.status) }}
            </el-tag>
          </el-descriptions-item>
          <el-descriptions-item label="处理结论">
            {{ currentReport.result || '待核查处理' }}
          </el-descriptions-item>
          <el-descriptions-item v-if="currentReport.handledBy" label="经办人 ID">
            <code>{{ currentReport.handledBy }}</code>
          </el-descriptions-item>
          <el-descriptions-item v-if="currentReport.handledAt" label="处理时间">
            {{ currentReport.handledAt }}
          </el-descriptions-item>
        </el-descriptions>
      </div>
    </el-drawer>

    <!-- 处理弹窗 -->
    <el-dialog v-model="handleVisible" title="举报工单核查处理" width="500px">
      <el-form
        ref="handleFormRef"
        :model="handleForm"
        :rules="handleRules"
        label-width="90px"
        label-position="right"
      >
        <el-form-item label="目标对象">
          <el-tag size="small">{{ currentReport?.targetType }}</el-tag>
          <code class="ml-2 id-code">{{ currentReport?.targetId }}</code>
        </el-form-item>
        <el-form-item label="举报事由">
          <div class="reason-preview">{{ currentReport?.reason }}</div>
        </el-form-item>
        <el-form-item label="处理结果" prop="status">
          <el-radio-group v-model="handleForm.status">
            <el-radio :value="ReportStatuses.Resolved">核实违规 (已解决)</el-radio>
            <el-radio :value="ReportStatuses.Rejected">驳回举报 (不予处理)</el-radio>
          </el-radio-group>
        </el-form-item>
        <el-form-item label="处理结论" prop="result">
          <el-input
            v-model="handleForm.result"
            type="textarea"
            :rows="3"
            placeholder="记录核实情况、处理依据或驳回原因"
          />
        </el-form-item>
      </el-form>
      <template #footer>
        <el-button @click="handleVisible = false">取消</el-button>
        <el-button type="primary" :loading="submitting" @click="handleSubmit">确认提交</el-button>
      </template>
    </el-dialog>
  </div>
</template>

<script setup lang="ts">
import { ref, reactive, onMounted } from 'vue'
import { Search, Refresh, Download } from '@element-plus/icons-vue'
import { ElMessage, type FormInstance, type FormRules } from 'element-plus'
import {
  getReportsApi,
  handleReportApi,
  ReportStatuses,
  type ReportItem,
  type ReportQueryRequest,
  type ReportHandleInput
} from '@/api/report'
import type { GridColumnItem } from '@/components/common/GridColumnSetting.vue'
import { exportToCsv } from '@/utils/export'

const loading = ref(false)
const loadError = ref(false)
const submitting = ref(false)
const tableData = ref<ReportItem[]>([])
const total = ref(0)

const columns = ref<GridColumnItem[]>([
  { prop: 'createdAt', label: '举报时间', visible: true },
  { prop: 'reporterUserId', label: '举报人 ID', visible: true },
  { prop: 'targetType', label: '目标类型', visible: true },
  { prop: 'targetId', label: '目标内容 ID', visible: true },
  { prop: 'reason', label: '举报理由', visible: true },
  { prop: 'status', label: '处理状态', visible: true }
])

function isColVisible(prop: string): boolean {
  const item = columns.value.find((c: GridColumnItem) => c.prop === prop)
  return item ? item.visible : true
}

function handleExport() {
  exportToCsv(tableData.value, [
    { label: '举报时间', prop: 'createdAt' },
    { label: '举报人ID', prop: 'reporterUserId' },
    { label: '目标类型', prop: 'targetType' },
    { label: '目标内容ID', prop: 'targetId' },
    { label: '举报事由', prop: 'reason' },
    { label: '处理状态', prop: 'status', formatter: row => getStatusLabel(row.status) },
    { label: '处理结论', prop: 'result' }
  ], '平台违规举报治理工单')
  ElMessage.success('举报工单已成功导出！')
}

const queryParam = reactive<ReportQueryRequest>({
  targetType: undefined,
  status: undefined,
  pageIndex: 1,
  pageSize: 20
})

const detailVisible = ref(false)
const currentReport = ref<ReportItem | null>(null)

const handleVisible = ref(false)
const handleFormRef = ref<FormInstance>()
const handleForm = reactive<ReportHandleInput>({
  status: ReportStatuses.Resolved,
  result: ''
})

const handleRules: FormRules = {
  status: [{ required: true, message: '请选择处理结果', trigger: 'change' }],
  result: [{ required: true, message: '请填写处理结论说明', trigger: 'blur' }]
}

function getStatusTag(status: number): 'primary' | 'success' | 'warning' | 'info' | 'danger' {
  switch (status) {
    case ReportStatuses.Pending:
      return 'warning'
    case ReportStatuses.Resolved:
      return 'success'
    case ReportStatuses.Rejected:
      return 'info'
    default:
      return 'primary'
  }
}

function getStatusLabel(status: number): string {
  switch (status) {
    case ReportStatuses.Pending:
      return '待处理'
    case ReportStatuses.Resolved:
      return '已解决'
    case ReportStatuses.Rejected:
      return '已驳回'
    default:
      return '未知'
  }
}

async function loadData() {
  loading.value = true
  loadError.value = false
  try {
    const res = await getReportsApi(queryParam)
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
  queryParam.targetType = undefined
  queryParam.status = undefined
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

function handleViewDetail(row: ReportItem) {
  currentReport.value = row
  detailVisible.value = true
}

function handleOpenHandle(row: ReportItem) {
  currentReport.value = row
  handleForm.status = ReportStatuses.Resolved
  handleForm.result = ''
  handleVisible.value = true
}

async function handleSubmit() {
  if (!handleFormRef.value || !currentReport.value) return
  await handleFormRef.value.validate()
  submitting.value = true
  try {
    await handleReportApi(currentReport.value.id, { ...handleForm })
    ElMessage.success('举报工单已处理')
    handleVisible.value = false
    loadData()
  } finally {
    submitting.value = false
  }
}

onMounted(() => {
  loadData()
})
</script>

<style scoped lang="scss">
.report-manage-container {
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

  .reason-preview {
    width: 100%;
    padding: 8px 10px;
    border-radius: 4px;
    background-color: var(--el-fill-color-light);
    color: var(--el-text-color-regular);
    font-size: 13px;
    line-height: 1.5;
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
    }
  }
}
</style>
