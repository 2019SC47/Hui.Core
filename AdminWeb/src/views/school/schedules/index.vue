<template>
  <div class="page">
    <header class="page-header">
      <div>
        <h2>排课管理</h2>
        <p>教学班的周次 / 星期 / 节次安排；教师、教室、教学班三方时段冲突由 Core 保存时校验</p>
      </div>
      <el-button type="primary" @click="openForm()">新增排课</el-button>
    </header>

    <div class="toolbar">
      <el-select v-model="query.schoolId" placeholder="全部学校" clearable filterable style="width: 170px" @change="onSchoolFilterChange">
        <el-option v-for="item in schools" :key="item.id" :label="item.name" :value="item.id" />
      </el-select>
      <el-select v-model="query.termId" placeholder="全部学期" clearable filterable style="width: 180px" @change="search">
        <el-option v-for="item in termOptions" :key="item.id" :label="item.name" :value="item.id" />
      </el-select>
      <el-select v-model="query.teachingClassId" placeholder="全部教学班" clearable filterable style="width: 200px" @change="search">
        <el-option v-for="item in teachingClassOptions" :key="item.id" :label="item.name" :value="item.id" />
      </el-select>
      <el-select v-model="query.dayOfWeek" placeholder="全部星期" clearable style="width: 120px" @change="search">
        <el-option v-for="item in DAY_OF_WEEK" :key="item.value" :label="item.label" :value="item.value" />
      </el-select>
      <el-button @click="search">查询</el-button>
      <el-button @click="resetQuery">重置</el-button>
    </div>

    <el-table v-loading="loading" :data="items" border>
      <el-table-column label="学期" min-width="140">
        <template #default="{ row }">{{ termLabel(row.termId) }}</template>
      </el-table-column>
      <el-table-column label="教学班" min-width="170">
        <template #default="{ row }">{{ teachingClassLabel(row.teachingClassId) }}</template>
      </el-table-column>
      <el-table-column label="教师" width="110">
        <template #default="{ row }">{{ teacherLabel(row.teacherId) }}</template>
      </el-table-column>
      <el-table-column label="教室" min-width="150">
        <template #default="{ row }">{{ classroomLabel(row.classroomId) }}</template>
      </el-table-column>
      <el-table-column label="星期" width="90" align="center">
        <template #default="{ row }">{{ dayLabel(row.dayOfWeek) }}</template>
      </el-table-column>
      <el-table-column label="节次" width="90" align="center">
        <template #default="{ row }">{{ row.startSection }}-{{ row.endSection }}</template>
      </el-table-column>
      <el-table-column label="周次" width="100" align="center">
        <template #default="{ row }">{{ row.startWeek }}-{{ row.endWeek }}</template>
      </el-table-column>
      <el-table-column label="操作" width="140" fixed="right">
        <template #default="{ row }">
          <el-button link type="primary" @click="openForm(row as SchoolScheduleDto)">编辑</el-button>
          <el-button link type="danger" @click="remove(row as SchoolScheduleDto)">删除</el-button>
        </template>
      </el-table-column>
      <template #empty>
        <ErrorState v-if="loadError" @retry="loadData" />
        <EmptyState v-else description="暂无排课记录" />
      </template>
    </el-table>

    <el-pagination v-model:current-page="query.pageIndex" v-model:page-size="query.pageSize"
      :total="total" :page-sizes="[10, 20, 50]" layout="total, sizes, prev, pager, next"
      class="pagination" @current-change="loadData" @size-change="loadData" />

    <el-dialog v-model="formVisible" :title="form.id ? '编辑排课' : '新增排课'" width="680px" destroy-on-close>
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
          <el-select v-model="form.teachingClassId" filterable style="width: 100%" @change="onTeachingClassChange">
            <el-option v-for="item in formTeachingClasses" :key="item.id"
              :label="`${item.name}（${teacherLabel(item.teacherId)}）`" :value="item.id" />
          </el-select>
        </el-form-item>
        <el-row :gutter="16">
          <el-col :span="12">
            <el-form-item label="任课教师">
              <!-- Core 强制排课教师 = 教学班任课教师，此处只读展示 -->
              <el-input :model-value="teacherLabel(form.teacherId)" disabled />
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
          <el-col :span="8">
            <el-form-item label="星期" prop="dayOfWeek">
              <el-select v-model="form.dayOfWeek" style="width: 100%">
                <el-option v-for="item in DAY_OF_WEEK" :key="item.value" :label="item.label" :value="item.value" />
              </el-select>
            </el-form-item>
          </el-col>
          <el-col :span="8">
            <el-form-item label="开始节" prop="startSection">
              <el-input-number v-model="form.startSection" :min="1" :max="30" controls-position="right" style="width: 100%" />
            </el-form-item>
          </el-col>
          <el-col :span="8">
            <el-form-item label="结束节" prop="endSection">
              <el-input-number v-model="form.endSection" :min="1" :max="30" controls-position="right" style="width: 100%" />
            </el-form-item>
          </el-col>
        </el-row>
        <el-row :gutter="16">
          <el-col :span="12">
            <el-form-item label="开始周" prop="startWeek">
              <el-input-number v-model="form.startWeek" :min="1" :max="60" controls-position="right" style="width: 100%" />
            </el-form-item>
          </el-col>
          <el-col :span="12">
            <el-form-item label="结束周" prop="endWeek">
              <el-input-number v-model="form.endWeek" :min="1" :max="60" controls-position="right" style="width: 100%" />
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
import { computed, onMounted, reactive, ref } from 'vue'
import { ElMessage, ElMessageBox, type FormInstance, type FormRules } from 'element-plus'
import {
  getSchedulesApi, saveScheduleApi, deleteScheduleApi,
  type SchoolScheduleDto, type SchoolScheduleQuery
} from '@/api/school-teaching'
import {
  loadSchoolOptions, getTermsApi, getTeachersApi, getClassroomsApi,
  type SchoolDto, type SchoolTermDto, type SchoolTeacherDto, type SchoolClassroomDto
} from '@/api/school-base'
import { getTeachingClassesApi, type SchoolTeachingClassDto } from '@/api/school-teaching'
import EmptyState from '@/components/common/EmptyState.vue'
import ErrorState from '@/components/common/ErrorState.vue'

