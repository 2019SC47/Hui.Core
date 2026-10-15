<template>
  <div class="page">
    <header class="page-header">
      <div>
        <h2>专业管理</h2>
        <p>院系下设专业与学制；被行政班、学生引用，删除受阻时改为停用</p>
      </div>
      <el-button type="primary" @click="openForm()">新增专业</el-button>
    </header>

    <div class="toolbar">
      <el-select v-model="query.schoolId" placeholder="全部学校" clearable filterable style="width: 180px" @change="onQuerySchoolChange">
        <el-option v-for="item in schools" :key="item.id" :label="item.name" :value="item.id" />
      </el-select>
      <el-select v-model="query.departmentId" placeholder="全部院系" clearable filterable remote
        :remote-method="searchQueryDepartments" :loading="queryDepartmentSearching" style="width: 200px" @change="search">
        <el-option v-for="item in queryDepartmentOptions" :key="item.id" :label="item.name" :value="item.id" />
      </el-select>
      <el-input v-model="query.keyword" placeholder="编码 / 名称关键词" clearable style="width: 200px" @keyup.enter="search" />
      <el-button @click="search">查询</el-button>
      <el-button @click="resetQuery">重置</el-button>
    </div>

    <div style="display:flex;justify-content:flex-end;margin-bottom:8px">
        <GridColumnSetting grid-key="school-majors-index" :columns="columns" @change="columns = $event" />
      </div>
      <el-table v-loading="loading" :data="items" border>
      <el-table-column v-if="isColVisible('学校')" label="学校" min-width="140">
        <template #default="{ row }">{{ schoolLabel(row.schoolId) }}</template>
      </el-table-column>
      <el-table-column v-if="isColVisible('院系')" label="院系" min-width="160">
        <template #default="{ row }">{{ row.departmentName || '—' }}</template>
      </el-table-column>
      <el-table-column v-if="isColVisible('code')" prop="code" label="编码" width="130" />
      <el-table-column prop="name" label="名称" min-width="200" />
      <el-table-column label="层次" width="100">
        <template #default="{ row }">{{ dictLabel(EDUCATION_LEVELS, row.educationLevel) }}</template>
      </el-table-column>
      <el-table-column prop="durationYears" label="学制(年)" width="90" align="center" />
      <el-table-column label="启用" width="80" align="center">
        <template #default="{ row }">
          <el-tag :type="row.enabled ? 'success' : 'info'" size="small">{{ row.enabled ? '启用' : '停用' }}</el-tag>
        </template>
      </el-table-column>
      <el-table-column label="操作" width="140" fixed="right">
        <template #default="{ row }">
          <el-button link type="primary" @click="openForm(row as SchoolMajorDto)">编辑</el-button>
          <el-button link type="danger" @click="remove(row as SchoolMajorDto)">删除</el-button>
        </template>
      </el-table-column>
      <template #empty>
        <ErrorState v-if="loadError" @retry="loadData" />
        <EmptyState v-else description="暂无专业" />
      </template>
    </el-table>

    <PaginationBar
          :page-index="query.pageIndex ?? 1"
          :page-size="query.pageSize ?? 20"
          :total="total"
          @change="handlePageChange"
          @refresh="loadData"
        />

    <el-dialog v-model="formVisible" :title="form.id ? '编辑专业' : '新增专业'" width="560px" destroy-on-close>
      <el-form ref="formRef" :model="form" :rules="formRules" label-width="90px">
        <el-form-item label="学校" prop="schoolId">
          <el-select v-model="form.schoolId" filterable style="width: 100%" @change="onFormSchoolChange">
            <el-option v-for="item in schools" :key="item.id" :label="item.name" :value="item.id" />
          </el-select>
        </el-form-item>
        <el-form-item label="院系" prop="departmentId">
          <el-select v-model="form.departmentId" filterable remote :remote-method="searchFormDepartments"
            :loading="formDepartmentSearching" style="width: 100%">
            <el-option v-for="item in formDepartmentOptions" :key="item.id" :label="item.name" :value="item.id" />
          </el-select>
        </el-form-item>
        <el-form-item label="编码" prop="code"><el-input v-model="form.code" maxlength="40" /></el-form-item>
        <el-form-item label="名称" prop="name"><el-input v-model="form.name" maxlength="150" /></el-form-item>
        <el-form-item label="层次" prop="educationLevel">
          <el-select v-model="form.educationLevel" style="width: 100%">
            <el-option v-for="item in EDUCATION_LEVELS" :key="item.value" :label="item.label" :value="item.value" />
          </el-select>
        </el-form-item>
        <el-form-item label="学制(年)" prop="durationYears">
          <el-input-number v-model="form.durationYears" :min="1" :max="10" controls-position="right" />
        </el-form-item>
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
import GridColumnSetting, { type GridColumnItem } from '@/components/common/GridColumnSetting.vue'
import PaginationBar from '@/components/common/PaginationBar.vue'
import { onMounted, reactive, ref } from 'vue'
import { ElMessage, ElMessageBox, type FormInstance, type FormRules } from 'element-plus'
import {
  getMajorsApi, saveMajorApi, deleteMajorApi,
  getSchoolDepartmentOptionsApi, loadSchoolOptions, EDUCATION_LEVELS, dictLabel,
  type SchoolMajorDto, type SchoolMajorQuery, type SchoolDto, type SchoolOptionDto
} from '@/api/school-base'
import EmptyState from '@/components/common/EmptyState.vue'
import ErrorState from '@/components/common/ErrorState.vue'

