<template>
  <div class="page">
    <div class="page-head">
      <h2>员工档案</h2>
      <p>管理端维护任职记录与人事合同草稿；需要 hrm.manage 权限。</p>
    </div>

    <el-alert v-if="!hasToken" type="warning" :closable="false" show-icon
      title="未载入访问凭据" description="点击右上角「凭据」填入主平台签发的 access token 后刷新。" />

    <el-card v-else shadow="never">
      <el-form inline @submit.prevent>
        <el-form-item label="关键字">
          <el-input v-model="query.keyword" placeholder="工号 / 姓名 / 岗位" clearable style="width: 200px" @keyup.enter="search" />
        </el-form-item>
        <el-form-item label="部门">
          <el-select v-model="query.deptId" clearable placeholder="全部" style="width: 180px" @change="search">
            <el-option v-for="dept in departments" :key="dept.id" :label="dept.name" :value="dept.id" />
          </el-select>
        </el-form-item>
        <el-form-item label="状态">
          <el-select v-model="query.state" clearable placeholder="全部" style="width: 130px" @change="search">
            <el-option label="在职" :value="1" />
            <el-option label="离职" :value="0" />
          </el-select>
        </el-form-item>
        <el-form-item>
          <el-button type="primary" @click="search">查询</el-button>
          <el-button @click="load">刷新</el-button>
        </el-form-item>
      </el-form>

      <el-alert v-if="loadError" type="error" :closable="false" show-icon class="inline-alert">
        <template #title>
          <span>员工列表加载失败 </span>
          <el-button size="small" link type="primary" @click="load">重试</el-button>
        </template>
        <span>{{ errorMessage || '请确认凭据具备 hrm.manage 权限，且后端已连接数据库。' }}</span>
      </el-alert>

      <el-table v-else :data="employees" v-loading="loading" border @row-dblclick="openProfile">
        <el-table-column prop="employeeNo" label="工号" width="130" />
        <el-table-column prop="name" label="姓名" width="120" />
        <el-table-column label="部门" min-width="150">
          <template #default="{ row }">{{ row.deptName || '—' }}</template>
        </el-table-column>
        <el-table-column label="岗位" min-width="140">
          <template #default="{ row }">{{ row.jobTitle || '—' }}</template>
        </el-table-column>
        <el-table-column label="入职日期" width="120">
          <template #default="{ row }">{{ date(row.joinedAt) }}</template>
        </el-table-column>
        <el-table-column label="状态" width="90">
          <template #default="{ row }">
            <el-tag :type="row.state === 1 ? 'success' : 'info'" effect="plain">
              {{ row.state === 1 ? '在职' : '离职' }}
            </el-tag>
          </template>
        </el-table-column>
        <el-table-column label="操作" width="90" fixed="right">
          <template #default="{ row }">
            <el-button link type="primary" @click="openProfile(row)">档案</el-button>
          </template>
        </el-table-column>
        <template #empty>
          <el-empty description="没有符合条件的员工" :image-size="60" />
        </template>
      </el-table>

      <el-pagination
        v-if="!loadError"
        class="pager"
        :current-page="query.pageIndex"
        :page-size="query.pageSize"
        :total="total"
        :page-sizes="[20, 50, 100]"
        layout="total, sizes, prev, pager, next"
        @current-change="onPage"
        @size-change="onSize"
      />
    </el-card>

    <el-drawer v-model="drawerVisible" :title="current ? `${current.name}（${current.employeeNo}）` : '员工档案'" size="62%">
      <el-skeleton v-if="profileLoading" :rows="6" animated />
      <template v-else-if="current">
        <el-descriptions :column="3" border size="small">
          <el-descriptions-item label="部门">{{ current.deptName || '—' }}</el-descriptions-item>
          <el-descriptions-item label="岗位">{{ current.jobTitle || '—' }}</el-descriptions-item>
          <el-descriptions-item label="状态">{{ current.state === 1 ? '在职' : '离职' }}</el-descriptions-item>
          <el-descriptions-item label="入职日期">{{ date(current.joinedAt) }}</el-descriptions-item>
          <el-descriptions-item label="离职日期">{{ date(current.leftAt) }}</el-descriptions-item>
          <el-descriptions-item label="工号">{{ current.employeeNo }}</el-descriptions-item>
        </el-descriptions>

        <el-tabs v-model="activeTab" class="tabs">
          <el-tab-pane label="任职记录" name="assignment">
            <div class="toolbar">
              <el-button type="primary" size="small" :disabled="current.state !== 1" @click="openAssignmentForm()">新增任职</el-button>
              <span class="hint">保存为草稿，生效后同员工只保留一条现任职</span>
            </div>
            <el-table :data="assignments" v-loading="assignmentLoading" border size="small">
              <el-table-column label="生效日期" width="110">
                <template #default="{ row }">{{ date(row.effectiveFrom) }}</template>
              </el-table-column>
              <el-table-column label="结束日期" width="110">
                <template #default="{ row }">{{ date(row.effectiveTo) }}</template>
              </el-table-column>
              <el-table-column prop="deptName" label="部门" min-width="130" />
              <el-table-column label="岗位" min-width="130">
                <template #default="{ row }">{{ row.jobTitle || '—' }}</template>
              </el-table-column>
              <el-table-column label="状态" width="90">
                <template #default="{ row }">
                  <el-tag :type="row.status === 'active' ? 'success' : row.status === 'draft' ? 'warning' : 'info'" effect="plain">
                    {{ assignmentStatusText(row.status) }}
                  </el-tag>
                </template>
              </el-table-column>
              <el-table-column label="操作" width="140" fixed="right">
                <template #default="{ row }">
                  <template v-if="row.status === 'draft'">
                    <el-button link type="primary" @click="openAssignmentForm(row)">编辑</el-button>
                    <el-button link type="success" @click="activateAssignment(row)">生效</el-button>
                  </template>
                </template>
              </el-table-column>
              <template #empty>
                <el-empty description="还没有任职记录" :image-size="60" />
              </template>
            </el-table>
          </el-tab-pane>

          <el-tab-pane label="人事合同" name="contract">
            <div class="toolbar">
              <el-button type="primary" size="small" @click="openContractForm()">新增合同</el-button>
              <span class="hint">只维护人事合同草稿</span>
            </div>
            <el-table :data="contracts" v-loading="contractLoading" border size="small">
              <el-table-column prop="contractNo" label="合同编号" width="150" />
              <el-table-column label="类型" width="120">
                <template #default="{ row }">{{ contractTypeText(row.contractType) }}</template>
              </el-table-column>
              <el-table-column label="开始日期" width="110">
                <template #default="{ row }">{{ date(row.startDate) }}</template>
              </el-table-column>
              <el-table-column label="结束日期" width="110">
                <template #default="{ row }">{{ date(row.endDate) }}</template>
              </el-table-column>
              <el-table-column label="附件" width="80">
                <template #default="{ row }">{{ row.attachmentCount }}</template>
              </el-table-column>
              <el-table-column label="状态" width="90">
                <template #default="{ row }">
                  <el-tag :type="row.status === 'active' ? 'success' : row.status === 'draft' ? 'warning' : 'info'" effect="plain">
                    {{ contractStatusText(row.status) }}
                  </el-tag>
                </template>
              </el-table-column>
              <el-table-column label="操作" width="170" fixed="right">
                <template #default="{ row }">
                  <el-button v-if="row.status === 'draft'" link type="primary" @click="openContractForm(row)">编辑</el-button>
                  <el-button v-if="row.status === 'draft'" link type="success" @click="activateContract(row)">生效</el-button>
                  <el-button v-if="row.status === 'active'" link type="danger" @click="terminateContract(row)">终止</el-button>
                </template>
              </el-table-column>
              <template #empty>
                <el-empty description="还没有人事合同" :image-size="60" />
              </template>
            </el-table>
          </el-tab-pane>
        </el-tabs>
      </template>
    </el-drawer>

    <el-dialog v-model="assignmentVisible" :title="assignmentForm.id ? '编辑任职记录' : '新增任职记录'" width="520px" :close-on-click-modal="false">
      <el-form ref="assignmentFormRef" :model="assignmentForm" :rules="assignmentRules" label-width="100px">
        <el-form-item label="部门" prop="deptId">
          <el-select v-model="assignmentForm.deptId" placeholder="选择部门" style="width: 100%">
            <el-option v-for="dept in departments" :key="dept.id" :label="dept.name" :value="dept.id" />
          </el-select>
        </el-form-item>
        <el-form-item label="岗位" prop="jobTitle">
          <el-input v-model="assignmentForm.jobTitle" maxlength="100" show-word-limit />
        </el-form-item>
        <el-form-item label="生效日期" prop="effectiveFrom">
          <el-date-picker v-model="assignmentForm.effectiveFrom" type="date" value-format="YYYY-MM-DD" style="width: 100%" />
        </el-form-item>
        <el-form-item label="结束日期">
          <el-date-picker v-model="assignmentForm.effectiveTo" type="date" value-format="YYYY-MM-DD" clearable style="width: 100%" />
        </el-form-item>
        <el-form-item label="变更原因">
          <el-input v-model="assignmentForm.changeReason" type="textarea" :rows="2" maxlength="500" show-word-limit />
        </el-form-item>
      </el-form>
      <template #footer>
        <el-button @click="assignmentVisible = false">取消</el-button>
        <el-button type="primary" :loading="saving" @click="saveAssignment">保存草稿</el-button>
      </template>
    </el-dialog>

    <el-dialog v-model="contractVisible" :title="contractForm.id ? '编辑人事合同' : '新增人事合同'" width="560px" :close-on-click-modal="false">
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
        <el-form-item label="结束日期">
          <el-date-picker v-model="contractForm.endDate" type="date" value-format="YYYY-MM-DD" clearable style="width: 100%" />
        </el-form-item>
        <el-form-item label="签订日期">
          <el-date-picker v-model="contractForm.signedDate" type="date" value-format="YYYY-MM-DD" clearable style="width: 100%" />
        </el-form-item>
        <el-form-item v-if="contractFiles.length" label="既有附件">
          <div class="files">
            <span v-for="file in contractFiles" :key="file.fileId" class="file">{{ file.fileName }}（{{ size(file.fileSize) }}）</span>
          </div>
        </el-form-item>
      </el-form>
      <template #footer>
        <el-button @click="contractVisible = false">取消</el-button>
        <el-button type="primary" :loading="saving" @click="saveContract">保存草稿</el-button>
      </template>
    </el-dialog>
  </div>
