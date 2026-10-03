<template>
  <div class="page">
    <header class="page-header">
      <div>
        <h2>课次管理</h2>
        <p>按课表批量生成实际课次（幂等，可重复执行）；已有考勤记录的课次不能删除，只能取消</p>
      </div>
      <div>
        <el-button type="warning" @click="generateVisible = true">按课表生成</el-button>
        <el-button type="primary" @click="openForm()">新增课次</el-button>
      </div>
    </header>

    <div class="toolbar">
      <el-select v-model="query.schoolId" placeholder="全部学校" clearable filterable style="width: 170px" @change="onSchoolFilterChange">
        <el-option v-for="item in schools" :key="item.id" :label="item.name" :value="item.id" />
      </el-select>
      <el-select v-model="query.termId" placeholder="全部学期" clearable filterable style="width: 180px" @change="search">
        <el-option v-for="item in termOptions" :key="item.id" :label="item.name" :value="item.id" />
      </el-select>
      <el-select v-model="query.teachingClassId" placeholder="全部教学班" clearable filterable style="width: 200px" @change="search">
        <el-option v-for="item in classOptions" :key="item.id" :label="item.name" :value="item.id" />
      </el-select>
      <el-date-picker v-model="query.date" type="date" placeholder="上课日期" value-format="YYYY-MM-DD" clearable style="width: 150px" @change="search" />
      <el-select v-model="query.status" placeholder="全部状态" clearable style="width: 130px" @change="search">
        <el-option v-for="(text, key) in SESSION_STATUS" :key="key" :label="text" :value="key" />
      </el-select>
      <el-button @click="search">查询</el-button>
      <el-button @click="resetQuery">重置</el-button>
    </div>

    <el-table v-loading="loading" :data="items" border>
      <el-table-column label="上课日期" width="110">
        <template #default="{ row }">{{ row.sessionDate }}</template>
      </el-table-column>
      <el-table-column label="节次" width="90" align="center">
        <template #default="{ row }">{{ row.startSection }} - {{ row.endSection }} 节</template>
      </el-table-column>
      <el-table-column label="教学班" min-width="170">
        <template #default="{ row }">{{ classLabel(row.teachingClassId) }}</template>
      </el-table-column>
      <el-table-column label="教师" width="110">
        <template #default="{ row }">{{ teacherLabel(row.teacherId) }}</template>
      </el-table-column>
      <el-table-column label="教室" width="140">
        <template #default="{ row }">{{ classroomLabel(row.classroomId) }}</template>
      </el-table-column>
      <el-table-column label="状态" width="100">
        <template #default="{ row }">
          <el-tag :type="statusTagIn(row.status, SESSION_STATUS)" effect="light">{{ statusTextIn(row.status, SESSION_STATUS) }}</el-tag>
        </template>
      </el-table-column>
      <el-table-column label="来源" width="90">
        <template #default="{ row }">
          <el-tag v-if="row.sourceType === 'SCHEDULE'" type="info" effect="plain">课表</el-tag>
          <el-tag v-else effect="plain">手工</el-tag>
        </template>
      </el-table-column>
      <el-table-column prop="topic" label="课题" min-width="140" show-overflow-tooltip />
      <el-table-column label="操作" width="140" fixed="right">
        <template #default="{ row }">
          <el-button link type="primary" @click="openForm(row as SchoolClassSessionDto)">编辑</el-button>
          <el-button link type="danger" @click="remove(row as SchoolClassSessionDto)">删除</el-button>
        </template>
      </el-table-column>
      <template #empty>
        <ErrorState v-if="loadError" @retry="loadData" />
        <EmptyState v-else description="暂无课次" />
      </template>
    </el-table>

    <el-pagination v-model:current-page="query.pageIndex" v-model:page-size="query.pageSize"
      :total="total" :page-sizes="[10, 20, 50]" layout="total, sizes, prev, pager, next"
      class="pagination" @current-change="loadData" @size-change="loadData" />

    <el-dialog v-model="formVisible" :title="form.id ? '编辑课次' : '新增课次'" width="680px" destroy-on-close>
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
          <el-select v-model="form.teachingClassId" filterable style="width: 100%" @change="onFormClassChange">
            <el-option v-for="item in formClasses" :key="item.id" :label="item.name" :value="item.id" />
          </el-select>
        </el-form-item>
        <el-row :gutter="16">
          <el-col :span="12">
            <el-form-item label="上课日期" prop="sessionDate">
              <el-date-picker v-model="form.sessionDate" type="date" value-format="YYYY-MM-DD" style="width: 100%" />
            </el-form-item>
          </el-col>
          <el-col :span="12">
            <el-form-item label="节次" required>
              <div class="section-range">
                <el-input-number v-model="form.startSection" :min="1" :max="30" controls-position="right" />
                <span>至</span>
                <el-input-number v-model="form.endSection" :min="1" :max="30" controls-position="right" />
              </div>
            </el-form-item>
          </el-col>
        </el-row>
        <el-row :gutter="16">
          <el-col :span="12">
            <el-form-item label="教师" prop="teacherId">
              <el-select v-model="form.teacherId" filterable style="width: 100%">
                <el-option v-for="item in formTeachers" :key="item.id" :label="item.name" :value="item.id" />
              </el-select>
            </el-form-item>
          </el-col>
          <el-col :span="12">
            <el-form-item label="教室" prop="classroomId">
              <el-select v-model="form.classroomId" filterable style="width: 100%">
                <el-option v-for="item in formClassrooms" :key="item.id" :label="item.name" :value="item.id" />
              </el-select>
            </el-form-item>
          </el-col>
        </el-row>
        <el-row :gutter="16">
          <el-col :span="12">
            <el-form-item label="状态" prop="status">
              <el-select v-model="form.status" filterable allow-create default-first-option style="width: 100%">
                <el-option v-for="(text, key) in SESSION_STATUS" :key="key" :label="text" :value="key" />
              </el-select>
            </el-form-item>
          </el-col>
          <el-col :span="12">
            <el-form-item label="课题"><el-input v-model="form.topic" maxlength="200" /></el-form-item>
          </el-col>
        </el-row>
      </el-form>
      <template #footer>
        <el-button @click="formVisible = false">取消</el-button>
        <el-button type="primary" :loading="saving" @click="save">保存</el-button>
      </template>
    </el-dialog>

    <el-dialog v-model="generateVisible" title="按课表生成课次" width="540px" destroy-on-close>
      <el-form ref="generateFormRef" :model="generateForm" :rules="generateRules" label-width="100px">
        <el-form-item label="学校" prop="schoolId">
          <el-select v-model="generateForm.schoolId" filterable style="width: 100%" @change="generateForm.termId = ''; generateForm.teachingClassId = ''">
            <el-option v-for="item in schools" :key="item.id" :label="item.name" :value="item.id" />
          </el-select>
        </el-form-item>
        <el-form-item label="学期" prop="termId">
          <el-select v-model="generateForm.termId" filterable style="width: 100%" @change="generateForm.teachingClassId = ''">
            <el-option v-for="item in genTerms" :key="item.id" :label="item.name" :value="item.id" />
          </el-select>
        </el-form-item>
        <el-form-item label="教学班">
          <el-select v-model="generateForm.teachingClassId" placeholder="留空生成全部教学班" clearable filterable style="width: 100%">
            <el-option v-for="item in genClasses" :key="item.id" :label="item.name" :value="item.id" />
          </el-select>
        </el-form-item>
      </el-form>
      <el-alert type="info" :closable="false" show-icon
        title="按学期的课表逐周生成实际课次，已生成的组合自动跳过，可重复执行补齐。" />
      <template #footer>
        <el-button @click="generateVisible = false">取消</el-button>
        <el-button type="primary" :loading="generating" @click="generate">生成</el-button>
      </template>
    </el-dialog>
  </div>
