<template>
  <div class="report-manage-container">
    <!-- 顶部过滤栏 -->
    <div class="filter-card">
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
    </div>

    <!-- 表格卡片 -->
    <div class="table-card">
      <div class="table-toolbar">
        <div class="toolbar-title">
          <span class="main-title">平台举报治理工单 (sys_report)</span>
          <span class="sub-title">统一受理用户举报，按工单流转核查处置；内容实际下架仍由各业务模块管理接口执行</span>
        </div>
        <el-button :icon="Refresh" circle @click="loadData" />
      </div>

      <el-table v-loading="loading" :data="tableData" border style="width: 100%">
        <el-table-column prop="createdAt" label="举报时间" width="170" align="center" />
        <el-table-column prop="reporterUserId" label="举报人 ID" width="250" show-overflow-tooltip>
          <template #default="{ row }">
            <code class="id-code">{{ row.reporterUserId }}</code>
          </template>
        </el-table-column>
        <el-table-column prop="targetType" label="目标类型" width="120" align="center">
          <template #default="{ row }">
            <el-tag size="small" :type="getTargetTag(row.targetType)">{{ row.targetType || '-' }}</el-tag>
          </template>
        </el-table-column>
        <el-table-column prop="targetId" label="目标 ID" min-width="250" show-overflow-tooltip>
          <template #default="{ row }">
            <code class="id-code">{{ row.targetId }}</code>
          </template>
        </el-table-column>
        <el-table-column prop="reason" label="举报原因" min-width="240" show-overflow-tooltip />
        <el-table-column prop="status" label="状态" width="100" align="center">
          <template #default="{ row }">
            <el-tag size="small" :type="getStatusTag(row.status)" effect="plain">
              {{ getStatusLabel(row.status) }}
            </el-tag>
          </template>
        </el-table-column>
        <el-table-column prop="handledAt" label="处理时间" width="170" align="center">
          <template #default="{ row }">{{ row.handledAt || '-' }}</template>
        </el-table-column>
        <el-table-column label="操作" width="150" fixed="right" align="center">
          <template #default="{ row }">
            <el-button type="primary" link size="small" @click="handleViewDetail(row as any)">
              详情
            </el-button>
            <el-button
              v-if="row.status === ReportStatuses.Pending"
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
          <EmptyState v-else description="暂无举报工单" />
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

    <!-- 弹窗：举报处理 -->
    <el-dialog
      v-model="handleVisible"
      title="举报工单处理"
      width="540px"
      append-to-body
      destroy-on-close
    >
      <el-form
        ref="handleFormRef"
        :model="handleForm"
        :rules="handleRules"
        label-width="90px"
        label-position="right"
      >
        <el-form-item label="举报原因">
          <div class="reason-preview">{{ currentReport?.reason || '-' }}</div>
        </el-form-item>
        <el-form-item label="处理结论" prop="status">
          <el-radio-group v-model="handleForm.status">
            <el-radio :value="ReportStatuses.Resolved">举报成立（已解决）</el-radio>
            <el-radio :value="ReportStatuses.Rejected">举报不成立（驳回）</el-radio>
          </el-radio-group>
        </el-form-item>
        <el-form-item label="处理说明" prop="result">
          <el-input
            v-model="handleForm.result"
            type="textarea"
            :rows="3"
            maxlength="500"
            show-word-limit
            placeholder="填写核查结论、处置动作或驳回理由"
          />
        </el-form-item>
      </el-form>
      <template #footer>
        <el-button @click="handleVisible = false">取消</el-button>
        <el-button type="primary" :loading="submitting" @click="handleSubmit">提交处理</el-button>
      </template>
    </el-dialog>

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
            <el-tag size="small" :type="getTargetTag(currentReport.targetType)">
              {{ currentReport.targetType }}
            </el-tag>
          </el-descriptions-item>
          <el-descriptions-item label="目标 ID">
            <code>{{ currentReport.targetId }}</code>
          </el-descriptions-item>
          <el-descriptions-item label="举报原因">
            <div class="detail-text">{{ currentReport.reason }}</div>
          </el-descriptions-item>
          <el-descriptions-item label="处理状态">
            <el-tag size="small" :type="getStatusTag(currentReport.status)" effect="plain">
              {{ getStatusLabel(currentReport.status) }}
            </el-tag>
          </el-descriptions-item>
          <el-descriptions-item label="处理人 ID">
            <code>{{ currentReport.handledBy || '-' }}</code>
          </el-descriptions-item>
          <el-descriptions-item label="处理时间">{{ currentReport.handledAt || '-' }}</el-descriptions-item>
          <el-descriptions-item label="处理说明">
            <div class="detail-text">{{ currentReport.result || '暂无处理说明' }}</div>
          </el-descriptions-item>
        </el-descriptions>
      </div>
    </el-drawer>
  </div>
</template>

<script setup lang="ts">
import { ref, reactive, onMounted } from 'vue'
import { Search, Refresh } from '@element-plus/icons-vue'
import { ElMessage, type FormInstance, type FormRules } from 'element-plus'
import {
  getReportsApi,
  handleReportApi,
  ReportStatuses,
  type ReportItem,
  type ReportQueryRequest,
  type ReportHandleInput
} from '@/api/report'

const loading = ref(false)
const loadError = ref(false)
const submitting = ref(false)
const tableData = ref<ReportItem[]>([])
const total = ref(0)

const queryParam = reactive<ReportQueryRequest>({
  targetType: undefined,
  status: undefined,
  pageIndex: 1,
  pageSize: 20
})

const handleVisible = ref(false)
const detailVisible = ref(false)
const currentReport = ref<ReportItem | null>(null)
const handleFormRef = ref<FormInstance>()

const handleForm = reactive<ReportHandleInput>({
  status: ReportStatuses.Resolved,
  result: ''
})

const handleRules: FormRules = {
  status: [{ required: true, message: '请选择处理结论', trigger: 'change' }],
  result: [{ required: true, message: '请填写处理说明', trigger: 'blur' }]
}

function getTargetTag(type: string): 'primary' | 'success' | 'warning' | 'info' | 'danger' {
  switch (type) {
    case 'blog':
      return 'primary'
    case 'forum':
      return 'success'
    case 'space':
      return 'warning'
    case 'chat':
      return 'info'
    case 'user':
      return 'danger'
    default:
      return 'info'
  }
}

function getStatusTag(status: number): 'success' | 'warning' | 'danger' | 'info' {
  switch (status) {
    case ReportStatuses.Resolved:
      return 'success'
    case ReportStatuses.Rejected:
      return 'info'
    case ReportStatuses.Pending:
    default:
      return 'warning'
  }
}

function getStatusLabel(status: number): string {
  switch (status) {
    case ReportStatuses.Resolved:
      return '已解决'
    case ReportStatuses.Rejected:
      return '已驳回'
    case ReportStatuses.Pending:
    default:
      return '待处理'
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

<style scoped>
.report-manage-container {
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
</style>
