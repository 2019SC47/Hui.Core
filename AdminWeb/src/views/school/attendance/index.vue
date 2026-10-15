<template>
  <div class="page">
    <header class="page-header">
      <div>
        <h2>考勤管理</h2>
        <p>按课次逐个学生录入考勤（重复保存即覆盖）；批准的请假由 Core 自动同步为请假考勤</p>
      </div>
      <el-button type="primary" @click="openForm()">录入考勤</el-button>
    </header>

    <div class="toolbar">
      <el-select v-model="filter.schoolId" placeholder="全部学校" clearable filterable style="width: 170px" @change="onSchoolFilterChange">
        <el-option v-for="item in schools" :key="item.id" :label="item.name" :value="item.id" />
      </el-select>
      <el-select v-model="filter.termId" placeholder="全部学期" clearable filterable remote reserve-keyword
        :remote-method="searchQueryTerms" :loading="queryTermSearching" style="width: 180px" @change="onTermFilterChange">
        <el-option v-for="item in queryTermOptions" :key="item.id" :label="item.name" :value="item.id" />
      </el-select>
      <el-select v-model="filter.classId" placeholder="全部教学班" clearable filterable remote reserve-keyword
        :remote-method="searchQueryClasses" :loading="queryClassSearching" style="width: 190px" @change="onClassFilterChange">
        <el-option v-for="item in queryClassOptions" :key="item.id" :label="`${item.name}（${item.code}）`" :value="item.id" />
      </el-select>
      <el-select v-model="query.sessionId" placeholder="全部课次" clearable filterable remote reserve-keyword
        :remote-method="searchQuerySessions" :loading="querySessionSearching" style="width: 250px" @change="search">
        <el-option v-for="item in querySessionOptions" :key="item.id" :label="sessionOptionLabel(item)" :value="item.id" />
      </el-select>
      <el-select v-model="query.status" placeholder="全部状态" clearable style="width: 130px" @change="search">
        <el-option v-for="(text, key) in ATTENDANCE_STATUS" :key="key" :label="text" :value="key" />
      </el-select>
      <el-button @click="search">查询</el-button>
      <el-button @click="resetQuery">重置</el-button>
    </div>

    <div style="display:flex;justify-content:flex-end;margin-bottom:8px">
        <GridColumnSetting grid-key="school-attendance-index" :columns="columns" @change="columns = $event" />
      </div>
      <el-table v-loading="loading" :data="items" border>
      <el-table-column v-if="isColVisible('课次')" label="课次" min-width="180">
        <template #default="{ row }">{{ `${row.sessionDate}（${row.startSection}-${row.endSection}节）` }}</template>
      </el-table-column>
      <el-table-column v-if="isColVisible('教学班')" label="教学班" min-width="150">
        <template #default="{ row }">{{ row.teachingClassName || row.teachingClassCode || row.teachingClassId }}</template>
      </el-table-column>
      <el-table-column v-if="isColVisible('学生')" label="学生" min-width="140">
        <template #default="{ row }">{{ row.studentName ? `${row.studentName}（${row.studentNo}）` : row.studentId }}</template>
      </el-table-column>
      <el-table-column v-if="isColVisible('状态')" label="状态" width="100">
        <template #default="{ row }">
          <el-tag :type="statusTagIn(row.status, ATTENDANCE_STATUS)" effect="light">{{ statusTextIn(row.status, ATTENDANCE_STATUS) }}</el-tag>
        </template>
      </el-table-column>
      <el-table-column v-if="isColVisible('remark')" prop="remark" label="备注" min-width="160">
        <template #default="{ row }">
          <LongTextTooltip :text="(row as any).remark" />
        </template>
      </el-table-column>
      <el-table-column v-if="isColVisible('记录教师')" label="记录教师" width="120">
        <template #default="{ row }">{{ row.recordedByTeacherName || row.recordedByTeacherId || '—' }}</template>
      </el-table-column>
      <el-table-column v-if="isColVisible('记录时间')" label="记录时间" width="170">
        <template #default="{ row }">{{ fmtDateTime(row.recordedAt) }}</template>
      </el-table-column>
      <el-table-column label="操作" width="90" fixed="right">
        <template #default="{ row }">
          <el-button link type="primary" @click="openForm(row as SchoolAttendanceDto)">修改</el-button>
        </template>
      </el-table-column>
      <template #empty>
        <ErrorState v-if="loadError" @retry="loadData" />
        <EmptyState v-else description="暂无考勤记录" />
      </template>
    </el-table>

    <PaginationBar
          :page-index="query.pageIndex ?? 1"
          :page-size="query.pageSize ?? 20"
          :total="total"
          @change="handlePageChange"
          @refresh="loadData"
        />

    <el-dialog v-model="formVisible" :title="editing ? '修改考勤' : '录入考勤'" width="620px" destroy-on-close>
      <el-form ref="formRef" :model="form" :rules="formRules" label-width="100px">
        <el-row :gutter="16">
          <el-col :span="12">
            <el-form-item label="学校" prop="schoolId">
              <el-select v-model="form.schoolId" filterable style="width: 100%" :disabled="editing" @change="onFormSchoolChange">
                <el-option v-for="item in schools" :key="item.id" :label="item.name" :value="item.id" />
              </el-select>
            </el-form-item>
          </el-col>
          <el-col :span="12">
            <el-form-item label="学期" prop="termId">
              <el-select v-model="form.termId" filterable remote reserve-keyword :remote-method="searchFormTerms"
                :loading="formTermSearching" style="width: 100%" :disabled="editing" @change="onFormTermChange">
                <el-option v-for="item in formTermOptions" :key="item.id" :label="item.name" :value="item.id" />
              </el-select>
            </el-form-item>
          </el-col>
        </el-row>
        <el-row :gutter="16">
          <el-col :span="12">
            <el-form-item label="教学班" prop="classId">
              <el-select v-model="form.classId" filterable remote reserve-keyword :remote-method="searchFormClasses"
                :loading="formClassSearching" style="width: 100%" :disabled="editing" @change="onFormClassChange">
                <el-option v-for="item in formClassOptions" :key="item.id" :label="`${item.name}（${item.code}）`" :value="item.id" />
              </el-select>
            </el-form-item>
          </el-col>
          <el-col :span="12">
            <el-form-item label="课次" prop="sessionId">
              <el-select v-model="form.sessionId" filterable remote reserve-keyword :remote-method="searchFormSessions"
                :loading="formSessionSearching" style="width: 100%" :disabled="editing">
                <el-option v-for="item in formSessionOptions" :key="item.id" :label="sessionOptionLabel(item)" :value="item.id" />
              </el-select>
            </el-form-item>
          </el-col>
        </el-row>
        <el-row :gutter="16">
          <el-col :span="12">
            <el-form-item label="学生" prop="studentId">
              <el-select v-model="form.studentId" filterable remote reserve-keyword :remote-method="searchFormStudents"
                :loading="formStudentSearching" style="width: 100%">
                <el-option v-for="item in formStudentOptions" :key="item.id" :label="`${item.name}（${item.code}）`" :value="item.id" />
              </el-select>
            </el-form-item>
          </el-col>
          <el-col :span="12">
            <el-form-item label="状态" prop="status">
              <el-select v-model="form.status" style="width: 100%">
                <el-option v-for="(text, key) in ATTENDANCE_STATUS" :key="key" :label="text" :value="key" />
              </el-select>
            </el-form-item>
          </el-col>
        </el-row>
        <el-form-item label="备注"><el-input v-model="form.remark" maxlength="300" /></el-form-item>
        <el-form-item label="记录教师">
          <el-select v-model="form.recordedByTeacherId" placeholder="可留空" clearable filterable remote reserve-keyword
            :remote-method="searchFormTeachers" :loading="formTeacherSearching" style="width: 100%">
            <el-option v-for="item in formTeacherOptions" :key="item.id" :label="`${item.name}（${item.code}）`" :value="item.id" />
          </el-select>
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
import LongTextTooltip from '@/components/common/LongTextTooltip.vue'
import PaginationBar from '@/components/common/PaginationBar.vue'
import { onMounted, reactive, ref } from 'vue'
import { ElMessage, type FormInstance, type FormRules } from 'element-plus'
import {
  getAttendanceApi, saveAttendanceApi, getSessionOptionsApi,
  type SchoolAttendanceDto, type SchoolAttendanceQuery, type SchoolClassSessionOptionDto
} from '@/api/school-teaching-operation'
import {
  getTeachingClassOptionsApi, getTeachingClassStudentOptionsApi,
  type SchoolTeachingClassOptionDto
} from '@/api/school-teaching'
import {
  loadSchoolOptions, getTermOptionsApi, getTeacherOptionsApi,
  type SchoolDto, type SchoolOptionDto
} from '@/api/school-base'
import { statusTextIn, statusTagIn, fmtDateTime } from '@/views/erp/purchase/shared'
import EmptyState from '@/components/common/EmptyState.vue'
import ErrorState from '@/components/common/ErrorState.vue'

