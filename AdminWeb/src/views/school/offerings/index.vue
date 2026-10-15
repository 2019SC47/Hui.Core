<template>
  <div class="page">
    <header class="page-header">
      <div>
        <h2>开课计划</h2>
        <p>按学期开课，容量与选课开关约束教学班和选课；被教学班引用，删除受阻时改停用</p>
      </div>
      <el-button type="primary" @click="openForm()">新增开课计划</el-button>
    </header>

    <div class="toolbar">
      <el-select v-model="query.schoolId" placeholder="全部学校" clearable filterable style="width: 170px" @change="onSchoolFilterChange">
        <el-option v-for="item in schools" :key="item.id" :label="item.name" :value="item.id" />
      </el-select>
      <el-select v-model="query.termId" placeholder="全部学期" clearable filterable remote
        :remote-method="searchQueryTerms" :loading="queryTermSearching" style="width: 190px" @change="search">
        <el-option v-for="item in queryTermOptions" :key="item.id" :label="item.name" :value="item.id" />
      </el-select>
      <el-select v-model="query.departmentId" placeholder="全部院系" clearable filterable remote
        :remote-method="searchQueryDepartments" :loading="queryDepartmentSearching" style="width: 170px" @change="onQueryDepartmentChange">
        <el-option v-for="item in queryDepartmentOptions" :key="item.id" :label="item.name" :value="item.id" />
      </el-select>
      <el-select v-model="query.courseId" placeholder="全部课程" clearable filterable remote
        :remote-method="searchQueryCourses" :loading="queryCourseSearching" style="width: 190px" @change="search">
        <el-option v-for="item in queryCourseOptions" :key="item.id" :label="item.name" :value="item.id" />
      </el-select>
      <el-input v-model="query.status" placeholder="开课状态" clearable style="width: 120px" @keyup.enter="search" />
      <el-input v-model="query.keyword" placeholder="编码 / 名称关键词" clearable style="width: 180px" @keyup.enter="search" />
      <el-button @click="search">查询</el-button>
      <el-button @click="resetQuery">重置</el-button>
    </div>

    <div style="display:flex;justify-content:flex-end;margin-bottom:8px">
        <GridColumnSetting grid-key="school-offerings-index" :columns="columns" @change="columns = $event" />
      </div>
      <el-table v-loading="loading" :data="items" border>
      <el-table-column v-if="isColVisible('code')" prop="code" label="开课编码" width="140" />
      <el-table-column v-if="isColVisible('name')" prop="name" label="名称" min-width="180" />
      <el-table-column v-if="isColVisible('学校')" label="学校" min-width="130">
        <template #default="{ row }">{{ schoolLabel(row.schoolId) }}</template>
      </el-table-column>
      <el-table-column v-if="isColVisible('学期')" label="学期" min-width="150">
        <template #default="{ row }">{{ row.termName || '—' }}</template>
      </el-table-column>
      <el-table-column v-if="isColVisible('院系')" label="院系" min-width="140">
        <template #default="{ row }">{{ row.departmentName || '—' }}</template>
      </el-table-column>
      <el-table-column v-if="isColVisible('课程')" label="课程" min-width="150">
        <template #default="{ row }">{{ row.courseName || '—' }}</template>
      </el-table-column>
      <el-table-column v-if="isColVisible('capacity')" prop="capacity" label="容量" width="75" align="right" />
      <el-table-column v-if="isColVisible('周次')" label="周次" width="100" align="center">
        <template #default="{ row }">{{ row.startWeek }}-{{ row.endWeek }}</template>
      </el-table-column>
      <el-table-column v-if="isColVisible('选课')" label="选课" width="90" align="center">
        <template #default="{ row }">
          <el-tag :type="row.enrollmentEnabled ? 'success' : 'info'" size="small">{{ row.enrollmentEnabled ? '开放' : '关闭' }}</el-tag>
        </template>
      </el-table-column>
      <el-table-column v-if="isColVisible('status')" prop="status" label="状态" width="100" />
      <el-table-column label="操作" width="140" fixed="right">
        <template #default="{ row }">
          <el-button link type="primary" @click="openForm(row as SchoolCourseOfferingDto)">编辑</el-button>
          <el-button link type="danger" @click="remove(row as SchoolCourseOfferingDto)">删除</el-button>
        </template>
      </el-table-column>
      <template #empty>
        <ErrorState v-if="loadError" @retry="loadData" />
        <EmptyState v-else description="暂无开课计划" />
      </template>
    </el-table>

    <PaginationBar
          :page-index="query.pageIndex ?? 1"
          :page-size="query.pageSize ?? 20"
          :total="total"
          @change="handlePageChange"
          @refresh="loadData"
        />

    <el-dialog v-model="formVisible" :title="form.id ? '编辑开课计划' : '新增开课计划'" width="680px" destroy-on-close>
      <el-form ref="formRef" :model="form" :rules="formRules" label-width="100px">
        <el-row :gutter="16">
          <el-col :span="12">
            <el-form-item label="学校" prop="schoolId">
              <el-select v-model="form.schoolId" filterable style="width: 100%" @change="onFormSchoolChange">
                <el-option v-for="item in schools" :key="item.id" :label="item.name" :value="item.id" />
              </el-select>
            </el-form-item>
          </el-col>
          <el-col :span="12">
            <el-form-item label="学期" prop="termId">
              <el-select v-model="form.termId" filterable remote :remote-method="searchFormTerms"
                :loading="formTermSearching" style="width: 100%">
                <el-option v-for="item in formTermOptions" :key="item.id" :label="item.name" :value="item.id" />
              </el-select>
            </el-form-item>
          </el-col>
        </el-row>
        <el-row :gutter="16">
          <el-col :span="12">
            <el-form-item label="开课院系" prop="departmentId">
              <el-select v-model="form.departmentId" filterable remote :remote-method="searchFormDepartments"
                :loading="formDepartmentSearching" style="width: 100%" @change="onFormDepartmentChange">
                <el-option v-for="item in formDepartmentOptions" :key="item.id" :label="item.name" :value="item.id" />
              </el-select>
            </el-form-item>
          </el-col>
          <el-col :span="12">
            <el-form-item label="课程" prop="courseId">
              <el-select v-model="form.courseId" filterable remote :remote-method="searchFormCourses"
                :loading="formCourseSearching" style="width: 100%">
                <el-option v-for="item in formCourseOptions" :key="item.id" :label="item.name" :value="item.id" />
              </el-select>
            </el-form-item>
          </el-col>
        </el-row>
        <el-row :gutter="16">
          <el-col :span="12">
            <el-form-item label="开课编码" prop="code"><el-input v-model="form.code" maxlength="50" /></el-form-item>
          </el-col>
          <el-col :span="12">
            <el-form-item label="名称" prop="name"><el-input v-model="form.name" maxlength="150" /></el-form-item>
          </el-col>
        </el-row>
        <el-row :gutter="16">
          <el-col :span="8">
            <el-form-item label="容量" prop="capacity">
              <el-input-number v-model="form.capacity" :min="0" :max="10000" controls-position="right" style="width: 100%" />
            </el-form-item>
          </el-col>
          <el-col :span="8">
            <el-form-item label="开始周" prop="startWeek">
              <el-input-number v-model="form.startWeek" :min="1" :max="60" controls-position="right" style="width: 100%" />
            </el-form-item>
          </el-col>
          <el-col :span="8">
            <el-form-item label="结束周" prop="endWeek">
              <el-input-number v-model="form.endWeek" :min="1" :max="60" controls-position="right" style="width: 100%" />
            </el-form-item>
          </el-col>
        </el-row>
        <el-row :gutter="16">
          <el-col :span="12">
            <el-form-item label="开放选课"><el-switch v-model="form.enrollmentEnabled" /></el-form-item>
          </el-col>
          <el-col :span="12">
            <el-form-item label="状态" prop="status">
              <el-input v-model="form.status" maxlength="20" placeholder="如 DRAFT" />
            </el-form-item>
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
  getOfferingsApi, saveOfferingApi, deleteOfferingApi,
  type SchoolCourseOfferingDto, type SchoolCourseOfferingQuery
} from '@/api/school-teaching'
import {
  loadSchoolOptions, getTermOptionsApi, getSchoolDepartmentOptionsApi, getCourseOptionsApi,
  type SchoolDto, type SchoolOptionDto
} from '@/api/school-base'
import EmptyState from '@/components/common/EmptyState.vue'
import ErrorState from '@/components/common/ErrorState.vue'