const DAY_OF_WEEK = [
  { value: 1, label: '周一' }, { value: 2, label: '周二' }, { value: 3, label: '周三' },
  { value: 4, label: '周四' }, { value: 5, label: '周五' }, { value: 6, label: '周六' }, { value: 7, label: '周日' }
]

function dayLabel(day: number): string {
  return DAY_OF_WEEK.find(item => item.value === day)?.label || String(day)
}

const query = reactive<SchoolScheduleQuery>({
  pageIndex: 1, pageSize: 20, schoolId: undefined, termId: undefined,
  teachingClassId: undefined, dayOfWeek: undefined
})
const items = ref<SchoolScheduleDto[]>([])
const total = ref(0)
const loading = ref(false)
const loadError = ref(false)
const schools = ref<SchoolDto[]>([])
const terms = ref<SchoolTermDto[]>([])
const teachers = ref<SchoolTeacherDto[]>([])
const classrooms = ref<SchoolClassroomDto[]>([])
const teachingClasses = ref<SchoolTeachingClassDto[]>([])

const formVisible = ref(false)
const saving = ref(false)
const formRef = ref<FormInstance>()
const form = reactive<{
  id?: string | null; schoolId: string; termId: string; teachingClassId: string; teacherId: string;
  classroomId: string; dayOfWeek: number; startSection: number; endSection: number; startWeek: number; endWeek: number
}>({
  id: null, schoolId: '', termId: '', teachingClassId: '', teacherId: '',
  classroomId: '', dayOfWeek: 1, startSection: 1, endSection: 2, startWeek: 1, endWeek: 18
})

const formRules: FormRules = {
  schoolId: [{ required: true, message: '请选择学校', trigger: 'change' }],
  termId: [{ required: true, message: '请选择学期', trigger: 'change' }],
  teachingClassId: [{ required: true, message: '请选择教学班', trigger: 'change' }],
  classroomId: [{ required: true, message: '请选择教室', trigger: 'change' }],
  dayOfWeek: [{ required: true, message: '请选择星期', trigger: 'change' }]
}

const termOptions = computed(() => terms.value.filter(item => !query.schoolId || item.schoolId === query.schoolId))
const teachingClassOptions = computed(() => teachingClasses.value.filter(item => !query.schoolId || item.schoolId === query.schoolId))

