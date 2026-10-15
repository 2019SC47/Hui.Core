<template>
  <div class="page">
    <header class="page-header">
      <div>
        <h2>教学班管理</h2>
        <p>开课计划下按教师分班；容量不得大于开课容量，是排课与选课的前置</p>
      </div>
      <el-button type="primary" @click="openForm()">新增教学班</el-button>
    </header>

    <div class="toolbar">
      <el-select v-model="query.schoolId" placeholder="全部学校" clearable filterable style="width: 170px" @change="onSchoolFilterChange">
        <el-option v-for="item in schools" :key="item.id" :label="item.name" :value="item.id" />
      </el-select>
      <el-select v-model="query.termId" placeholder="全部学期" clearable filterable remote reserve-keyword
        :remote-method="searchQueryTerms" :loading="queryTermSearching" style="width: 180px" @change="onTermFilterChange">
        <el-option v-for="item in queryTermOptions" :key="item.id" :label="item.name" :value="item.id" />
      </el-select>
      <el-select v-model="query.offeringId" placeholder="全部开课计划" clearable filterable remote reserve-keyword
        :remote-method="searchQueryOfferings" :loading="queryOfferingSearching" style="width: 200px" @change="search">
        <el-option v-for="item in queryOfferingOptions" :key="item.id" :label="`${item.name}（${item.code}）`" :value="item.id" />
      </el-select>
      <el-select v-model="query.teacherId" placeholder="全部教师" clearable filterable remote reserve-keyword
        :remote-method="searchQueryTeachers" :loading="queryTeacherSearching" style="width: 180px" @change="search">
        <el-option v-for="item in queryTeacherOptions" :key="item.id" :label="`${item.name}（${item.code}）`" :value="item.id" />
      </el-select>
      <el-input v-model="query.keyword" placeholder="编码 / 名称关键词" clearable style="width: 180px" @keyup.enter="search" />
      <el-button @click="search">查询</el-button>
      <el-button @click="resetQuery">重置</el-button>
    </div>

    <div style="display:flex;justify-content:flex-end;margin-bottom:8px">
        <GridColumnSetting grid-key="school-teaching-classes-index" :columns="columns" @change="columns = $event" />
      </div>
      <el-table v-loading="loading" :data="items" border>
      <el-table-column v-if="isColVisible('code')" prop="code" label="教学班编码" width="140" />
      <el-table-column v-if="isColVisible('name')" prop="name" label="名称" min-width="170" />
      <el-table-column v-if="isColVisible('开课计划')" label="开课计划" min-width="170">
        <template #default="{ row }">{{ row.offeringName || row.offeringId }}</template>
      </el-table-column>
      <el-table-column v-if="isColVisible('学期')" label="学期" min-width="140">
        <template #default="{ row }">{{ row.termName || row.termId }}</template>
      </el-table-column>
      <el-table-column v-if="isColVisible('任课教师')" label="任课教师" width="110">
        <template #default="{ row }">{{ row.teacherName || row.teacherId }}</template>
      </el-table-column>
      <el-table-column v-if="isColVisible('capacity')" prop="capacity" label="容量" width="75" align="right" />
      <el-table-column v-if="isColVisible('status')" prop="status" label="状态" width="100" />
      <el-table-column v-if="isColVisible('创建时间')" label="创建时间" width="170">
        <template #default="{ row }">{{ fmtDateTime(row.createdAt) }}</template>
      </el-table-column>
      <el-table-column label="操作" width="140" fixed="right">
        <template #default="{ row }">
          <el-button link type="primary" @click="openForm(row as SchoolTeachingClassDto)">编辑</el-button>
          <el-button link type="danger" @click="remove(row as SchoolTeachingClassDto)">删除</el-button>
        </template>
      </el-table-column>
      <template #empty>
        <ErrorState v-if="loadError" @retry="loadData" />
        <EmptyState v-else description="暂无教学班" />
      </template>
    </el-table>

    <PaginationBar
          :page-index="query.pageIndex ?? 1"
          :page-size="query.pageSize ?? 20"
          :total="total"
          @change="handlePageChange"
          @refresh="loadData"
        />

    <el-dialog v-model="formVisible" :title="form.id ? '编辑教学班' : '新增教学班'" width="640px" destroy-on-close>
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
              <el-select v-model="form.termId" filterable remote reserve-keyword :remote-method="searchFormTerms"
                :loading="formTermSearching" style="width: 100%" @change="onFormTermChange">
                <el-option v-for="item in formTerms" :key="item.id" :label="item.name" :value="item.id" />
              </el-select>
            </el-form-item>
          </el-col>
        </el-row>
        <el-form-item label="开课计划" prop="offeringId">
          <el-select v-model="form.offeringId" filterable remote reserve-keyword :remote-method="searchFormOfferings"
            :loading="formOfferingSearching" style="width: 100%">
            <el-option v-for="item in formOfferings" :key="item.id" :label="`${item.name}（${item.code}）`" :value="item.id" />
          </el-select>
        </el-form-item>
        <el-row :gutter="16">
          <el-col :span="12">
            <el-form-item label="任课教师" prop="teacherId">
              <el-select v-model="form.teacherId" filterable remote reserve-keyword :remote-method="searchFormTeachers"
                :loading="formTeacherSearching" style="width: 100%">
                <el-option v-for="item in formTeachers" :key="item.id" :label="`${item.name}（${item.code}）`" :value="item.id" />
              </el-select>
            </el-form-item>
          </el-col>
          <el-col :span="12">
            <el-form-item label="容量" prop="capacity">
              <el-input-number v-model="form.capacity" :min="0" :max="10000" controls-position="right" style="width: 100%" />
            </el-form-item>
          </el-col>
        </el-row>
        <el-row :gutter="16">
          <el-col :span="12">
            <el-form-item label="教学班编码" prop="code"><el-input v-model="form.code" maxlength="50" /></el-form-item>
          </el-col>
          <el-col :span="12">
            <el-form-item label="名称" prop="name"><el-input v-model="form.name" maxlength="150" /></el-form-item>
          </el-col>
        </el-row>
        <el-form-item label="状态" prop="status">
          <el-input v-model="form.status" maxlength="20" placeholder="如 ACTIVE" style="width: 220px" />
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
import GridColumnSetting, { type GridColumnItem } from '@/components/common/GridColumnSetting.vue'
import PaginationBar from '@/components/common/PaginationBar.vue'
import { onMounted, reactive, ref } from 'vue'
import { ElMessage, ElMessageBox, type FormInstance, type FormRules } from 'element-plus'
import {
  getTeachingClassesApi, saveTeachingClassApi, deleteTeachingClassApi, getOfferingOptionsApi,
  type SchoolTeachingClassDto, type SchoolTeachingClassQuery
} from '@/api/school-teaching'
import {
  loadSchoolOptions, getTermOptionsApi, getTeacherOptionsApi,
  type SchoolDto, type SchoolOptionDto
} from '@/api/school-base'
import { fmtDateTime } from '@/views/erp/purchase/shared'
import EmptyState from '@/components/common/EmptyState.vue'
import ErrorState from '@/components/common/ErrorState.vue'

