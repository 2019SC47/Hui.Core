<template>
  <div class="page">
    <header class="page-header">
      <div>
        <h2>考勤管理</h2>
        <p>首次录入直接保存。已有记录要改状态或备注，用更正并写明原因。撤销后这条考勤从列表消失，变更记录仍保留。批准的请假会同步为请假考勤。</p>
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
      <el-button v-if="query.sessionId" @click="openChanges()">本课次变更记录</el-button>
    </div>

    <div style="display:flex;justify-content:flex-end;margin-bottom:8px">
        <GridColumnSetting grid-key="school-attendance-index" :columns="columns" @change="columns = $event" />
      </div>
      <el-table v-loading="loading" :data="items" border>
      <el-table-column v-if="isColVisible('课次')" label="课次" min-width="180">
        <template #default="{ row }">{{ `${row.sessionDate}（${row.startSection}-${row.endSection}节）` }}</template>
      </el-table-column>
      <el-table-column v-if="isColVisible('教学班')" label="教学班" min-width="150">
        <template #default="{ row }">{{ classText(row as SchoolAttendanceDto) }}</template>
      </el-table-column>
      <el-table-column v-if="isColVisible('学生')" label="学生" min-width="140">
        <template #default="{ row }">{{ studentText(row as SchoolAttendanceDto) }}</template>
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
        <template #default="{ row }">{{ row.recordedByTeacherName || '—' }}</template>
      </el-table-column>
      <el-table-column v-if="isColVisible('记录时间')" label="记录时间" width="170">
        <template #default="{ row }">{{ fmtDateTime(row.recordedAt) }}</template>
      </el-table-column>
      <el-table-column label="操作" width="210" fixed="right">
        <template #default="{ row }">
          <el-button link type="primary" @click="openCorrect(row as SchoolAttendanceDto)">更正</el-button>
          <el-button link type="primary" @click="openRevoke(row as SchoolAttendanceDto)">撤销</el-button>
          <el-button link type="primary" @click="openChanges(row as SchoolAttendanceDto)">变更记录</el-button>
        </template>
      </el-table-column>
      <template #empty>
        <ErrorState v-if="loadError" @retry="loadData" />
        <EmptyState v-else description="还没有考勤记录。需要登记时，先录入一条。" />
      </template>
    </el-table>

    <PaginationBar
          :page-index="query.pageIndex ?? 1"
          :page-size="query.pageSize ?? 20"
          :total="total"
          @change="handlePageChange"
          @refresh="loadData"
        />

    <el-dialog v-model="formVisible" title="录入考勤" width="620px" destroy-on-close>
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
                <el-option v-for="item in formTermOptions" :key="item.id" :label="item.name" :value="item.id" />
              </el-select>
            </el-form-item>
          </el-col>
        </el-row>
        <el-row :gutter="16">
          <el-col :span="12">
            <el-form-item label="教学班" prop="classId">
              <el-select v-model="form.classId" filterable remote reserve-keyword :remote-method="searchFormClasses"
                :loading="formClassSearching" style="width: 100%" @change="onFormClassChange">
                <el-option v-for="item in formClassOptions" :key="item.id" :label="`${item.name}（${item.code}）`" :value="item.id" />
              </el-select>
            </el-form-item>
          </el-col>
          <el-col :span="12">
            <el-form-item label="课次" prop="sessionId">
              <el-select v-model="form.sessionId" filterable remote reserve-keyword :remote-method="searchFormSessions"
                :loading="formSessionSearching" style="width: 100%">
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

    <el-dialog v-model="correctVisible" title="更正考勤" width="560px" destroy-on-close>
      <p v-if="actionRow" class="dialog-note">
        更正「{{ studentText(actionRow) }}」在「{{ sessionText(actionRow) }}」的考勤。变更前的状态和原因会留下记录。
      </p>
      <el-alert
        v-if="teacherNeedsReselect"
        class="audit-alert"
        type="warning"
        :closable="false"
        show-icon
        title="原记录教师没有返回姓名。请重新选择这所学校的操作教师，保存后才会记下更正人。"
      />
      <el-form ref="correctRef" :model="correctForm" :rules="correctRules" label-width="96px">
        <el-form-item label="状态" prop="status">
          <el-select v-model="correctForm.status" style="width: 100%">
            <el-option v-for="(text, key) in ATTENDANCE_STATUS" :key="key" :label="text" :value="key" />
          </el-select>
        </el-form-item>
        <el-form-item label="备注"><el-input v-model="correctForm.remark" maxlength="300" /></el-form-item>
        <el-form-item label="操作教师" prop="changedByTeacherId">
          <el-select v-model="correctForm.changedByTeacherId" filterable remote reserve-keyword
            :remote-method="searchAuditTeachers" :loading="auditTeacherSearching" style="width: 100%">
            <el-option v-for="item in auditTeacherOptions" :key="item.id" :label="teacherOptionLabel(item)" :value="item.id" />
          </el-select>
        </el-form-item>
        <el-form-item label="原因" prop="reason">
          <el-input v-model="correctForm.reason" type="textarea" maxlength="500" show-word-limit placeholder="说明为什么要改这条考勤" />
        </el-form-item>
      </el-form>
      <template #footer>
        <el-button @click="correctVisible = false">取消</el-button>
        <el-button type="primary" :loading="auditing" @click="submitCorrect">保存更正</el-button>
      </template>
    </el-dialog>

    <el-dialog v-model="revokeVisible" title="撤销考勤" width="560px" destroy-on-close>
      <p v-if="actionRow" class="dialog-note">
        撤销「{{ studentText(actionRow) }}」在「{{ sessionText(actionRow) }}」的考勤？这条考勤会从列表消失，变更记录仍保留。
      </p>
      <el-form ref="revokeRef" :model="revokeForm" :rules="revokeRules" label-width="96px">
        <el-form-item label="操作教师" prop="changedByTeacherId">
          <el-select v-model="revokeForm.changedByTeacherId" filterable remote reserve-keyword
            :remote-method="searchAuditTeachers" :loading="auditTeacherSearching" style="width: 100%">
            <el-option v-for="item in auditTeacherOptions" :key="item.id" :label="teacherOptionLabel(item)" :value="item.id" />
          </el-select>
        </el-form-item>
        <el-form-item label="原因" prop="reason">
          <el-input v-model="revokeForm.reason" type="textarea" maxlength="500" show-word-limit placeholder="说明为什么要撤销这条考勤" />
        </el-form-item>
      </el-form>
      <template #footer>
        <el-button @click="revokeVisible = false">取消</el-button>
        <el-button type="danger" :loading="auditing" @click="submitRevoke">确认撤销</el-button>
      </template>
    </el-dialog>

    <el-dialog v-model="changesVisible" :title="changesTitle" width="760px" destroy-on-close>
      <el-table v-loading="changesLoading" :data="changeItems" border>
        <el-table-column label="时间" width="170">
          <template #default="{ row }">{{ fmtDateTime(row.changedAt) }}</template>
        </el-table-column>
        <el-table-column label="学生" min-width="140">
          <template #default="{ row }">{{ changeStudentText(row as SchoolAttendanceChangeLogDto) }}</template>
        </el-table-column>
        <el-table-column label="动作" width="80">
          <template #default="{ row }">{{ actionText(row.action) }}</template>
        </el-table-column>
        <el-table-column label="状态" min-width="140">
          <template #default="{ row }">{{ statusText(row.oldStatus) }} → {{ statusText(row.newStatus) }}</template>
        </el-table-column>
        <el-table-column label="原因" min-width="180">
          <template #default="{ row }"><LongTextTooltip :text="row.reason" /></template>
        </el-table-column>
        <el-table-column label="操作教师" width="120">
          <template #default="{ row }">{{ row.changedByTeacherName || '教师未返回姓名' }}</template>
        </el-table-column>
        <template #empty>
          <ErrorState v-if="changesError" @retry="loadChanges" />
          <EmptyState v-else :description="changesEmpty" />
        </template>
      </el-table>
      <PaginationBar
        :page-index="changeQuery.pageIndex"
        :page-size="changeQuery.pageSize"
        :total="changeTotal"
        @change="onChangePage"
        @refresh="loadChanges"
      />
    </el-dialog>
  </div>
