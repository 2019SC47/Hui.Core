<template>
  <div class="page">
    <header class="page-header">
      <div>
        <h2>成绩管理</h2>
        <p>构成权重合计须为 100；录入仅限草稿，提交要求全班成绩齐，更正仅针对已发布成绩并留痕</p>
      </div>
      <div>
        <el-button type="warning" @click="openScheme">成绩构成</el-button>
        <el-button @click="submitVisible = true">提交成绩</el-button>
        <el-button @click="publishVisible = true">发布成绩</el-button>
        <el-button type="primary" @click="openForm()">录入成绩</el-button>
      </div>
    </header>

    <div class="toolbar">
      <el-select v-model="query.schoolId" placeholder="全部学校" clearable filterable style="width: 170px" @change="onSchoolFilterChange">
        <el-option v-for="item in schools" :key="item.id" :label="item.name" :value="item.id" />
      </el-select>
      <el-select v-model="query.termId" placeholder="全部学期" clearable filterable style="width: 180px" @change="search">
        <el-option v-for="item in termOptions" :key="item.id" :label="item.name" :value="item.id" />
      </el-select>
      <el-select v-model="query.teachingClassId" placeholder="全部教学班" clearable filterable style="width: 190px" @change="search">
        <el-option v-for="item in classOptions" :key="item.id" :label="item.name" :value="item.id" />
      </el-select>
      <el-select v-model="query.status" placeholder="全部状态" clearable style="width: 130px" @change="search">
        <el-option v-for="(text, key) in GRADE_STATUS" :key="key" :label="text" :value="key" />
      </el-select>
      <el-button @click="search">查询</el-button>
      <el-button @click="resetQuery">重置</el-button>
    </div>

    <el-table v-loading="loading" :data="items" border>
      <el-table-column label="教学班" min-width="160">
        <template #default="{ row }">{{ classLabel(row.teachingClassId) }}</template>
      </el-table-column>
      <el-table-column label="学生" min-width="110">
        <template #default="{ row }">{{ studentLabel(row.studentId) }}</template>
      </el-table-column>
      <el-table-column prop="usualScore" label="平时" width="80" align="right" />
      <el-table-column prop="midtermScore" label="期中" width="80" align="right" />
      <el-table-column prop="finalScore" label="期末" width="80" align="right" />
      <el-table-column label="总评" width="90" align="right">
        <template #default="{ row }"><b>{{ row.totalScore }}</b></template>
      </el-table-column>
      <el-table-column label="绩点" width="80" align="right">
        <template #default="{ row }">{{ row.gradePoint ?? '—' }}</template>
      </el-table-column>
      <el-table-column label="状态" width="100">
        <template #default="{ row }">
          <el-tag :type="statusTagIn(row.status, GRADE_STATUS)" effect="light">{{ statusTextIn(row.status, GRADE_STATUS) }}</el-tag>
        </template>
      </el-table-column>
      <el-table-column label="提交时间" width="170">
        <template #default="{ row }">{{ row.submittedAt ? fmtDateTime(row.submittedAt) : '—' }}</template>
      </el-table-column>
      <el-table-column label="操作" width="170" fixed="right">
        <template #default="{ row }">
          <el-button v-if="row.status === 'DRAFT'" link type="primary" @click="openForm(row as SchoolCourseGradeDto)">修改</el-button>
          <el-button v-if="row.status === 'PUBLISHED'" link type="warning" @click="openCorrect(row as SchoolCourseGradeDto)">更正</el-button>
          <el-button v-if="row.status === 'PUBLISHED'" link type="primary" @click="openChanges(row as SchoolCourseGradeDto)">留痕</el-button>
          <span v-if="row.status === 'SUBMITTED'">—</span>
        </template>
      </el-table-column>
      <template #empty>
        <ErrorState v-if="loadError" @retry="loadData" />
        <EmptyState v-else description="暂无成绩记录" />
      </template>
    </el-table>

    <el-pagination v-model:current-page="query.pageIndex" v-model:page-size="query.pageSize"
      :total="total" :page-sizes="[10, 20, 50]" layout="total, sizes, prev, pager, next"
      class="pagination" @current-change="loadData" @size-change="loadData" />

    <el-dialog v-model="formVisible" :title="form.editing ? '修改成绩' : '录入成绩'" width="560px" destroy-on-close>
      <el-form ref="formRef" :model="form" :rules="formRules" label-width="100px">
        <el-form-item label="教学班" prop="teachingClassId">
          <el-select v-model="form.teachingClassId" filterable style="width: 100%" :disabled="form.editing">
            <el-option v-for="item in formClasses" :key="item.id" :label="item.name" :value="item.id" />
          </el-select>
        </el-form-item>
        <el-form-item label="学生" prop="studentId">
          <el-select v-model="form.studentId" filterable style="width: 100%" :disabled="form.editing">
            <el-option v-for="item in formStudents" :key="item.id" :label="item.name" :value="item.id" />
          </el-select>
        </el-form-item>
        <el-row :gutter="16">
          <el-col :span="8">
            <el-form-item label="平时" prop="usualScore">
              <el-input-number v-model="form.usualScore" :min="0" :max="100" :precision="1" controls-position="right" style="width: 100%" />
            </el-form-item>
          </el-col>
          <el-col :span="8">
            <el-form-item label="期中" prop="midtermScore">
              <el-input-number v-model="form.midtermScore" :min="0" :max="100" :precision="1" controls-position="right" style="width: 100%" />
            </el-form-item>
          </el-col>
          <el-col :span="8">
            <el-form-item label="期末" prop="finalScore">
              <el-input-number v-model="form.finalScore" :min="0" :max="100" :precision="1" controls-position="right" style="width: 100%" />
            </el-form-item>
          </el-col>
        </el-row>
        <el-form-item label="绩点">
          <el-input-number v-model="form.gradePoint" :min="0" :max="20" :precision="2" controls-position="right" style="width: 100%" />
        </el-form-item>
        <el-alert type="info" :closable="false" show-icon
          title="总评由 Core 按该班成绩构成（默认平时 30 / 期中 20 / 期末 50）自动折算。" />
      </el-form>
      <template #footer>
        <el-button @click="formVisible = false">取消</el-button>
        <el-button type="primary" :loading="saving" @click="save">保存</el-button>
      </template>
    </el-dialog>

    <el-dialog v-model="schemeVisible" title="成绩构成设置" width="560px" destroy-on-close>
      <el-form ref="schemeFormRef" :model="schemeForm" :rules="schemeRules" label-width="100px">
        <el-form-item label="学校" prop="schoolId">
          <el-select v-model="schemeForm.schoolId" filterable style="width: 100%" @change="schemeForm.teachingClassId = ''">
            <el-option v-for="item in schools" :key="item.id" :label="item.name" :value="item.id" />
          </el-select>
        </el-form-item>
        <el-form-item label="教学班" prop="teachingClassId">
          <el-select v-model="schemeForm.teachingClassId" filterable style="width: 100%" @change="loadScheme">
            <el-option v-for="item in schemeClasses" :key="item.id" :label="item.name" :value="item.id" />
          </el-select>
        </el-form-item>
        <el-row :gutter="16">
          <el-col :span="8">
            <el-form-item label="平时%" prop="usualWeight">
              <el-input-number v-model="schemeForm.usualWeight" :min="0" :max="100" controls-position="right" style="width: 100%" />
            </el-form-item>
          </el-col>
          <el-col :span="8">
            <el-form-item label="期中%" prop="midtermWeight">
              <el-input-number v-model="schemeForm.midtermWeight" :min="0" :max="100" controls-position="right" style="width: 100%" />
            </el-form-item>
          </el-col>
          <el-col :span="8">
            <el-form-item label="期末%" prop="finalWeight">
              <el-input-number v-model="schemeForm.finalWeight" :min="0" :max="100" controls-position="right" style="width: 100%" />
            </el-form-item>
          </el-col>
        </el-row>
      </el-form>
      <el-alert v-if="weightSum !== 100" type="error" :closable="false" show-icon
        :title="`当前合计 ${weightSum}%，三项权重合计必须为 100%。`" />
      <el-alert v-else type="success" :closable="false" show-icon title="权重合计 100%，可保存。" />
      <el-alert v-if="schemeLoaded" :type="schemeIsDefault ? 'warning' : 'info'" :closable="false" show-icon
        :title="schemeIsDefault ? '该教学班尚未配置成绩构成，以上为当前生效的默认方案（平时 30 / 期中 20 / 期末 50）。' : '已回读该教学班已保存的成绩构成。'" />
      <template #footer>
        <el-button @click="schemeVisible = false">取消</el-button>
        <el-button type="primary" :loading="schemeSaving" :disabled="weightSum !== 100" @click="saveScheme">保存</el-button>
      </template>
    </el-dialog>

    <el-dialog v-model="submitVisible" title="提交成绩" width="520px" destroy-on-close>
      <el-form ref="submitFormRef" :model="submitForm" :rules="flowRules" label-width="100px">
        <el-form-item label="教学班" prop="teachingClassId">
          <el-select v-model="submitForm.teachingClassId" filterable style="width: 100%">
            <el-option v-for="item in formClasses" :key="item.id" :label="item.name" :value="item.id" />
          </el-select>
        </el-form-item>
      </el-form>
      <el-alert type="info" :closable="false" show-icon title="提交要求该教学班全部在读学生都已录入成绩，提交后进入待发布。" />
      <template #footer>
        <el-button @click="submitVisible = false">取消</el-button>
        <el-button type="primary" :loading="flowSaving" @click="submitGrades">提交</el-button>
      </template>
    </el-dialog>

    <el-dialog v-model="publishVisible" title="发布成绩" width="520px" destroy-on-close>
      <el-form ref="publishFormRef" :model="publishForm" :rules="flowRules" label-width="100px">
        <el-form-item label="教学班" prop="teachingClassId">
          <el-select v-model="publishForm.teachingClassId" filterable style="width: 100%">
            <el-option v-for="item in formClasses" :key="item.id" :label="item.name" :value="item.id" />
          </el-select>
        </el-form-item>
      </el-form>
      <el-alert type="info" :closable="false" show-icon title="发布针对该教学班全部已提交成绩，发布后学生可见，仅能走更正流程。" />
      <template #footer>
        <el-button @click="publishVisible = false">取消</el-button>
        <el-button type="primary" :loading="flowSaving" @click="publishGrades">发布</el-button>
      </template>
    </el-dialog>

    <el-dialog v-model="correctVisible" title="成绩更正" width="560px" destroy-on-close>
      <el-form ref="correctFormRef" :model="correctForm" :rules="correctRules" label-width="100px">
        <el-form-item label="学生">
          <el-input :model-value="correctTarget ? studentLabel(correctTarget.studentId) : ''" disabled />
        </el-form-item>
        <el-row :gutter="16">
          <el-col :span="8">
            <el-form-item label="平时" prop="usualScore">
              <el-input-number v-model="correctForm.usualScore" :min="0" :max="100" :precision="1" controls-position="right" style="width: 100%" />
            </el-form-item>
          </el-col>
          <el-col :span="8">
            <el-form-item label="期中" prop="midtermScore">
              <el-input-number v-model="correctForm.midtermScore" :min="0" :max="100" :precision="1" controls-position="right" style="width: 100%" />
            </el-form-item>
          </el-col>
          <el-col :span="8">
            <el-form-item label="期末" prop="finalScore">
              <el-input-number v-model="correctForm.finalScore" :min="0" :max="100" :precision="1" controls-position="right" style="width: 100%" />
            </el-form-item>
          </el-col>
        </el-row>
        <el-form-item label="操作教师" prop="changedByTeacherId">
          <el-select v-model="correctForm.changedByTeacherId" filterable style="width: 100%">
            <el-option v-for="item in correctTeachers" :key="item.id" :label="item.name" :value="item.id" />
          </el-select>
        </el-form-item>
        <el-form-item label="更正原因" prop="reason">
          <el-input v-model="correctForm.reason" type="textarea" :rows="2" maxlength="500" />
        </el-form-item>
      </el-form>
      <el-alert type="info" :closable="false" show-icon title="更正将记录修改前后的全部分数与原因（成绩变更留痕）。" />
      <template #footer>
        <el-button @click="correctVisible = false">取消</el-button>
        <el-button type="primary" :loading="correctSaving" @click="saveCorrect">提交更正</el-button>
      </template>
    </el-dialog>

    <el-dialog v-model="changesVisible" title="更正留痕" width="760px" destroy-on-close>
      <el-table v-loading="changesLoading" :data="changes" border size="small">
        <el-table-column label="更正前（平时/期中/期末/总评）" min-width="200" align="center">
          <template #default="{ row }">{{ row.oldUsualScore }} / {{ row.oldMidtermScore }} / {{ row.oldFinalScore }} / {{ row.oldTotalScore }}</template>
        </el-table-column>
        <el-table-column label="更正后（平时/期中/期末/总评）" min-width="200" align="center">
          <template #default="{ row }">{{ row.newUsualScore }} / {{ row.newMidtermScore }} / {{ row.newFinalScore }} / {{ row.newTotalScore }}</template>
        </el-table-column>
        <el-table-column prop="reason" label="原因" min-width="130" show-overflow-tooltip />
        <el-table-column prop="changedByTeacherName" label="操作教师" width="100" />
        <el-table-column label="时间" width="170">
          <template #default="{ row }">{{ fmtDateTime(row.changedAt) }}</template>
        </el-table-column>
        <template #empty>该成绩暂无更正记录</template>
      </el-table>
    </el-dialog>
  </div>