</template>

<script setup lang="ts">
import { onMounted, reactive, ref } from 'vue'
import type { FormInstance, FormRules } from 'element-plus'
import { ElMessage, ElMessageBox } from 'element-plus'
import { getToken } from '../api/client'
import {
  activateAssignmentApi,
  activateContractApi,
  getAssignmentsApi,
  getContractsApi,
  getDepartmentsApi,
  getEmployeesApi,
  saveAssignmentApi,
  saveContractApi,
  terminateContractApi,
  type Assignment,
  type Contract,
  type Department,
  type Employee,
  type MyContractAttachment
} from '../api/hrm'

const hasToken = ref(Boolean(getToken()))
const query = reactive({ pageIndex: 1, pageSize: 20, keyword: '', deptId: '', state: undefined as number | undefined })
const employees = ref<Employee[]>([])
const total = ref(0)
const loading = ref(false)
const loadError = ref(false)
const errorMessage = ref('')
const departments = ref<Department[]>([])

const drawerVisible = ref(false)
const profileLoading = ref(false)
const current = ref<Employee | null>(null)
const activeTab = ref('assignment')
const assignments = ref<Assignment[]>([])
const contracts = ref<Contract[]>([])
const assignmentLoading = ref(false)
const contractLoading = ref(false)
const contractFiles = ref<MyContractAttachment[]>([])

