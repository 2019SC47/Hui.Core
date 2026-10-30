<template>
  <div class="project-page">
    <header class="page-header">
      <div class="header-info">
        <h2>项目</h2>
        <p>维护当前组织的项目编号、名称、工期和负责人。停用后新单据不能再选用；已被采购单据引用的项目不能删除。</p>
      </div>
      <div class="header-actions">
        <el-button type="primary" @click="openForm()">新增项目</el-button>
      </div>
    </header>

    <el-card shadow="never" class="search-card">
      <el-form :inline="true" @submit.prevent="search">
        <el-form-item label="关键字">
          <el-input
            v-model="keyword"
            placeholder="项目编号 / 名称"
            clearable
            style="width: 220px"
            @keyup.enter="search"
          />
        </el-form-item>
        <el-form-item label="状态">
          <el-select v-model="statusFilter" style="width: 120px">
            <el-option label="全部状态" value="all" />
            <el-option label="启用" value="enabled" />
            <el-option label="停用" value="disabled" />
          </el-select>
        </el-form-item>
        <el-form-item>
          <el-button type="primary" @click="search">查询</el-button>
          <el-button @click="resetQuery">重置</el-button>
        </el-form-item>
      </el-form>
    </el-card>

    <el-card shadow="never" class="table-card">
      <div class="table-toolbar">
        <GridColumnSetting grid-key="erp-master-project" :columns="columns" @change="columns = $event" />
      </div>
      <el-table v-loading="loading" :data="rows" border>
        <el-table-column v-if="isColVisible('projectNo')" prop="projectNo" label="项目编号" width="150" show-overflow-tooltip />
        <el-table-column v-if="isColVisible('name')" prop="name" label="项目名称" min-width="180" show-overflow-tooltip />
        <el-table-column v-if="isColVisible('manager')" label="负责人" width="160" show-overflow-tooltip>
          <template #default="{ row }">{{ managerLabel(row.managerUserId) }}</template>
        </el-table-column>
        <el-table-column v-if="isColVisible('startDate')" label="开始日期" width="120">
          <template #default="{ row }">{{ fmtDate(row.startDate) }}</template>
        </el-table-column>
        <el-table-column v-if="isColVisible('endDate')" label="结束日期" width="120">
          <template #default="{ row }">{{ fmtDate(row.endDate) }}</template>
        </el-table-column>
        <el-table-column v-if="isColVisible('enabled')" label="状态" width="88" align="center">
          <template #default="{ row }">
            <el-tag :type="row.enabled ? 'success' : 'info'" size="small">{{ row.enabled ? '启用' : '停用' }}</el-tag>
          </template>
        </el-table-column>
        <el-table-column v-if="isColVisible('description')" prop="description" label="说明" min-width="180" show-overflow-tooltip />
        <el-table-column label="操作" width="168" fixed="right">
          <template #default="{ row }">
            <el-button link type="primary" @click="openForm(row as ErpProjectDto)">编辑</el-button>
            <el-button link type="primary" @click="toggleEnabled(row as ErpProjectDto)">{{ row.enabled ? '停用' : '启用' }}</el-button>
            <el-button link type="danger" @click="remove(row as ErpProjectDto)">删除</el-button>
          </template>
        </el-table-column>
        <template #empty>
          <ErrorState v-if="loadError" @retry="load" />
          <EmptyState v-else :description="emptyDescription" />
        </template>
      </el-table>
      <PaginationBar
        :page-index="pageIndex"
        :page-size="pageSize"
        :total="total"
        @change="handlePageChange"
        @refresh="load"
      />
    </el-card>

    <el-dialog
      v-model="formVisible"
      :title="form.id ? '编辑项目' : '新增项目'"
      width="560px"
      destroy-on-close
    >
      <el-alert
        v-if="managerCleared"
        class="manager-alert"
        type="warning"
        :closable="false"
        show-icon
        title="原负责人已不在当前组织的在职名单。保存后将清空负责人；若只是查看，请取消。"
      />
      <el-alert
        v-else-if="managerLoadError"
        class="manager-alert"
        type="warning"
        :closable="false"
        show-icon
        title="在职员工暂时无法加载，本次可以不选负责人。"
      />
      <el-form ref="formRef" :model="form" :rules="rules" label-width="88px">
        <el-form-item label="项目编号" prop="projectNo">
          <el-input v-model="form.projectNo" maxlength="50" />
        </el-form-item>
        <el-form-item label="项目名称" prop="name">
          <el-input v-model="form.name" maxlength="200" />
        </el-form-item>
        <el-form-item label="负责人">
          <el-select
            v-model="form.managerUserId"
            clearable
            filterable
            remote
            :remote-method="searchManagers"
            :loading="managerSearching"
            placeholder="选择当前组织的在职员工"
            style="width: 100%"
          >
            <el-option
              v-for="item in managers"
              :key="item.userId"
              :label="`${item.name}（${item.employeeNo}）`"
              :value="item.userId"
            />
          </el-select>
        </el-form-item>
        <el-form-item label="开始日期" prop="startDate">
          <el-date-picker v-model="form.startDate" type="date" value-format="YYYY-MM-DD" placeholder="可选" style="width: 100%" />
        </el-form-item>
        <el-form-item label="结束日期" prop="endDate">
          <el-date-picker v-model="form.endDate" type="date" value-format="YYYY-MM-DD" placeholder="可选" style="width: 100%" />
        </el-form-item>
        <el-form-item label="启用">
          <el-switch v-model="form.enabled" />
        </el-form-item>
        <el-form-item label="说明">
          <el-input v-model="form.description" type="textarea" maxlength="1000" :rows="3" show-word-limit />
        </el-form-item>
      </el-form>
      <template #footer>
        <el-button @click="formVisible = false">取消</el-button>
        <el-button type="primary" :loading="saving" @click="save">保存</el-button>
      </template>
    </el-dialog>
  </div>