</template>

<script setup lang="ts">
import { computed, onMounted, reactive, ref } from 'vue'
import { ElMessage, type FormInstance, type FormRules } from 'element-plus'
import {
  getGradesApi, saveGradeApi, saveGradeSchemeApi, submitGradesApi, publishGradesApi, correctGradeApi,
  getGradeSchemeApi, getGradeChangesApi,
  type SchoolCourseGradeDto, type SchoolCourseGradeQuery, type SchoolGradeChangeLogDto
} from '@/api/school-teaching-operation'
import { getTeachingClassesApi } from '@/api/school-teaching'
import {
  loadSchoolOptions, getTermsApi, getTeachersApi, getStudentsApi,
  type SchoolDto, type SchoolTermDto, type SchoolTeacherDto, type SchoolStudentDto
} from '@/api/school-base'
import { statusTextIn, statusTagIn, fmtDateTime } from '@/views/erp/purchase/shared'
import EmptyState from '@/components/common/EmptyState.vue'
import ErrorState from '@/components/common/ErrorState.vue'

const GRADE_STATUS: Record<string, string> = {
  DRAFT: '草稿', SUBMITTED: '已提交', PUBLISHED: '已发布'
}

const query = reactive<SchoolCourseGradeQuery>({
  pageIndex: 1, pageSize: 20, schoolId: undefined, termId: undefined,
  teachingClassId: undefined, studentId: undefined, status: undefined
})
const items = ref<SchoolCourseGradeDto[]>([])
const total = ref(0)
const loading = ref(false)
const loadError = ref(false)
const schools = ref<SchoolDto[]>([])
const terms = ref<SchoolTermDto[]>([])
const teachers = ref<SchoolTeacherDto[]>([])
const students = ref<SchoolStudentDto[]>([])
const classes = ref<{ id: string; schoolId: string; termId: string; name: string }[]>([])