const query = reactive<SchoolTeachingClassQuery>({
  pageIndex: 1, pageSize: 20, schoolId: undefined, termId: undefined,
  offeringId: undefined, teacherId: undefined, keyword: ''
})
const items = ref<SchoolTeachingClassDto[]>([])
const total = ref(0)
const loading = ref(false)
const loadError = ref(false)
const schools = ref<SchoolDto[]>([])
const queryTermOptions = ref<SchoolOptionDto[]>([])
const queryOfferingOptions = ref<SchoolOptionDto[]>([])
const queryTeacherOptions = ref<SchoolOptionDto[]>([])
const queryTermSearching = ref(false)
const queryOfferingSearching = ref(false)
const queryTeacherSearching = ref(false)

const formVisible = ref(false)
const saving = ref(false)
const formRef = ref<FormInstance>()
const formTerms = ref<SchoolOptionDto[]>([])
const formOfferings = ref<SchoolOptionDto[]>([])
const formTeachers = ref<SchoolOptionDto[]>([])
const formTermSearching = ref(false)
const formOfferingSearching = ref(false)
const formTeacherSearching = ref(false)
const form = reactive<{
  id?: string | null; schoolId: string; termId: string; offeringId: string; teacherId: string;
  code: string; name: string; capacity: number; status: string
}>({
  id: null, schoolId: '', termId: '', offeringId: '', teacherId: '', code: '', name: '', capacity: 0, status: 'ACTIVE'
})