const query = reactive<SchoolCourseOfferingQuery>({
  pageIndex: 1, pageSize: 20, schoolId: undefined, termId: undefined,
  departmentId: undefined, courseId: undefined, status: '', keyword: ''
})
const items = ref<SchoolCourseOfferingDto[]>([])
const total = ref(0)
const loading = ref(false)
const loadError = ref(false)
const schools = ref<SchoolDto[]>([])
const queryTermOptions = ref<SchoolOptionDto[]>([])
const queryDepartmentOptions = ref<SchoolOptionDto[]>([])
const queryCourseOptions = ref<SchoolOptionDto[]>([])
const formTermOptions = ref<SchoolOptionDto[]>([])
const formDepartmentOptions = ref<SchoolOptionDto[]>([])
const formCourseOptions = ref<SchoolOptionDto[]>([])
const queryTermSearching = ref(false)
const queryDepartmentSearching = ref(false)
const queryCourseSearching = ref(false)
const formTermSearching = ref(false)
const formDepartmentSearching = ref(false)
const formCourseSearching = ref(false)

const formVisible = ref(false)
const saving = ref(false)
const formRef = ref<FormInstance>()
const form = reactive<{
  id?: string | null; schoolId: string; termId: string; departmentId: string; courseId: string;
  code: string; name: string; capacity: number; startWeek: number; endWeek: number;
  enrollmentEnabled: boolean; status: string
}>({
  id: null, schoolId: '', termId: '', departmentId: '', courseId: '',
  code: '', name: '', capacity: 0, startWeek: 1, endWeek: 18, enrollmentEnabled: false, status: 'DRAFT'
})