const formVisible = ref(false)
const saving = ref(false)
const formRef = ref<FormInstance>()
const form = reactive<{
  editing: boolean; teachingClassId: string; studentId: string;
  usualScore: number; midtermScore: number; finalScore: number; gradePoint?: number | null
}>({ editing: false, teachingClassId: '', studentId: '', usualScore: 0, midtermScore: 0, finalScore: 0, gradePoint: null })

const formRules: FormRules = {
  teachingClassId: [{ required: true, message: '请选择教学班', trigger: 'change' }],
  studentId: [{ required: true, message: '请选择学生', trigger: 'change' }]
}

const schemeVisible = ref(false)
const schemeSaving = ref(false)
const schemeFormRef = ref<FormInstance>()
const schemeForm = reactive<{
  schoolId: string; teachingClassId: string; usualWeight: number; midtermWeight: number; finalWeight: number
}>({ schoolId: '', teachingClassId: '', usualWeight: 30, midtermWeight: 20, finalWeight: 50 })
const schemeRules: FormRules = {
  schoolId: [{ required: true, message: '请选择学校', trigger: 'change' }],
  teachingClassId: [{ required: true, message: '请选择教学班', trigger: 'change' }]
}
const weightSum = computed(() => schemeForm.usualWeight + schemeForm.midtermWeight + schemeForm.finalWeight)
const schemeClasses = computed(() => classes.value.filter(item => item.schoolId === schemeForm.schoolId))
const schemeLoaded = ref(false)
const schemeIsDefault = ref(false)

