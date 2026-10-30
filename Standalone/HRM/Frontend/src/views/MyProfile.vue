<template>
  <div class="page">
    <div class="page-head">
      <h2>我的档案</h2>
      <p>本人可查看自己的档案、任职历史与人事合同；管理维护入口在「员工档案」。</p>
    </div>

    <el-alert v-if="!hasToken" type="warning" :closable="false" show-icon
      title="未载入访问凭据" description="点击右上角「凭据」填入主平台签发的 access token 后刷新。" />

    <el-skeleton v-else-if="loading" :rows="6" animated />

    <el-alert v-else-if="loadError" type="error" :closable="false" show-icon>
      <template #title>
        <span>档案加载失败 </span>
        <el-button size="small" link type="primary" @click="load">重试</el-button>
      </template>
      <span>{{ errorMessage || '请检查凭据与后端服务是否可用。' }}</span>
    </el-alert>

    <el-empty v-else-if="notFound" description="当前账号没有员工档案，请联系人事维护。" />

    <template v-else-if="profile">
      <el-card shadow="never" class="card">
        <template #header>
          <div class="card-head">
            <span class="card-title">{{ profile.name }}（{{ profile.employeeNo }}）</span>
            <el-tag :type="profile.state === 1 ? 'success' : 'info'" effect="plain">
              {{ profile.state === 1 ? '在职' : '离职' }}
            </el-tag>
          </div>
        </template>
        <el-descriptions :column="3" border>
          <el-descriptions-item label="部门">{{ profile.deptName || '—' }}</el-descriptions-item>
          <el-descriptions-item label="岗位">{{ profile.jobTitle || '—' }}</el-descriptions-item>
          <el-descriptions-item label="入职日期">{{ date(profile.joinedAt) }}</el-descriptions-item>
          <el-descriptions-item label="手机">{{ profile.mobile || '—' }}</el-descriptions-item>
          <el-descriptions-item label="邮箱">{{ profile.email || '—' }}</el-descriptions-item>
          <el-descriptions-item label="离职日期">{{ date(profile.leftAt) }}</el-descriptions-item>
          <el-descriptions-item label="现任职" :span="3">
            <span v-if="profile.currentAssignment">
              {{ profile.currentAssignment.deptName }} / {{ profile.currentAssignment.jobTitle || '未填岗位' }}
              （{{ date(profile.currentAssignment.effectiveFrom) }} 起）
            </span>
            <span v-else>尚未生效任职</span>
          </el-descriptions-item>
        </el-descriptions>
      </el-card>

      <el-card shadow="never" class="card">
        <template #header>
          <span class="card-title">任职记录（{{ profile.assignmentCount }}）</span>
        </template>
        <el-table :data="assignments" v-loading="assignmentLoading" border size="small">
          <el-table-column label="生效日期" width="120">
            <template #default="{ row }">{{ date(row.effectiveFrom) }}</template>
          </el-table-column>
          <el-table-column label="结束日期" width="120">
            <template #default="{ row }">{{ date(row.effectiveTo) }}</template>
          </el-table-column>
          <el-table-column prop="deptName" label="部门" min-width="140" />
          <el-table-column label="岗位" min-width="140">
            <template #default="{ row }">{{ row.jobTitle || '—' }}</template>
          </el-table-column>
          <el-table-column label="状态" width="100">
            <template #default="{ row }">
              <el-tag :type="row.status === 'active' ? 'success' : 'info'" effect="plain">
                {{ statusText(row.status) }}
              </el-tag>
            </template>
          </el-table-column>
          <template #empty>
            <el-empty description="还没有任职记录" :image-size="60" />
          </template>
        </el-table>
      </el-card>

      <el-card shadow="never" class="card">
        <template #header>
          <span class="card-title">人事合同（{{ profile.contractCount }}）</span>
        </template>
        <el-table :data="contracts" v-loading="contractLoading" border size="small">
          <el-table-column prop="contractNo" label="合同编号" width="150" />
          <el-table-column label="类型" width="120">
            <template #default="{ row }">{{ typeText(row.contractType) }}</template>
          </el-table-column>
          <el-table-column label="开始日期" width="120">
            <template #default="{ row }">{{ date(row.startDate) }}</template>
          </el-table-column>
          <el-table-column label="结束日期" width="120">
            <template #default="{ row }">{{ date(row.endDate) }}</template>
          </el-table-column>
          <el-table-column label="签订日期" width="120">
            <template #default="{ row }">{{ date(row.signedDate) }}</template>
          </el-table-column>
          <el-table-column label="附件" min-width="200">
            <template #default="{ row }">
              <span v-if="!row.attachments.length">—</span>
              <div v-else class="files">
                <span v-for="file in row.attachments" :key="file.fileId" class="file">
                  {{ file.fileName }}（{{ size(file.fileSize) }}）
                </span>
              </div>
            </template>
          </el-table-column>
          <el-table-column label="状态" width="100">
            <template #default="{ row }">
              <el-tag :type="row.status === 'active' ? 'success' : row.status === 'draft' ? 'warning' : 'info'" effect="plain">
                {{ contractStatusText(row.status) }}
              </el-tag>
            </template>
          </el-table-column>
          <template #empty>
            <el-empty description="还没有人事合同" :image-size="60" />
          </template>
        </el-table>
      </el-card>
    </template>
  </div>
