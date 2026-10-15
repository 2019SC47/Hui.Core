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
      <el-select v-model="query.termId" placeholder="全部学期" clearable filterable remote reserve-keyword
        :remote-method="searchQueryTerms" :loading="queryTermSearching" style="width: 180px" @change="onTermFilterChange">
        <el-option v-for="item in queryTermOptions" :key="item.id" :label="item.name" :value="item.id" />
      </el-select>
      <el-select v-model="query.teachingClassId" placeholder="全部教学班" clearable filterable remote reserve-keyword
        :remote-method="searchQueryClasses" :loading="queryClassSearching" style="width: 190px" @change="search">
        <el-option v-for="item in queryClassOptions" :key="item.id" :label="`${item.name}（${item.code}）`" :value="item.id" />
      </el-select>
      <el-select v-model="query.examType" placeholder="全部类型" clearable style="width: 130px" @change="search">
        <el-option v-for="(text, key) in EXAM_TYPE" :key="key" :label="text" :value="key" />
      </el-select>
      <el-button @click="search">查询</el-button>
      <el-button @click="resetQuery">重置</el-button>
    </div>

    <div style="display:flex;justify-content:flex-end;margin-bottom:8px">
        <GridColumnSetting grid-key="school-exams-index" :columns="columns" @change="columns = $event" />
      </div>
      <el-table v-loading="loading" :data="items" border>
      <el-table-column v-if="isColVisible('name')" prop="name" label="考试名称" min-width="170" show-overflow-tooltip />
      <el-table-column v-if="isColVisible('类型')" label="类型" width="100">
        <template #default="{ row }">{{ EXAM_TYPE[row.examType] || row.examType }}</template>
      </el-table-column>
      <el-table-column v-if="isColVisible('教学班')" label="教学班" min-width="160">
        <template #default="{ row }">{{ row.teachingClassName || row.teachingClassCode || row.teachingClassId }}</template>
      </el-table-column>
      <el-table-column v-if="isColVisible('考试时间')" label="考试时间" width="320">
        <template #default="{ row }">{{ fmtDateTime(row.startTime) }} ~ {{ fmtDateTime(row.endTime) }}</template>
      </el-table-column>
      <el-table-column v-if="isColVisible('考场')" label="考场" width="140">
        <template #default="{ row }">{{ row.classroomName || row.classroomCode || '—' }}</template>
      </el-table-column>
      <el-table-column v-if="isColVisible('监考')" label="监考" width="110">
        <template #default="{ row }">{{ row.invigilatorTeacherName || row.invigilatorTeacherNo || '—' }}</template>
      </el-table-column>
      <el-table-column v-if="isColVisible('maxScore')" prop="maxScore" label="满分" width="75" align="right" />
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

    <PaginationBar
          :page-index="query.pageIndex ?? 1"
          :page-size="query.pageSize ?? 20"
          :total="total"
          @change="handlePageChange"
          @refresh="loadData"
        />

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
              <el-select v-model="form.termId" filterable remote reserve-keyword :remote-method="searchFormTerms"
                :loading="formTermSearching" style="width: 100%" @change="onFormTermChange">
                <el-option v-for="item in formTermOptions" :key="item.id" :label="item.name" :value="item.id" />
              </el-select>
            </el-form-item>
          </el-col>
        </el-row>
        <el-form-item label="教学班" prop="teachingClassId">
          <el-select v-model="form.teachingClassId" filterable remote reserve-keyword :remote-method="searchFormClasses"
            :loading="formClassSearching" style="width: 100%">
            <el-option v-for="item in formClassOptions" :key="item.id" :label="`${item.name}（${item.code}）`" :value="item.id" />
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
              <el-select v-model="form.classroomId" placeholder="可留空" clearable filterable remote reserve-keyword
                :remote-method="searchFormClassrooms" :loading="formClassroomSearching" style="width: 100%">
                <el-option v-for="item in formClassroomOptions" :key="item.id" :label="`${item.name}（${item.code}）`" :value="item.id" />
              </el-select>
            </el-form-item>
          </el-col>
          <el-col :span="12">
            <el-form-item label="监考教师">
              <el-select v-model="form.invigilatorTeacherId" placeholder="可留空" clearable filterable remote reserve-keyword
                :remote-method="searchFormTeachers" :loading="formTeacherSearching" style="width: 100%">
                <el-option v-for="item in formTeacherOptions" :key="item.id" :label="`${item.name}（${item.code}）`" :value="item.id" />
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
          <el-select v-model="scoreForm.studentId" filterable remote reserve-keyword :remote-method="searchScoreStudents"
            :loading="scoreStudentSearching" style="width: 100%">
            <el-option v-for="item in scoreStudentOptions" :key="item.id" :label="`${item.name}（${item.code}）`" :value="item.id" />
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
        <el-table-column label="成绩" width="90" align="right"><template #default="{ row }">{{ row.score ?? '—' }}</template></el-table-column>
        <el-table-column label="备注" min-width="140" show-overflow-tooltip><template #default="{ row }">{{ row.remark || '—' }}</template></el-table-column>
        <template #empty>该考试暂无已录成绩</template>
      </el-table>
    </el-dialog>
  </div>
