<template>
  <div class="page">
    <header class="page-header">
      <div>
        <h2>行政班管理</h2>
        <p>院系 + 专业 + 年级三维定位行政班，可指派班主任；被学生与教学引用，删除受阻时改为停用</p>
      </div>
      <el-button type="primary" @click="openForm()">新增行政班</el-button>
    </header>

    <div class="toolbar">
      <el-select v-model="query.schoolId" placeholder="全部学校" clearable filterable style="width: 160px" @change="onQuerySchoolChange">
        <el-option v-for="item in schools" :key="item.id" :label="item.name" :value="item.id" />
      </el-select>
      <el-select v-model="query.departmentId" placeholder="全部院系" clearable filterable remote
        :remote-method="searchQueryDepartments" :loading="queryDepartmentSearching" style="width: 170px" @change="onQueryDepartmentChange">
        <el-option v-for="item in queryDepartmentOptions" :key="item.id" :label="item.name" :value="item.id" />
      </el-select>
      <el-select v-model="query.majorId" placeholder="全部专业" clearable filterable remote
        :remote-method="searchQueryMajors" :loading="queryMajorSearching" style="width: 170px" @change="search">
        <el-option v-for="item in queryMajorOptions" :key="item.id" :label="item.name" :value="item.id" />
      </el-select>
      <el-select v-model="query.gradeId" placeholder="全部年级" clearable filterable remote
        :remote-method="searchQueryGrades" :loading="queryGradeSearching" style="width: 150px" @change="search">
        <el-option v-for="item in queryGradeOptions" :key="item.id" :label="item.name" :value="item.id" />
      </el-select>
      <el-button @click="search">查询</el-button>
      <el-button @click="resetQuery">重置</el-button>
    </div>

    <div style="display:flex;justify-content:flex-end;margin-bottom:8px">
        <GridColumnSetting grid-key="school-classes-index" :columns="columns" @change="columns = $event" />
      </div>
      <el-table v-loading="loading" :data="items" border>
      <el-table-column v-if="isColVisible('code')" prop="code" label="编码" width="140" />
      <el-table-column v-if="isColVisible('name')" prop="name" label="名称" min-width="180" />
      <el-table-column v-if="isColVisible('学校')" label="学校" min-width="140">
        <template #default="{ row }">{{ schoolLabel(row.schoolId) }}</template>
      </el-table-column>
      <el-table-column v-if="isColVisible('院系')" label="院系" min-width="150">
        <template #default="{ row }">{{ row.departmentName || '—' }}</template>
      </el-table-column>
      <el-table-column v-if="isColVisible('专业')" label="专业" min-width="160">
        <template #default="{ row }">{{ row.majorName || '—' }}</template>
      </el-table-column>
      <el-table-column v-if="isColVisible('年级')" label="年级" width="110">
        <template #default="{ row }">{{ row.gradeName || '—' }}</template>
      </el-table-column>
      <el-table-column v-if="isColVisible('班主任')" label="班主任" width="120">
        <template #default="{ row }">{{ row.advisorTeacherName || '—' }}</template>
      </el-table-column>
      <el-table-column v-if="isColVisible('启用')" label="启用" width="80" align="center">
        <template #default="{ row }">
          <el-tag :type="row.enabled ? 'success' : 'info'" size="small">{{ row.enabled ? '启用' : '停用' }}</el-tag>
        </template>
      </el-table-column>
      <el-table-column label="操作" width="140" fixed="right">
        <template #default="{ row }">
          <el-button link type="primary" @click="openForm(row as SchoolClassDto)">编辑</el-button>
          <el-button link type="danger" @click="remove(row as SchoolClassDto)">删除</el-button>
        </template>
      </el-table-column>
      <template #empty>
        <ErrorState v-if="loadError" @retry="loadData" />
        <EmptyState v-else description="暂无行政班" />
      </template>
    </el-table>

    <PaginationBar
          :page-index="query.pageIndex ?? 1"
          :page-size="query.pageSize ?? 20"
          :total="total"
          @change="handlePageChange"
          @refresh="loadData"
        />

    <el-dialog v-model="formVisible" :title="form.id ? '编辑行政班' : '新增行政班'" width="620px" destroy-on-close>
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
                :loading="formDepartmentSearching" style="width: 100%" @change="onFormDepartmentChange">
                <el-option v-for="item in formDepartmentOptions" :key="item.id" :label="item.name" :value="item.id" />
              </el-select>
            </el-form-item>
          </el-col>
        </el-row>
        <el-row :gutter="16">
          <el-col :span="12">
            <el-form-item label="专业" prop="majorId">
              <el-select v-model="form.majorId" filterable remote :remote-method="searchFormMajors"
                :loading="formMajorSearching" style="width: 100%">
                <el-option v-for="item in formMajorOptions" :key="item.id" :label="item.name" :value="item.id" />
              </el-select>
            </el-form-item>
          </el-col>
          <el-col :span="12">
            <el-form-item label="年级" prop="gradeId">
              <el-select v-model="form.gradeId" filterable remote :remote-method="searchFormGrades"
                :loading="formGradeSearching" style="width: 100%">
                <el-option v-for="item in formGradeOptions" :key="item.id" :label="item.name" :value="item.id" />
              </el-select>
            </el-form-item>
          </el-col>
        </el-row>
        <el-row :gutter="16">
          <el-col :span="12">
            <el-form-item label="班主任">
              <el-select v-model="form.advisorTeacherId" filterable clearable remote :remote-method="searchFormTeachers"
                :loading="formTeacherSearching" style="width: 100%">
                <el-option v-for="item in formTeacherOptions" :key="item.id" :label="item.name" :value="item.id" />
              </el-select>
            </el-form-item>
          </el-col>
          <el-col :span="12">
            <el-form-item label="启用"><el-switch v-model="form.enabled" /></el-form-item>
          </el-col>
        </el-row>
        <el-row :gutter="16">
          <el-col :span="12">
            <el-form-item label="编码" prop="code"><el-input v-model="form.code" maxlength="40" /></el-form-item>
          </el-col>
          <el-col :span="12">
            <el-form-item label="名称" prop="name"><el-input v-model="form.name" maxlength="150" /></el-form-item>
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
  getSchoolClassesApi, saveSchoolClassApi, deleteSchoolClassApi,
  getSchoolDepartmentOptionsApi, getMajorOptionsApi, getGradeOptionsApi, getTeacherOptionsApi,
  loadSchoolOptions,
  type SchoolClassDto, type SchoolClassQuery, type SchoolDto,
  type SchoolOptionDto
} from '@/api/school-base'
import EmptyState from '@/components/common/EmptyState.vue'
import ErrorState from '@/components/common/ErrorState.vue'

