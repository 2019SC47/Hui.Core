<template>
  <div class="page">
    <header class="page-header">
      <div>
        <h2>课程管理</h2>
        <p>课程库维护（学分、学时、类型、考核方式）；被开课计划引用，删除受阻时改为停用</p>
      </div>
      <el-button type="primary" @click="openForm()">新增课程</el-button>
    </header>

    <div class="toolbar">
      <el-select v-model="query.schoolId" placeholder="全部学校" clearable filterable style="width: 180px" @change="onQuerySchoolChange">
        <el-option v-for="item in schools" :key="item.id" :label="item.name" :value="item.id" />
      </el-select>
      <el-select v-model="query.departmentId" placeholder="全部开课院系" clearable filterable remote
        :remote-method="searchQueryDepartments" :loading="queryDepartmentSearching" style="width: 200px" @change="search">
        <el-option v-for="item in queryDepartmentOptions" :key="item.id" :label="item.name" :value="item.id" />
      </el-select>
      <el-input v-model="query.keyword" placeholder="编码 / 名称关键词" clearable style="width: 200px" @keyup.enter="search" />
      <el-button @click="search">查询</el-button>
      <el-button @click="resetQuery">重置</el-button>
    </div>

    <div style="display:flex;justify-content:flex-end;margin-bottom:8px">
        <GridColumnSetting grid-key="school-courses-index" :columns="columns" @change="columns = $event" />
      </div>
      <el-table v-loading="loading" :data="items" border>
      <el-table-column v-if="isColVisible('code')" prop="code" label="编码" width="130" />
      <el-table-column v-if="isColVisible('name')" prop="name" label="名称" min-width="200" />
      <el-table-column v-if="isColVisible('学校')" label="学校" min-width="140">
        <template #default="{ row }">{{ schoolLabel(row.schoolId) }}</template>
      </el-table-column>
      <el-table-column v-if="isColVisible('开课院系')" label="开课院系" min-width="150">
        <template #default="{ row }">{{ row.departmentName || '—' }}</template>
      </el-table-column>
      <el-table-column v-if="isColVisible('credits')" prop="credits" label="学分" width="80" align="right" />
      <el-table-column v-if="isColVisible('totalHours')" prop="totalHours" label="总学时" width="90" align="right" />
      <el-table-column v-if="isColVisible('类型')" label="类型" width="90">
        <template #default="{ row }">{{ dictLabel(COURSE_TYPES, row.courseType) }}</template>
      </el-table-column>
      <el-table-column v-if="isColVisible('考核')" label="考核" width="90">
        <template #default="{ row }">{{ dictLabel(ASSESSMENT_METHODS, row.assessmentMethod) }}</template>
      </el-table-column>
      <el-table-column v-if="isColVisible('启用')" label="启用" width="80" align="center">
        <template #default="{ row }">
          <el-tag :type="row.enabled ? 'success' : 'info'" size="small">{{ row.enabled ? '启用' : '停用' }}</el-tag>
        </template>
      </el-table-column>
      <el-table-column label="操作" width="140" fixed="right">
        <template #default="{ row }">
          <el-button link type="primary" @click="openForm(row as SchoolCourseDto)">编辑</el-button>
          <el-button link type="danger" @click="remove(row as SchoolCourseDto)">删除</el-button>
        </template>
      </el-table-column>
      <template #empty>
        <ErrorState v-if="loadError" @retry="loadData" />
        <EmptyState v-else description="暂无课程" />
      </template>
    </el-table>

    <PaginationBar
          :page-index="query.pageIndex ?? 1"
          :page-size="query.pageSize ?? 20"
          :total="total"
          @change="handlePageChange"
          @refresh="loadData"
        />

    <el-dialog v-model="formVisible" :title="form.id ? '编辑课程' : '新增课程'" width="620px" destroy-on-close>
      <el-form ref="formRef" :model="form" :rules="formRules" label-width="100px">
        <el-form-item label="学校" prop="schoolId">
          <el-select v-model="form.schoolId" filterable style="width: 100%" @change="onFormSchoolChange">
            <el-option v-for="item in schools" :key="item.id" :label="item.name" :value="item.id" />
          </el-select>
        </el-form-item>
        <el-form-item label="开课院系">
          <el-select v-model="form.departmentId" filterable clearable remote :remote-method="searchFormDepartments"
            :loading="formDepartmentSearching" style="width: 100%">
            <el-option v-for="item in formDepartmentOptions" :key="item.id" :label="item.name" :value="item.id" />
          </el-select>
        </el-form-item>
        <el-row :gutter="16">
          <el-col :span="12">
            <el-form-item label="编码" prop="code"><el-input v-model="form.code" maxlength="40" /></el-form-item>
          </el-col>
          <el-col :span="12">
            <el-form-item label="名称" prop="name"><el-input v-model="form.name" maxlength="150" /></el-form-item>
          </el-col>
        </el-row>
        <el-row :gutter="16">
          <el-col :span="12">
            <el-form-item label="学分" prop="credits">
              <el-input-number v-model="form.credits" :min="0" :max="99" :precision="1" controls-position="right" />
            </el-form-item>
          </el-col>
          <el-col :span="12">
            <el-form-item label="总学时" prop="totalHours">
              <el-input-number v-model="form.totalHours" :min="0" :max="1000" controls-position="right" />
            </el-form-item>
          </el-col>
        </el-row>
        <el-row :gutter="16">
          <el-col :span="12">
            <el-form-item label="类型" prop="courseType">
              <el-select v-model="form.courseType" style="width: 100%">
                <el-option v-for="item in COURSE_TYPES" :key="item.value" :label="item.label" :value="item.value" />
              </el-select>
            </el-form-item>
          </el-col>
          <el-col :span="12">
            <el-form-item label="考核方式" prop="assessmentMethod">
              <el-select v-model="form.assessmentMethod" style="width: 100%">
                <el-option v-for="item in ASSESSMENT_METHODS" :key="item.value" :label="item.label" :value="item.value" />
              </el-select>
            </el-form-item>
          </el-col>
        </el-row>
        <el-form-item label="启用"><el-switch v-model="form.enabled" /></el-form-item>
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
  getCoursesApi, saveCourseApi, deleteCourseApi,
  getSchoolDepartmentOptionsApi, loadSchoolOptions,
  COURSE_TYPES, ASSESSMENT_METHODS, dictLabel,
  type SchoolCourseDto, type SchoolBaseQuery, type SchoolDto, type SchoolOptionDto
} from '@/api/school-base'
import EmptyState from '@/components/common/EmptyState.vue'
import ErrorState from '@/components/common/ErrorState.vue'