const formRules: FormRules = {
  schoolId: [{ required: true, message: '请选择学校', trigger: 'change' }],
  termId: [{ required: true, message: '请选择学期', trigger: 'change' }],
  offeringId: [{ required: true, message: '请选择开课计划', trigger: 'change' }],
  teacherId: [{ required: true, message: '请选择任课教师', trigger: 'change' }],
  code: [{ required: true, message: '请填写教学班编码', trigger: 'blur' }],
  name: [{ required: true, message: '请填写名称', trigger: 'blur' }],
  status: [{ required: true, message: '请填写状态', trigger: 'blur' }]
}

function mergeOptions(target: typeof queryTermOptions, items: SchoolOptionDto[], selectedId?: string) {
  const selected = selectedId ? target.value.filter(item => item.id === selectedId) : []
  const merged = [...selected, ...items]
  target.value = merged.filter((item, index) => merged.findIndex(other => other.id === item.id) === index)
}

async function searchQueryTerms(keyword = '') {
  queryTermSearching.value = true
  try {
    const result = await getTermOptionsApi({ pageIndex: 1, pageSize: 30, schoolId: query.schoolId, keyword: keyword.trim() || undefined })
    mergeOptions(queryTermOptions, result.items, query.termId)
  } finally { queryTermSearching.value = false }
}

async function searchQueryOfferings(keyword = '') {
  queryOfferingSearching.value = true
  try {
    const result = await getOfferingOptionsApi({ pageIndex: 1, pageSize: 30, schoolId: query.schoolId, termId: query.termId, keyword: keyword.trim() || undefined })
    mergeOptions(queryOfferingOptions, result.items, query.offeringId)
  } finally { queryOfferingSearching.value = false }
}

async function searchQueryTeachers(keyword = '') {
  queryTeacherSearching.value = true
  try {
    const result = await getTeacherOptionsApi({ pageIndex: 1, pageSize: 30, schoolId: query.schoolId, keyword: keyword.trim() || undefined })
    mergeOptions(queryTeacherOptions, result.items, query.teacherId)
  } finally { queryTeacherSearching.value = false }
}

async function searchFormTerms(keyword = '') {
  if (!form.schoolId) return
  formTermSearching.value = true
  try {
    const result = await getTermOptionsApi({ pageIndex: 1, pageSize: 30, schoolId: form.schoolId, keyword: keyword.trim() || undefined })
    mergeOptions(formTerms, result.items, form.termId)
  } finally { formTermSearching.value = false }
}

async function searchFormOfferings(keyword = '') {
  if (!form.schoolId || !form.termId) return
  formOfferingSearching.value = true
  try {
    const result = await getOfferingOptionsApi({ pageIndex: 1, pageSize: 30, schoolId: form.schoolId, termId: form.termId, keyword: keyword.trim() || undefined })
    mergeOptions(formOfferings, result.items, form.offeringId)
  } finally { formOfferingSearching.value = false }
}

async function searchFormTeachers(keyword = '') {
  if (!form.schoolId) return
  formTeacherSearching.value = true
  try {
    const result = await getTeacherOptionsApi({ pageIndex: 1, pageSize: 30, schoolId: form.schoolId, keyword: keyword.trim() || undefined })
    mergeOptions(formTeachers, result.items, form.teacherId)
  } finally { formTeacherSearching.value = false }
}

