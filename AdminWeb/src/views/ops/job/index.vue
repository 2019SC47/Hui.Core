<template>
  <div class="job-container">
    <!-- 头部信息 -->
    <div class="page-header">
      <div class="header-info">
        <h2 class="page-title">定时任务调度 (Quartz.NET)</h2>
        <p class="page-desc">对齐 Core Job 模块，管理 ScheduledJobBase 分布式作业任务、Cron 周期配置、参数与运行日志审计</p>
      </div>
      <div class="header-actions">
        <el-button
          v-permission="'admin.jobs.save'"
          type="primary"
          :icon="Plus"
          @click="handleCreate"
        >
          新增调度任务
        </el-button>
        <el-button :icon="Refresh" @click="loadData">刷新</el-button>
      </div>
    </div>

    <!-- 筛选区 -->
    <el-card shadow="never" class="search-card">
      <el-form :inline="true" :model="queryParam" class="filter-form">
        <el-form-item label="关键字">
          <el-input
            v-model="queryParam.keyword"
            placeholder="搜索任务编码 / 名称"
            clearable
            style="width: 220px"
            @keyup.enter="handleSearch"
          />
        </el-form-item>
        <el-form-item label="启用状态">
          <el-select
            v-model="queryParam.enabled"
            placeholder="全部状态"
            clearable
            style="width: 130px"
          >
            <el-option label="已启用" :value="true" />
            <el-option label="已停用" :value="false" />
          </el-select>
        </el-form-item>
        <el-form-item>
          <el-button type="primary" :icon="Search" @click="handleSearch">查询</el-button>
          <el-button :icon="Refresh" @click="handleReset">重置</el-button>
        </el-form-item>
      </el-form>
    </el-card>

    <!-- 表格区 -->
    <el-card shadow="never" class="table-card">
      <div style="display:flex;justify-content:flex-end;margin-bottom:8px">
        <GridColumnSetting grid-key="ops-job-index" :columns="columns" @change="columns = $event" />
      </div>
      <el-table
        v-loading="loading"
        :data="tableData"
        border
        stripe
        class="compact-table"
      >
        <el-table-column v-if="isColVisible('code')" prop="code" label="任务编码" width="160">
          <template #default="{ row }">
            <span class="font-mono font-semibold text-blue-700">{{ row.code }}</span>
          </template>
        </el-table-column>

        <el-table-column v-if="isColVisible('name')" prop="name" label="任务名称" min-width="160">
          <template #default="{ row }">
            <span class="font-medium text-gray-900">{{ row.name }}</span>
            <div v-if="row.args" class="text-xs text-gray-400 font-mono mt-0.5 truncate" :title="row.args">
              参数: {{ row.args }}
            </div>
          </template>
        </el-table-column>

        <el-table-column v-if="isColVisible('cron')" prop="cron" label="Cron 表达式" width="135">
          <template #default="{ row }">
            <span class="font-mono text-xs font-semibold text-emerald-600">{{ row.cron }}</span>
          </template>
        </el-table-column>

        <el-table-column v-if="isColVisible('jobClass')" prop="jobClass" label="执行类路径 (ScheduledJobBase)" min-width="230" show-overflow-tooltip>
          <template #default="{ row }">
            <span class="font-mono text-xs text-gray-500">{{ row.jobClass }}</span>
          </template>
        </el-table-column>

        <el-table-column v-if="isColVisible('enabled')" prop="enabled" label="状态" width="90" align="center">
          <template #default="{ row }">
            <el-tag :type="row.enabled ? 'success' : 'info'" size="small">
              {{ row.enabled ? '已启用' : '已停用' }}
            </el-tag>
          </template>
        </el-table-column>

        <el-table-column v-if="isColVisible('syncStatus')" prop="syncStatus" label="调度同步" width="130" align="center">
          <template #default="{ row }">
            <el-tooltip v-if="row.syncStatus === 'FAILED'" :content="row.syncError || '调度同步失败，请重试'">
              <el-tag type="danger" size="small">同步失败</el-tag>
            </el-tooltip>
            <el-tag v-else :type="row.syncStatus === 'SYNCED' ? 'success' : 'warning'" size="small">
              {{ row.syncStatus === 'SYNCED' ? '已生效' : '待同步' }}
            </el-tag>
          </template>
        </el-table-column>

        <el-table-column v-if="isColVisible('lastRunAt')" prop="lastRunAt" label="上次执行时间" width="155" />
        <el-table-column v-if="isColVisible('nextRunAt')" prop="nextRunAt" label="下次预计时间" width="155">
          <template #default="{ row }">
            {{ row.enabled && row.syncStatus === 'SYNCED' ? row.nextRunAt || '—' : '—' }}
          </template>
        </el-table-column>

        <el-table-column label="操作" width="290" fixed="right">
          <template #default="{ row }">
            <el-button
              v-if="row.syncStatus !== 'SYNCED'"
              v-permission="'admin.jobs.save'"
              type="warning"
              link
              size="small"
              :loading="syncingJobId === row.id"
              @click="handleRetrySync(row as JobItem)"
            >重试同步</el-button>
            <el-button
              type="primary"
              link
              size="small"
              :disabled="row.syncStatus !== 'SYNCED' || !row.enabled"
              @click="handleRunImmediately(row as any)"
            >
              立即执行
            </el-button>
            <el-button
              type="info"
              link
              size="small"
              @click="handleOpenLogs(row as any)"
            >
              执行日志
            </el-button>
            <el-button
              type="primary"
              link
              size="small"
              @click="handleEdit(row as any)"
            >
              编辑
            </el-button>
            <el-button
              type="danger"
              link
              size="small"
              @click="handleDelete(row as any)"
            >
              删除
            </el-button>
          </template>
        </el-table-column>

        <template #empty>
          <ErrorState v-if="loadError" @retry="loadData" />
          <EmptyState v-else description="暂无定时调度任务" />
        </template>
      </el-table>

      <!-- 分页栏 -->
      <div class="pagination-container">
        <PaginationBar
          :page-index="queryParam.pageIndex ?? 1"
          :page-size="queryParam.pageSize ?? 20"
          :total="total"
          @change="handlePageChange"
          @refresh="loadData"
        />
      </div>
    </el-card>

    <!-- 弹窗：编辑 / 新增任务 -->
    <el-dialog
      v-model="dialogVisible"
      :title="editingId ? '编辑调度任务' : '新增调度任务'"
      width="580px"
      destroy-on-close
    >
      <el-form
        ref="formRef"
        :model="formData"
        :rules="formRules"
        label-width="110px"
      >
        <el-row :gutter="16">
          <el-col :span="12">
            <el-form-item label="任务编码" prop="code">
              <el-input v-model="formData.code" placeholder="如: CLEAN_CACHE" :disabled="!!editingId" />
            </el-form-item>
          </el-col>
          <el-col :span="12">
            <el-form-item label="任务名称" prop="name">
              <el-input v-model="formData.name" placeholder="如: 定时清理缓存" />
            </el-form-item>
          </el-col>
        </el-row>

        <el-form-item label="运行执行类" prop="jobClass">
          <el-input
            v-model="formData.jobClass"
            placeholder="如: Hui.Core.Jobs.CacheCleanJob (须继承 ScheduledJobBase)"
          />
        </el-form-item>

        <el-form-item label="Cron 表达式" prop="cron">
          <el-input v-model="formData.cron" placeholder="如: 0 0/10 * * * ?" />
          <div class="cron-presets text-xs text-gray-500 mt-1">
            常用模板：
            <el-link type="primary" :underline="false" @click="formData.cron = '0 0/5 * * * ?'">每5分钟</el-link> ·
            <el-link type="primary" :underline="false" @click="formData.cron = '0 0 * * * ?'">每小时整</el-link> ·
            <el-link type="primary" :underline="false" @click="formData.cron = '0 0 2 * * ?'">每天凌晨2点</el-link>
          </div>
        </el-form-item>

        <el-form-item label="配置参数 JSON" prop="args">
          <el-input
            v-model="formData.args"
            type="textarea"
            :rows="2"
            placeholder='如: {"days": 7, "force": true}'
          />
        </el-form-item>

        <el-form-item label="启用调度" prop="enabled">
          <el-switch v-model="formData.enabled" active-text="启用" inactive-text="停用" />
        </el-form-item>
      </el-form>

      <template #footer>
        <el-button @click="dialogVisible = false">取消</el-button>
        <el-button type="primary" :loading="submitting" @click="handleSubmit">
          保存任务
        </el-button>
      </template>
    </el-dialog>

    <!-- 抽屉：任务执行历史日志 (严格对齐 docs/Job接口对接.md) -->
    <el-drawer
      v-model="logsDrawerVisible"
      :title="`[${activeJob?.name || ''}] 执行历史日志`"
      size="720px"
      destroy-on-close
    >
      <div class="logs-header-actions mb-4 flex justify-between items-center">
        <div class="flex items-center gap-2">
          <span class="text-xs text-gray-500">
            编码: <b>{{ activeJob?.code }}</b> | Cron: <code>{{ activeJob?.cron }}</code>
          </span>
          <el-select
            v-model="logQueryParam.success"
            placeholder="执行状态"
            clearable
            size="small"
            style="width: 110px"
            @change="loadJobLogs"
          >
            <el-option label="执行成功" :value="true" />
            <el-option label="执行失败" :value="false" />
          </el-select>
        </div>
        <el-button size="small" :icon="Refresh" :loading="logsLoading" @click="loadJobLogs">
          刷新
        </el-button>
      </div>

      <el-table
        v-loading="logsLoading"
        :data="jobLogs"
        border
        stripe
        size="small"
        class="logs-table"
      >
        <el-table-column prop="startedAt" label="执行开始时间" width="155" />
        <el-table-column prop="finishedAt" label="完成时间" width="155" />
        <el-table-column prop="durationMs" label="耗时" width="85" align="right">
          <template #default="{ row }">
            <span class="font-mono font-medium">{{ row.durationMs }} ms</span>
          </template>
        </el-table-column>
        <el-table-column prop="success" label="状态" width="80" align="center">
          <template #default="{ row }">
            <el-tag size="small" :type="row.success ? 'success' : 'danger'">
              {{ row.success ? '成功' : '失败' }}
            </el-tag>
          </template>
        </el-table-column>
        <el-table-column prop="message" label="返回消息 / 异常描述" min-width="180">
          <template #default="{ row }">
            <span :class="row.success ? 'text-gray-600' : 'text-red-500 font-mono text-xs'">
              {{ row.message || '-' }}
            </span>
          </template>
        </el-table-column>
        <template #empty>
          <ErrorState v-if="logsLoadError" @retry="loadJobLogs" />
          <EmptyState v-else description="暂无该任务的执行历史" />
        </template>
      </el-table>

      <!-- 日志分页 -->
      <div class="pagination-container mt-4 flex justify-end">
        <PaginationBar
              :page-index="logQueryParam.pageIndex ?? 1"
              :page-size="logQueryParam.pageSize ?? 10"
              :total="logTotal"
              :page-sizes="[10, 20, 50]"
              @change="handleJobLogPageChange"
              @refresh="loadJobLogs"
            />
      </div>
    </el-drawer>
  </div>