const ATTENDANCE_STATUS: Record<string, string> = {
  NORMAL: '正常', LATE: '迟到', EARLY: '早退', ABSENT: '缺勤', LEAVE: '请假'
}

const query = reactive<SchoolAttendanceQuery>({
  pageIndex: 1, pageSize: 20, sessionId: undefined, studentId: undefined, status: undefined
})
const filter = reactive<{ schoolId?: string; termId?: string; classId?: string }>({})
const items = ref<SchoolAttendanceDto[]>([])
const total = ref(0)
const loading = ref(false)
const loadError = ref(false)
const schools = ref<SchoolDto[]>([])
const queryTermOptions = ref<SchoolOptionDto[]>([])
const queryClassOptions = ref<SchoolTeachingClassOptionDto[]>([])
const querySessionOptions = ref<SchoolClassSessionOptionDto[]>([])
const queryTermSearching = ref(false)
const queryClassSearching = ref(false)
const querySessionSearching = ref(false)

const formVisible = ref(false)
const saving = ref(false)
const editing = ref(false)
const formRef = ref<FormInstance>()
const formTermOptions = ref<SchoolOptionDto[]>([])
const formClassOptions = ref<SchoolTeachingClassOptionDto[]>([])
const formSessionOptions = ref<SchoolClassSessionOptionDto[]>([])
const formStudentOptions = ref<SchoolOptionDto[]>([])
const formTeacherOptions = ref<SchoolOptionDto[]>([])
const formTermSearching = ref(false)
const formClassSearching = ref(false)
const formSessionSearching = ref(false)
const formStudentSearching = ref(false)
const formTeacherSearching = ref(false)
const form = reactive<{
  schoolId: string; termId: string; classId: string; sessionId: string;
  studentId: string; status: string; remark: string; recordedByTeacherId?: string | null
}>({
  schoolId: '', termId: '', classId: '', sessionId: '',
  studentId: '', status: 'NORMAL', remark: '', recordedByTeacherId: null
})