</template>

<script setup lang="ts">
import { computed, onMounted, reactive, ref } from 'vue'
import { ElMessage, ElMessageBox, type FormInstance, type FormRules } from 'element-plus'
import GridColumnSetting, { type GridColumnItem } from '@/components/common/GridColumnSetting.vue'
import PaginationBar from '@/components/common/PaginationBar.vue'
import EmptyState from '@/components/common/EmptyState.vue'
import ErrorState from '@/components/common/ErrorState.vue'
import { getEmployeesApi, type EmployeeItem } from '@/api/internalOrg'
import {
  deleteErpProjectApi,
  disableErpProjectApi,
  enableErpProjectApi,
  getErpProjectsApi,
  saveErpProjectApi,
  type ErpProjectDto
} from '@/api/erp-master'
import { fmtDate } from '@/views/erp/purchase/shared'
import { useUserStore } from '@/stores/user'

const userStore = useUserStore()

const keyword = ref('')
const statusFilter = ref<'all' | 'enabled' | 'disabled'>('all')
const pageIndex = ref(1)
const pageSize = ref(20)
const total = ref(0)
const rows = ref<ErpProjectDto[]>([])
const loading = ref(false)
const loadError = ref(false)
const saving = ref(false)

const managers = ref<EmployeeItem[]>([])
const managerLoadError = ref(false)
const managerSearching = ref(false)
const managerCleared = ref(false)

const formVisible = ref(false)
const formRef = ref<FormInstance>()
const form = reactive({
  id: null as string | null,
  projectNo: '',
  name: '',
  managerUserId: '' as string,
  startDate: '' as string,
  endDate: '' as string,
  enabled: true,
  description: ''
})

const rules: FormRules = {
  projectNo: [{ required: true, message: '请填写项目编号', trigger: 'blur' }],
  name: [{ required: true, message: '请填写项目名称', trigger: 'blur' }],
  endDate: [{
    validator: (_rule, value, callback) => {
      if (value && form.startDate && value < form.startDate) callback(new Error('结束日期不能早于开始日期'))
      else callback()
    },
    trigger: 'change'
  }]
}

const columns = ref<GridColumnItem[]>([
  { prop: 'projectNo', label: '项目编号', visible: true },
  { prop: 'name', label: '项目名称', visible: true },
  { prop: 'manager', label: '负责人', visible: true },
  { prop: 'startDate', label: '开始日期', visible: true },
  { prop: 'endDate', label: '结束日期', visible: true },
  { prop: 'enabled', label: '状态', visible: true },
  { prop: 'description', label: '说明', visible: true }
])

const hasFilter = computed(() => keyword.value.trim().length > 0 || statusFilter.value !== 'all')
const emptyDescription = computed(() =>
  hasFilter.value ? '没有找到符合条件的项目' : '还没有项目。采购或销售需要挂项目时，先新增一个。'
)

function isColVisible(prop: string): boolean {
  return columns.value.find(item => item.prop === prop)?.visible !== false
}

function dateInput(value?: string | null): string {
  return value ? value.slice(0, 10) : ''
}