</template>

<script setup lang="ts">
import { computed, onMounted, reactive, ref } from 'vue'
import { ElMessage, ElMessageBox, type FormInstance, type FormRules } from 'element-plus'
import {
  getSessionsApi, saveSessionApi, deleteSessionApi, generateSessionsApi,
  type SchoolClassSessionDto, type SchoolClassSessionQuery
} from '@/api/school-teaching-operation'
import { getTeachingClassesApi, type SchoolTeachingClassDto } from '@/api/school-teaching'
import {
  loadSchoolOptions, getTermsApi, getTeachersApi, getClassroomsApi,
  type SchoolDto, type SchoolTermDto, type SchoolTeacherDto, type SchoolClassroomDto
} from '@/api/school-base'
import { statusTextIn, statusTagIn } from '@/views/erp/purchase/shared'
import EmptyState from '@/components/common/EmptyState.vue'
import ErrorState from '@/components/common/ErrorState.vue'

/** Core 服务层 Normalize 大写后仅强校验非空；SCHEDULED/CANCELLED 为生成与冲突判定固定值 */
const SESSION_STATUS: Record<string, string> = {
  SCHEDULED: '未上课', COMPLETED: '已完成', CANCELLED: '已取消'
}

const query = reactive<SchoolClassSessionQuery>({
  pageIndex: 1, pageSize: 20, schoolId: undefined, termId: undefined,
  teachingClassId: undefined, date: undefined, status: undefined
})
const items = ref<SchoolClassSessionDto[]>([])
const total = ref(0)
const loading = ref(false)
const loadError = ref(false)
const schools = ref<SchoolDto[]>([])
const terms = ref<SchoolTermDto[]>([])
const teachers = ref<SchoolTeacherDto[]>([])
const classrooms = ref<SchoolClassroomDto[]>([])
const classes = ref<SchoolTeachingClassDto[]>([])

