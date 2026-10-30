<template>
  <div class="page-container">
    <div class="page-header">
      <div class="header-info">
        <h2 class="page-title">人事档案</h2>
        <p class="page-desc">员工档案、任职记录与人事合同草稿，员工主数据来自组织与员工管理</p>
      </div>
    </div>

    <el-card shadow="never">
      <el-form inline @submit.prevent>
        <el-form-item label="关键字">
          <el-input
            v-model="query.keyword"
            placeholder="工号 / 姓名 / 岗位"
            clearable
            style="width: 200px"
            @keyup.enter="searchEmployees"
          />
        </el-form-item>
        <el-form-item label="部门">
          <el-select v-model="query.deptId" clearable placeholder="全部" style="width: 180px" @change="searchEmployees">
            <el-option v-for="dept in departments" :key="dept.id" :label="dept.name" :value="dept.id" />
          </el-select>
        </el-form-item>
        <el-form-item label="在职状态">
          <el-select v-model="query.state" clearable placeholder="全部" style="width: 140px" @change="searchEmployees">
            <el-option label="在职" :value="1" />
            <el-option label="离职" :value="0" />
          </el-select>
        </el-form-item>
        <el-form-item>
          <el-button type="primary" @click="searchEmployees">查询</el-button>
        </el-form-item>
      </el-form>

      <el-table :data="employees" v-loading="loading" border @row-dblclick="openProfile">
        <el-table-column prop="employeeNo" label="工号" width="130" />
        <el-table-column prop="name" label="姓名" width="120" />
        <el-table-column label="部门" min-width="150">
          <template #default="{ row }">{{ (row as HrmEmployeeDto).deptName || '—' }}</template>
        </el-table-column>
        <el-table-column label="岗位" min-width="140">
          <template #default="{ row }">{{ (row as HrmEmployeeDto).jobTitle || '—' }}</template>
        </el-table-column>
        <el-table-column label="入职日期" width="120">
          <template #default="{ row }">{{ formatDate((row as HrmEmployeeDto).joinedAt) }}</template>
        </el-table-column>
        <el-table-column label="状态" width="90">
          <template #default="{ row }">
            <el-tag :type="(row as HrmEmployeeDto).state === 1 ? 'success' : 'info'" effect="plain">
              {{ (row as HrmEmployeeDto).state === 1 ? '在职' : '离职' }}
            </el-tag>
          </template>
        </el-table-column>
        <el-table-column label="操作" width="90" fixed="right">
          <template #default="{ row }">
            <el-button link type="primary" @click="openProfile(row as HrmEmployeeDto)">档案</el-button>
          </template>
        </el-table-column>
        <template #empty>
          <ErrorState v-if="loadError" @retry="loadEmployees" />
          <EmptyState
            v-else
            :description="query.keyword || query.deptId || query.state !== undefined ? '没有找到符合条件的员工' : '当前组织还没有员工档案。'"
          />
        </template>
      </el-table>
      <PaginationBar
        :page-index="query.pageIndex"
        :page-size="query.pageSize"
        :total="total"
        @change="handlePageChange"
        @refresh="loadEmployees"
      />
    </el-card>

    <el-drawer v-model="profileVisible" :title="profile ? `${profile.name}（${profile.employeeNo}）` : '员工档案'" size="60%">
      <div v-if="profileLoading" v-loading="true" class="profile-loading" />
      <ErrorState v-else-if="profileError" @retry="loadProfile" />
      <div v-else-if="profile" class="profile">
        <el-descriptions :column="3" border>
          <el-descriptions-item label="部门">{{ profile.deptName || '—' }}</el-descriptions-item>
          <el-descriptions-item label="岗位">{{ profile.jobTitle || '—' }}</el-descriptions-item>
          <el-descriptions-item label="状态">{{ profile.state === 1 ? '在职' : '离职' }}</el-descriptions-item>
          <el-descriptions-item label="入职日期">{{ formatDate(profile.joinedAt) }}</el-descriptions-item>
          <el-descriptions-item label="手机">{{ profile.mobile || '—' }}</el-descriptions-item>
          <el-descriptions-item label="邮箱">{{ profile.email || '—' }}</el-descriptions-item>
          <el-descriptions-item label="现任职" :span="3">
            <span v-if="profile.currentAssignment">
              {{ profile.currentAssignment.deptName }} / {{ profile.currentAssignment.jobTitle || '未填岗位' }}
              （{{ formatDate(profile.currentAssignment.effectiveFrom) }} 起）
            </span>
            <span v-else>尚未生效任职</span>
          </el-descriptions-item>
        </el-descriptions>

        <el-tabs v-model="activeTab" class="profile-tabs">
          <el-tab-pane label="任职记录" name="assignment">
            <div class="tab-toolbar">
              <el-button type="primary" :disabled="profile.state !== 1" @click="openAssignmentForm()">新增任职</el-button>
              <span class="tab-hint">仅草稿可修改；生效后同一员工只保留一条现任职</span>
            </div>
            <el-table :data="assignments" v-loading="assignmentLoading" border size="small">
              <el-table-column label="生效日期" width="120">
                <template #default="{ row }">{{ formatDate((row as HrmAssignmentDto).effectiveFrom) }}</template>
              </el-table-column>
              <el-table-column label="结束日期" width="120">
                <template #default="{ row }">{{ formatDate((row as HrmAssignmentDto).effectiveTo) }}</template>
              </el-table-column>
              <el-table-column prop="deptName" label="部门" min-width="130" />
              <el-table-column label="岗位" min-width="130">
                <template #default="{ row }">{{ (row as HrmAssignmentDto).jobTitle || '—' }}</template>
              </el-table-column>
              <el-table-column label="变更原因" min-width="140">
                <template #default="{ row }">{{ (row as HrmAssignmentDto).changeReason || '—' }}</template>
              </el-table-column>
              <el-table-column label="状态" width="90">
                <template #default="{ row }">
                  <el-tag :type="assignmentTagType((row as HrmAssignmentDto).status)" effect="plain">
                    {{ assignmentStatusLabel((row as HrmAssignmentDto).status) }}
                  </el-tag>
                </template>
              </el-table-column>
              <el-table-column label="操作" width="150" fixed="right">
                <template #default="{ row }">
                  <el-button
                    v-if="(row as HrmAssignmentDto).status === 'draft'"
                    link
                    type="primary"
                    @click="openAssignmentForm(row as HrmAssignmentDto)"
                  >编辑</el-button>
                  <el-button
                    v-if="(row as HrmAssignmentDto).status === 'draft'"
                    link
                    type="success"
                    @click="activateAssignment(row as HrmAssignmentDto)"
                  >生效</el-button>
                </template>
              </el-table-column>
              <template #empty>
                <EmptyState description="还没有任职记录，点击「新增任职」登记第一条草稿。" />
              </template>
            </el-table>
          </el-tab-pane>

          <el-tab-pane label="人事合同" name="contract">
            <div class="tab-toolbar">
              <el-button type="primary" @click="openContractForm()">新增合同</el-button>
              <span class="tab-hint">只维护人事合同草稿，商务合同归合同中心</span>
            </div>
            <el-table :data="contracts" v-loading="contractLoading" border size="small">
              <el-table-column prop="contractNo" label="合同编号" width="150" />
              <el-table-column label="类型" width="120">
                <template #default="{ row }">{{ contractTypeLabel((row as HrmContractDto).contractType) }}</template>
              </el-table-column>
              <el-table-column label="开始日期" width="120">
                <template #default="{ row }">{{ formatDate((row as HrmContractDto).startDate) }}</template>
              </el-table-column>
              <el-table-column label="结束日期" width="120">
                <template #default="{ row }">{{ formatDate((row as HrmContractDto).endDate) }}</template>
              </el-table-column>
              <el-table-column label="附件" width="80">
                <template #default="{ row }">{{ (row as HrmContractDto).attachmentCount }}</template>
              </el-table-column>
              <el-table-column label="状态" width="90">
                <template #default="{ row }">
                  <el-tag :type="contractTagType((row as HrmContractDto).status)" effect="plain">
                    {{ contractStatusLabel((row as HrmContractDto).status) }}
                  </el-tag>
                </template>
              </el-table-column>
              <el-table-column label="操作" width="170" fixed="right">
                <template #default="{ row }">
                  <el-button
                    v-if="(row as HrmContractDto).status === 'draft'"
                    link
                    type="primary"
                    @click="openContractForm(row as HrmContractDto)"
                  >编辑</el-button>
                  <el-button
                    v-if="(row as HrmContractDto).status === 'draft'"
                    link
                    type="success"
                    @click="activateContract(row as HrmContractDto)"
                  >生效</el-button>
                  <el-button
                    v-if="(row as HrmContractDto).status === 'active'"
                    link
                    type="danger"
                    @click="terminateContract(row as HrmContractDto)"
                  >终止</el-button>
                </template>
              </el-table-column>
              <template #empty>
                <EmptyState description="还没有人事合同，点击「新增合同」登记草稿。" />
              </template>
            </el-table>
          </el-tab-pane>
        </el-tabs>
      </div>
    </el-drawer>

    <el-dialog v-model="assignmentFormVisible" :title="assignmentForm.id ? '编辑任职记录' : '新增任职记录'" width="520px" :close-on-click-modal="false">
      <el-form ref="assignmentFormRef" :model="assignmentForm" :rules="assignmentRules" label-width="100px">
        <el-form-item label="部门" prop="deptId">
          <el-select v-model="assignmentForm.deptId" placeholder="选择部门" style="width: 100%">
            <el-option v-for="dept in departments" :key="dept.id" :label="dept.name" :value="dept.id" />
          </el-select>
        </el-form-item>
        <el-form-item label="岗位" prop="jobTitle">
          <el-input v-model="assignmentForm.jobTitle" maxlength="100" show-word-limit placeholder="如：车间主任" />
        </el-form-item>
        <el-form-item label="生效日期" prop="effectiveFrom">
          <el-date-picker v-model="assignmentForm.effectiveFrom" type="date" value-format="YYYY-MM-DD" style="width: 100%" />
        </el-form-item>
        <el-form-item label="结束日期" prop="effectiveTo">
          <el-date-picker v-model="assignmentForm.effectiveTo" type="date" value-format="YYYY-MM-DD" clearable style="width: 100%" />
        </el-form-item>
        <el-form-item label="变更原因" prop="changeReason">
          <el-input v-model="assignmentForm.changeReason" type="textarea" :rows="2" maxlength="500" show-word-limit />
        </el-form-item>
      </el-form>
      <template #footer>
        <el-button @click="assignmentFormVisible = false">取消</el-button>
        <el-button type="primary" :loading="assignmentSaving" @click="saveAssignment">保存草稿</el-button>
      </template>
    </el-dialog>

    <el-dialog v-model="contractFormVisible" :title="contractForm.id ? '编辑人事合同' : '新增人事合同'" width="560px" :close-on-click-modal="false">
      <el-form ref="contractFormRef" :model="contractForm" :rules="contractRules" label-width="100px">
        <el-form-item label="合同编号" prop="contractNo">
          <el-input v-model="contractForm.contractNo" maxlength="50" show-word-limit placeholder="组织内唯一" />
        </el-form-item>
        <el-form-item label="合同类型" prop="contractType">
          <el-select v-model="contractForm.contractType" style="width: 100%">
            <el-option label="固定期限" value="fixed_term" />
            <el-option label="无固定期限" value="open_ended" />
            <el-option label="实习" value="internship" />
            <el-option label="劳务" value="service" />
          </el-select>
        </el-form-item>
        <el-form-item label="开始日期" prop="startDate">
          <el-date-picker v-model="contractForm.startDate" type="date" value-format="YYYY-MM-DD" style="width: 100%" />
        </el-form-item>
        <el-form-item label="结束日期" prop="endDate">
          <el-date-picker v-model="contractForm.endDate" type="date" value-format="YYYY-MM-DD" clearable style="width: 100%" />
        </el-form-item>
        <el-form-item label="签订日期" prop="signedDate">
          <el-date-picker v-model="contractForm.signedDate" type="date" value-format="YYYY-MM-DD" clearable style="width: 100%" />
        </el-form-item>
        <el-form-item v-if="contractForm.id && contractAttachments.length" label="既有附件">
          <div class="attachment-list">
            <span v-for="file in contractAttachments" :key="file.fileId" class="attachment-item">
              {{ file.fileName }}（{{ formatSize(file.fileSize) }}）
            </span>
          </div>
        </el-form-item>
      </el-form>
      <template #footer>
        <el-button @click="contractFormVisible = false">取消</el-button>
        <el-button type="primary" :loading="contractSaving" @click="saveContract">保存草稿</el-button>
      </template>
    </el-dialog>
  </div>
