<template>
  <div class="page">
    <header class="page-header">
      <div>
        <h2>教师管理</h2>
        <p>学校教师档案（工号、职称、联系方式）；被教学班、审批引用，删除受阻时改为停用</p>
      </div>
      <el-button type="primary" @click="openForm()">新增教师</el-button>
    </header>

    <div class="toolbar">
      <el-select v-model="query.schoolId" placeholder="全部学校" clearable filterable style="width: 180px" @change="onQuerySchoolChange">
        <el-option v-for="item in schools" :key="item.id" :label="item.name" :value="item.id" />
      </el-select>
      <el-select v-model="query.departmentId" placeholder="全部院系" clearable filterable remote
        :remote-method="searchQueryDepartments" :loading="queryDepartmentSearching" style="width: 190px" @change="search">
        <el-option v-for="item in queryDepartmentOptions" :key="item.id" :label="item.name" :value="item.id" />
      </el-select>
      <el-select v-model="query.status" placeholder="全部状态" clearable style="width: 120px" @change="search">
        <el-option v-for="item in TEACHER_STATUSES" :key="item.value" :label="item.label" :value="item.value" />
      </el-select>
      <el-input v-model="query.keyword" placeholder="工号 / 姓名关键词" clearable style="width: 190px" @keyup.enter="search" />
      <el-button @click="search">查询</el-button>
      <el-button @click="resetQuery">重置</el-button>
    </div>

    <div style="display:flex;justify-content:flex-end;margin-bottom:8px">
        <GridColumnSetting grid-key="school-teachers-index" :columns="columns" @change="columns = $event" />
      </div>
      <el-table v-loading="loading" :data="items" border>
      <el-table-column v-if="isColVisible('employeeNo')" prop="employeeNo" label="工号" width="120" />
      <el-table-column v-if="isColVisible('name')" prop="name" label="姓名" width="110" />
      <el-table-column v-if="isColVisible('gender')" prop="gender" label="性别" width="70" align="center">
        <template #default="{ row }">{{ row.gender || '—' }}</template>
      </el-table-column>
      <el-table-column v-if="isColVisible('学校')" label="学校" min-width="140">
        <template #default="{ row }">{{ schoolLabel(row.schoolId) }}</template>
      </el-table-column>
      <el-table-column v-if="isColVisible('院系')" label="院系" min-width="160">
        <template #default="{ row }">{{ row.departmentName || '—' }}</template>
      </el-table-column>
      <el-table-column v-if="isColVisible('职称')" label="职称" width="110">
        <template #default="{ row }">{{ row.title || '—' }}</template>
      </el-table-column>
      <el-table-column v-if="isColVisible('phone')" prop="phone" label="电话" width="130" />
      <el-table-column v-if="isColVisible('email')" prop="email" label="邮箱" min-width="170" show-overflow-tooltip />
      <el-table-column v-if="isColVisible('状态')" label="状态" width="90">
        <template #default="{ row }">{{ dictLabel(TEACHER_STATUSES, row.status) }}</template>
      </el-table-column>
      <el-table-column v-if="isColVisible('启用')" label="启用" width="80" align="center">
        <template #default="{ row }">
          <el-tag :type="row.enabled ? 'success' : 'info'" size="small">{{ row.enabled ? '启用' : '停用' }}</el-tag>
        </template>
      </el-table-column>
      <el-table-column label="操作" width="140" fixed="right">
        <template #default="{ row }">
          <el-button link type="primary" @click="openForm(row as SchoolTeacherDto)">编辑</el-button>
          <el-button link type="danger" @click="remove(row as SchoolTeacherDto)">删除</el-button>
        </template>
      </el-table-column>
      <template #empty>
        <ErrorState v-if="loadError" @retry="loadData" />
        <EmptyState v-else description="暂无教师" />
      </template>
    </el-table>

    <PaginationBar
          :page-index="query.pageIndex ?? 1"
          :page-size="query.pageSize ?? 20"
          :total="total"
          @change="handlePageChange"
          @refresh="loadData"
        />

    <el-dialog v-model="formVisible" :title="form.id ? '编辑教师' : '新增教师'" width="620px" destroy-on-close>
      <el-form ref="formRef" :model="form" :rules="formRules" label-width="90px">
        <el-row :gutter="16">
          <el-col :span="12">
            <el-form-item label="学校" prop="schoolId">
              <el-select v-model="form.schoolId" filterable style="width: 100%" @change="onFormSchoolChange">
                <el-option v-for="item in schools" :key="item.id" :label="item.name" :value="item.id" />
              </el-select>
            </el-form-item>
          </el-col>
          <el-col :span="12">
            <el-form-item label="院系" prop="departmentId">
              <el-select v-model="form.departmentId" filterable remote :remote-method="searchFormDepartments"
                :loading="formDepartmentSearching" style="width: 100%">
                <el-option v-for="item in formDepartmentOptions" :key="item.id" :label="item.name" :value="item.id" />
              </el-select>
            </el-form-item>
          </el-col>
        </el-row>
        <el-row :gutter="16">
          <el-col :span="12">
            <el-form-item label="工号" prop="employeeNo"><el-input v-model="form.employeeNo" maxlength="40" /></el-form-item>
          </el-col>
          <el-col :span="12">
            <el-form-item label="姓名" prop="name"><el-input v-model="form.name" maxlength="100" /></el-form-item>
          </el-col>
        </el-row>
        <el-row :gutter="16">
          <el-col :span="12">
            <el-form-item label="性别">
              <el-select v-model="form.gender" clearable style="width: 100%">
                <el-option label="男" value="男" />
                <el-option label="女" value="女" />
              </el-select>
            </el-form-item>
          </el-col>
          <el-col :span="12">
            <el-form-item label="职称"><el-input v-model="form.title" maxlength="100" /></el-form-item>
          </el-col>
        </el-row>
        <el-row :gutter="16">
          <el-col :span="12">
            <el-form-item label="电话"><el-input v-model="form.phone" maxlength="40" /></el-form-item>
          </el-col>
          <el-col :span="12">
            <el-form-item label="邮箱"><el-input v-model="form.email" maxlength="150" /></el-form-item>
          </el-col>
        </el-row>
        <el-row :gutter="16">
          <el-col :span="12">
            <el-form-item label="状态" prop="status">
              <el-select v-model="form.status" style="width: 100%">
                <el-option v-for="item in TEACHER_STATUSES" :key="item.value" :label="item.label" :value="item.value" />
              </el-select>
            </el-form-item>
          </el-col>
          <el-col :span="12">
            <el-form-item label="启用"><el-switch v-model="form.enabled" /></el-form-item>
          </el-col>
        </el-row>
      </el-form>
      <template #footer>
        <el-button @click="formVisible = false">取消</el-button>
        <el-button type="primary" :loading="saving" @click="save">保存</el-button>
      </template>
    </el-dialog>
  </div>