const formVisible = ref(false)
const saving = ref(false)
const formRef = ref<FormInstance>()
const form = reactive<{
  id?: string | null; schoolId: string; termId: string; teachingClassId: string;
  sessionDate: string; teacherId: string; classroomId: string;
  startSection: number; endSection: number; status: string; topic: string
}>({
  id: null, schoolId: '', termId: '', teachingClassId: '', sessionDate: '',
  teacherId: '', classroomId: '', startSection: 1, endSection: 2, status: 'SCHEDULED', topic: ''
})

const formRules: FormRules = {
  schoolId: [{ required: true, message: '请选择学校', trigger: 'change' }],
  termId: [{ required: true, message: '请选择学期', trigger: 'change' }],
  teachingClassId: [{ required: true, message: '请选择教学班', trigger: 'change' }],
  sessionDate: [{ required: true, message: '请选择上课日期', trigger: 'change' }],
  teacherId: [{ required: true, message: '请选择教师', trigger: 'change' }],
  classroomId: [{ required: true, message: '请选择教室', trigger: 'change' }],
  status: [{ required: true, message: '请填写状态', trigger: 'change' }]
}

const generateVisible = ref(false)
const generating = ref(false)
const generateFormRef = ref<FormInstance>()
const generateForm = reactive<{ schoolId: string; termId: string; teachingClassId?: string | null }>({
  schoolId: '', termId: '', teachingClassId: null
})
const generateRules: FormRules = {
  schoolId: [{ required: true, message: '请选择学校', trigger: 'change' }],
  termId: [{ required: true, message: '请选择学期', trigger: 'change' }]
}

const termOptions = computed(() => terms.value.filter(item => !query.schoolId || item.schoolId === query.schoolId))
const classOptions = computed(() => classes.value.filter(item => !query.schoolId || item.schoolId === query.schoolId))
const formTerms = computed(() => terms.value.filter(item => item.schoolId === form.schoolId))
const formClasses = computed(() => classes.value.filter(item => item.schoolId === form.schoolId && item.termId === form.termId))
const formTeachers = computed(() => teachers.value.filter(item => item.schoolId === form.schoolId && item.enabled))
const formClassrooms = computed(() => classrooms.value.filter(item => item.schoolId === form.schoolId && item.enabled))
const genTerms = computed(() => terms.value.filter(item => item.schoolId === generateForm.schoolId))
const genClasses = computed(() => classes.value.filter(item => item.schoolId === generateForm.schoolId && item.termId === generateForm.termId))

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
  form.teacherId = ''
  form.classroomId = ''
}