</template>

<script setup lang="ts">
import { onMounted, reactive, ref } from 'vue'
import type { FormInstance, FormRules } from 'element-plus'
import { ElMessage, ElMessageBox } from 'element-plus'
import PaginationBar from '@/components/common/PaginationBar.vue'
import EmptyState from '@/components/common/EmptyState.vue'
import ErrorState from '@/components/common/ErrorState.vue'
import {
  activateHrmAssignmentApi,
  activateHrmContractApi,
  getHrmAssignmentsApi,
  getHrmContractsApi,
  getHrmDepartmentsApi,
  getHrmEmployeeApi,
  getHrmEmployeesApi,
  saveHrmAssignmentApi,
  saveHrmContractApi,
  terminateHrmContractApi,
  type HrmAssignmentDto,
  type HrmContractAttachmentDto,
  type HrmContractDto,
  type HrmDepartmentDto,
  type HrmEmployeeDetailDto,
  type HrmEmployeeDto,
  type HrmEmployeeQuery
} from '@/api/hrm'

const query = reactive<HrmEmployeeQuery & { keyword?: string }>({ pageIndex: 1, pageSize: 20 })
const employees = ref<HrmEmployeeDto[]>([])
const total = ref(0)
const loading = ref(false)
const loadError = ref(false)
const departments = ref<HrmDepartmentDto[]>([])