const query = reactive<SchoolClassQuery>({ pageIndex: 1, pageSize: 20, keyword: '', schoolId: undefined, departmentId: undefined, majorId: undefined, gradeId: undefined })
const items = ref<SchoolClassDto[]>([])
const total = ref(0)
const loading = ref(false)
const loadError = ref(false)
const schools = ref<SchoolDto[]>([])
const queryDepartmentOptions = ref<SchoolOptionDto[]>([])
const queryMajorOptions = ref<SchoolOptionDto[]>([])
const queryGradeOptions = ref<SchoolOptionDto[]>([])
const formDepartmentOptions = ref<SchoolOptionDto[]>([])
const formMajorOptions = ref<SchoolOptionDto[]>([])
const formGradeOptions = ref<SchoolOptionDto[]>([])
const formTeacherOptions = ref<SchoolOptionDto[]>([])
const queryDepartmentSearching = ref(false)
const queryMajorSearching = ref(false)
const queryGradeSearching = ref(false)
const formDepartmentSearching = ref(false)
const formMajorSearching = ref(false)
const formGradeSearching = ref(false)
const formTeacherSearching = ref(false)

const formVisible = ref(false)
const saving = ref(false)
const formRef = ref<FormInstance>()
const form = reactive<{ id?: string | null; schoolId: string; departmentId: string; majorId: string; gradeId: string; advisorTeacherId: string | null; code: string; name: string; enabled: boolean }>({
  id: null, schoolId: '', departmentId: '', majorId: '', gradeId: '', advisorTeacherId: null, code: '', name: '', enabled: true
})

