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
      <el-select v-model="filter.termId" placeholder="全部学期" clearable filterable style="width: 180px" @change="onTermFilterChange">
        <el-option v-for="item in termOptions" :key="item.id" :label="item.name" :value="item.id" />
      </el-select>
      <el-select v-model="filter.classId" placeholder="全部教学班" clearable filterable style="width: 190px" @change="onClassFilterChange">
        <el-option v-for="item in classOptions" :key="item.id" :label="item.name" :value="item.id" />
      </el-select>
      <el-select v-model="query.sessionId" placeholder="全部课次" clearable filterable style="width: 250px" @change="search">
        <el-option v-for="item in sessionOptions" :key="item.id"
          :label="`${item.sessionDate}（${item.startSection}-${item.endSection}节）`" :value="item.id" />
      </el-select>
      <el-select v-model="query.status" placeholder="全部状态" clearable style="width: 130px" @change="search">
        <el-option v-for="(text, key) in ATTENDANCE_STATUS" :key="key" :label="text" :value="key" />
      </el-select>
      <el-button @click="search">查询</el-button>
      <el-button @click="resetQuery">重置</el-button>
    </div>

    <el-table v-loading="loading" :data="items" border>
      <el-table-column label="课次" min-width="180">
        <template #default="{ row }">{{ sessionLabel(row.sessionId) }}</template>
      </el-table-column>
      <el-table-column label="学生" min-width="120">
        <template #default="{ row }">{{ studentLabel(row.studentId) }}</template>
      </el-table-column>
      <el-table-column label="状态" width="100">
        <template #default="{ row }">
          <el-tag :type="statusTagIn(row.status, ATTENDANCE_STATUS)" effect="light">{{ statusTextIn(row.status, ATTENDANCE_STATUS) }}</el-tag>
        </template>
      </el-table-column>
      <el-table-column prop="remark" label="备注" min-width="160" show-overflow-tooltip />
      <el-table-column label="记录教师" width="110">
        <template #default="{ row }">{{ teacherLabel(row.recordedByTeacherId) }}</template>
      </el-table-column>
      <el-table-column label="记录时间" width="170">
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

    <el-pagination v-model:current-page="query.pageIndex" v-model:page-size="query.pageSize"
      :total="total" :page-sizes="[10, 20, 50]" layout="total, sizes, prev, pager, next"
      class="pagination" @current-change="loadData" @size-change="loadData" />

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
              <el-select v-model="form.termId" filterable style="width: 100%" :disabled="editing" @change="form.classId = ''">
                <el-option v-for="item in formTerms" :key="item.id" :label="item.name" :value="item.id" />
              </el-select>
            </el-form-item>
          </el-col>
        </el-row>
        <el-row :gutter="16">
          <el-col :span="12">
            <el-form-item label="教学班" prop="classId">
              <el-select v-model="form.classId" filterable style="width: 100%" :disabled="editing" @change="form.sessionId = ''">
                <el-option v-for="item in formClasses" :key="item.id" :label="item.name" :value="item.id" />
              </el-select>
            </el-form-item>
          </el-col>
          <el-col :span="12">
            <el-form-item label="课次" prop="sessionId">
              <el-select v-model="form.sessionId" filterable style="width: 100%" :disabled="editing">
                <el-option v-for="item in formSessions" :key="item.id"
                  :label="`${item.sessionDate}（${item.startSection}-${item.endSection}节）`" :value="item.id" />
              </el-select>
            </el-form-item>
          </el-col>
        </el-row>
        <el-row :gutter="16">
          <el-col :span="12">
            <el-form-item label="学生" prop="studentId">
              <el-select v-model="form.studentId" filterable style="width: 100%">
                <el-option v-for="item in formStudents" :key="item.id" :label="item.name" :value="item.id" />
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
          <el-select v-model="form.recordedByTeacherId" placeholder="可留空" clearable filterable style="width: 100%">
            <el-option v-for="item in formTeachers" :key="item.id" :label="item.name" :value="item.id" />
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
import { computed, onMounted, reactive, ref } from 'vue'
import { ElMessage, type FormInstance, type FormRules } from 'element-plus'
import {
  getAttendanceApi, saveAttendanceApi,
  type SchoolAttendanceDto, type SchoolAttendanceQuery
} from '@/api/school-teaching-operation'
import { getSessionsApi, type SchoolClassSessionDto } from '@/api/school-teaching-operation'
import {
  loadSchoolOptions, getTermsApi, getTeachersApi, getStudentsApi,
  type SchoolDto, type SchoolTermDto, type SchoolTeacherDto, type SchoolStudentDto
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
const terms = ref<SchoolTermDto[]>([])
const teachers = ref<SchoolTeacherDto[]>([])
const students = ref<SchoolStudentDto[]>([])
const classes = ref<{ id: string; schoolId: string; termId: string; name: string }[]>([])
const sessions = ref<SchoolClassSessionDto[]>([])

const formVisible = ref(false)
const saving = ref(false)
const editing = ref(false)
const formRef = ref<FormInstance>()
const form = reactive<{
  schoolId: string; termId: string; classId: string; sessionId: string;
  studentId: string; status: string; remark: string; recordedByTeacherId?: string | null
}>({
  schoolId: '', termId: '', classId: '', sessionId: '',
  studentId: '', status: 'NORMAL', remark: '', recordedByTeacherId: null
})

const formRules: FormRules = {
  sessionId: [{ required: true, message: '请选择课次', trigger: 'change' }],
  studentId: [{ required: true, message: '请选择学生', trigger: 'change' }],
  status: [{ required: true, message: '请选择状态', trigger: 'change' }]
}

const termOptions = computed(() => terms.value.filter(item => !filter.schoolId || item.schoolId === filter.schoolId))
const classOptions = computed(() => classes.value.filter(item => !filter.schoolId || item.schoolId === filter.schoolId))
const sessionOptions = computed(() => sessions.value.filter(item =>
  (!filter.classId || item.teachingClassId === filter.classId) &&
  (!filter.termId || item.termId === filter.termId)))
const formTerms = computed(() => terms.value.filter(item => item.schoolId === form.schoolId))
const formClasses = computed(() => classes.value.filter(item => item.schoolId === form.schoolId && item.termId === form.termId))
const formSessions = computed(() => sessions.value.filter(item => item.teachingClassId === form.classId))
const formTeachers = computed(() => teachers.value.filter(item => item.schoolId === form.schoolId && item.enabled))
/** Core 校验学生必须在该教学班 ACTIVE，候选取该班在选学生 */
const formStudents = computed(() => {
  if (!form.classId) return []
  return students.value.filter(item => item.schoolId === form.schoolId)
})

function sessionLabel(id?: string | null): string {
  if (!id) return '—'
  const item = sessions.value.find(x => x.id === id)
  return item ? `${item.sessionDate}（${item.startSection}-${item.endSection}节）` : id
}
function studentLabel(id?: string | null): string {
  if (!id) return '—'
  return students.value.find(item => item.id === id)?.name || id
}
function teacherLabel(id?: string | null): string {
  if (!id) return '—'
  return teachers.value.find(item => item.id === id)?.name || id
}

function onSchoolFilterChange() {
  filter.termId = undefined
  filter.classId = undefined
  query.sessionId = undefined
  search()
}
function onTermFilterChange() {
  filter.classId = undefined
  query.sessionId = undefined
  search()
}
function onClassFilterChange() {
  query.sessionId = undefined
  search()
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
  search()
}

function openForm(row?: SchoolAttendanceDto) {
  editing.value = !!row
  if (row) {
    const session = sessions.value.find(item => item.id === row.sessionId)
    const cls = classes.value.find(item => item.id === session?.teachingClassId)
    form.schoolId = session?.schoolId ?? ''
    form.termId = cls?.termId ?? ''
    form.classId = session?.teachingClassId ?? ''
    form.sessionId = row.sessionId
    form.studentId = row.studentId
    form.status = row.status
    form.remark = row.remark ?? ''
    form.recordedByTeacherId = row.recordedByTeacherId ?? null
  } else {
    form.schoolId = filter.schoolId ?? ''
    form.termId = ''
    form.classId = ''
    form.sessionId = ''
    form.studentId = ''
    form.status = 'NORMAL'
    form.remark = ''
    form.recordedByTeacherId = null
  }
  formVisible.value = true
}

function onFormSchoolChange() {
  form.termId = ''
  form.classId = ''
  form.sessionId = ''
  form.studentId = ''
  form.recordedByTeacherId = null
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

onMounted(async () => {
  loadSchoolOptions().then(result => { schools.value = result }).catch(() => { schools.value = [] })
  getTermsApi({ pageIndex: 1, pageSize: 500, enabled: true }).then(result => { terms.value = result.items }).catch(() => { terms.value = [] })
  getTeachersApi({ pageIndex: 1, pageSize: 500, enabled: true }).then(result => { teachers.value = result.items }).catch(() => { teachers.value = [] })
  getStudentsApi({ pageIndex: 1, pageSize: 500, enabled: true }).then(result => { students.value = result.items }).catch(() => { students.value = [] })
  getSessionsApi({ pageIndex: 1, pageSize: 500 }).then(result => { sessions.value = result.items }).catch(() => { sessions.value = [] })
  await loadData()
})
</script>

<style scoped lang="scss">
.toolbar { display: flex; gap: 6px; margin: 4px 0 16px; flex-wrap: wrap; }
.pagination { display: flex; justify-content: flex-end; margin-top: 16px; }
</style>