const profileVisible = ref(false)
const profileLoading = ref(false)
const profileError = ref(false)
const profile = ref<HrmEmployeeDetailDto | null>(null)
const activeTab = ref('assignment')

const assignments = ref<HrmAssignmentDto[]>([])
const assignmentLoading = ref(false)
const contracts = ref<HrmContractDto[]>([])
const contractLoading = ref(false)
const contractAttachments = ref<HrmContractAttachmentDto[]>([])

const assignmentFormVisible = ref(false)
const assignmentSaving = ref(false)
const assignmentFormRef = ref<FormInstance>()
const assignmentForm = reactive({
  id: null as string | null,
  commandId: '',
  expectedRevision: 0,
  deptId: '',
  jobTitle: '',
  effectiveFrom: '',
  effectiveTo: '' as string | null,
  changeReason: ''
})
const assignmentRules: FormRules = {
  deptId: [{ required: true, message: '请选择部门', trigger: 'change' }],
  effectiveFrom: [{ required: true, message: '请选择生效日期', trigger: 'change' }]
}

const contractFormVisible = ref(false)
const contractSaving = ref(false)
const contractFormRef = ref<FormInstance>()
const contractForm = reactive({
  id: null as string | null,
  commandId: '',
  expectedRevision: 0,
  contractNo: '',
  contractType: 'fixed_term',
  startDate: '',
  endDate: '' as string | null,
  signedDate: '' as string | null
})
const contractRules: FormRules = {
  contractNo: [{ required: true, whitespace: true, message: '请输入合同编号', trigger: 'blur' }],
  contractType: [{ required: true, message: '请选择合同类型', trigger: 'change' }],
  startDate: [{ required: true, message: '请选择开始日期', trigger: 'change' }]
}