function onSchoolFilterChange() {
  query.termId = undefined
  query.offeringId = undefined
  query.teacherId = undefined
  queryTermOptions.value = []
  queryOfferingOptions.value = []
  queryTeacherOptions.value = []
  Promise.all([searchQueryTerms(), searchQueryOfferings(), searchQueryTeachers()])
  search()
}

function onTermFilterChange() {
  query.offeringId = undefined
  queryOfferingOptions.value = []
  searchQueryOfferings()
  search()
}

function onFormSchoolChange() {
  form.termId = ''
  form.offeringId = ''
  form.teacherId = ''
  formTerms.value = []
  formOfferings.value = []
  formTeachers.value = []
  Promise.all([searchFormTerms(), searchFormTeachers()])
}

function onFormTermChange() {
  form.offeringId = ''
  formOfferings.value = []
  searchFormOfferings()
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
    const result = await getTeachingClassesApi({
      ...query,
      schoolId: query.schoolId || undefined, termId: query.termId || undefined,
      offeringId: query.offeringId || undefined, teacherId: query.teacherId || undefined,
      keyword: query.keyword || undefined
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
  query.offeringId = undefined
  query.teacherId = undefined
  query.keyword = ''
  search()
}

function openForm(row?: SchoolTeachingClassDto) {
  form.id = row?.id ?? null
  form.schoolId = row?.schoolId ?? ''
  form.termId = row?.termId ?? ''
  form.offeringId = row?.offeringId ?? ''
  form.teacherId = row?.teacherId ?? ''
  form.code = row?.code ?? ''
  form.name = row?.name ?? ''
  form.capacity = row?.capacity ?? 0
  form.status = row?.status ?? 'ACTIVE'
  formTerms.value = row ? [{ id: row.termId, code: '', name: row.termName }] : []
  formOfferings.value = row ? [{ id: row.offeringId, code: row.offeringCode, name: row.offeringName }] : []
  formTeachers.value = row ? [{ id: row.teacherId, code: row.teacherNo, name: row.teacherName }] : []
  formVisible.value = true
  if (form.schoolId) Promise.all([searchFormTerms(), searchFormTeachers(), searchFormOfferings()])
}

async function save() {
  if (!formRef.value || !(await formRef.value.validate())) return
  saving.value = true
  try {
    await saveTeachingClassApi({
      id: form.id, schoolId: form.schoolId, termId: form.termId, offeringId: form.offeringId,
      teacherId: form.teacherId, code: form.code.trim(), name: form.name.trim(),
      capacity: form.capacity, status: form.status.trim()
    })
    formVisible.value = false
    ElMessage.success('教学班已保存')
    await loadData()
  } finally {
    saving.value = false
  }
}

async function remove(row: SchoolTeachingClassDto) {
  try {
    await ElMessageBox.confirm(`删除教学班「${row.name}」？已有课表或选课记录将被拒绝。`, '删除教学班', { type: 'warning' })
  } catch { return }
  await deleteTeachingClassApi(row.id)
  ElMessage.success('教学班已删除')
  await loadData()
}

const columns = ref<GridColumnItem[]>([
  { prop: 'code', label: '教学班编码', visible: true },
  { prop: 'name', label: '名称', visible: true },
  { prop: '开课计划', label: '开课计划', visible: true },
  { prop: '学期', label: '学期', visible: true },
  { prop: '任课教师', label: '任课教师', visible: true },
  { prop: 'capacity', label: '容量', visible: true },
  { prop: 'status', label: '状态', visible: true },
  { prop: '创建时间', label: '创建时间', visible: true },
])

function isColVisible(prop: string): boolean {
  const item = columns.value.find((c: GridColumnItem) => c.prop === prop)
  return item ? item.visible : true
}

onMounted(async () => {
  loadSchoolOptions().then(result => { schools.value = result }).catch(() => { schools.value = [] })
  await Promise.all([searchQueryTerms(), searchQueryOfferings(), searchQueryTeachers()])
  await loadData()
})
</script>

<style scoped lang="scss">
.toolbar { display: flex; gap: 6px; margin: 4px 0 16px; flex-wrap: wrap; }
.pagination { display: flex; justify-content: flex-end; margin-top: 16px; }
</style>