const saving = ref(false)
const assignmentVisible = ref(false)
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

const contractVisible = ref(false)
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
  if (!hasToken.value) return
  await loadDepartments()
  await load()
})

async function loadDepartments() {
  try {
    departments.value = await getDepartmentsApi()
  } catch {
    departments.value = []
  }
}

async function load() {
  hasToken.value = Boolean(getToken())
  if (!hasToken.value) return
  loading.value = true
  loadError.value = false
  try {
    const result = await getEmployeesApi({
      pageIndex: query.pageIndex,
      pageSize: query.pageSize,
      keyword: query.keyword.trim() || undefined,
      deptId: query.deptId || undefined,
      state: query.state
    })
    employees.value = result.items
    total.value = result.totalCount
  } catch (error) {
    employees.value = []
    total.value = 0
    loadError.value = true
    errorMessage.value = (error as Error)?.message || ''
  } finally {
    loading.value = false
  }
}

function search() {
  query.pageIndex = 1
  void load()
}

function onPage(page: number) {
  query.pageIndex = page
  void load()
}

function onSize(sizeValue: number) {
  query.pageIndex = 1
  query.pageSize = sizeValue
  void load()
}

async function openProfile(row: Employee) {
  current.value = row
  drawerVisible.value = true
  activeTab.value = 'assignment'
  profileLoading.value = true
  try {
    const [assignmentResult, contractResult] = await Promise.all([
      getAssignmentsApi(row.id, { pageIndex: 1, pageSize: 100 }),
      getContractsApi(row.id, { pageIndex: 1, pageSize: 100 })
    ])
    assignments.value = assignmentResult.items
    contracts.value = contractResult.items
  } catch {
    assignments.value = []
    contracts.value = []
  } finally {
    profileLoading.value = false
  }
}