onMounted(async () => {
  await Promise.all([loadEmployees(), loadDepartments()])
})

async function loadDepartments() {
  try {
    departments.value = await getHrmDepartmentsApi()
  } catch {
    departments.value = []
  }
}

async function loadEmployees() {
  loading.value = true
  loadError.value = false
  try {
    const result = await getHrmEmployeesApi(query)
    employees.value = result.items
    total.value = result.totalCount
  } catch {
    employees.value = []
    total.value = 0
    loadError.value = true
  } finally {
    loading.value = false
  }
}

function searchEmployees() {
  query.pageIndex = 1
  void loadEmployees()
}

function handlePageChange(page: { pageIndex: number; pageSize: number }) {
  query.pageIndex = page.pageIndex
  query.pageSize = page.pageSize
  void loadEmployees()
}

async function openProfile(row: HrmEmployeeDto) {
  profileVisible.value = true
  profileLoading.value = true
  profileError.value = false
  profile.value = null
  activeTab.value = 'assignment'
  try {
    profile.value = await getHrmEmployeeApi(row.id)
    await Promise.all([loadAssignments(), loadContracts()])
  } catch {
    profileError.value = true
  } finally {
    profileLoading.value = false
  }
}

async function loadProfile() {
  if (!profile.value) return
  await openProfile(profile.value)
}