</template>

<script setup lang="ts">
import GridColumnSetting, { type GridColumnItem } from '@/components/common/GridColumnSetting.vue'
import PaginationBar from '@/components/common/PaginationBar.vue'
import { ref, reactive, onMounted } from 'vue'
import { Plus, Search, Refresh } from '@element-plus/icons-vue'
import { ElMessage, ElMessageBox, type FormInstance, type FormRules } from 'element-plus'
import {
  getJobsApi,
  saveJobApi,
  deleteJobApi,
  runJobApi,
  syncJobApi,
  getJobLogsApi,
  type JobItem,
  type JobQueryRequest,
  type JobSaveInput,
  type JobLogItem,
  type JobLogQueryRequest
} from '@/api/job'

const loading = ref<boolean>(false)
const loadError = ref<boolean>(false)
const tableData = ref<JobItem[]>([])
const total = ref<number>(0)

const queryParam = reactive<JobQueryRequest>({
  pageIndex: 1,
  pageSize: 20,
  keyword: '',
  enabled: undefined
})

const dialogVisible = ref<boolean>(false)
const submitting = ref<boolean>(false)
const syncingJobId = ref<string | null>(null)
const formRef = ref<FormInstance>()
const editingId = ref<string | null>(null)

// 执行日志抽屉
const logsDrawerVisible = ref<boolean>(false)
const logsLoading = ref<boolean>(false)
const logsLoadError = ref<boolean>(false)
const activeJob = ref<JobItem | null>(null)
const jobLogs = ref<JobLogItem[]>([])
const logTotal = ref<number>(0)
const logQueryParam = reactive<JobLogQueryRequest>({
  pageIndex: 1,
  pageSize: 20,
  jobId: undefined,
  success: undefined
})