const formTerms = computed(() => terms.value.filter(item => item.schoolId === form.schoolId))
const formTeachingClasses = computed(() => teachingClasses.value.filter(item => item.schoolId === form.schoolId && item.termId === form.termId))
const formClassrooms = computed(() => classrooms.value.filter(item => item.schoolId === form.schoolId && item.enabled))

function termLabel(id?: string | null): string {
  if (!id) return '—'
  return terms.value.find(item => item.id === id)?.name || id
}

function teachingClassLabel(id?: string | null): string {
  if (!id) return '—'
  return teachingClasses.value.find(item => item.id === id)?.name || id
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

/** 选中教学班即锁定任课教师（Core 要求排课教师与任课教师一致） */
function onTeachingClassChange() {
  const teachingClass = teachingClasses.value.find(item => item.id === form.teachingClassId)
  form.teacherId = teachingClass?.teacherId ?? ''
}

async function loadData() {
  loading.value = true
  loadError.value = false
  try {
    const result = await getSchedulesApi({
      ...query,
      schoolId: query.schoolId || undefined, termId: query.termId || undefined,
      teachingClassId: query.teachingClassId || undefined, dayOfWeek: query.dayOfWeek || undefined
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
  query.dayOfWeek = undefined
  search()
}

function openForm(row?: SchoolScheduleDto) {
  form.id = row?.id ?? null
  form.schoolId = row?.schoolId ?? ''
  form.termId = row?.termId ?? ''
  form.teachingClassId = row?.teachingClassId ?? ''
  form.teacherId = row?.teacherId ?? ''
  form.classroomId = row?.classroomId ?? ''
  form.dayOfWeek = row?.dayOfWeek ?? 1
  form.startSection = row?.startSection ?? 1
  form.endSection = row?.endSection ?? 2
  form.startWeek = row?.startWeek ?? 1
  form.endWeek = row?.endWeek ?? 18
  formVisible.value = true
}

async function save() {
  if (!formRef.value || !(await formRef.value.validate())) return
  if (form.endSection < form.startSection) {
    ElMessage.warning('结束节次不能早于开始节次')
    return
  }
  if (form.endWeek < form.startWeek) {
    ElMessage.warning('结束周不能早于开始周')
    return
  }
  saving.value = true
  try {
    await saveScheduleApi({
      id: form.id, schoolId: form.schoolId, termId: form.termId,
      teachingClassId: form.teachingClassId, teacherId: form.teacherId, classroomId: form.classroomId,
      dayOfWeek: form.dayOfWeek, startSection: form.startSection, endSection: form.endSection,
      startWeek: form.startWeek, endWeek: form.endWeek
    })
    formVisible.value = false
    ElMessage.success('排课已保存')
    await loadData()
  } finally {
    saving.value = false
  }
}

async function remove(row: SchoolScheduleDto) {
  try {
    await ElMessageBox.confirm(`删除「${teachingClassLabel(row.teachingClassId)}」${dayLabel(row.dayOfWeek)} ${row.startSection}-${row.endSection} 节的排课？`, '删除排课', { type: 'warning' })
  } catch { return }
  await deleteScheduleApi(row.id)
  ElMessage.success('排课已删除')
  await loadData()
}

onMounted(async () => {
  loadSchoolOptions().then(result => { schools.value = result }).catch(() => { schools.value = [] })
  getTermsApi({ pageIndex: 1, pageSize: 500, enabled: true }).then(result => { terms.value = result.items }).catch(() => { terms.value = [] })
  getTeachersApi({ pageIndex: 1, pageSize: 500, enabled: true }).then(result => { teachers.value = result.items }).catch(() => { teachers.value = [] })
  getClassroomsApi({ pageIndex: 1, pageSize: 500, enabled: true }).then(result => { classrooms.value = result.items }).catch(() => { classrooms.value = [] })
  getTeachingClassesApi({ pageIndex: 1, pageSize: 500 }).then(result => { teachingClasses.value = result.items }).catch(() => { teachingClasses.value = [] })
  await loadData()
})
</script>

<style scoped lang="scss">
.toolbar { display: flex; gap: 6px; margin: 4px 0 16px; flex-wrap: wrap; }
.pagination { display: flex; justify-content: flex-end; margin-top: 16px; }
</style>
