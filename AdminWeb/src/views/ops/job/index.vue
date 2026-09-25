<template>
  <div class="job-container">
    <!-- 头部信息 -->
    <div class="page-header">
      <div class="header-info">
        <h2 class="page-title">定时任务调度 (Quartz)</h2>
        <p class="page-desc">监控与管理分布式后台作业计划、Cron 周期配置及手动触发执行</p>
      </div>
      <div class="header-actions">
        <el-button
          v-permission="'ops.job.save'"
          type="primary"
          :icon="Plus"
          @click="handleCreate"
        >
          新增作业任务
        </el-button>
        <el-button :icon="Refresh" @click="loadData">刷新</el-button>
      </div>
    </div>

    <!-- 表格区 -->
    <div class="table-wrapper">
      <el-table
        v-loading="loading"
        :data="list"
        border
        stripe
        class="compact-table"
      >
        <el-table-column prop="name" label="任务名称" min-width="180">
          <template #default="{ row }">
            <span class="font-medium text-gray-900">{{ row.name }}</span>
            <div v-if="row.description" class="text-xs text-gray-400 mt-1">{{ row.description }}</div>
          </template>
        </el-table-column>
        <el-table-column prop="group" label="任务分组" width="120" align="center">
          <template #default="{ row }">
            <el-tag size="small" type="info">{{ row.group }}</el-tag>
          </template>
        </el-table-column>
        <el-table-column prop="cron" label="Cron 表达式" width="140">
          <template #default="{ row }">
            <span class="font-mono text-xs font-semibold text-blue-600">{{ row.cron }}</span>
          </template>
        </el-table-column>
        <el-table-column prop="jobClass" label="执行类路径" min-width="220" show-overflow-tooltip>
          <template #default="{ row }">
            <span class="font-mono text-xs text-gray-500">{{ row.jobClass }}</span>
          </template>
        </el-table-column>
        <el-table-column prop="status" label="状态" width="100" align="center">
          <template #default="{ row }">
            <el-tag :type="row.status === 'running' ? 'success' : 'warning'" size="small">
              {{ row.status === 'running' ? '运行中' : '已暂停' }}
            </el-tag>
          </template>
        </el-table-column>
        <el-table-column prop="lastRunTime" label="上次执行" width="160" />
        <el-table-column prop="nextRunTime" label="下次预计" width="160" />
        <el-table-column label="操作" width="220" fixed="right">
          <template #default="{ row }">
            <el-button
              v-permission="'ops.job.trigger'"
              type="primary"
              link
              size="small"
              @click="handleTrigger(row as any)"
            >
              立即执行
            </el-button>
            <el-button
              v-if="row.status === 'running'"
              v-permission="'ops.job.save'"
              type="warning"
              link
              size="small"
              @click="toggleStatus(row as any, 'paused')"
            >
              暂停
            </el-button>
            <el-button
              v-else
              v-permission="'ops.job.save'"
              type="success"
              link
              size="small"
              @click="toggleStatus(row as any, 'running')"
            >
              恢复
            </el-button>
            <el-button
              v-permission="'ops.job.save'"
              type="primary"
              link
              size="small"
              @click="handleEdit(row as any)"
            >
              编辑
            </el-button>
            <el-button
              v-permission="'ops.job.delete'"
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
          <el-empty description="暂无计划调度任务" />
        </template>
      </el-table>
    </div>

    <!-- 弹窗：编辑任务 -->
    <el-dialog
      v-model="dialogVisible"
      :title="editingId ? '编辑调度任务' : '新增调度任务'"
      width="540px"
      destroy-on-close
    >
      <el-form
        ref="formRef"
        :model="formData"
        :rules="formRules"
        label-width="105px"
      >
        <el-form-item label="任务名称" prop="name">
          <el-input v-model="formData.name" placeholder="如: 每日日志归档作业" />
        </el-form-item>
        <el-form-item label="所属分组" prop="group">
          <el-input v-model="formData.group" placeholder="如: System / Maintenance" />
        </el-form-item>
        <el-form-item label="作业类路径" prop="jobClass">
          <el-input
            v-model="formData.jobClass"
            placeholder="如: Hui.Core.Jobs.CleanTokensJob"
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
        <el-form-item label="任务描述" prop="description">
          <el-input
            v-model="formData.description"
            type="textarea"
            :rows="3"
            placeholder="任务的执行目标与作用说明"
          />
        </el-form-item>
      </el-form>
      <template #footer>
        <el-button @click="dialogVisible = false">取消</el-button>
        <el-button type="primary" :loading="submitting" @click="handleSubmit">
          保存任务
        </el-button>
      </template>
    </el-dialog>
  </div>