const formRules: FormRules = {
  schoolId: [{ required: true, message: '请选择学校', trigger: 'change' }],
  termId: [{ required: true, message: '请选择学期', trigger: 'change' }],
  classId: [{ required: true, message: '请选择教学班', trigger: 'change' }],
  sessionId: [{ required: true, message: '请选择课次', trigger: 'change' }],
  studentId: [{ required: true, message: '请选择学生', trigger: 'change' }],
  status: [{ required: true, message: '请选择状态', trigger: 'change' }]
}

function mergeById<T extends { id: string }>(current: T[], incoming: T[], selectedId?: string | null): T[] {
  const selected = selectedId ? current.filter(item => item.id === selectedId) : []
  const merged = [...selected, ...incoming]
  return merged.filter((item, index) => merged.findIndex(other => other.id === item.id) === index)
}

function sessionOptionLabel(item: SchoolClassSessionOptionDto): string {
  return `${item.sessionDate}（${item.startSection}-${item.endSection}节）${item.topic ? ` · ${item.topic}` : ''}`
}

async function searchQueryTerms(keyword = '') {
  queryTermSearching.value = true
  try {
    const result = await getTermOptionsApi({ pageIndex: 1, pageSize: 30, schoolId: filter.schoolId, keyword: keyword.trim() || undefined })
    queryTermOptions.value = mergeById(queryTermOptions.value, result.items, filter.termId)
  } finally { queryTermSearching.value = false }
}