const formRules: FormRules = {
  schoolId: [{ required: true, message: '请选择学校', trigger: 'change' }],
  termId: [{ required: true, message: '请选择学期', trigger: 'change' }],
  departmentId: [{ required: true, message: '请选择开课院系', trigger: 'change' }],
  courseId: [{ required: true, message: '请选择课程', trigger: 'change' }],
  code: [{ required: true, message: '请填写开课编码', trigger: 'blur' }],
  name: [{ required: true, message: '请填写名称', trigger: 'blur' }],
  status: [{ required: true, message: '请填写状态', trigger: 'blur' }]
}

function schoolLabel(id?: string | null): string {
  if (!id) return '—'
  return schools.value.find(item => item.id === id)?.name || id
}

function mergeById(current: SchoolOptionDto[], incoming: SchoolOptionDto[], selectedId?: string | null) {
  const selected = selectedId ? current.filter(item => item.id === selectedId) : []
  return Array.from(new Map([...selected, ...incoming].map(item => [item.id, item])).values())
}

async function searchQueryTerms(keyword = '') {
  queryTermSearching.value = true
  try {
    const result = await getTermOptionsApi({ pageIndex: 1, pageSize: 30, schoolId: query.schoolId || undefined, keyword: keyword.trim() || undefined })
    queryTermOptions.value = mergeById(queryTermOptions.value, result.items, query.termId)
  } finally { queryTermSearching.value = false }
}

async function searchQueryDepartments(keyword = '') {
  queryDepartmentSearching.value = true
  try {
    const result = await getSchoolDepartmentOptionsApi({ pageIndex: 1, pageSize: 30, schoolId: query.schoolId || undefined, keyword: keyword.trim() || undefined })
    queryDepartmentOptions.value = mergeById(queryDepartmentOptions.value, result.items, query.departmentId)
  } finally { queryDepartmentSearching.value = false }
}

async function searchQueryCourses(keyword = '') {
  queryCourseSearching.value = true
  try {
    const result = await getCourseOptionsApi({
      pageIndex: 1, pageSize: 30, schoolId: query.schoolId || undefined,
      departmentId: query.departmentId || undefined, keyword: keyword.trim() || undefined
    })
    queryCourseOptions.value = mergeById(queryCourseOptions.value, result.items, query.courseId)
  } finally { queryCourseSearching.value = false }
}

async function searchFormTerms(keyword = '') {
  if (!form.schoolId) return
  formTermSearching.value = true
  try {
    const result = await getTermOptionsApi({ pageIndex: 1, pageSize: 30, schoolId: form.schoolId, keyword: keyword.trim() || undefined })
    formTermOptions.value = mergeById(formTermOptions.value, result.items, form.termId)
  } finally { formTermSearching.value = false }
}

async function searchFormDepartments(keyword = '') {
  if (!form.schoolId) return
  formDepartmentSearching.value = true
  try {
    const result = await getSchoolDepartmentOptionsApi({ pageIndex: 1, pageSize: 30, schoolId: form.schoolId, keyword: keyword.trim() || undefined })
    formDepartmentOptions.value = mergeById(formDepartmentOptions.value, result.items, form.departmentId)
  } finally { formDepartmentSearching.value = false }
}

async function searchFormCourses(keyword = '') {
  if (!form.schoolId) return
  formCourseSearching.value = true
  try {
    const result = await getCourseOptionsApi({
      pageIndex: 1, pageSize: 30, schoolId: form.schoolId,
      departmentId: form.departmentId || undefined, keyword: keyword.trim() || undefined
    })
    formCourseOptions.value = mergeById(formCourseOptions.value, result.items, form.courseId)
  } finally { formCourseSearching.value = false }
}

function onSchoolFilterChange() {
  query.termId = undefined
  query.departmentId = undefined
  query.courseId = undefined
  queryTermOptions.value = []
  queryDepartmentOptions.value = []
  queryCourseOptions.value = []
  searchQueryTerms()
  searchQueryDepartments()
  searchQueryCourses()
  search()
}