async function loadAssignments() {
  if (!profile.value) return
  assignmentLoading.value = true
  try {
    const result = await getHrmAssignmentsApi(profile.value.id, { pageIndex: 1, pageSize: 100 })
    assignments.value = result.items
  } catch {
    assignments.value = []
  } finally {
    assignmentLoading.value = false
  }
}

async function loadContracts() {
  if (!profile.value) return
  contractLoading.value = true
  try {
    const result = await getHrmContractsApi(profile.value.id, { pageIndex: 1, pageSize: 100 })
    contracts.value = result.items
  } catch {
    contracts.value = []
  } finally {
    contractLoading.value = false
  }
}

function openAssignmentForm(row?: HrmAssignmentDto) {
  assignmentForm.id = row?.id ?? null
  assignmentForm.commandId = newCommandId()
  assignmentForm.expectedRevision = row?.revision ?? 0
  assignmentForm.deptId = row?.deptId ?? profile.value?.deptId ?? ''
  assignmentForm.jobTitle = row?.jobTitle ?? ''
  assignmentForm.effectiveFrom = toDateInput(row?.effectiveFrom)
  assignmentForm.effectiveTo = row?.effectiveTo ? toDateInput(row.effectiveTo) : ''
  assignmentForm.changeReason = row?.changeReason ?? ''
  assignmentFormVisible.value = true
}

async function saveAssignment() {
  if (!profile.value) return
  const valid = await assignmentFormRef.value?.validate().catch(() => false)
  if (!valid) return
  assignmentSaving.value = true
  try {
    await saveHrmAssignmentApi({
      id: assignmentForm.id,
      commandId: assignmentForm.commandId,
      expectedRevision: assignmentForm.expectedRevision,
      employeeId: profile.value.id,
      deptId: assignmentForm.deptId,
      jobTitle: assignmentForm.jobTitle || null,
      effectiveFrom: toIsoDate(assignmentForm.effectiveFrom)!,
      effectiveTo: assignmentForm.effectiveTo ? toIsoDate(assignmentForm.effectiveTo) : null,
      changeReason: assignmentForm.changeReason || null
    })
    ElMessage.success('任职草稿已保存')
    assignmentFormVisible.value = false
    await Promise.all([loadAssignments(), refreshProfile()])
  } catch {
    return
  } finally {
    assignmentSaving.value = false
  }
}

async function activateAssignment(row: HrmAssignmentDto) {
  try {
    await ElMessageBox.confirm(
      `确认将 ${formatDate(row.effectiveFrom)} 起的「${row.deptName} / ${row.jobTitle || '未填岗位'}」任职生效？生效后现有任职将转为历史。`,
      '任职生效',
      { type: 'warning', confirmButtonText: '确认生效', cancelButtonText: '取消' }
    )
  } catch {
    return
  }
  try {
    await activateHrmAssignmentApi(row.id, { commandId: newCommandId(), expectedRevision: row.revision })
    ElMessage.success('任职已生效')
    await Promise.all([loadAssignments(), refreshProfile()])
  } catch {
    return
  }
}

function openContractForm(row?: HrmContractDto) {
  contractForm.id = row?.id ?? null
  contractForm.commandId = newCommandId()
  contractForm.expectedRevision = row?.revision ?? 0
  contractForm.contractNo = row?.contractNo ?? ''
  contractForm.contractType = row?.contractType ?? 'fixed_term'
  contractForm.startDate = toDateInput(row?.startDate ?? `${new Date().getFullYear()}-01-01`)
  contractForm.endDate = row?.endDate ? toDateInput(row.endDate) : ''
  contractForm.signedDate = row?.signedDate ? toDateInput(row.signedDate) : ''
  contractAttachments.value = row?.attachments ?? []
  contractFormVisible.value = true
}