/** 教学班确定后锁定其学期上下文，教师默认带入任课教师 */
function onFormClassChange() {
  const cls = classes.value.find(item => item.id === form.teachingClassId)
  if (cls && !form.teacherId) form.teacherId = cls.teacherId
}

async function loadData() {
  loading.value = true
  loadError.value = false
  try {
    const result = await getSessionsApi({
      ...query,
      schoolId: query.schoolId || undefined, termId: query.termId || undefined,
      teachingClassId: query.teachingClassId || undefined, date: query.date || undefined,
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
  query.schoolId = undefined
  query.termId = undefined
  query.teachingClassId = undefined
  query.date = undefined
  query.status = undefined
  search()
}

function openForm(row?: SchoolClassSessionDto) {
  form.id = row?.id ?? null
  form.schoolId = row?.schoolId ?? ''
  form.termId = row?.termId ?? ''
  form.teachingClassId = row?.teachingClassId ?? ''
  form.sessionDate = row?.sessionDate ?? ''
  form.teacherId = row?.teacherId ?? ''
  form.classroomId = row?.classroomId ?? ''
  form.startSection = row?.startSection ?? 1
  form.endSection = row?.endSection ?? 2
  form.status = row?.status ?? 'SCHEDULED'
  form.topic = row?.topic ?? ''
  formVisible.value = true
}

async function save() {
  if (!formRef.value || !(await formRef.value.validate())) return
  if (form.endSection < form.startSection) {
    ElMessage.warning('结束节次不能早于开始节次')
    return
  }
  saving.value = true
  try {
    await saveSessionApi({
      id: form.id, schoolId: form.schoolId, termId: form.termId, teachingClassId: form.teachingClassId,
      sessionDate: form.sessionDate, teacherId: form.teacherId, classroomId: form.classroomId,
      startSection: form.startSection, endSection: form.endSection,
      status: form.status.trim().toUpperCase(), sourceType: 'MANUAL',
      topic: form.topic.trim() || null
    })
    formVisible.value = false
    ElMessage.success('课次已保存')
    await loadData()
  } finally {
    saving.value = false
  }
}

async function generate() {
  if (!generateFormRef.value || !(await generateFormRef.value.validate())) return
  generating.value = true
  try {
    const count = await generateSessionsApi({
      schoolId: generateForm.schoolId, termId: generateForm.termId,
      teachingClassId: generateForm.teachingClassId || null
    })
    generateVisible.value = false
    ElMessage.success(count > 0 ? `已生成 ${count} 个课次` : '没有需要生成的课次（均已存在）')
    await loadData()
  } finally {
    generating.value = false
  }
}

async function remove(row: SchoolClassSessionDto) {
  try {
    await ElMessageBox.confirm(`删除 ${row.sessionDate} 的课次？已有考勤记录将被拒绝，可改为取消状态。`, '删除课次', { type: 'warning' })
  } catch { return }
  await deleteSessionApi(row.id)
  ElMessage.success('课次已删除')
  await loadData()
}

onMounted(async () => {
  loadSchoolOptions().then(result => { schools.value = result }).catch(() => { schools.value = [] })
  getTermsApi({ pageIndex: 1, pageSize: 500, enabled: true }).then(result => { terms.value = result.items }).catch(() => { terms.value = [] })
  getTeachersApi({ pageIndex: 1, pageSize: 500, enabled: true }).then(result => { teachers.value = result.items }).catch(() => { teachers.value = [] })
  getClassroomsApi({ pageIndex: 1, pageSize: 500, enabled: true }).then(result => { classrooms.value = result.items }).catch(() => { classrooms.value = [] })
  getTeachingClassesApi({ pageIndex: 1, pageSize: 500 }).then(result => { classes.value = result.items }).catch(() => { classes.value = [] })
  await loadData()
})
</script>

<style scoped lang="scss">
.toolbar { display: flex; gap: 6px; margin: 4px 0 16px; flex-wrap: wrap; }
.pagination { display: flex; justify-content: flex-end; margin-top: 16px; }
.section-range { display: flex; align-items: center; gap: 8px; }
</style>