async function searchQueryClasses(keyword = '') {
  queryClassSearching.value = true
  try {
    const result = await getTeachingClassOptionsApi({ pageIndex: 1, pageSize: 30, schoolId: filter.schoolId, termId: filter.termId, keyword: keyword.trim() || undefined })
    queryClassOptions.value = mergeById(queryClassOptions.value, result.items, filter.classId)
  } finally { queryClassSearching.value = false }
}

async function searchQuerySessions(keyword = '') {
  querySessionSearching.value = true
  try {
    const result = await getSessionOptionsApi({ pageIndex: 1, pageSize: 30, schoolId: filter.schoolId, termId: filter.termId, teachingClassId: filter.classId, keyword: keyword.trim() || undefined })
    querySessionOptions.value = mergeById(querySessionOptions.value, result.items, query.sessionId)
  } finally { querySessionSearching.value = false }
}

async function searchFormTerms(keyword = '') {
  if (!form.schoolId) return
  formTermSearching.value = true
  try {
    const result = await getTermOptionsApi({ pageIndex: 1, pageSize: 30, schoolId: form.schoolId, keyword: keyword.trim() || undefined })
    formTermOptions.value = mergeById(formTermOptions.value, result.items, form.termId)
  } finally { formTermSearching.value = false }
}

async function searchFormClasses(keyword = '') {
  if (!form.schoolId || !form.termId) return
  formClassSearching.value = true
  try {
    const result = await getTeachingClassOptionsApi({ pageIndex: 1, pageSize: 30, schoolId: form.schoolId, termId: form.termId, keyword: keyword.trim() || undefined })
    formClassOptions.value = mergeById(formClassOptions.value, result.items, form.classId)
  } finally { formClassSearching.value = false }
}

async function searchFormSessions(keyword = '') {
  if (!form.classId) return
  formSessionSearching.value = true
  try {
    const result = await getSessionOptionsApi({ pageIndex: 1, pageSize: 30, schoolId: form.schoolId, termId: form.termId, teachingClassId: form.classId, keyword: keyword.trim() || undefined })
    formSessionOptions.value = mergeById(formSessionOptions.value, result.items, form.sessionId)
  } finally { formSessionSearching.value = false }
}

async function searchFormStudents(keyword = '') {
  if (!form.classId) return
  formStudentSearching.value = true
  try {
    const result = await getTeachingClassStudentOptionsApi(form.classId, { pageIndex: 1, pageSize: 30, keyword: keyword.trim() || undefined })
    formStudentOptions.value = mergeById(formStudentOptions.value, result.items, form.studentId)
  } finally { formStudentSearching.value = false }
}

async function searchFormTeachers(keyword = '') {
  if (!form.schoolId) return
  formTeacherSearching.value = true
  try {
    const result = await getTeacherOptionsApi({ pageIndex: 1, pageSize: 30, schoolId: form.schoolId, keyword: keyword.trim() || undefined })
    formTeacherOptions.value = mergeById(formTeacherOptions.value, result.items, form.recordedByTeacherId)
  } finally { formTeacherSearching.value = false }
}

