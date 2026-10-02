<template>
  <div class="page">
    <header class="page-header">
      <div>
        <h2>学生管理</h2>
        <p>学生学籍档案（学号、班级归属、状态）；被成绩、宿舍、资助引用，删除受阻时改为停用</p>
      </div>
      <el-button type="primary" @click="openForm()">新增学生</el-button>
    </header>

    <div class="toolbar">
      <el-select v-model="query.schoolId" placeholder="全部学校" clearable filterable style="width: 150px" @change="search">
        <el-option v-for="item in schools" :key="item.id" :label="item.name" :value="item.id" />
      </el-select>
      <el-select v-model="query.departmentId" placeholder="院系" clearable filterable style="width: 150px" @change="search">
        <el-option v-for="item in departmentOptions" :key="item.id" :label="item.name" :value="item.id" />
      </el-select>
      <el-select v-model="query.majorId" placeholder="专业" clearable filterable style="width: 150px" @change="search">
        <el-option v-for="item in majorOptions" :key="item.id" :label="item.name" :value="item.id" />
      </el-select>
      <el-select v-model="query.gradeId" placeholder="年级" clearable filterable style="width: 130px" @change="search">
        <el-option v-for="item in gradeOptions" :key="item.id" :label="item.name" :value="item.id" />
      </el-select>
      <el-select v-model="query.classId" placeholder="班级" clearable filterable style="width: 150px" @change="search">
        <el-option v-for="item in classOptions" :key="item.id" :label="item.name" :value="item.id" />
      </el-select>
      <el-select v-model="query.status" placeholder="状态" clearable style="width: 110px" @change="search">
        <el-option v-for="item in STUDENT_STATUSES" :key="item.value" :label="item.label" :value="item.value" />
      </el-select>
      <el-input v-model="query.keyword" placeholder="学号 / 姓名" clearable style="width: 160px" @keyup.enter="search" />
      <el-button @click="search">查询</el-button>
      <el-button @click="resetQuery">重置</el-button>
    </div>

    <el-table v-loading="loading" :data="items" border>
      <el-table-column prop="studentNo" label="学号" width="130" />
      <el-table-column prop="name" label="姓名" width="100" />
      <el-table-column prop="gender" label="性别" width="65" align="center">
        <template #default="{ row }">{{ row.gender || '—' }}</template>
      </el-table-column>
      <el-table-column label="院系" min-width="140">
        <template #default="{ row }">{{ departmentLabel(row.departmentId) }}</template>
      </el-table-column>
      <el-table-column label="专业" min-width="150">
        <template #default="{ row }">{{ majorLabel(row.majorId) }}</template>
      </el-table-column>
      <el-table-column label="年级" width="100">
        <template #default="{ row }">{{ gradeLabel(row.gradeId) }}</template>
      </el-table-column>
      <el-table-column label="班级" min-width="140">
        <template #default="{ row }">{{ classLabel(row.classId) }}</template>
      </el-table-column>
      <el-table-column prop="enrollmentYear" label="入学年" width="85" align="center" />
      <el-table-column label="状态" width="90">
        <template #default="{ row }">{{ dictLabel(STUDENT_STATUSES, row.status) }}</template>
      </el-table-column>
      <el-table-column label="启用" width="75" align="center">
        <template #default="{ row }">
          <el-tag :type="row.enabled ? 'success' : 'info'" size="small">{{ row.enabled ? '启用' : '停用' }}</el-tag>
        </template>
      </el-table-column>
      <el-table-column label="操作" width="140" fixed="right">
        <template #default="{ row }">
          <el-button link type="primary" @click="openForm(row as SchoolStudentDto)">编辑</el-button>
          <el-button link type="danger" @click="remove(row as SchoolStudentDto)">删除</el-button>
        </template>
      </el-table-column>
      <template #empty>
        <ErrorState v-if="loadError" @retry="loadData" />
        <EmptyState v-else description="暂无学生" />
      </template>
    </el-table>

    <el-pagination v-model:current-page="query.pageIndex" v-model:page-size="query.pageSize"
      :total="total" :page-sizes="[10, 20, 50]" layout="total, sizes, prev, pager, next"
      class="pagination" @current-change="loadData" @size-change="loadData" />

    <el-dialog v-model="formVisible" :title="form.id ? '编辑学生' : '新增学生'" width="680px" destroy-on-close>
      <el-form ref="formRef" :model="form" :rules="formRules" label-width="100px">
        <el-row :gutter="16">
          <el-col :span="12">
            <el-form-item label="学校" prop="schoolId">
              <el-select v-model="form.schoolId" filterable style="width: 100%" @change="onSchoolChange">
                <el-option v-for="item in schools" :key="item.id" :label="item.name" :value="item.id" />
              </el-select>
            </el-form-item>
          </el-col>
          <el-col :span="12">
            <el-form-item label="院系" prop="departmentId">
              <el-select v-model="form.departmentId" filterable style="width: 100%" @change="onDepartmentChange">
                <el-option v-for="item in formDepartments" :key="item.id" :label="item.name" :value="item.id" />
              </el-select>
            </el-form-item>
          </el-col>
        </el-row>
        <el-row :gutter="16">
          <el-col :span="12">
            <el-form-item label="专业" prop="majorId">
              <el-select v-model="form.majorId" filterable style="width: 100%" @change="onMajorChange">
                <el-option v-for="item in formMajors" :key="item.id" :label="item.name" :value="item.id" />
              </el-select>
            </el-form-item>
          </el-col>
          <el-col :span="12">
            <el-form-item label="年级" prop="gradeId">
              <el-select v-model="form.gradeId" filterable style="width: 100%" @change="onGradeChange">
                <el-option v-for="item in formGrades" :key="item.id" :label="item.name" :value="item.id" />
              </el-select>
            </el-form-item>
          </el-col>
        </el-row>
        <el-form-item label="行政班" prop="classId">
          <el-select v-model="form.classId" filterable style="width: 100%">
            <el-option v-for="item in formClasses" :key="item.id" :label="item.name" :value="item.id" />
          </el-select>
        </el-form-item>
        <el-row :gutter="16">
          <el-col :span="12">
            <el-form-item label="学号" prop="studentNo"><el-input v-model="form.studentNo" maxlength="40" /></el-form-item>
          </el-col>
          <el-col :span="12">
            <el-form-item label="姓名" prop="name"><el-input v-model="form.name" maxlength="100" /></el-form-item>
          </el-col>
        </el-row>
        <el-row :gutter="16">
          <el-col :span="8">
            <el-form-item label="性别">
              <el-select v-model="form.gender" clearable style="width: 100%">
                <el-option label="男" value="男" />
                <el-option label="女" value="女" />
              </el-select>
            </el-form-item>
          </el-col>
          <el-col :span="8">
            <el-form-item label="入学年份" prop="enrollmentYear">
              <el-input-number v-model="form.enrollmentYear" :min="1900" :max="3000" controls-position="right" style="width: 100%" />
            </el-form-item>
          </el-col>
          <el-col :span="8">
            <el-form-item label="状态" prop="status">
              <el-select v-model="form.status" style="width: 100%">
                <el-option v-for="item in STUDENT_STATUSES" :key="item.value" :label="item.label" :value="item.value" />
              </el-select>
            </el-form-item>
          </el-col>
        </el-row>
        <el-row :gutter="16">
          <el-col :span="12">
            <el-form-item label="入学日期">
              <el-date-picker v-model="form.enrollmentDate" type="date" value-format="YYYY-MM-DD" style="width: 100%" />
            </el-form-item>
          </el-col>
          <el-col :span="12">
            <el-form-item label="毕业日期">
              <el-date-picker v-model="form.graduationDate" type="date" value-format="YYYY-MM-DD" style="width: 100%" />
            </el-form-item>
          </el-col>
        </el-row>
        <el-form-item label="启用"><el-switch v-model="form.enabled" /></el-form-item>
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
  getStudentsApi, saveStudentApi, deleteStudentApi,
  getSchoolDepartmentsApi, getMajorsApi, getGradesApi, getSchoolClassesApi,
  loadSchoolOptions, STUDENT_STATUSES, dictLabel,
  type SchoolStudentDto, type SchoolStudentQuery, type SchoolDto,
  type SchoolDepartmentDto, type SchoolMajorDto, type SchoolGradeDto, type SchoolClassDto
} from '@/api/school-base'
import EmptyState from '@/components/common/EmptyState.vue'
import ErrorState from '@/components/common/ErrorState.vue'