</template>

<script setup lang="ts">
import GridColumnSetting, { type GridColumnItem } from '@/components/common/GridColumnSetting.vue'
import PaginationBar from '@/components/common/PaginationBar.vue'
import { onMounted, reactive, ref } from 'vue'
import { ElMessage, type FormInstance, type FormRules } from 'element-plus'
import {
  getExamsApi, saveExamApi, saveExamScoreApi, getExamScoresApi,
  type SchoolExamDto, type SchoolExamQuery, type SchoolExamScoreDto
} from '@/api/school-teaching-operation'
import {
  getTeachingClassOptionsApi, getTeachingClassStudentOptionsApi,
  type SchoolTeachingClassOptionDto
} from '@/api/school-teaching'
import {
  loadSchoolOptions, getTermOptionsApi, getTeacherOptionsApi, getClassroomOptionsApi,
  type SchoolDto, type SchoolOptionDto
} from '@/api/school-base'
import { fmtDateTime } from '@/views/erp/purchase/shared'
import EmptyState from '@/components/common/EmptyState.vue'
import ErrorState from '@/components/common/ErrorState.vue'

const EXAM_TYPE: Record<string, string> = { FINAL: '期末', MIDTERM: '期中', QUIZ: '随堂', MAKEUP: '补考' }
const EXAM_STATUS: Record<string, string> = { DRAFT: '草稿', ARRANGED: '已安排', FINISHED: '已结束' }

const query = reactive<SchoolExamQuery>({
  pageIndex: 1, pageSize: 20, schoolId: undefined, termId: undefined,
  teachingClassId: undefined, examType: undefined, status: undefined
})
const items = ref<SchoolExamDto[]>([])
const total = ref(0)
const loading = ref(false)
const loadError = ref(false)
const schools = ref<SchoolDto[]>([])
const queryTermOptions = ref<SchoolOptionDto[]>([])
const queryClassOptions = ref<SchoolTeachingClassOptionDto[]>([])
const queryTermSearching = ref(false)
const queryClassSearching = ref(false)

const formVisible = ref(false)
const saving = ref(false)
const formRef = ref<FormInstance>()
const formTermOptions = ref<SchoolOptionDto[]>([])
const formClassOptions = ref<SchoolTeachingClassOptionDto[]>([])
const formClassroomOptions = ref<SchoolOptionDto[]>([])
const formTeacherOptions = ref<SchoolOptionDto[]>([])
const formTermSearching = ref(false)
const formClassSearching = ref(false)
const formClassroomSearching = ref(false)
const formTeacherSearching = ref(false)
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
const scoreForm = reactive<{ studentId: string; score: number; remark: string }>({ studentId: '', score: 0, remark: '' })
const scoreRules: FormRules = { studentId: [{ required: true, message: '请选择学生', trigger: 'change' }] }
const scoreStudentOptions = ref<SchoolOptionDto[]>([])
const scoreStudentSearching = ref(false)