async function reloadProfile() {
  if (current.value) await openProfile(current.value)
}

function openAssignmentForm(row?: Assignment) {
  assignmentForm.id = row?.id ?? null
  assignmentForm.commandId = crypto.randomUUID()
  assignmentForm.expectedRevision = row?.revision ?? 0
  assignmentForm.deptId = row?.deptId ?? current.value?.deptId ?? ''
  assignmentForm.jobTitle = row?.jobTitle ?? ''
  assignmentForm.effectiveFrom = row?.effectiveFrom ? row.effectiveFrom.slice(0, 10) : ''
  assignmentForm.effectiveTo = row?.effectiveTo ? row.effectiveTo.slice(0, 10) : ''
  assignmentForm.changeReason = row?.changeReason ?? ''
  assignmentVisible.value = true
}

async function saveAssignment() {
  if (!current.value) return
  const valid = await assignmentFormRef.value?.validate().catch(() => false)
  if (!valid) return
  saving.value = true
  try {
    await saveAssignmentApi({
      id: assignmentForm.id,
      commandId: assignmentForm.commandId,
      expectedRevision: assignmentForm.expectedRevision,
      employeeId: current.value.id,
      deptId: assignmentForm.deptId,
      jobTitle: assignmentForm.jobTitle || null,
      effectiveFrom: `${assignmentForm.effectiveFrom.slice(0, 10)}T00:00:00.000Z`,
      effectiveTo: assignmentForm.effectiveTo ? `${assignmentForm.effectiveTo.slice(0, 10)}T00:00:00.000Z` : null,
      changeReason: assignmentForm.changeReason || null
    })
    ElMessage.success('任职草稿已保存')
    assignmentVisible.value = false
    await reloadProfile()
  } catch {
    return
  } finally {
    saving.value = false
  }
}

async function activateAssignment(row: Assignment) {
  try {
    await ElMessageBox.confirm(
      `确认将 ${row.effectiveFrom.slice(0, 10)} 起的「${row.deptName} / ${row.jobTitle || '未填岗位'}」任职生效？`,
      '任职生效',
      { type: 'warning', confirmButtonText: '确认生效', cancelButtonText: '取消' }
    )
  } catch {
    return
  }
  try {
    await activateAssignmentApi(row.id, { commandId: crypto.randomUUID(), expectedRevision: row.revision })
    ElMessage.success('任职已生效')
    await reloadProfile()
  } catch {
    return
  }
}

