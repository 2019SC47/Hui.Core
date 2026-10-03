<template>
  <div class="page">
    <header class="page-header">
      <div>
        <h2>考试管理</h2>
        <p>考试安排与成绩录入；单科成绩不能超过考试满分，学生须在教学班在读</p>
      </div>
      <el-button type="primary" @click="openForm()">新增考试</el-button>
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
      <el-select v-model="query.examType" placeholder="全部类型" clearable style="width: 130px" @change="search">
        <el-option v-for="(text, key) in EXAM_TYPE" :key="key" :label="text" :value="key" />
      </el-select>
      <el-button @click="search">查询</el-button>
      <el-button @click="resetQuery">重置</el-button>
    </div>

    <el-table v-loading="loading" :data="items" border>
      <el-table-column prop="name" label="考试名称" min-width="170" show-overflow-tooltip />
      <el-table-column label="类型" width="100">
        <template #default="{ row }">{{ EXAM_TYPE[row.examType] || row.examType }}</template>
      </el-table-column>
      <el-table-column label="教学班" min-width="160">
        <template #default="{ row }">{{ classLabel(row.teachingClassId) }}</template>
      </el-table-column>
      <el-table-column label="考试时间" width="320">
        <template #default="{ row }">{{ fmtDateTime(row.startTime) }} ~ {{ fmtDateTime(row.endTime) }}</template>
      </el-table-column>
      <el-table-column label="考场" width="140">
        <template #default="{ row }">{{ classroomLabel(row.classroomId) }}</template>
      </el-table-column>
      <el-table-column label="监考" width="100">
        <template #default="{ row }">{{ teacherLabel(row.invigilatorTeacherId) }}</template>
      </el-table-column>
      <el-table-column prop="maxScore" label="满分" width="75" align="right" />
      <el-table-column label="操作" width="200" fixed="right">
        <template #default="{ row }">
          <el-button link type="primary" @click="openScore(row as SchoolExamDto)">录成绩</el-button>
          <el-button link type="primary" @click="openScores(row as SchoolExamDto)">查看成绩</el-button>
          <el-button link type="primary" @click="openForm(row as SchoolExamDto)">编辑</el-button>
        </template>
      </el-table-column>
      <template #empty>
        <ErrorState v-if="loadError" @retry="loadData" />
        <EmptyState v-else description="暂无考试" />
      </template>
    </el-table>

    <el-pagination v-model:current-page="query.pageIndex" v-model:page-size="query.pageSize"
      :total="total" :page-sizes="[10, 20, 50]" layout="total, sizes, prev, pager, next"
      class="pagination" @current-change="loadData" @size-change="loadData" />

    <el-dialog v-model="formVisible" :title="form.id ? '编辑考试' : '新增考试'" width="680px" destroy-on-close>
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
              <el-select v-model="form.termId" filterable style="width: 100%" @change="form.teachingClassId = ''">
                <el-option v-for="item in formTerms" :key="item.id" :label="item.name" :value="item.id" />
              </el-select>
            </el-form-item>
          </el-col>
        </el-row>
        <el-form-item label="教学班" prop="teachingClassId">
          <el-select v-model="form.teachingClassId" filterable style="width: 100%">
            <el-option v-for="item in formClasses" :key="item.id" :label="item.name" :value="item.id" />
          </el-select>
        </el-form-item>
        <el-row :gutter="16">
          <el-col :span="12">
            <el-form-item label="考试名称" prop="name"><el-input v-model="form.name" maxlength="150" /></el-form-item>
          </el-col>
          <el-col :span="12">
            <el-form-item label="类型" prop="examType">
              <el-select v-model="form.examType" filterable allow-create default-first-option style="width: 100%">
                <el-option v-for="(text, key) in EXAM_TYPE" :key="key" :label="text" :value="key" />
              </el-select>
            </el-form-item>
          </el-col>
        </el-row>
        <el-form-item label="考试时间" required>
          <el-date-picker v-model="form.range" type="datetimerange" value-format="YYYY-MM-DDTHH:mm:ss"
            start-placeholder="开始" end-placeholder="结束" style="width: 100%" />
        </el-form-item>
        <el-row :gutter="16">
          <el-col :span="12">
            <el-form-item label="考场">
              <el-select v-model="form.classroomId" placeholder="可留空" clearable filterable style="width: 100%">
                <el-option v-for="item in formClassrooms" :key="item.id" :label="item.name" :value="item.id" />
              </el-select>
            </el-form-item>
          </el-col>
          <el-col :span="12">
            <el-form-item label="监考教师">
              <el-select v-model="form.invigilatorTeacherId" placeholder="可留空" clearable filterable style="width: 100%">
                <el-option v-for="item in formTeachers" :key="item.id" :label="item.name" :value="item.id" />
              </el-select>
            </el-form-item>
          </el-col>
        </el-row>
        <el-row :gutter="16">
          <el-col :span="12">
            <el-form-item label="满分" prop="maxScore">
              <el-input-number v-model="form.maxScore" :min="1" :max="1000" controls-position="right" style="width: 100%" />
            </el-form-item>
          </el-col>
          <el-col :span="12">
            <el-form-item label="状态" prop="status">
              <el-select v-model="form.status" filterable allow-create default-first-option style="width: 100%">
                <el-option v-for="(text, key) in EXAM_STATUS" :key="key" :label="text" :value="key" />
              </el-select>
            </el-form-item>
          </el-col>
        </el-row>
      </el-form>
      <template #footer>
        <el-button @click="formVisible = false">取消</el-button>
        <el-button type="primary" :loading="saving" @click="save">保存</el-button>
      </template>
    </el-dialog>

    <el-dialog v-model="scoreVisible" :title="scoreTarget ? `成绩录入 - ${scoreTarget.name}` : '成绩录入'" width="560px" destroy-on-close>
      <el-form ref="scoreFormRef" :model="scoreForm" :rules="scoreRules" label-width="100px">
        <el-form-item label="学生" prop="studentId">
          <el-select v-model="scoreForm.studentId" filterable style="width: 100%">
            <el-option v-for="item in scoreStudents" :key="item.id" :label="item.name" :value="item.id" />
          </el-select>
        </el-form-item>
        <el-form-item label="成绩" prop="score">
          <el-input-number v-model="scoreForm.score" :min="0" :max="scoreTarget?.maxScore ?? 1000"
            :precision="1" controls-position="right" style="width: 100%" />
        </el-form-item>
        <el-form-item label="备注"><el-input v-model="scoreForm.remark" maxlength="300" /></el-form-item>
      </el-form>
      <el-alert type="info" :closable="false" show-icon
        :title="`同一学生重复保存即覆盖上次成绩；满分 ${scoreTarget?.maxScore ?? '—'} 分。`" />
      <template #footer>
        <el-button @click="scoreVisible = false">取消</el-button>
        <el-button type="primary" :loading="scoreSaving" @click="saveScore">保存成绩</el-button>
      </template>
    </el-dialog>

    <el-dialog v-model="scoresVisible" :title="scoresTarget ? `已录成绩 - ${scoresTarget.name}` : '已录成绩'" width="640px" destroy-on-close>
      <el-table v-loading="scoresLoading" :data="scores" border size="small">
        <el-table-column prop="studentNo" label="学号" width="130" />
        <el-table-column prop="studentName" label="姓名" min-width="110" />
        <el-table-column label="成绩" width="90" align="right">
          <template #default="{ row }">{{ row.score ?? '—' }}</template>
        </el-table-column>
        <el-table-column label="备注" min-width="140" show-overflow-tooltip>
          <template #default="{ row }">{{ row.remark || '—' }}</template>
        </el-table-column>
        <template #empty>该考试暂无已录成绩</template>
      </el-table>
    </el-dialog>
  </div>