function mergeById<T extends { id: string }>(current: T[], incoming: T[], selectedId?: string | null): T[] {
  const selected = selectedId ? current.filter(item => item.id === selectedId) : []
  const merged = [...selected, ...incoming]
  return merged.filter((item, index) => merged.findIndex(other => other.id === item.id) === index)
}

async function searchQueryTerms(keyword = '') {
  queryTermSearching.value = true
  try {
    const result = await getTermOptionsApi({ pageIndex: 1, pageSize: 30, schoolId: query.schoolId, keyword: keyword.trim() || undefined })
    queryTermOptions.value = mergeById(queryTermOptions.value, result.items, query.termId)
  } finally { queryTermSearching.value = false }
}
async function searchQueryClasses(keyword = '') {
  queryClassSearching.value = true
  try {
    const result = await getTeachingClassOptionsApi({ pageIndex: 1, pageSize: 30, schoolId: query.schoolId, termId: query.termId, keyword: keyword.trim() || undefined })
    queryClassOptions.value = mergeById(queryClassOptions.value, result.items, query.teachingClassId)
  } finally { queryClassSearching.value = false }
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
    formClassOptions.value = mergeById(formClassOptions.value, result.items, form.teachingClassId)
  } finally { formClassSearching.value = false }
}
async function searchFormClassrooms(keyword = '') {
  if (!form.schoolId) return
  formClassroomSearching.value = true
  try {
    const result = await getClassroomOptionsApi({ pageIndex: 1, pageSize: 30, schoolId: form.schoolId, keyword: keyword.trim() || undefined })
    formClassroomOptions.value = mergeById(formClassroomOptions.value, result.items, form.classroomId)
  } finally { formClassroomSearching.value = false }
}
async function searchFormTeachers(keyword = '') {
  if (!form.schoolId) return
  formTeacherSearching.value = true
  try {
    const result = await getTeacherOptionsApi({ pageIndex: 1, pageSize: 30, schoolId: form.schoolId, keyword: keyword.trim() || undefined })
    formTeacherOptions.value = mergeById(formTeacherOptions.value, result.items, form.invigilatorTeacherId)
  } finally { formTeacherSearching.value = false }
}
async function searchScoreStudents(keyword = '') {
  if (!scoreTarget.value) return
  scoreStudentSearching.value = true
  try {
    const result = await getTeachingClassStudentOptionsApi(scoreTarget.value.teachingClassId, { pageIndex: 1, pageSize: 30, keyword: keyword.trim() || undefined })
    scoreStudentOptions.value = mergeById(scoreStudentOptions.value, result.items, scoreForm.studentId)
  } finally { scoreStudentSearching.value = false }
}

function onSchoolFilterChange() {
  query.termId = undefined
  query.teachingClassId = undefined
  queryTermOptions.value = []
  queryClassOptions.value = []
  Promise.all([searchQueryTerms(), searchQueryClasses()])
  search()
}
function onTermFilterChange() {
  query.teachingClassId = undefined
  queryClassOptions.value = []
  searchQueryClasses()
  search()
}
function onFormSchoolChange() {
  form.termId = ''
  form.teachingClassId = ''
  form.classroomId = null
  form.invigilatorTeacherId = null
  formTermOptions.value = []
  formClassOptions.value = []
  formClassroomOptions.value = []
  formTeacherOptions.value = []
  Promise.all([searchFormTerms(), searchFormClassrooms(), searchFormTeachers()])
}
function onFormTermChange() {
  form.teachingClassId = ''
  formClassOptions.value = []
  searchFormClasses()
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
  } finally { loading.value = false }
}
function search() { query.pageIndex = 1; loadData() }
function resetQuery() {
  query.schoolId = undefined
  query.termId = undefined
  query.teachingClassId = undefined
  query.examType = undefined
  queryTermOptions.value = []
  queryClassOptions.value = []
  Promise.all([searchQueryTerms(), searchQueryClasses()])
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
  formTermOptions.value = row ? [{ id: row.termId, code: '', name: row.termId }] : []
  formClassOptions.value = row ? [{ id: row.teachingClassId, schoolId: row.schoolId, termId: row.termId, offeringId: '', offeringCode: '', offeringName: '', enrollmentEnabled: false, teacherId: '', teacherNo: '', teacherName: '', code: row.teachingClassCode, name: row.teachingClassName }] : []
  formClassroomOptions.value = row?.classroomId ? [{ id: row.classroomId, code: row.classroomCode || '', name: row.classroomName || row.classroomId }] : []
  formTeacherOptions.value = row?.invigilatorTeacherId ? [{ id: row.invigilatorTeacherId, code: row.invigilatorTeacherNo || '', name: row.invigilatorTeacherName || row.invigilatorTeacherId }] : []
  formVisible.value = true
  if (form.schoolId) Promise.all([searchFormTerms(), searchFormClassrooms(), searchFormTeachers()])
  if (form.termId) searchFormClasses()
}