</template>

<script setup lang="ts">
import GridColumnSetting, { type GridColumnItem } from '@/components/common/GridColumnSetting.vue'
import PaginationBar from '@/components/common/PaginationBar.vue'
import { onMounted, reactive, ref } from 'vue'
import { ElMessage, ElMessageBox, type FormInstance, type FormRules } from 'element-plus'
import {
  getTeachersApi, saveTeacherApi, deleteTeacherApi,
  getSchoolDepartmentOptionsApi, loadSchoolOptions, TEACHER_STATUSES, dictLabel,
  type SchoolTeacherDto, type SchoolTeacherQuery, type SchoolDto, type SchoolOptionDto
} from '@/api/school-base'
import EmptyState from '@/components/common/EmptyState.vue'
import ErrorState from '@/components/common/ErrorState.vue'

const query = reactive<SchoolTeacherQuery>({ pageIndex: 1, pageSize: 20, keyword: '', schoolId: undefined, departmentId: undefined, status: '' })
const items = ref<SchoolTeacherDto[]>([])
const total = ref(0)
const loading = ref(false)
const loadError = ref(false)
const schools = ref<SchoolDto[]>([])
const queryDepartmentOptions = ref<SchoolOptionDto[]>([])
const formDepartmentOptions = ref<SchoolOptionDto[]>([])
const queryDepartmentSearching = ref(false)
const formDepartmentSearching = ref(false)

const formVisible = ref(false)
const saving = ref(false)
const formRef = ref<FormInstance>()
const form = reactive<{ id?: string | null; schoolId: string; departmentId: string; employeeNo: string; name: string; gender: string; title: string; phone: string; email: string; status: string; enabled: boolean }>({
  id: null, schoolId: '', departmentId: '', employeeNo: '', name: '', gender: '', title: '', phone: '', email: '', status: 'ACTIVE', enabled: true
})

const formRules: FormRules = {
  schoolId: [{ required: true, message: '请选择学校', trigger: 'change' }],
  departmentId: [{ required: true, message: '请选择院系', trigger: 'change' }],
  employeeNo: [{ required: true, message: '请填写工号', trigger: 'blur' }],
  name: [{ required: true, message: '请填写姓名', trigger: 'blur' }],
  status: [{ required: true, message: '请选择状态', trigger: 'change' }]
}

function schoolLabel(id?: string | null): string {
  if (!id) return '—'
  return schools.value.find(item => item.id === id)?.name || id
}

function mergeById(current: SchoolOptionDto[], incoming: SchoolOptionDto[], selectedId?: string | null) {
  const selected = selectedId ? current.filter(item => item.id === selectedId) : []
  return Array.from(new Map([...selected, ...incoming].map(item => [item.id, item])).values())
}

