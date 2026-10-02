<template>
  <div class="page">
    <header class="page-header">
      <div>
        <h2>行政班管理</h2>
        <p>院系 + 专业 + 年级三维定位行政班，可指派班主任；被学生与教学引用，删除受阻时改为停用</p>
      </div>
      <el-button type="primary" @click="openForm()">新增行政班</el-button>
    </header>

    <div class="toolbar">
      <el-select v-model="query.schoolId" placeholder="全部学校" clearable filterable style="width: 160px" @change="search">
        <el-option v-for="item in schools" :key="item.id" :label="item.name" :value="item.id" />
      </el-select>
      <el-select v-model="query.departmentId" placeholder="全部院系" clearable filterable style="width: 170px" @change="search">
        <el-option v-for="item in departmentOptions" :key="item.id" :label="item.name" :value="item.id" />
      </el-select>
      <el-select v-model="query.majorId" placeholder="全部专业" clearable filterable style="width: 170px" @change="search">
        <el-option v-for="item in majorOptions" :key="item.id" :label="item.name" :value="item.id" />
      </el-select>
      <el-select v-model="query.gradeId" placeholder="全部年级" clearable filterable style="width: 150px" @change="search">
        <el-option v-for="item in grades" :key="item.id" :label="item.name" :value="item.id" />
      </el-select>
      <el-button @click="search">查询</el-button>
      <el-button @click="resetQuery">重置</el-button>
    </div>

    <el-table v-loading="loading" :data="items" border>
      <el-table-column prop="code" label="编码" width="140" />
      <el-table-column prop="name" label="名称" min-width="180" />
      <el-table-column label="学校" min-width="140">
        <template #default="{ row }">{{ schoolLabel(row.schoolId) }}</template>
      </el-table-column>
      <el-table-column label="院系" min-width="150">
        <template #default="{ row }">{{ departmentLabel(row.departmentId) }}</template>
      </el-table-column>
      <el-table-column label="专业" min-width="160">
        <template #default="{ row }">{{ majorLabel(row.majorId) }}</template>
      </el-table-column>
      <el-table-column label="年级" width="110">
        <template #default="{ row }">{{ gradeLabel(row.gradeId) }}</template>
      </el-table-column>
      <el-table-column label="班主任" width="120">
        <template #default="{ row }">{{ teacherLabel(row.advisorTeacherId) }}</template>
      </el-table-column>
      <el-table-column label="启用" width="80" align="center">
        <template #default="{ row }">
          <el-tag :type="row.enabled ? 'success' : 'info'" size="small">{{ row.enabled ? '启用' : '停用' }}</el-tag>
        </template>
      </el-table-column>
      <el-table-column label="操作" width="140" fixed="right">
        <template #default="{ row }">
          <el-button link type="primary" @click="openForm(row as SchoolClassDto)">编辑</el-button>
          <el-button link type="danger" @click="remove(row as SchoolClassDto)">删除</el-button>
        </template>
      </el-table-column>
      <template #empty>
        <ErrorState v-if="loadError" @retry="loadData" />
        <EmptyState v-else description="暂无行政班" />
      </template>
    </el-table>

    <el-pagination v-model:current-page="query.pageIndex" v-model:page-size="query.pageSize"
      :total="total" :page-sizes="[10, 20, 50]" layout="total, sizes, prev, pager, next"
      class="pagination" @current-change="loadData" @size-change="loadData" />

    <el-dialog v-model="formVisible" :title="form.id ? '编辑行政班' : '新增行政班'" width="620px" destroy-on-close>
      <el-form ref="formRef" :model="form" :rules="formRules" label-width="90px">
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
              <el-select v-model="form.majorId" filterable style="width: 100%">
                <el-option v-for="item in formMajors" :key="item.id" :label="item.name" :value="item.id" />
              </el-select>
            </el-form-item>
          </el-col>
          <el-col :span="12">
            <el-form-item label="年级" prop="gradeId">
              <el-select v-model="form.gradeId" filterable style="width: 100%">
                <el-option v-for="item in formGrades" :key="item.id" :label="item.name" :value="item.id" />
              </el-select>
            </el-form-item>
          </el-col>
        </el-row>
        <el-row :gutter="16">
          <el-col :span="12">
            <el-form-item label="班主任">
              <el-select v-model="form.advisorTeacherId" filterable clearable style="width: 100%">
                <el-option v-for="item in formTeachers" :key="item.id" :label="item.name" :value="item.id" />
              </el-select>
            </el-form-item>
          </el-col>
          <el-col :span="12">
            <el-form-item label="启用"><el-switch v-model="form.enabled" /></el-form-item>
          </el-col>
        </el-row>
        <el-row :gutter="16">
          <el-col :span="12">
            <el-form-item label="编码" prop="code"><el-input v-model="form.code" maxlength="40" /></el-form-item>
          </el-col>
          <el-col :span="12">
            <el-form-item label="名称" prop="name"><el-input v-model="form.name" maxlength="150" /></el-form-item>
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
  getSchoolClassesApi, saveSchoolClassApi, deleteSchoolClassApi,
  getSchoolDepartmentsApi, getMajorsApi, getGradesApi, getTeachersApi,
  loadSchoolOptions,
  type SchoolClassDto, type SchoolClassQuery, type SchoolDto,
  type SchoolDepartmentDto, type SchoolMajorDto, type SchoolGradeDto, type SchoolTeacherDto
} from '@/api/school-base'
import EmptyState from '@/components/common/EmptyState.vue'
import ErrorState from '@/components/common/ErrorState.vue'