const query = reactive<SchoolStudentQuery>({ pageIndex: 1, pageSize: 20, keyword: '', schoolId: undefined, departmentId: undefined, majorId: undefined, gradeId: undefined, classId: undefined, status: '' })
const items = ref<SchoolStudentDto[]>([])
const total = ref(0)
const loading = ref(false)
const loadError = ref(false)
const schools = ref<SchoolDto[]>([])
const departments = ref<SchoolDepartmentDto[]>([])
const majors = ref<SchoolMajorDto[]>([])
const grades = ref<SchoolGradeDto[]>([])
const classes = ref<SchoolClassDto[]>([])

const formVisible = ref(false)
const saving = ref(false)
const formRef = ref<FormInstance>()
const form = reactive<{
  id?: string | null; schoolId: string; departmentId: string; majorId: string; gradeId: string; classId: string;
  studentNo: string; name: string; gender: string; enrollmentYear: number;
  enrollmentDate: string | null; graduationDate: string | null; status: string; enabled: boolean
}>({
  id: null, schoolId: '', departmentId: '', majorId: '', gradeId: '', classId: '',
  studentNo: '', name: '', gender: '', enrollmentYear: new Date().getFullYear(),
  enrollmentDate: null, graduationDate: null, status: 'ACTIVE', enabled: true
})