</template>

<script setup lang="ts">
import { computed, onMounted, reactive, ref } from 'vue'
import { ElMessage, type FormInstance, type FormRules } from 'element-plus'
import {
  getExamsApi, saveExamApi, saveExamScoreApi, getExamScoresApi,
  type SchoolExamDto, type SchoolExamQuery, type SchoolExamScoreDto
} from '@/api/school-teaching-operation'
import { getTeachingClassesApi } from '@/api/school-teaching'
import {
  loadSchoolOptions, getTermsApi, getTeachersApi, getClassroomsApi, getStudentsApi,
  type SchoolDto, type SchoolTermDto, type SchoolTeacherDto, type SchoolClassroomDto, type SchoolStudentDto
} from '@/api/school-base'
import { fmtDateTime } from '@/views/erp/purchase/shared'
import EmptyState from '@/components/common/EmptyState.vue'
import ErrorState from '@/components/common/ErrorState.vue'

/** Core 仅 Normalize 大写，不校验取值；FINAL 为默认值 */
const EXAM_TYPE: Record<string, string> = {
  FINAL: '期末', MIDTERM: '期中', QUIZ: '随堂', MAKEUP: '补考'
}
const EXAM_STATUS: Record<string, string> = {
  DRAFT: '草稿', ARRANGED: '已安排', FINISHED: '已结束'
}