function managerLabel(userId?: string | null): string {
  if (!userId) return '—'
  const found = managers.value.find(item => item.userId === userId)
  if (found) return `${found.name}（${found.employeeNo}）`
  if (managerLoadError.value) return '暂时无法显示负责人'
  return '不在当前在职名单'
}

async function ensureOrgId(): Promise<string | null> {
  if (userStore.userInfo?.orgId) return userStore.userInfo.orgId
  try {
    const me = await userStore.getUserInfo()
    return me.orgId ?? null
  } catch {
    return null
  }
}

async function loadManagers(keywordText?: string) {
  const orgId = await ensureOrgId()
  if (!orgId) {
    managerLoadError.value = true
    return
  }
  const page = await getEmployeesApi({
    orgId,
    state: 1,
    pageIndex: 1,
    pageSize: keywordText ? 30 : 200,
    keyword: keywordText || undefined
  })
  const merged = new Map(managers.value.map(item => [item.userId, item]))
  for (const item of page.items) merged.set(item.userId, item)
  managers.value = [...merged.values()]
  managerLoadError.value = false
}

async function searchManagers(keywordText: string) {
  managerSearching.value = true
  try {
    await loadManagers(keywordText.trim())
  } catch {
    managerLoadError.value = true
  } finally {
    managerSearching.value = false
  }
}

async function load() {
  loading.value = true
  loadError.value = false
  try {
    const result = await getErpProjectsApi({
      pageIndex: pageIndex.value,
      pageSize: pageSize.value,
      keyword: keyword.value.trim() || undefined,
      enabled: statusFilter.value === 'all' ? undefined : statusFilter.value === 'enabled'
    })
    rows.value = result.items
    total.value = result.totalCount
  } catch {
    loadError.value = true
    rows.value = []
    total.value = 0
  } finally {
    loading.value = false
  }
}

function search() {
  pageIndex.value = 1
  load()
}

function resetQuery() {
  keyword.value = ''
  statusFilter.value = 'all'
  search()
}

function handlePageChange(page: { pageIndex: number; pageSize: number }) {
  pageIndex.value = page.pageIndex
  pageSize.value = page.pageSize
  load()
}

function openForm(row?: ErpProjectDto) {
  form.id = row?.id ?? null
  form.projectNo = row?.projectNo ?? ''
  form.name = row?.name ?? ''
  form.startDate = dateInput(row?.startDate)
  form.endDate = dateInput(row?.endDate)
  form.enabled = row?.enabled ?? true
  form.description = row?.description ?? ''
  const known = !!row?.managerUserId && managers.value.some(item => item.userId === row.managerUserId)
  form.managerUserId = known ? row!.managerUserId! : ''
  managerCleared.value = !!row?.managerUserId && !known
  formVisible.value = true
}

async function save() {
  if (!formRef.value || !(await formRef.value.validate())) return
  saving.value = true
  try {
    await saveErpProjectApi({
      id: form.id,
      projectNo: form.projectNo.trim(),
      name: form.name.trim(),
      managerUserId: form.managerUserId || null,
      startDate: form.startDate || null,
      endDate: form.endDate || null,
      enabled: form.enabled,
      description: form.description.trim() || null
    })
    formVisible.value = false
    ElMessage.success('保存成功')
    await load()
  } finally {
    saving.value = false
  }
}

async function toggleEnabled(row: ErpProjectDto) {
  if (row.enabled) {
    try {
      await ElMessageBox.confirm(`停用项目「${row.name}」后，新的采购和销售单据不能再选用它。`, '停用项目', { type: 'warning' })
    } catch {
      return
    }
  }
  if (row.enabled) await disableErpProjectApi(row.id)
  else await enableErpProjectApi(row.id)
  ElMessage.success(row.enabled ? '已停用' : '已启用')
  await load()
}

async function remove(row: ErpProjectDto) {
  try {
    await ElMessageBox.confirm(
      `删除项目「${row.name}」？已被采购单据引用的项目无法删除，请改为停用。`,
      '删除项目',
      { type: 'warning' }
    )
  } catch {
    return
  }
  await deleteErpProjectApi(row.id)
  ElMessage.success('已删除')
  await load()
}

onMounted(async () => {
  try {
    await loadManagers()
  } catch {
    managerLoadError.value = true
  }
  await load()
})
</script>

<style scoped>
.table-card {
  margin-top: 16px;
}

.table-toolbar {
  display: flex;
  justify-content: flex-end;
  margin-bottom: 8px;
}

.manager-alert {
  margin-bottom: 16px;
}
</style>