const formRules: FormRules = {
  schoolId: [{ required: true, message: '请选择学校', trigger: 'change' }],
  departmentId: [{ required: true, message: '请选择院系', trigger: 'change' }],
  majorId: [{ required: true, message: '请选择专业', trigger: 'change' }],
  gradeId: [{ required: true, message: '请选择年级', trigger: 'change' }],
  classId: [{ required: true, message: '请选择行政班（须与院系/专业/年级匹配）', trigger: 'change' }],
  studentNo: [{ required: true, message: '请填写学号', trigger: 'blur' }],
  name: [{ required: true, message: '请填写姓名', trigger: 'blur' }],
  enrollmentYear: [{ required: true, message: '请填写入学年份', trigger: 'blur' }],
  status: [{ required: true, message: '请选择状态', trigger: 'change' }]
}

const departmentOptions = computed(() =>
  departments.value.filter(item => !query.schoolId || item.schoolId === query.schoolId))

const majorOptions = computed(() =>
  majors.value.filter(item => (!query.schoolId || item.schoolId === query.schoolId) &&
    (!query.departmentId || item.departmentId === query.departmentId)))

const gradeOptions = computed(() =>
  grades.value.filter(item => !query.schoolId || item.schoolId === query.schoolId))

const classOptions = computed(() =>
  classes.value.filter(item => (!query.schoolId || item.schoolId === query.schoolId) &&
    (!query.departmentId || item.departmentId === query.departmentId) &&
    (!query.majorId || item.majorId === query.majorId) &&
    (!query.gradeId || item.gradeId === query.gradeId)))

const formDepartments = computed(() => departments.value.filter(item => item.schoolId === form.schoolId))
const formMajors = computed(() => majors.value.filter(item => item.schoolId === form.schoolId && item.departmentId === form.departmentId))
const formGrades = computed(() => grades.value.filter(item => item.schoolId === form.schoolId))
const formClasses = computed(() => classes.value.filter(item =>
  item.schoolId === form.schoolId && item.departmentId === form.departmentId &&
  item.majorId === form.majorId && item.gradeId === form.gradeId && item.enabled))

function departmentLabel(id?: string | null): string {
  if (!id) return '—'
  return departments.value.find(item => item.id === id)?.name || id
}

function majorLabel(id?: string | null): string {
  if (!id) return '—'
  return majors.value.find(item => item.id === id)?.name || id
}

function gradeLabel(id?: string | null): string {
  if (!id) return '—'
  return grades.value.find(item => item.id === id)?.name || id
}