const query = reactive<SchoolMajorQuery>({ pageIndex: 1, pageSize: 20, keyword: '', schoolId: undefined, departmentId: undefined })
const items = ref<SchoolMajorDto[]>([])
const total = ref(0)
const loading = ref(false)
const loadError = ref(false)
const schools = ref<SchoolDto[]>([])
const queryDepartmentOptions = ref<SchoolOptionDto[]>([])
const formDepartmentOptions = ref<SchoolOptionDto[]>([])
const queryDepartmentSearching = ref(false)
const formDepartmentSearching = ref(false)

const formVisible = ref(false)
const saving = ref(false)
const formRef = ref<FormInstance>()
const form = reactive<{ id?: string | null; schoolId: string; departmentId: string; code: string; name: string; educationLevel: string; durationYears: number; enabled: boolean }>({
  id: null, schoolId: '', departmentId: '', code: '', name: '', educationLevel: 'UNDERGRADUATE', durationYears: 4, enabled: true
})

const formRules: FormRules = {
  schoolId: [{ required: true, message: '请选择学校', trigger: 'change' }],
  departmentId: [{ required: true, message: '请选择院系', trigger: 'change' }],
  code: [{ required: true, message: '请填写编码', trigger: 'blur' }],
  name: [{ required: true, message: '请填写名称', trigger: 'blur' }],
  educationLevel: [{ required: true, message: '请选择层次', trigger: 'change' }]
}

function schoolLabel(id?: string | null): string {
  if (!id) return '—'
  return schools.value.find(item => item.id === id)?.name || id
}

function mergeById(current: SchoolOptionDto[], incoming: SchoolOptionDto[], selectedId?: string | null) {
  const selected = selectedId ? current.filter(item => item.id === selectedId) : []
  return Array.from(new Map([...selected, ...incoming].map(item => [item.id, item])).values())
}

async function searchQueryDepartments(keyword = '') {
  queryDepartmentSearching.value = true
  try {
    const result = await getSchoolDepartmentOptionsApi({
      pageIndex: 1, pageSize: 30, schoolId: query.schoolId || undefined,
      keyword: keyword.trim() || undefined
    })
    queryDepartmentOptions.value = mergeById(queryDepartmentOptions.value, result.items, query.departmentId)
  } finally {
    queryDepartmentSearching.value = false
  }
}

async function searchFormDepartments(keyword = '') {
  if (!form.schoolId) return
  formDepartmentSearching.value = true
  try {
    const result = await getSchoolDepartmentOptionsApi({
      pageIndex: 1, pageSize: 30, schoolId: form.schoolId,
      keyword: keyword.trim() || undefined
    })
    formDepartmentOptions.value = mergeById(formDepartmentOptions.value, result.items, form.departmentId)
  } finally {
    formDepartmentSearching.value = false
  }
}

function onQuerySchoolChange() {
  query.departmentId = undefined
  queryDepartmentOptions.value = []
  searchQueryDepartments()
  search()
}

function onFormSchoolChange() {
  form.departmentId = ''
  formDepartmentOptions.value = []
  searchFormDepartments()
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
    const result = await getMajorsApi({ ...query, keyword: query.keyword || undefined, schoolId: query.schoolId || undefined, departmentId: query.departmentId || undefined })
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
  query.keyword = ''
  search()
}

function openForm(row?: SchoolMajorDto) {
  form.id = row?.id ?? null
  form.schoolId = row?.schoolId ?? ''
  form.departmentId = row?.departmentId ?? ''
  form.code = row?.code ?? ''
  form.name = row?.name ?? ''
  form.educationLevel = row?.educationLevel ?? 'UNDERGRADUATE'
  form.durationYears = row?.durationYears ?? 4
  form.enabled = row?.enabled ?? true
  formDepartmentOptions.value = row ? [{ id: row.departmentId, code: '', name: row.departmentName }] : []
  if (form.schoolId) searchFormDepartments()
  formVisible.value = true
}

async function save() {
  if (!formRef.value || !(await formRef.value.validate())) return
  saving.value = true
  try {
    await saveMajorApi({
      id: form.id, schoolId: form.schoolId, departmentId: form.departmentId,
      code: form.code.trim(), name: form.name.trim(), educationLevel: form.educationLevel,
      durationYears: form.durationYears, enabled: form.enabled
    })
    formVisible.value = false
    ElMessage.success('专业已保存')
    await loadData()
  } finally {
    saving.value = false
  }
}

async function remove(row: SchoolMajorDto) {
  try {
    await ElMessageBox.confirm(`删除专业「${row.name}」？已有班级或学生将被拒绝，可改为停用。`, '删除专业', { type: 'warning' })
  } catch { return }
  await deleteMajorApi(row.id)
  ElMessage.success('专业已删除')
  await loadData()
}

const columns = ref<GridColumnItem[]>([
  { prop: '学校', label: '学校', visible: true },
  { prop: '院系', label: '院系', visible: true },
  { prop: 'code', label: '编码', visible: true },
])

function isColVisible(prop: string): boolean {
  const item = columns.value.find((c: GridColumnItem) => c.prop === prop)
  return item ? item.visible : true
}

onMounted(async () => {
  loadSchoolOptions().then(result => { schools.value = result }).catch(() => { schools.value = [] })
  await searchQueryDepartments()
  await loadData()
})
</script>

<style scoped lang="scss">
.toolbar { display: flex; gap: 8px; margin: 4px 0 16px; }
.pagination { display: flex; justify-content: flex-end; margin-top: 16px; }
</style>