const query = reactive<SchoolExamQuery>({
  pageIndex: 1, pageSize: 20, schoolId: undefined, termId: undefined,
  teachingClassId: undefined, examType: undefined, status: undefined
})
const items = ref<SchoolExamDto[]>([])
const total = ref(0)
const loading = ref(false)
const loadError = ref(false)
const schools = ref<SchoolDto[]>([])
const terms = ref<SchoolTermDto[]>([])
const teachers = ref<SchoolTeacherDto[]>([])
const classrooms = ref<SchoolClassroomDto[]>([])
const students = ref<SchoolStudentDto[]>([])
const classes = ref<{ id: string; schoolId: string; termId: string; name: string }[]>([])

const formVisible = ref(false)
const saving = ref(false)
const formRef = ref<FormInstance>()
const form = reactive<{
  id?: string | null; schoolId: string; termId: string; teachingClassId: string;
  name: string; examType: string; range: string[];
  classroomId?: string | null; invigilatorTeacherId?: string | null;
  maxScore: number; status: string
}>({
  id: null, schoolId: '', termId: '', teachingClassId: '', name: '', examType: 'FINAL',
  range: [], classroomId: null, invigilatorTeacherId: null, maxScore: 100, status: 'DRAFT'
})

const formRules: FormRules = {
  schoolId: [{ required: true, message: '请选择学校', trigger: 'change' }],
  termId: [{ required: true, message: '请选择学期', trigger: 'change' }],
  teachingClassId: [{ required: true, message: '请选择教学班', trigger: 'change' }],
  name: [{ required: true, message: '请填写考试名称', trigger: 'blur' }],
  examType: [{ required: true, message: '请选择类型', trigger: 'change' }],
  maxScore: [{ required: true, message: '请填写满分', trigger: 'change' }],
  status: [{ required: true, message: '请填写状态', trigger: 'change' }]
}

const scoreVisible = ref(false)
const scoreSaving = ref(false)
const scoreTarget = ref<SchoolExamDto | null>(null)
const scoreFormRef = ref<FormInstance>()
const scoreForm = reactive<{ studentId: string; score: number; remark: string }>({
  studentId: '', score: 0, remark: ''
})
const scoreRules: FormRules = {
  studentId: [{ required: true, message: '请选择学生', trigger: 'change' }]
}
const scoreStudents = computed(() => students.value.filter(item => scoreTarget.value && item.schoolId === scoreTarget.value.schoolId))

const termOptions = computed(() => terms.value.filter(item => !query.schoolId || item.schoolId === query.schoolId))
const classOptions = computed(() => classes.value.filter(item => !query.schoolId || item.schoolId === query.schoolId))
const formTerms = computed(() => terms.value.filter(item => item.schoolId === form.schoolId))
const formClasses = computed(() => classes.value.filter(item => item.schoolId === form.schoolId && item.termId === form.termId))
const formTeachers = computed(() => teachers.value.filter(item => item.schoolId === form.schoolId && item.enabled))
const formClassrooms = computed(() => classrooms.value.filter(item => item.schoolId === form.schoolId && item.enabled))

function classLabel(id?: string | null): string {
  if (!id) return '—'
  return classes.value.find(item => item.id === id)?.name || id
}
function teacherLabel(id?: string | null): string {
  if (!id) return '—'
  return teachers.value.find(item => item.id === id)?.name || id
}
function classroomLabel(id?: string | null): string {
  if (!id) return '—'
  return classrooms.value.find(item => item.id === id)?.name || id
}

function onSchoolFilterChange() {
  query.termId = undefined
  query.teachingClassId = undefined
  search()
}

function onFormSchoolChange() {
  form.termId = ''
  form.teachingClassId = ''
  form.classroomId = null
  form.invigilatorTeacherId = null
}