async function searchQueryDepartments(keyword = '') {
  queryDepartmentSearching.value = true
  try {
    const result = await getSchoolDepartmentOptionsApi({
      pageIndex: 1, pageSize: 30, schoolId: query.schoolId || undefined,
      keyword: keyword.trim() || undefined
    })
    queryDepartmentOptions.value = mergeById(queryDepartmentOptions.value, result.items, query.departmentId)
  } finally {
    queryDepartmentSearching.value = false
  }
}

async function searchFormDepartments(keyword = '') {
  if (!form.schoolId) return
  formDepartmentSearching.value = true
  try {
    const result = await getSchoolDepartmentOptionsApi({
      pageIndex: 1, pageSize: 30, schoolId: form.schoolId,
      keyword: keyword.trim() || undefined
    })
    formDepartmentOptions.value = mergeById(formDepartmentOptions.value, result.items, form.departmentId)
  } finally {
    formDepartmentSearching.value = false
  }
}

function onQuerySchoolChange() {
  query.departmentId = undefined
  queryDepartmentOptions.value = []
  searchQueryDepartments()
  search()
}

function onFormSchoolChange() {
  form.departmentId = ''
  formDepartmentOptions.value = []
  searchFormDepartments()
}

function handlePageChange(page: { pageIndex: number; pageSize: number }) {
  query.pageIndex = page.pageIndex
  query.pageSize = page.pageSize
  loadData()
}

async function loadData() {
  loading.value = true
  loadError.value = false
  try {
    const result = await getTeachersApi({ ...query, keyword: query.keyword || undefined, schoolId: query.schoolId || undefined, departmentId: query.departmentId || undefined, status: query.status || undefined })
    items.value = result.items
    total.value = result.totalCount
  } catch {
    loadError.value = true
    items.value = []
    total.value = 0
  } finally {
    loading.value = false
  }
}

function search() { query.pageIndex = 1; loadData() }

function resetQuery() {
  query.schoolId = undefined
  query.departmentId = undefined
  query.status = ''
  query.keyword = ''
  search()
}

function openForm(row?: SchoolTeacherDto) {
  form.id = row?.id ?? null
  form.schoolId = row?.schoolId ?? ''
  form.departmentId = row?.departmentId ?? ''
  form.employeeNo = row?.employeeNo ?? ''
  form.name = row?.name ?? ''
  form.gender = row?.gender ?? ''
  form.title = row?.title ?? ''
  form.phone = row?.phone ?? ''
  form.email = row?.email ?? ''
  form.status = row?.status ?? 'ACTIVE'
  form.enabled = row?.enabled ?? true
  formDepartmentOptions.value = row ? [{ id: row.departmentId, code: '', name: row.departmentName }] : []
  if (form.schoolId) searchFormDepartments()
  formVisible.value = true
}

async function save() {
  if (!formRef.value || !(await formRef.value.validate())) return
  saving.value = true
  try {
    await saveTeacherApi({
      id: form.id, schoolId: form.schoolId, departmentId: form.departmentId,
      employeeNo: form.employeeNo.trim(), name: form.name.trim(),
      gender: form.gender || null, title: form.title.trim() || null,
      phone: form.phone.trim() || null, email: form.email.trim() || null,
      status: form.status, enabled: form.enabled
    })
    formVisible.value = false
    ElMessage.success('教师已保存')
    await loadData()
  } finally {
    saving.value = false
  }
}

async function remove(row: SchoolTeacherDto) {
  try {
    await ElMessageBox.confirm(`删除教师「${row.name}」？已有班级、教学、审批或账号绑定记录将被拒绝，可改为停用。`, '删除教师', { type: 'warning' })
  } catch { return }
  await deleteTeacherApi(row.id)
  ElMessage.success('教师已删除')
  await loadData()
}

const columns = ref<GridColumnItem[]>([
  { prop: 'employeeNo', label: '工号', visible: true },
  { prop: 'name', label: '姓名', visible: true },
  { prop: 'gender', label: '性别', visible: true },
  { prop: '学校', label: '学校', visible: true },
  { prop: '院系', label: '院系', visible: true },
  { prop: '职称', label: '职称', visible: true },
  { prop: 'phone', label: '电话', visible: true },
  { prop: 'email', label: '邮箱', visible: true },
  { prop: '状态', label: '状态', visible: true },
  { prop: '启用', label: '启用', visible: true },
])

function isColVisible(prop: string): boolean {
  const item = columns.value.find((c: GridColumnItem) => c.prop === prop)
  return item ? item.visible : true
}

onMounted(async () => {
  loadSchoolOptions().then(result => { schools.value = result }).catch(() => { schools.value = [] })
  await searchQueryDepartments()
  await loadData()
})
</script>

<style scoped lang="scss">
.toolbar { display: flex; gap: 8px; margin: 4px 0 16px; }
.pagination { display: flex; justify-content: flex-end; margin-top: 16px; }
</style>