const query = reactive<SchoolClassQuery>({ pageIndex: 1, pageSize: 20, keyword: '', schoolId: undefined, departmentId: undefined, majorId: undefined, gradeId: undefined })
const items = ref<SchoolClassDto[]>([])
const total = ref(0)
const loading = ref(false)
const loadError = ref(false)
const schools = ref<SchoolDto[]>([])
const departments = ref<SchoolDepartmentDto[]>([])
const majors = ref<SchoolMajorDto[]>([])
const grades = ref<SchoolGradeDto[]>([])
const teachers = ref<SchoolTeacherDto[]>([])

const formVisible = ref(false)
const saving = ref(false)
const formRef = ref<FormInstance>()
const form = reactive<{ id?: string | null; schoolId: string; departmentId: string; majorId: string; gradeId: string; advisorTeacherId: string | null; code: string; name: string; enabled: boolean }>({
  id: null, schoolId: '', departmentId: '', majorId: '', gradeId: '', advisorTeacherId: null, code: '', name: '', enabled: true
})

const formRules: FormRules = {
  schoolId: [{ required: true, message: '请选择学校', trigger: 'change' }],
  departmentId: [{ required: true, message: '请选择院系', trigger: 'change' }],
  majorId: [{ required: true, message: '请选择专业', trigger: 'change' }],
  gradeId: [{ required: true, message: '请选择年级', trigger: 'change' }],
  code: [{ required: true, message: '请填写编码', trigger: 'blur' }],
  name: [{ required: true, message: '请填写名称', trigger: 'blur' }]
}

const departmentOptions = computed(() =>
  departments.value.filter(item => !query.schoolId || item.schoolId === query.schoolId))

const majorOptions = computed(() =>
  majors.value.filter(item => (!query.schoolId || item.schoolId === query.schoolId) &&
    (!query.departmentId || item.departmentId === query.departmentId)))

const formDepartments = computed(() => departments.value.filter(item => item.schoolId === form.schoolId))
const formMajors = computed(() => majors.value.filter(item => item.schoolId === form.schoolId && item.departmentId === form.departmentId))
const formGrades = computed(() => grades.value.filter(item => item.schoolId === form.schoolId))
const formTeachers = computed(() => teachers.value.filter(item => item.schoolId === form.schoolId))

function schoolLabel(id?: string | null): string {
  if (!id) return '—'
  return schools.value.find(item => item.id === id)?.name || id
}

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

function teacherLabel(id?: string | null): string {
  if (!id) return '—'
  return teachers.value.find(item => item.id === id)?.name || id
}

function onSchoolChange() {
  form.departmentId = ''
  form.majorId = ''
  form.gradeId = ''
  form.advisorTeacherId = null
}

function onDepartmentChange() {
  form.majorId = ''
}

async function loadData() {
  loading.value = true
  loadError.value = false
  try {
    const result = await getSchoolClassesApi({
      ...query, keyword: query.keyword || undefined,
      schoolId: query.schoolId || undefined, departmentId: query.departmentId || undefined,
      majorId: query.majorId || undefined, gradeId: query.gradeId || undefined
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
  search()
}

function openForm(row?: SchoolClassDto) {
  form.id = row?.id ?? null
  form.schoolId = row?.schoolId ?? ''
  form.departmentId = row?.departmentId ?? ''
  form.majorId = row?.majorId ?? ''
  form.gradeId = row?.gradeId ?? ''
  form.advisorTeacherId = row?.advisorTeacherId ?? null
  form.code = row?.code ?? ''
  form.name = row?.name ?? ''
  form.enabled = row?.enabled ?? true
  formVisible.value = true
}

async function save() {
  if (!formRef.value || !(await formRef.value.validate())) return
  saving.value = true
  try {
    await saveSchoolClassApi({
      id: form.id, schoolId: form.schoolId, departmentId: form.departmentId,
      majorId: form.majorId, gradeId: form.gradeId, advisorTeacherId: form.advisorTeacherId || null,
      code: form.code.trim(), name: form.name.trim(), enabled: form.enabled
    })
    formVisible.value = false
    ElMessage.success('行政班已保存')
    await loadData()
  } finally {
    saving.value = false
  }
}

async function remove(row: SchoolClassDto) {
  try {
    await ElMessageBox.confirm(`删除行政班「${row.name}」？已有学生将被拒绝，可改为停用。`, '删除行政班', { type: 'warning' })
  } catch { return }
  await deleteSchoolClassApi(row.id)
  ElMessage.success('行政班已删除')
  await loadData()
}

onMounted(async () => {
  loadSchoolOptions().then(result => { schools.value = result }).catch(() => { schools.value = [] })
  getSchoolDepartmentsApi({ pageIndex: 1, pageSize: 500, enabled: true }).then(result => { departments.value = result.items }).catch(() => { departments.value = [] })
  getMajorsApi({ pageIndex: 1, pageSize: 500, enabled: true }).then(result => { majors.value = result.items }).catch(() => { majors.value = [] })
  getGradesApi({ pageIndex: 1, pageSize: 500, enabled: true }).then(result => { grades.value = result.items }).catch(() => { grades.value = [] })
  getTeachersApi({ pageIndex: 1, pageSize: 500, enabled: true }).then(result => { teachers.value = result.items }).catch(() => { teachers.value = [] })
  await loadData()
})
</script>

<style scoped lang="scss">
.toolbar { display: flex; gap: 8px; margin: 4px 0 16px; }
.pagination { display: flex; justify-content: flex-end; margin-top: 16px; }
</style>