function classLabel(id?: string | null): string {
  if (!id) return '—'
  return classes.value.find(item => item.id === id)?.name || id
}

function onSchoolChange() {
  form.departmentId = ''
  onDepartmentChange()
}

function onDepartmentChange() {
  form.majorId = ''
  onMajorChange()
}

function onMajorChange() {
  form.gradeId = ''
  onGradeChange()
}

function onGradeChange() {
  form.classId = ''
}

async function loadData() {
  loading.value = true
  loadError.value = false
  try {
    const result = await getStudentsApi({
      ...query, keyword: query.keyword || undefined,
      schoolId: query.schoolId || undefined, departmentId: query.departmentId || undefined,
      majorId: query.majorId || undefined, gradeId: query.gradeId || undefined,
      classId: query.classId || undefined, status: query.status || undefined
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
  query.departmentId = undefined
  query.majorId = undefined
  query.gradeId = undefined
  query.classId = undefined
  query.status = ''
  query.keyword = ''
  search()
}

function openForm(row?: SchoolStudentDto) {
  form.id = row?.id ?? null
  form.schoolId = row?.schoolId ?? ''
  form.departmentId = row?.departmentId ?? ''
  form.majorId = row?.majorId ?? ''
  form.gradeId = row?.gradeId ?? ''
  form.classId = row?.classId ?? ''
  form.studentNo = row?.studentNo ?? ''
  form.name = row?.name ?? ''
  form.gender = row?.gender ?? ''
  form.enrollmentYear = row?.enrollmentYear ?? new Date().getFullYear()
  form.enrollmentDate = row?.enrollmentDate ?? null
  form.graduationDate = row?.graduationDate ?? null
  form.status = row?.status ?? 'ACTIVE'
  form.enabled = row?.enabled ?? true
  formVisible.value = true
}

async function save() {
  if (!formRef.value || !(await formRef.value.validate())) return
  if (form.graduationDate && form.enrollmentDate && form.graduationDate < form.enrollmentDate) {
    ElMessage.warning('毕业日期不能早于入学日期')
    return
  }
  saving.value = true
  try {
    await saveStudentApi({
      id: form.id, schoolId: form.schoolId, departmentId: form.departmentId,
      majorId: form.majorId, gradeId: form.gradeId, classId: form.classId,
      studentNo: form.studentNo.trim(), name: form.name.trim(), gender: form.gender || null,
      enrollmentYear: form.enrollmentYear, enrollmentDate: form.enrollmentDate || null,
      graduationDate: form.graduationDate || null, status: form.status, enabled: form.enabled
    })
    formVisible.value = false
    ElMessage.success('学生已保存')
    await loadData()
  } finally {
    saving.value = false
  }
}

async function remove(row: SchoolStudentDto) {
  try {
    await ElMessageBox.confirm(`删除学生「${row.name}」？已有成绩、宿舍、资助等记录将被拒绝，可改为停用。`, '删除学生', { type: 'warning' })
  } catch { return }
  await deleteStudentApi(row.id)
  ElMessage.success('学生已删除')
  await loadData()
}

onMounted(async () => {
  loadSchoolOptions().then(result => { schools.value = result }).catch(() => { schools.value = [] })
  getSchoolDepartmentsApi({ pageIndex: 1, pageSize: 500, enabled: true }).then(result => { departments.value = result.items }).catch(() => { departments.value = [] })
  getMajorsApi({ pageIndex: 1, pageSize: 500, enabled: true }).then(result => { majors.value = result.items }).catch(() => { majors.value = [] })
  getGradesApi({ pageIndex: 1, pageSize: 500, enabled: true }).then(result => { grades.value = result.items }).catch(() => { grades.value = [] })
  getSchoolClassesApi({ pageIndex: 1, pageSize: 500, enabled: true }).then(result => { classes.value = result.items }).catch(() => { classes.value = [] })
  await loadData()
})
</script>

<style scoped lang="scss">
.toolbar { display: flex; gap: 6px; margin: 4px 0 16px; flex-wrap: wrap; }
.pagination { display: flex; justify-content: flex-end; margin-top: 16px; }
</style>