/** 选中教学班后回读生效方案（未配置时 Core 返回默认 30/20/50 且 isDefault=true）并回填表单 */
async function loadScheme() {
  schemeLoaded.value = false
  schemeIsDefault.value = false
  if (!schemeForm.teachingClassId) return
  const scheme = await getGradeSchemeApi(schemeForm.teachingClassId)
  schemeForm.usualWeight = scheme.usualWeight
  schemeForm.midtermWeight = scheme.midtermWeight
  schemeForm.finalWeight = scheme.finalWeight
  schemeIsDefault.value = scheme.isDefault
  schemeLoaded.value = true
}

const submitVisible = ref(false)
const publishVisible = ref(false)
const flowSaving = ref(false)
const submitFormRef = ref<FormInstance>()
const publishFormRef = ref<FormInstance>()
const submitForm = reactive<{ teachingClassId: string }>({ teachingClassId: '' })
const publishForm = reactive<{ teachingClassId: string }>({ teachingClassId: '' })
const flowRules: FormRules = {
  teachingClassId: [{ required: true, message: '请选择教学班', trigger: 'change' }]
}

const correctVisible = ref(false)
const correctSaving = ref(false)
const correctTarget = ref<SchoolCourseGradeDto | null>(null)
const correctFormRef = ref<FormInstance>()
const correctForm = reactive<{
  usualScore: number; midtermScore: number; finalScore: number;
  gradePoint?: number | null; changedByTeacherId: string; reason: string
}>({ usualScore: 0, midtermScore: 0, finalScore: 0, gradePoint: null, changedByTeacherId: '', reason: '' })
const correctRules: FormRules = {
  changedByTeacherId: [{ required: true, message: '请选择操作教师', trigger: 'change' }],
  reason: [{ required: true, message: '请填写更正原因', trigger: 'blur' }]
}
const correctTeachers = computed(() => teachers.value.filter(item => correctTarget.value && item.schoolId === correctTarget.value.schoolId && item.enabled))