const formData = reactive<JobSaveInput>({
  id: null,
  code: '',
  name: '',
  jobClass: '',
  cron: '0 0/10 * * * ?',
  args: '',
  enabled: true
})

const formRules: FormRules = {
  code: [{ required: true, message: '请输入任务唯一编码', trigger: 'blur' }],
  name: [{ required: true, message: '请输入任务名称', trigger: 'blur' }],
  jobClass: [{ required: true, message: '请输入执行类完整类名 (继承 ScheduledJobBase)', trigger: 'blur' }],
  cron: [{ required: true, message: '请输入合法的 Cron 表达式', trigger: 'blur' }]
}

function handlePageChange(page: { pageIndex: number; pageSize: number }) {
  queryParam.pageIndex = page.pageIndex
  queryParam.pageSize = page.pageSize
  loadData()
}

async function loadData() {
  loading.value = true
  loadError.value = false
  try {
    const res = await getJobsApi(queryParam)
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
  queryParam.keyword = ''
  queryParam.enabled = undefined
  handleSearch()
}

function handleCreate() {
  editingId.value = null
  formData.id = null
  formData.code = ''
  formData.name = ''
  formData.jobClass = ''
  formData.cron = '0 0/10 * * * ?'
  formData.args = ''
  formData.enabled = true
  dialogVisible.value = true
}

function handleEdit(row: JobItem) {
  editingId.value = row.id
  formData.id = row.id
  formData.code = row.code
  formData.name = row.name
  formData.jobClass = row.jobClass
  formData.cron = row.cron
  formData.args = row.args || ''
  formData.enabled = row.enabled
  dialogVisible.value = true
}

async function handleSubmit() {
  if (!formRef.value) return
  await formRef.value.validate(async valid => {
    if (!valid) return
    submitting.value = true
    try {
      await saveJobApi(formData)
      ElMessage.success('配置已保存，请查看调度同步状态')
      dialogVisible.value = false
      await loadData()
    } finally {
      submitting.value = false
    }
  })
}

async function handleRunImmediately(row: JobItem) {
  try {
    await runJobApi(row.id)
    ElMessage.success(`任务 [${row.name}] 触发立即执行成功`)
    await loadData()
  } catch (err: unknown) {
    ElMessage.error(err instanceof Error ? err.message : '立即执行失败')
  }
}

async function handleRetrySync(row: JobItem) {
  syncingJobId.value = row.id
  try {
    await syncJobApi(row.id)
    ElMessage.success(`任务 [${row.name}] 调度已同步`)
  } finally {
    syncingJobId.value = null
    await loadData()
  }
}

function handleDelete(row: JobItem) {
  ElMessageBox.confirm(`确定要移除调度任务 "${row.name} (${row.code})" 吗？此操作将同步清除该任务的调度与运行日志。`, '删除确认', {
    confirmButtonText: '确定删除',
    cancelButtonText: '取消',
    type: 'warning'
  }).then(async () => {
    await deleteJobApi(row.id)
    ElMessage.success('任务已移除')
    await loadData()
  })
}

async function handleOpenLogs(row: JobItem) {
  activeJob.value = row
  logQueryParam.jobId = row.id
  logQueryParam.pageIndex = 1
  logQueryParam.success = undefined
  logsDrawerVisible.value = true
  await loadJobLogs()
}

function handleJobLogPageChange(page: { pageIndex: number; pageSize: number }) {
  logQueryParam.pageIndex = page.pageIndex
  logQueryParam.pageSize = page.pageSize
  loadJobLogs()
}

async function loadJobLogs() {
  if (!activeJob.value) return
  logsLoading.value = true
  logsLoadError.value = false
  try {
    const res = await getJobLogsApi(logQueryParam)
    jobLogs.value = res.items
    logTotal.value = res.totalCount
  } catch {
    logsLoadError.value = true
  } finally {
    logsLoading.value = false
  }
}

const columns = ref<GridColumnItem[]>([
  { prop: 'code', label: '任务编码', visible: true },
  { prop: 'name', label: '任务名称', visible: true },
  { prop: 'cron', label: 'Cron 表达式', visible: true },
  { prop: 'jobClass', label: '执行类路径 (ScheduledJobBase)', visible: true },
  { prop: 'enabled', label: '状态', visible: true },
  { prop: 'syncStatus', label: '调度同步', visible: true },
  { prop: 'lastRunAt', label: '上次执行时间', visible: true },
  { prop: 'nextRunAt', label: '下次预计时间', visible: true },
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
.job-container {
  .search-card {
    margin-bottom: 16px;

    .filter-form {
      :deep(.el-form-item) {
        margin-bottom: 0;
        margin-right: 16px;
      }
    }
  }

  .table-card {
    .compact-table {
      width: 100%;
    }

    .pagination-container {
      margin-top: 16px;
      display: flex;
      justify-content: flex-end;
    }
  }

  .cron-presets {
    line-height: 1.8;
  }
}
</style>