function onQueryDepartmentChange() {
  query.courseId = undefined
  queryCourseOptions.value = []
  searchQueryCourses()
  search()
}

function onFormSchoolChange() {
  form.termId = ''
  form.departmentId = ''
  form.courseId = ''
  formTermOptions.value = []
  formDepartmentOptions.value = []
  formCourseOptions.value = []
  searchFormTerms()
  searchFormDepartments()
  searchFormCourses()
}

function onFormDepartmentChange() {
  form.courseId = ''
  formCourseOptions.value = []
  searchFormCourses()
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
    const result = await getOfferingsApi({
      ...query,
      schoolId: query.schoolId || undefined, termId: query.termId || undefined,
      departmentId: query.departmentId || undefined, courseId: query.courseId || undefined,
      status: query.status || undefined, keyword: query.keyword || undefined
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
  query.termId = undefined
  query.departmentId = undefined
  query.courseId = undefined
  query.status = ''
  query.keyword = ''
  queryTermOptions.value = []
  queryDepartmentOptions.value = []
  queryCourseOptions.value = []
  searchQueryTerms()
  searchQueryDepartments()
  searchQueryCourses()
  search()
}

function openForm(row?: SchoolCourseOfferingDto) {
  form.id = row?.id ?? null
  form.schoolId = row?.schoolId ?? ''
  form.termId = row?.termId ?? ''
  form.departmentId = row?.departmentId ?? ''
  form.courseId = row?.courseId ?? ''
  form.code = row?.code ?? ''
  form.name = row?.name ?? ''
  form.capacity = row?.capacity ?? 0
  form.startWeek = row?.startWeek ?? 1
  form.endWeek = row?.endWeek ?? 18
  form.enrollmentEnabled = row?.enrollmentEnabled ?? false
  form.status = row?.status ?? 'DRAFT'
  formTermOptions.value = row ? [{ id: row.termId, code: '', name: row.termName }] : []
  formDepartmentOptions.value = row ? [{ id: row.departmentId, code: '', name: row.departmentName }] : []
  formCourseOptions.value = row ? [{ id: row.courseId, code: row.courseCode, name: row.courseName }] : []
  if (form.schoolId) {
    searchFormTerms()
    searchFormDepartments()
    searchFormCourses()
  }
  formVisible.value = true
}

async function save() {
  if (!formRef.value || !(await formRef.value.validate())) return
  if (form.endWeek < form.startWeek) {
    ElMessage.warning('结束周不能早于开始周')
    return
  }
  saving.value = true
  try {
    await saveOfferingApi({
      id: form.id, schoolId: form.schoolId, termId: form.termId,
      departmentId: form.departmentId, courseId: form.courseId,
      code: form.code.trim(), name: form.name.trim(), capacity: form.capacity,
      startWeek: form.startWeek, endWeek: form.endWeek,
      enrollmentEnabled: form.enrollmentEnabled, status: form.status.trim()
    })
    formVisible.value = false
    ElMessage.success('开课计划已保存')
    await loadData()
  } finally {
    saving.value = false
  }
}

async function remove(row: SchoolCourseOfferingDto) {
  try {
    await ElMessageBox.confirm(`删除开课计划「${row.name}」？已有教学班将被拒绝。`, '删除开课计划', { type: 'warning' })
  } catch { return }
  await deleteOfferingApi(row.id)
  ElMessage.success('开课计划已删除')
  await loadData()
}

const columns = ref<GridColumnItem[]>([
  { prop: 'code', label: '开课编码', visible: true },
  { prop: 'name', label: '名称', visible: true },
  { prop: '学校', label: '学校', visible: true },
  { prop: '学期', label: '学期', visible: true },
  { prop: '院系', label: '院系', visible: true },
  { prop: '课程', label: '课程', visible: true },
  { prop: 'capacity', label: '容量', visible: true },
  { prop: '周次', label: '周次', visible: true },
  { prop: '选课', label: '选课', visible: true },
  { prop: 'status', label: '状态', visible: true },
])

function isColVisible(prop: string): boolean {
  const item = columns.value.find((c: GridColumnItem) => c.prop === prop)
  return item ? item.visible : true
}

onMounted(async () => {
  loadSchoolOptions().then(result => { schools.value = result }).catch(() => { schools.value = [] })
  await Promise.all([searchQueryTerms(), searchQueryDepartments(), searchQueryCourses()])
  await loadData()
})
</script>

<style scoped lang="scss">
.toolbar { display: flex; gap: 6px; margin: 4px 0 16px; flex-wrap: wrap; }
.pagination { display: flex; justify-content: flex-end; margin-top: 16px; }
</style>