const termOptions = computed(() => terms.value.filter(item => !query.schoolId || item.schoolId === query.schoolId))
const classOptions = computed(() => classes.value.filter(item => !query.schoolId || item.schoolId === query.schoolId))
const formClasses = computed(() => classes.value.filter(item => !query.schoolId || item.schoolId === query.schoolId))
const formStudents = computed(() => students.value.filter(item => !query.schoolId || item.schoolId === query.schoolId))

function classLabel(id?: string | null): string {
  if (!id) return '—'
  return classes.value.find(item => item.id === id)?.name || id
}
function studentLabel(id?: string | null): string {
  if (!id) return '—'
  return students.value.find(item => item.id === id)?.name || id
}

function onSchoolFilterChange() {
  query.termId = undefined
  query.teachingClassId = undefined
  search()
}

async function loadData() {
  loading.value = true
  loadError.value = false
  try {
    const result = await getGradesApi({
      ...query,
      schoolId: query.schoolId || undefined, termId: query.termId || undefined,
      teachingClassId: query.teachingClassId || undefined, status: query.status || undefined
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
  query.teachingClassId = undefined
  query.status = undefined
  search()
}

function openForm(row?: SchoolCourseGradeDto) {
  form.editing = !!row
  form.teachingClassId = row?.teachingClassId ?? ''
  form.studentId = row?.studentId ?? ''
  form.usualScore = row?.usualScore ?? 0
  form.midtermScore = row?.midtermScore ?? 0
  form.finalScore = row?.finalScore ?? 0
  form.gradePoint = row?.gradePoint ?? null
  formVisible.value = true
}

async function save() {
  if (!formRef.value || !(await formRef.value.validate())) return
  saving.value = true
  try {
    await saveGradeApi({
      teachingClassId: form.teachingClassId, studentId: form.studentId,
      usualScore: form.usualScore, midtermScore: form.midtermScore, finalScore: form.finalScore,
      gradePoint: form.gradePoint
    })
    formVisible.value = false
    ElMessage.success('成绩已保存')
    await loadData()
  } finally {
    saving.value = false
  }
}

function openScheme() {
  schemeForm.schoolId = ''
  schemeForm.teachingClassId = ''
  schemeForm.usualWeight = 30
  schemeForm.midtermWeight = 20
  schemeForm.finalWeight = 50
  schemeLoaded.value = false
  schemeIsDefault.value = false
  schemeVisible.value = true
}

async function saveScheme() {
  if (!schemeFormRef.value || !(await schemeFormRef.value.validate())) return
  schemeSaving.value = true
  try {
    await saveGradeSchemeApi({ ...schemeForm })
    schemeVisible.value = false
    ElMessage.success('成绩构成已保存')
  } finally {
    schemeSaving.value = false
  }
}

async function submitGrades() {
  if (!submitFormRef.value || !(await submitFormRef.value.validate())) return
  flowSaving.value = true
  try {
    await submitGradesApi(submitForm.teachingClassId)
    submitVisible.value = false
    ElMessage.success('成绩已提交，等待发布')
    await loadData()
  } finally {
    flowSaving.value = false
  }
}

async function publishGrades() {
  if (!publishFormRef.value || !(await publishFormRef.value.validate())) return
  flowSaving.value = true
  try {
    await publishGradesApi(publishForm.teachingClassId)
    publishVisible.value = false
    ElMessage.success('成绩已发布')
    await loadData()
  } finally {
    flowSaving.value = false
  }
}

function openCorrect(row: SchoolCourseGradeDto) {
  correctTarget.value = row
  correctForm.usualScore = row.usualScore
  correctForm.midtermScore = row.midtermScore
  correctForm.finalScore = row.finalScore
  correctForm.gradePoint = row.gradePoint ?? null
  correctForm.changedByTeacherId = ''
  correctForm.reason = ''
  correctVisible.value = true
}

async function saveCorrect() {
  if (!correctFormRef.value || !(await correctFormRef.value.validate())) return
  if (!correctTarget.value) return
  correctSaving.value = true
  try {
    await correctGradeApi({
      teachingClassId: correctTarget.value.teachingClassId, studentId: correctTarget.value.studentId,
      usualScore: correctForm.usualScore, midtermScore: correctForm.midtermScore, finalScore: correctForm.finalScore,
      gradePoint: correctForm.gradePoint,
      changedByTeacherId: correctForm.changedByTeacherId, reason: correctForm.reason.trim()
    })
    correctVisible.value = false
    ElMessage.success('更正已提交')
    await loadData()
  } finally {
    correctSaving.value = false
  }
}

const changesVisible = ref(false)
const changesLoading = ref(false)
const changes = ref<SchoolGradeChangeLogDto[]>([])

async function openChanges(row: SchoolCourseGradeDto) {
  changesVisible.value = true
  changesLoading.value = true
  changes.value = []
  try {
    const result = await getGradeChangesApi(row.id, 1, 50)
    changes.value = result.items
  } finally {
    changesLoading.value = false
  }
}

onMounted(async () => {
  loadSchoolOptions().then(result => { schools.value = result }).catch(() => { schools.value = [] })
  getTermsApi({ pageIndex: 1, pageSize: 500, enabled: true }).then(result => { terms.value = result.items }).catch(() => { terms.value = [] })
  getTeachersApi({ pageIndex: 1, pageSize: 500, enabled: true }).then(result => { teachers.value = result.items }).catch(() => { teachers.value = [] })
  getStudentsApi({ pageIndex: 1, pageSize: 500, enabled: true }).then(result => { students.value = result.items }).catch(() => { students.value = [] })
  getTeachingClassesApi({ pageIndex: 1, pageSize: 500 }).then(result => { classes.value = result.items }).catch(() => { classes.value = [] })
  await loadData()
})
</script>

<style scoped lang="scss">
.toolbar { display: flex; gap: 6px; margin: 4px 0 16px; flex-wrap: wrap; }
.pagination { display: flex; justify-content: flex-end; margin-top: 16px; }
</style>