function onSchoolFilterChange() {
  filter.termId = undefined
  filter.classId = undefined
  query.sessionId = undefined
  queryTermOptions.value = []
  queryClassOptions.value = []
  querySessionOptions.value = []
  Promise.all([searchQueryTerms(), searchQueryClasses(), searchQuerySessions()])
  search()
}
function onTermFilterChange() {
  filter.classId = undefined
  query.sessionId = undefined
  queryClassOptions.value = []
  querySessionOptions.value = []
  Promise.all([searchQueryClasses(), searchQuerySessions()])
  search()
}
function onClassFilterChange() {
  query.sessionId = undefined
  querySessionOptions.value = []
  searchQuerySessions()
  search()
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
    const result = await getAttendanceApi({
      ...query,
      sessionId: query.sessionId || undefined,
      status: query.status || undefined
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
  filter.schoolId = undefined
  filter.termId = undefined
  filter.classId = undefined
  query.sessionId = undefined
  query.status = undefined
  queryTermOptions.value = []
  queryClassOptions.value = []
  querySessionOptions.value = []
  Promise.all([searchQueryTerms(), searchQueryClasses(), searchQuerySessions()])
  search()
}

function openForm(row?: SchoolAttendanceDto) {
  editing.value = !!row
  form.schoolId = row?.schoolId ?? filter.schoolId ?? ''
  form.termId = row?.termId ?? ''
  form.classId = row?.teachingClassId ?? ''
  form.sessionId = row?.sessionId ?? ''
  form.studentId = row?.studentId ?? ''
  form.status = row?.status ?? 'NORMAL'
  form.remark = row?.remark ?? ''
  form.recordedByTeacherId = row?.recordedByTeacherId ?? null
  formTermOptions.value = row ? [{ id: row.termId, code: '', name: row.termId }] : []
  formClassOptions.value = row ? [{ id: row.teachingClassId, schoolId: row.schoolId, termId: row.termId, offeringId: '', offeringCode: '', offeringName: '', enrollmentEnabled: false, teacherId: '', teacherNo: '', teacherName: '', code: row.teachingClassCode, name: row.teachingClassName }] : []
  formSessionOptions.value = row ? [{ id: row.sessionId, schoolId: row.schoolId, termId: row.termId, teachingClassId: row.teachingClassId, sessionDate: row.sessionDate, startSection: row.startSection, endSection: row.endSection }] : []
  formStudentOptions.value = row ? [{ id: row.studentId, code: row.studentNo, name: row.studentName }] : []
  formTeacherOptions.value = row?.recordedByTeacherId ? [{ id: row.recordedByTeacherId, code: '', name: row.recordedByTeacherName || row.recordedByTeacherId }] : []
  formVisible.value = true
  if (form.schoolId) searchFormTerms()
  if (form.classId) Promise.all([searchFormClasses(), searchFormSessions(), searchFormStudents()])
  if (form.schoolId) searchFormTeachers()
}

function onFormSchoolChange() {
  form.termId = ''
  form.classId = ''
  form.sessionId = ''
  form.studentId = ''
  form.recordedByTeacherId = null
  formTermOptions.value = []
  formClassOptions.value = []
  formSessionOptions.value = []
  formStudentOptions.value = []
  formTeacherOptions.value = []
  Promise.all([searchFormTerms(), searchFormTeachers()])
}

function onFormTermChange() {
  form.classId = ''
  form.sessionId = ''
  form.studentId = ''
  formClassOptions.value = []
  formSessionOptions.value = []
  formStudentOptions.value = []
  searchFormClasses()
}

function onFormClassChange() {
  form.sessionId = ''
  form.studentId = ''
  formSessionOptions.value = []
  formStudentOptions.value = []
  Promise.all([searchFormSessions(), searchFormStudents()])
}

async function save() {
  if (!formRef.value || !(await formRef.value.validate())) return
  saving.value = true
  try {
    await saveAttendanceApi({
      sessionId: form.sessionId, studentId: form.studentId,
      status: form.status, remark: form.remark.trim() || null,
      recordedByTeacherId: form.recordedByTeacherId || null
    })
    formVisible.value = false
    ElMessage.success('考勤已保存')
    await loadData()
  } finally {
    saving.value = false
  }
}

const columns = ref<GridColumnItem[]>([
  { prop: '课次', label: '课次', visible: true },
  { prop: '教学班', label: '教学班', visible: true },
  { prop: '学生', label: '学生', visible: true },
  { prop: '状态', label: '状态', visible: true },
  { prop: 'remark', label: '备注', visible: true },
  { prop: '记录教师', label: '记录教师', visible: true },
  { prop: '记录时间', label: '记录时间', visible: true },
])

function isColVisible(prop: string): boolean {
  const item = columns.value.find((c: GridColumnItem) => c.prop === prop)
  return item ? item.visible : true
}

onMounted(async () => {
  loadSchoolOptions().then(result => { schools.value = result }).catch(() => { schools.value = [] })
  await Promise.all([searchQueryTerms(), searchQueryClasses(), searchQuerySessions()])
  await loadData()
})
</script>

<style scoped lang="scss">
.toolbar { display: flex; gap: 6px; margin: 4px 0 16px; flex-wrap: wrap; }
.pagination { display: flex; justify-content: flex-end; margin-top: 16px; }
</style>