function openContractForm(row?: Contract) {
  contractForm.id = row?.id ?? null
  contractForm.commandId = crypto.randomUUID()
  contractForm.expectedRevision = row?.revision ?? 0
  contractForm.contractNo = row?.contractNo ?? ''
  contractForm.contractType = row?.contractType ?? 'fixed_term'
  contractForm.startDate = row?.startDate ? row.startDate.slice(0, 10) : `${new Date().getFullYear()}-01-01`
  contractForm.endDate = row?.endDate ? row.endDate.slice(0, 10) : ''
  contractForm.signedDate = row?.signedDate ? row.signedDate.slice(0, 10) : ''
  contractFiles.value = row?.attachments ?? []
  contractVisible.value = true
}

async function saveContract() {
  if (!current.value) return
  const valid = await contractFormRef.value?.validate().catch(() => false)
  if (!valid) return
  saving.value = true
  try {
    await saveContractApi({
      id: contractForm.id,
      commandId: contractForm.commandId,
      expectedRevision: contractForm.expectedRevision,
      employeeId: current.value.id,
      contractNo: contractForm.contractNo,
      contractType: contractForm.contractType,
      startDate: `${contractForm.startDate.slice(0, 10)}T00:00:00.000Z`,
      endDate: contractForm.endDate ? `${contractForm.endDate.slice(0, 10)}T00:00:00.000Z` : null,
      signedDate: contractForm.signedDate ? `${contractForm.signedDate.slice(0, 10)}T00:00:00.000Z` : null
    })
    ElMessage.success('合同草稿已保存')
    contractVisible.value = false
    await reloadProfile()
  } catch {
    return
  } finally {
    saving.value = false
  }
}

async function activateContract(row: Contract) {
  try {
    await ElMessageBox.confirm(
      `确认将合同「${row.contractNo}」（${row.startDate.slice(0, 10)} 起）标记为生效？同一员工同时只能有一份生效合同。`,
      '合同生效',
      { type: 'warning', confirmButtonText: '确认生效', cancelButtonText: '取消' }
    )
  } catch {
    return
  }
  try {
    await activateContractApi(row.id, { commandId: crypto.randomUUID(), expectedRevision: row.revision })
    ElMessage.success('合同已生效')
    await reloadProfile()
  } catch {
    return
  }
}

async function terminateContract(row: Contract) {
  try {
    await ElMessageBox.confirm(
      `确认终止合同「${row.contractNo}」？终止后不可编辑，也不能恢复生效。`,
      '终止合同',
      { type: 'warning', confirmButtonText: '确认终止', cancelButtonText: '取消' }
    )
  } catch {
    return
  }
  try {
    await terminateContractApi(row.id, { commandId: crypto.randomUUID(), expectedRevision: row.revision })
    ElMessage.success('合同已终止')
    await reloadProfile()
  } catch {
    return
  }
}

function date(value?: string | null) {
  return value ? value.slice(0, 10) : '—'
}

function size(bytes: number) {
  if (bytes < 1024) return `${bytes} B`
  return bytes < 1024 * 1024 ? `${(bytes / 1024).toFixed(1)} KB` : `${(bytes / 1024 / 1024).toFixed(1)} MB`
}

function assignmentStatusText(status: string) {
  return status === 'draft' ? '草稿' : status === 'active' ? '生效中' : '历史'
}

function contractStatusText(status: string) {
  return status === 'draft' ? '草稿' : status === 'active' ? '已生效' : '已终止'
}

function contractTypeText(type: string) {
  if (type === 'fixed_term') return '固定期限'
  if (type === 'open_ended') return '无固定期限'
  if (type === 'internship') return '实习'
  if (type === 'service') return '劳务'
  return type
}
</script>

<style scoped>
.page { max-width: 1280px; }
.page-head { margin-bottom: 16px; }
.page-head h2 { margin: 0 0 6px; font-size: 20px; }
.page-head p { margin: 0; font-size: 13px; color: #7a8699; }
.inline-alert { margin-bottom: 12px; }
.pager { margin-top: 14px; justify-content: flex-end; }
.tabs { margin-top: 16px; }
.toolbar { display: flex; align-items: center; gap: 12px; margin-bottom: 10px; }
.hint { font-size: 12px; color: #8c98a8; }
.files { display: flex; flex-direction: column; gap: 2px; font-size: 13px; color: #4a5768; }
.file { line-height: 1.6; }
</style>