async function loadData() {
  loading.value = true
  loadError.value = false
  try {
    const result = await getExamsApi({
      ...query,
      schoolId: query.schoolId || undefined, termId: query.termId || undefined,
      teachingClassId: query.teachingClassId || undefined, examType: query.examType || undefined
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
  query.examType = undefined
  search()
}

function openForm(row?: SchoolExamDto) {
  form.id = row?.id ?? null
  form.schoolId = row?.schoolId ?? ''
  form.termId = row?.termId ?? ''
  form.teachingClassId = row?.teachingClassId ?? ''
  form.name = row?.name ?? ''
  form.examType = row?.examType ?? 'FINAL'
  form.range = row ? [row.startTime, row.endTime] : []
  form.classroomId = row?.classroomId ?? null
  form.invigilatorTeacherId = row?.invigilatorTeacherId ?? null
  form.maxScore = row?.maxScore ?? 100
  form.status = row?.status ?? 'DRAFT'
  formVisible.value = true
}

async function save() {
  if (!formRef.value || !(await formRef.value.validate())) return
  if (!form.range || form.range.length !== 2) {
    ElMessage.warning('请选择考试起止时间')
    return
  }
  if (form.range[1] <= form.range[0]) {
    ElMessage.warning('考试结束时间必须晚于开始时间')
    return
  }
  saving.value = true
  try {
    await saveExamApi({
      id: form.id, schoolId: form.schoolId, termId: form.termId, teachingClassId: form.teachingClassId,
      name: form.name.trim(), examType: form.examType.trim().toUpperCase(),
      startTime: form.range[0], endTime: form.range[1],
      classroomId: form.classroomId || null, invigilatorTeacherId: form.invigilatorTeacherId || null,
      maxScore: form.maxScore, status: form.status.trim().toUpperCase()
    })
    formVisible.value = false
    ElMessage.success('考试已保存')
    await loadData()
  } finally {
    saving.value = false
  }
}

function openScore(row: SchoolExamDto) {
  scoreTarget.value = row
  scoreForm.studentId = ''
  scoreForm.score = 0
  scoreForm.remark = ''
  scoreVisible.value = true
}

async function saveScore() {
  if (!scoreFormRef.value || !(await scoreFormRef.value.validate())) return
  if (!scoreTarget.value) return
  if (scoreForm.score > scoreTarget.value.maxScore) {
    ElMessage.warning(`成绩不能超过满分 ${scoreTarget.value.maxScore} 分`)
    return
  }
  scoreSaving.value = true
  try {
    await saveExamScoreApi({
      examId: scoreTarget.value.id, studentId: scoreForm.studentId,
      score: scoreForm.score, remark: scoreForm.remark.trim() || null
    })
    scoreVisible.value = false
    ElMessage.success('成绩已保存')
  } finally {
    scoreSaving.value = false
  }
}

const scoresVisible = ref(false)
const scoresLoading = ref(false)
const scoresTarget = ref<SchoolExamDto | null>(null)
const scores = ref<SchoolExamScoreDto[]>([])

async function openScores(row: SchoolExamDto) {
  scoresTarget.value = row
  scoresVisible.value = true
  scoresLoading.value = true
  scores.value = []
  try {
    scores.value = await getExamScoresApi(row.id)
  } finally {
    scoresLoading.value = false
  }
}

onMounted(async () => {
  loadSchoolOptions().then(result => { schools.value = result }).catch(() => { schools.value = [] })
  getTermsApi({ pageIndex: 1, pageSize: 500, enabled: true }).then(result => { terms.value = result.items }).catch(() => { terms.value = [] })
  getTeachersApi({ pageIndex: 1, pageSize: 500, enabled: true }).then(result => { teachers.value = result.items }).catch(() => { teachers.value = [] })
  getClassroomsApi({ pageIndex: 1, pageSize: 500, enabled: true }).then(result => { classrooms.value = result.items }).catch(() => { classrooms.value = [] })
  getStudentsApi({ pageIndex: 1, pageSize: 500, enabled: true }).then(result => { students.value = result.items }).catch(() => { students.value = [] })
  getTeachingClassesApi({ pageIndex: 1, pageSize: 500 }).then(result => { classes.value = result.items }).catch(() => { classes.value = [] })
  await loadData()
})
</script>

<style scoped lang="scss">
.toolbar { display: flex; gap: 6px; margin: 4px 0 16px; flex-wrap: wrap; }
.pagination { display: flex; justify-content: flex-end; margin-top: 16px; }
</style>