</template>

<script setup lang="ts">
import { onMounted, ref } from 'vue'
import { getToken } from '../api/client'
import {
  getMyAssignmentsApi,
  getMyContractsApi,
  getMyProfileApi,
  type MyAssignment,
  type MyContract,
  type MyProfile
} from '../api/hrm'

const hasToken = ref(Boolean(getToken()))
const loading = ref(false)
const loadError = ref(false)
const notFound = ref(false)
const errorMessage = ref('')
const profile = ref<MyProfile | null>(null)
const assignments = ref<MyAssignment[]>([])
const contracts = ref<MyContract[]>([])
const assignmentLoading = ref(false)
const contractLoading = ref(false)

onMounted(load)

async function load() {
  hasToken.value = Boolean(getToken())
  if (!hasToken.value) return
  loading.value = true
  loadError.value = false
  notFound.value = false
  errorMessage.value = ''
  try {
    profile.value = await getMyProfileApi()
    await Promise.all([loadAssignments(), loadContracts()])
  } catch (error) {
    const status = (error as { response?: { status?: number } })?.response?.status
    if (status === 404) {
      notFound.value = true
    } else {
      loadError.value = true
      errorMessage.value = (error as Error)?.message || ''
    }
  } finally {
    loading.value = false
  }
}

async function loadAssignments() {
  assignmentLoading.value = true
  try {
    const result = await getMyAssignmentsApi({ pageIndex: 1, pageSize: 100 })
    assignments.value = result.items
  } finally {
    assignmentLoading.value = false
  }
}

async function loadContracts() {
  contractLoading.value = true
  try {
    const result = await getMyContractsApi({ pageIndex: 1, pageSize: 100 })
    contracts.value = result.items
  } finally {
    contractLoading.value = false
  }
}

function date(value?: string | null) {
  return value ? value.slice(0, 10) : '—'
}

function size(bytes: number) {
  if (bytes < 1024) return `${bytes} B`
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`
  return `${(bytes / 1024 / 1024).toFixed(1)} MB`
}

function statusText(status: string) {
  return status === 'active' ? '生效中' : status === 'draft' ? '草稿' : '历史'
}

function contractStatusText(status: string) {
  return status === 'active' ? '已生效' : status === 'draft' ? '草稿' : '已终止'
}

function typeText(type: string) {
  if (type === 'fixed_term') return '固定期限'
  if (type === 'open_ended') return '无固定期限'
  if (type === 'internship') return '实习'
  if (type === 'service') return '劳务'
  return type
}
</script>

<style scoped>
.page { max-width: 1180px; }
.page-head { margin-bottom: 16px; }
.page-head h2 { margin: 0 0 6px; font-size: 20px; }
.page-head p { margin: 0; font-size: 13px; color: #7a8699; }
.card { margin-bottom: 16px; }
.card-head { display: flex; align-items: center; gap: 10px; }
.card-title { font-size: 15px; font-weight: 600; }
.files { display: flex; flex-direction: column; gap: 2px; font-size: 13px; }
.file { line-height: 1.6; color: #4a5768; }
</style>