const formRules: FormRules = {
  schoolId: [{ required: true, message: '请选择学校', trigger: 'change' }],
  departmentId: [{ required: true, message: '请选择院系', trigger: 'change' }],
  majorId: [{ required: true, message: '请选择专业', trigger: 'change' }],
  gradeId: [{ required: true, message: '请选择年级', trigger: 'change' }],
  code: [{ required: true, message: '请填写编码', trigger: 'blur' }],
  name: [{ required: true, message: '请填写名称', trigger: 'blur' }]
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
    const result = await getSchoolDepartmentOptionsApi({ pageIndex: 1, pageSize: 30, schoolId: query.schoolId || undefined, keyword: keyword.trim() || undefined })
    queryDepartmentOptions.value = mergeById(queryDepartmentOptions.value, result.items, query.departmentId)
  } finally { queryDepartmentSearching.value = false }
}

async function searchQueryMajors(keyword = '') {
  queryMajorSearching.value = true
  try {
    const result = await getMajorOptionsApi({
      pageIndex: 1, pageSize: 30, schoolId: query.schoolId || undefined,
      departmentId: query.departmentId || undefined, keyword: keyword.trim() || undefined
    })
    queryMajorOptions.value = mergeById(queryMajorOptions.value, result.items, query.majorId)
  } finally { queryMajorSearching.value = false }
}

async function searchQueryGrades(keyword = '') {
  queryGradeSearching.value = true
  try {
    const result = await getGradeOptionsApi({ pageIndex: 1, pageSize: 30, schoolId: query.schoolId || undefined, keyword: keyword.trim() || undefined })
    queryGradeOptions.value = mergeById(queryGradeOptions.value, result.items, query.gradeId)
  } finally { queryGradeSearching.value = false }
}

async function searchFormDepartments(keyword = '') {
  if (!form.schoolId) return
  formDepartmentSearching.value = true
  try {
    const result = await getSchoolDepartmentOptionsApi({ pageIndex: 1, pageSize: 30, schoolId: form.schoolId, keyword: keyword.trim() || undefined })
    formDepartmentOptions.value = mergeById(formDepartmentOptions.value, result.items, form.departmentId)
  } finally { formDepartmentSearching.value = false }
}

async function searchFormMajors(keyword = '') {
  if (!form.schoolId || !form.departmentId) return
  formMajorSearching.value = true
  try {
    const result = await getMajorOptionsApi({
      pageIndex: 1, pageSize: 30, schoolId: form.schoolId,
      departmentId: form.departmentId, keyword: keyword.trim() || undefined
    })
    formMajorOptions.value = mergeById(formMajorOptions.value, result.items, form.majorId)
  } finally { formMajorSearching.value = false }
}

async function searchFormGrades(keyword = '') {
  if (!form.schoolId) return
  formGradeSearching.value = true
  try {
    const result = await getGradeOptionsApi({ pageIndex: 1, pageSize: 30, schoolId: form.schoolId, keyword: keyword.trim() || undefined })
    formGradeOptions.value = mergeById(formGradeOptions.value, result.items, form.gradeId)
  } finally { formGradeSearching.value = false }
}

async function searchFormTeachers(keyword = '') {
  if (!form.schoolId) return
  formTeacherSearching.value = true
  try {
    const result = await getTeacherOptionsApi({ pageIndex: 1, pageSize: 30, schoolId: form.schoolId, keyword: keyword.trim() || undefined })
    formTeacherOptions.value = mergeById(formTeacherOptions.value, result.items, form.advisorTeacherId)
  } finally { formTeacherSearching.value = false }
}

function onQuerySchoolChange() {
  query.departmentId = undefined
  query.majorId = undefined
  query.gradeId = undefined
  queryDepartmentOptions.value = []
  queryMajorOptions.value = []
  queryGradeOptions.value = []
  searchQueryDepartments()
  searchQueryMajors()
  searchQueryGrades()
  search()
}

function onQueryDepartmentChange() {
  query.majorId = undefined
  queryMajorOptions.value = []
  searchQueryMajors()
  search()
}