async function save() {
  if (!formRef.value || !(await formRef.value.validate())) return
  if (!form.range || form.range.length !== 2) { ElMessage.warning('请选择考试起止时间'); return }
  if (form.range[1] <= form.range[0]) { ElMessage.warning('考试结束时间必须晚于开始时间'); return }
  saving.value = true
  try {
    await saveExamApi({
      id: form.id, schoolId: form.schoolId, termId: form.termId, teachingClassId: form.teachingClassId,
      name: form.name.trim(), examType: form.examType.trim().toUpperCase(),
      startTime: form.range[0], endTime: form.range[1], classroomId: form.classroomId || null,
      invigilatorTeacherId: form.invigilatorTeacherId || null, maxScore: form.maxScore, status: form.status.trim().toUpperCase()
    })
    formVisible.value = false
    ElMessage.success('考试已保存')
    await loadData()
  } finally { saving.value = false }
}

function openScore(row: SchoolExamDto) {
  scoreTarget.value = row
  scoreForm.studentId = ''
  scoreForm.score = 0
  scoreForm.remark = ''
  scoreStudentOptions.value = []
  scoreVisible.value = true
  searchScoreStudents()
}
async function saveScore() {
  if (!scoreFormRef.value || !(await scoreFormRef.value.validate())) return
  if (!scoreTarget.value) return
  if (scoreForm.score > scoreTarget.value.maxScore) { ElMessage.warning(`成绩不能超过满分 ${scoreTarget.value.maxScore} 分`); return }
  scoreSaving.value = true
  try {
    await saveExamScoreApi({ examId: scoreTarget.value.id, studentId: scoreForm.studentId, score: scoreForm.score, remark: scoreForm.remark.trim() || null })
    scoreVisible.value = false
    ElMessage.success('成绩已保存')
  } finally { scoreSaving.value = false }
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
  try { scores.value = await getExamScoresApi(row.id) } finally { scoresLoading.value = false }
}

const columns = ref<GridColumnItem[]>([
  { prop: 'name', label: '考试名称', visible: true },
  { prop: '类型', label: '类型', visible: true },
  { prop: '教学班', label: '教学班', visible: true },
  { prop: '考试时间', label: '考试时间', visible: true },
  { prop: '考场', label: '考场', visible: true },
  { prop: '监考', label: '监考', visible: true },
  { prop: 'maxScore', label: '满分', visible: true },
])

function isColVisible(prop: string): boolean {
  const item = columns.value.find((c: GridColumnItem) => c.prop === prop)
  return item ? item.visible : true
}

onMounted(async () => {
  loadSchoolOptions().then(result => { schools.value = result }).catch(() => { schools.value = [] })
  await Promise.all([searchQueryTerms(), searchQueryClasses()])
  await loadData()
})
</script>

<style scoped lang="scss">
.toolbar { display: flex; gap: 6px; margin: 4px 0 16px; flex-wrap: wrap; }
.pagination { display: flex; justify-content: flex-end; margin-top: 16px; }
</style>