</template>

<script setup lang="ts">
import GridColumnSetting, { type GridColumnItem } from '@/components/common/GridColumnSetting.vue'
import LongTextTooltip from '@/components/common/LongTextTooltip.vue'
import PaginationBar from '@/components/common/PaginationBar.vue'
import { computed, onMounted, reactive, ref } from 'vue'
import { ElMessage, type FormInstance, type FormRules } from 'element-plus'
import {
  getAttendanceApi, saveAttendanceApi, getSessionOptionsApi,
  getAttendanceChangesApi, correctAttendanceApi, revokeAttendanceApi,
  type SchoolAttendanceDto, type SchoolAttendanceQuery, type SchoolClassSessionOptionDto,
  type SchoolAttendanceChangeLogDto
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

function studentText(row: SchoolAttendanceDto): string {
  if (row.studentName && row.studentNo) return `${row.studentName}（${row.studentNo}）`
  return row.studentName || '学生未返回姓名'
}

function classText(row: SchoolAttendanceDto): string {
  return row.teachingClassName || row.teachingClassCode || '教学班未返回名称'
}

function sessionText(row: SchoolAttendanceDto): string {
  return `${row.sessionDate}（${row.startSection}-${row.endSection}节）`
}

function statusText(status: string): string {
  if (status === 'REVOKED') return '已撤销'
  return ATTENDANCE_STATUS[status] || status || '—'
}

function actionText(action: string): string {
  if (action === 'CORRECT') return '更正'
  if (action === 'REVOKE') return '撤销'
  return action || '—'
}

function changeStudentText(row: SchoolAttendanceChangeLogDto): string {
  if (row.studentName && row.studentNo) return `${row.studentName}（${row.studentNo}）`
  return row.studentName || '学生未返回姓名'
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

function openForm() {
  form.schoolId = filter.schoolId ?? ''
  form.termId = ''
  form.classId = ''
  form.sessionId = ''
  form.studentId = ''
  form.status = 'NORMAL'
  form.remark = ''
  form.recordedByTeacherId = null
  formTermOptions.value = []
  formClassOptions.value = []
  formSessionOptions.value = []
  formStudentOptions.value = []
  formTeacherOptions.value = []
  formVisible.value = true
  if (form.schoolId) searchFormTerms()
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

const actionRow = ref<SchoolAttendanceDto | null>(null)
const teacherNeedsReselect = ref(false)
const auditTeacherOptions = ref<SchoolOptionDto[]>([])
const auditTeacherSearching = ref(false)
const auditing = ref(false)
const correctVisible = ref(false)
const revokeVisible = ref(false)
const correctRef = ref<FormInstance>()
const revokeRef = ref<FormInstance>()
const correctForm = reactive({ status: 'NORMAL', remark: '', changedByTeacherId: '', reason: '' })
const revokeForm = reactive({ changedByTeacherId: '', reason: '' })

function reasonRule() {
  return {
    validator: (_rule: unknown, value: string, callback: (error?: Error) => void) => {
      const reason = value?.trim() ?? ''
      if (!reason) callback(new Error('请填写原因'))
      else if (reason.length > 500) callback(new Error('原因不能超过 500 字'))
      else callback()
    },
    trigger: 'blur'
  }
}

const correctRules: FormRules = {
  status: [{ required: true, message: '请选择状态', trigger: 'change' }],
  changedByTeacherId: [{ required: true, message: '请选择操作教师', trigger: 'change' }],
  reason: [reasonRule()]
}
const revokeRules: FormRules = {
  changedByTeacherId: [{ required: true, message: '请选择操作教师', trigger: 'change' }],
  reason: [reasonRule()]
}

function teacherOptionLabel(item: SchoolOptionDto): string {
  return item.code ? `${item.name}（${item.code}）` : item.name
}

async function searchAuditTeachers(keyword = '') {
  const schoolId = actionRow.value?.schoolId
  if (!schoolId) return
  auditTeacherSearching.value = true
  try {
    const selectedId = correctVisible.value ? correctForm.changedByTeacherId : revokeForm.changedByTeacherId
    const result = await getTeacherOptionsApi({ pageIndex: 1, pageSize: 30, schoolId, keyword: keyword.trim() || undefined })
    auditTeacherOptions.value = mergeById(auditTeacherOptions.value, result.items, selectedId)
  } finally {
    auditTeacherSearching.value = false
  }
}

function seedTeacher(row: SchoolAttendanceDto): string {
  auditTeacherOptions.value = []
  teacherNeedsReselect.value = false
  if (row.recordedByTeacherId && row.recordedByTeacherName) {
    auditTeacherOptions.value = [{ id: row.recordedByTeacherId, code: '', name: row.recordedByTeacherName }]
    return row.recordedByTeacherId
  }
  if (row.recordedByTeacherId) teacherNeedsReselect.value = true
  return ''
}

function openCorrect(row: SchoolAttendanceDto) {
  actionRow.value = row
  correctForm.status = ATTENDANCE_STATUS[row.status] ? row.status : 'NORMAL'
  correctForm.remark = row.remark ?? ''
  correctForm.changedByTeacherId = seedTeacher(row)
  correctForm.reason = ''
  correctVisible.value = true
  void searchAuditTeachers()
}

function openRevoke(row: SchoolAttendanceDto) {
  actionRow.value = row
  revokeForm.changedByTeacherId = seedTeacher(row)
  revokeForm.reason = ''
  revokeVisible.value = true
  void searchAuditTeachers()
}

async function submitCorrect() {
  if (!correctRef.value || !actionRow.value || !(await correctRef.value.validate())) return
  auditing.value = true
  try {
    await correctAttendanceApi({
      sessionId: actionRow.value.sessionId,
      studentId: actionRow.value.studentId,
      status: correctForm.status,
      remark: correctForm.remark.trim() || null,
      changedByTeacherId: correctForm.changedByTeacherId,
      reason: correctForm.reason.trim()
    })
    correctVisible.value = false
    ElMessage.success('考勤已更正')
    await loadData()
  } finally {
    auditing.value = false
  }
}

async function submitRevoke() {
  if (!revokeRef.value || !actionRow.value || !(await revokeRef.value.validate())) return
  auditing.value = true
  try {
    await revokeAttendanceApi({
      sessionId: actionRow.value.sessionId,
      studentId: actionRow.value.studentId,
      changedByTeacherId: revokeForm.changedByTeacherId,
      reason: revokeForm.reason.trim()
    })
    revokeVisible.value = false
    ElMessage.success('考勤已撤销')
    await loadData()
  } finally {
    auditing.value = false
  }
}

const changesVisible = ref(false)
const changesLoading = ref(false)
const changesError = ref(false)
const changeItems = ref<SchoolAttendanceChangeLogDto[]>([])
const changeTotal = ref(0)
const changeQuery = reactive<{ pageIndex: number; pageSize: number; sessionId: string; studentId?: string }>({
  pageIndex: 1, pageSize: 10, sessionId: '', studentId: undefined
})
const changesTitle = ref('变更记录')
const changesEmpty = computed(() => changeQuery.studentId ? '这条考勤还没有变更记录。' : '这个课次还没有变更记录。')

function openChanges(row?: SchoolAttendanceDto) {
  if (row) {
    changeQuery.sessionId = row.sessionId
    changeQuery.studentId = row.studentId
    changesTitle.value = `${studentText(row)}的变更记录`
  } else if (query.sessionId) {
    changeQuery.sessionId = query.sessionId
    changeQuery.studentId = undefined
    const session = querySessionOptions.value.find(item => item.id === query.sessionId)
    changesTitle.value = session ? `${sessionOptionLabel(session)}的变更记录` : '本课次变更记录'
  } else {
    return
  }
  changeQuery.pageIndex = 1
  changesVisible.value = true
  void loadChanges()
}

async function loadChanges() {
  if (!changeQuery.sessionId) return
  changesLoading.value = true
  changesError.value = false
  try {
    const result = await getAttendanceChangesApi({
      pageIndex: changeQuery.pageIndex,
      pageSize: changeQuery.pageSize,
      sessionId: changeQuery.sessionId,
      studentId: changeQuery.studentId
    })
    changeItems.value = result.items
    changeTotal.value = result.totalCount
  } catch {
    changesError.value = true
    changeItems.value = []
    changeTotal.value = 0
  } finally {
    changesLoading.value = false
  }
}

function onChangePage(page: { pageIndex: number; pageSize: number }) {
  changeQuery.pageIndex = page.pageIndex
  changeQuery.pageSize = page.pageSize
  void loadChanges()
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
.dialog-note { margin: 0 0 16px; line-height: 1.5; color: var(--el-text-color-secondary); }
.audit-alert { margin-bottom: 16px; }
</style>