function onFormSchoolChange() {
  form.departmentId = ''
  form.majorId = ''
  form.gradeId = ''
  form.advisorTeacherId = null
  formDepartmentOptions.value = []
  formMajorOptions.value = []
  formGradeOptions.value = []
  formTeacherOptions.value = []
  searchFormDepartments()
  searchFormGrades()
  searchFormTeachers()
}

function onFormDepartmentChange() {
  form.majorId = ''
  formMajorOptions.value = []
  searchFormMajors()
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
    const result = await getSchoolClassesApi({
      ...query, keyword: query.keyword || undefined,
      schoolId: query.schoolId || undefined, departmentId: query.departmentId || undefined,
      majorId: query.majorId || undefined, gradeId: query.gradeId || undefined
    })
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
  query.majorId = undefined
  query.gradeId = undefined
  queryDepartmentOptions.value = []
  queryMajorOptions.value = []
  queryGradeOptions.value = []
  searchQueryDepartments()
  searchQueryMajors()
  searchQueryGrades()
  search()
}

function openForm(row?: SchoolClassDto) {
  form.id = row?.id ?? null
  form.schoolId = row?.schoolId ?? ''
  form.departmentId = row?.departmentId ?? ''
  form.majorId = row?.majorId ?? ''
  form.gradeId = row?.gradeId ?? ''
  form.advisorTeacherId = row?.advisorTeacherId ?? null
  form.code = row?.code ?? ''
  form.name = row?.name ?? ''
  form.enabled = row?.enabled ?? true
  formDepartmentOptions.value = row ? [{ id: row.departmentId, code: '', name: row.departmentName }] : []
  formMajorOptions.value = row ? [{ id: row.majorId, code: '', name: row.majorName }] : []
  formGradeOptions.value = row ? [{ id: row.gradeId, code: '', name: row.gradeName }] : []
  formTeacherOptions.value = row?.advisorTeacherId
    ? [{ id: row.advisorTeacherId, code: '', name: row.advisorTeacherName || row.advisorTeacherId }]
    : []
  if (form.schoolId) {
    searchFormDepartments()
    searchFormGrades()
    searchFormTeachers()
    if (form.departmentId) searchFormMajors()
  }
  formVisible.value = true
}

async function save() {
  if (!formRef.value || !(await formRef.value.validate())) return
  saving.value = true
  try {
    await saveSchoolClassApi({
      id: form.id, schoolId: form.schoolId, departmentId: form.departmentId,
      majorId: form.majorId, gradeId: form.gradeId, advisorTeacherId: form.advisorTeacherId || null,
      code: form.code.trim(), name: form.name.trim(), enabled: form.enabled
    })
    formVisible.value = false
    ElMessage.success('行政班已保存')
    await loadData()
  } finally {
    saving.value = false
  }
}

async function remove(row: SchoolClassDto) {
  try {
    await ElMessageBox.confirm(`删除行政班「${row.name}」？已有学生将被拒绝，可改为停用。`, '删除行政班', { type: 'warning' })
  } catch { return }
  await deleteSchoolClassApi(row.id)
  ElMessage.success('行政班已删除')
  await loadData()
}

const columns = ref<GridColumnItem[]>([
  { prop: 'code', label: '编码', visible: true },
  { prop: 'name', label: '名称', visible: true },
  { prop: '学校', label: '学校', visible: true },
  { prop: '院系', label: '院系', visible: true },
  { prop: '专业', label: '专业', visible: true },
  { prop: '年级', label: '年级', visible: true },
  { prop: '班主任', label: '班主任', visible: true },
  { prop: '启用', label: '启用', visible: true },
])

function isColVisible(prop: string): boolean {
  const item = columns.value.find((c: GridColumnItem) => c.prop === prop)
  return item ? item.visible : true
}

onMounted(async () => {
  loadSchoolOptions().then(result => { schools.value = result }).catch(() => { schools.value = [] })
  await Promise.all([searchQueryDepartments(), searchQueryMajors(), searchQueryGrades()])
  await loadData()
})
</script>

<style scoped lang="scss">
.toolbar { display: flex; gap: 8px; margin: 4px 0 16px; }
.pagination { display: flex; justify-content: flex-end; margin-top: 16px; }
</style>