</template>

<script setup lang="ts">
import { ref, reactive, onMounted } from 'vue'
import { Plus, Refresh } from '@element-plus/icons-vue'
import { ElMessage, ElMessageBox, type FormInstance, type FormRules } from 'element-plus'
import {
  getJobsApi,
  saveJobApi,
  deleteJobApi,
  toggleJobStatusApi,
  triggerJobApi,
  type JobItem,
  type JobSaveInput
} from '@/api/ops'

const loading = ref<boolean>(false)
const list = ref<JobItem[]>([])

const dialogVisible = ref<boolean>(false)
const submitting = ref<boolean>(false)
const formRef = ref<FormInstance>()
const editingId = ref<string | null>(null)

const formData = reactive<JobSaveInput>({
  id: null,
  name: '',
  group: 'System',
  jobClass: '',
  cron: '0 0/10 * * * ?',
  description: ''
})

const formRules: FormRules = {
  name: [{ required: true, message: '请输入任务名称', trigger: 'blur' }],
  group: [{ required: true, message: '请输入任务分组', trigger: 'blur' }],
  jobClass: [{ required: true, message: '请输入执行类全路径', trigger: 'blur' }],
  cron: [{ required: true, message: '请输入合法的 Cron 表达式', trigger: 'blur' }]
}

async function loadData() {
  loading.value = true
  try {
    list.value = await getJobsApi()
  } finally {
    loading.value = false
  }
}

function handleCreate() {
  editingId.value = null
  formData.id = null
  formData.name = ''
  formData.group = 'System'
  formData.jobClass = ''
  formData.cron = '0 0/10 * * * ?'
  formData.description = ''
  dialogVisible.value = true
}

function handleEdit(row: JobItem) {
  editingId.value = row.id
  formData.id = row.id
  formData.name = row.name
  formData.group = row.group
  formData.jobClass = row.jobClass
  formData.cron = row.cron
  formData.description = row.description || ''
  dialogVisible.value = true
}

async function handleSubmit() {
  if (!formRef.value) return
  await formRef.value.validate(async valid => {
    if (!valid) return
    submitting.value = true
    try {
      await saveJobApi(formData)
      ElMessage.success('调度任务已保存')
      dialogVisible.value = false
      await loadData()
    } finally {
      submitting.value = false
    }
  })
}

async function toggleStatus(row: JobItem, status: 'running' | 'paused') {
  await toggleJobStatusApi(row.id, status)
  row.status = status
  ElMessage.success(status === 'running' ? '任务已恢复运行' : '任务已暂停')
}

async function handleTrigger(row: JobItem) {
  try {
    await triggerJobApi(row.id)
    ElMessage.success(`任务 [${row.name}] 已下发立即执行指令`)
  } catch {
    // 错误处理
  }
}

function handleDelete(row: JobItem) {
  ElMessageBox.confirm(`确定要移除调度任务 "${row.name}" 吗？`, '删除确认', {
    confirmButtonText: '确定删除',
    cancelButtonText: '取消',
    type: 'warning'
  }).then(async () => {
    await deleteJobApi(row.id)
    ElMessage.success('任务已移除')
    await loadData()
  })
}

onMounted(() => {
  loadData()
})
</script>

<style scoped lang="scss">
.job-container {
  padding: 20px;
  background-color: #ffffff;
  border-radius: 6px;
  border: 1px solid #e5e7eb;

  .page-header {
    display: flex;
    justify-content: space-between;
    align-items: flex-start;
    margin-bottom: 20px;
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

  .table-wrapper {
    .compact-table {
      width: 100%;
    }
  }

  .cron-presets {
    line-height: 1.8;
  }
}
</style>