async function saveContract() {
  if (!profile.value) return
  const valid = await contractFormRef.value?.validate().catch(() => false)
  if (!valid) return
  contractSaving.value = true
  try {
    await saveHrmContractApi({
      id: contractForm.id,
      commandId: contractForm.commandId,
      expectedRevision: contractForm.expectedRevision,
      employeeId: profile.value.id,
      contractNo: contractForm.contractNo,
      contractType: contractForm.contractType,
      startDate: toIsoDate(contractForm.startDate)!,
      endDate: contractForm.endDate ? toIsoDate(contractForm.endDate) : null,
      signedDate: contractForm.signedDate ? toIsoDate(contractForm.signedDate) : null
    })
    ElMessage.success('合同草稿已保存')
    contractFormVisible.value = false
    await Promise.all([loadContracts(), refreshProfile()])
  } catch {
    return
  } finally {
    contractSaving.value = false
  }
}

async function refreshProfile() {
  if (!profile.value) return
  try {
    profile.value = await getHrmEmployeeApi(profile.value.id)
  } catch {
    profileError.value = true
  }
}

async function activateContract(row: HrmContractDto) {
  try {
    await ElMessageBox.confirm(
      `确认将合同「${row.contractNo}」（${formatDate(row.startDate)} 起）标记为生效？同一员工同时只能有一份生效合同。`,
      '合同生效',
      { type: 'warning', confirmButtonText: '确认生效', cancelButtonText: '取消' }
    )
  } catch {
    return
  }
  try {
    await activateHrmContractApi(row.id, { commandId: newCommandId(), expectedRevision: row.revision })
    ElMessage.success('合同已生效')
    await Promise.all([loadContracts(), refreshProfile()])
  } catch {
    return
  }
}

async function terminateContract(row: HrmContractDto) {
  try {
    await ElMessageBox.confirm(
      `确认终止合同「${row.contractNo}」？终止后不可再编辑，也不能恢复生效。`,
      '终止合同',
      { type: 'warning', confirmButtonText: '确认终止', cancelButtonText: '取消' }
    )
  } catch {
    return
  }
  try {
    await terminateHrmContractApi(row.id, { commandId: newCommandId(), expectedRevision: row.revision })
    ElMessage.success('合同已终止')
    await Promise.all([loadContracts(), refreshProfile()])
  } catch {
    return
  }
}

function newCommandId() {
  return crypto.randomUUID()
}

function toDateInput(value?: string | null) {
  if (!value) return ''
  return value.slice(0, 10)
}

function toIsoDate(value: string) {
  if (!value) return null
  return `${value.slice(0, 10)}T00:00:00.000Z`
}

function formatDate(value?: string | null) {
  if (!value) return '—'
  return value.slice(0, 10)
}

function formatSize(size: number) {
  if (size < 1024) return `${size} B`
  if (size < 1024 * 1024) return `${(size / 1024).toFixed(1)} KB`
  return `${(size / 1024 / 1024).toFixed(1)} MB`
}

function assignmentStatusLabel(status: string) {
  return status === 'draft' ? '草稿' : status === 'active' ? '生效中' : '历史'
}

function assignmentTagType(status: string) {
  return status === 'draft' ? 'warning' : status === 'active' ? 'success' : 'info'
}

function contractStatusLabel(status: string) {
  return status === 'draft' ? '草稿' : status === 'active' ? '已生效' : '已终止'
}

function contractTagType(status: string) {
  return status === 'draft' ? 'warning' : status === 'active' ? 'success' : 'info'
}

function contractTypeLabel(type: string) {
  if (type === 'fixed_term') return '固定期限'
  if (type === 'open_ended') return '无固定期限'
  if (type === 'internship') return '实习'
  if (type === 'service') return '劳务'
  return type
}
</script>

<style scoped>
.page-container { padding: 20px; }
.page-header { margin-bottom: 16px; }
.page-title { margin: 0 0 6px; font-size: 20px; color: #1f2d3d; }
.page-desc { margin: 0; font-size: 13px; color: #7a8699; }
.profile-loading { height: 240px; }
.profile-tabs { margin-top: 18px; }
.tab-toolbar { display: flex; align-items: center; gap: 12px; margin-bottom: 12px; }
.tab-hint { font-size: 12px; color: #8c98a8; }
.attachment-list { display: flex; flex-direction: column; gap: 4px; font-size: 13px; color: #4a5768; }
.attachment-item { line-height: 1.6; }
</style>