const query = reactive<SchoolBaseQuery & { departmentId?: string }>({ pageIndex: 1, pageSize: 20, keyword: '', schoolId: undefined, departmentId: undefined })
const items = ref<SchoolCourseDto[]>([])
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
const form = reactive<{ id?: string | null; schoolId: string; departmentId: string | null; code: string; name: string; credits: number; totalHours: number; courseType: string; assessmentMethod: string; enabled: boolean }>({
  id: null, schoolId: '', departmentId: null, code: '', name: '', credits: 0, totalHours: 0, courseType: 'REQUIRED', assessmentMethod: 'EXAM', enabled: true
})

const formRules: FormRules = {
  schoolId: [{ required: true, message: '请选择学校', trigger: 'change' }],
  code: [{ required: true, message: '请填写编码', trigger: 'blur' }],
  name: [{ required: true, message: '请填写名称', trigger: 'blur' }],
  courseType: [{ required: true, message: '请选择类型', trigger: 'change' }],
  assessmentMethod: [{ required: true, message: '请选择考核方式', trigger: 'change' }]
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
  form.departmentId = null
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
    const result = await getCoursesApi({ ...query, keyword: query.keyword || undefined, schoolId: query.schoolId || undefined, departmentId: query.departmentId || undefined })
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
  query.keyword = ''
  search()
}

function openForm(row?: SchoolCourseDto) {
  form.id = row?.id ?? null
  form.schoolId = row?.schoolId ?? ''
  form.departmentId = row?.departmentId ?? null
  form.code = row?.code ?? ''
  form.name = row?.name ?? ''
  form.credits = row?.credits ?? 0
  form.totalHours = row?.totalHours ?? 0
  form.courseType = row?.courseType ?? 'REQUIRED'
  form.assessmentMethod = row?.assessmentMethod ?? 'EXAM'
  form.enabled = row?.enabled ?? true
  formDepartmentOptions.value = row?.departmentId
    ? [{ id: row.departmentId, code: '', name: row.departmentName || row.departmentId }]
    : []
  if (form.schoolId) searchFormDepartments()
  formVisible.value = true
}

async function save() {
  if (!formRef.value || !(await formRef.value.validate())) return
  saving.value = true
  try {
    await saveCourseApi({
      id: form.id, schoolId: form.schoolId, departmentId: form.departmentId || null,
      code: form.code.trim(), name: form.name.trim(), credits: form.credits, totalHours: form.totalHours,
      courseType: form.courseType, assessmentMethod: form.assessmentMethod, enabled: form.enabled
    })
    formVisible.value = false
    ElMessage.success('课程已保存')
    await loadData()
  } finally {
    saving.value = false
  }
}

async function remove(row: SchoolCourseDto) {
  try {
    await ElMessageBox.confirm(`删除课程「${row.name}」？已有开课计划将被拒绝，可改为停用。`, '删除课程', { type: 'warning' })
  } catch { return }
  await deleteCourseApi(row.id)
  ElMessage.success('课程已删除')
  await loadData()
}

const columns = ref<GridColumnItem[]>([
  { prop: 'code', label: '编码', visible: true },
  { prop: 'name', label: '名称', visible: true },
  { prop: '学校', label: '学校', visible: true },
  { prop: '开课院系', label: '开课院系', visible: true },
  { prop: 'credits', label: '学分', visible: true },
  { prop: 'totalHours', label: '总学时', visible: true },
  { prop: '类型', label: '类型', visible: true },
  { prop: '考核', label: '考核', visible: true },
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
