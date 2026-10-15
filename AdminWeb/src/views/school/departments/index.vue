<template>
  <div class="page">
    <header class="page-header">
      <div>
        <h2>院系部门</h2>
        <p>学校下的学院 / 系部 / 行政部门树；被专业、师生引用，删除受阻时改为停用</p>
      </div>
      <el-button type="primary" @click="openForm()">新增院系部门</el-button>
    </header>

    <div class="toolbar">
      <el-select v-model="query.schoolId" placeholder="全部学校" clearable filterable style="width: 200px" @change="search">
        <el-option v-for="item in schools" :key="item.id" :label="item.name" :value="item.id" />
      </el-select>
      <el-select v-model="query.departmentType" placeholder="全部类型" clearable style="width: 130px" @change="search">
        <el-option v-for="item in DEPARTMENT_TYPES" :key="item.value" :label="item.label" :value="item.value" />
      </el-select>
      <el-input v-model="query.keyword" placeholder="编码 / 名称关键词" clearable style="width: 200px" @keyup.enter="search" />
      <el-button @click="search">查询</el-button>
      <el-button @click="resetQuery">重置</el-button>
    </div>

    <div style="display:flex;justify-content:flex-end;margin-bottom:8px">
        <GridColumnSetting grid-key="school-departments-index" :columns="columns" @change="columns = $event" />
      </div>
      <el-table v-loading="loading" :data="items" border>
      <el-table-column v-if="isColVisible('学校')" label="学校" min-width="150">
        <template #default="{ row }">{{ schoolLabel(row.schoolId) }}</template>
      </el-table-column>
      <el-table-column v-if="isColVisible('上级')" label="上级" min-width="150">
        <template #default="{ row }">{{ departmentLabel(row.parentId) }}</template>
      </el-table-column>
      <el-table-column v-if="isColVisible('code')" prop="code" label="编码" width="130" />
      <el-table-column prop="name" label="名称" min-width="200" />
      <el-table-column label="类型" width="110">
        <template #default="{ row }">{{ dictLabel(DEPARTMENT_TYPES, row.departmentType) }}</template>
      </el-table-column>
      <el-table-column prop="sort" label="排序" width="70" align="center" />
      <el-table-column label="启用" width="80" align="center">
        <template #default="{ row }">
          <el-tag :type="row.enabled ? 'success' : 'info'" size="small">{{ row.enabled ? '启用' : '停用' }}</el-tag>
        </template>
      </el-table-column>
      <el-table-column label="操作" width="140" fixed="right">
        <template #default="{ row }">
          <el-button link type="primary" @click="openForm(row as SchoolDepartmentDto)">编辑</el-button>
          <el-button link type="danger" @click="remove(row as SchoolDepartmentDto)">删除</el-button>
        </template>
      </el-table-column>
      <template #empty>
        <ErrorState v-if="loadError" @retry="loadData" />
        <EmptyState v-else description="暂无院系部门" />
      </template>
    </el-table>

    <PaginationBar
          :page-index="query.pageIndex ?? 1"
          :page-size="query.pageSize ?? 20"
          :total="total"
          @change="handlePageChange"
          @refresh="loadData"
        />

    <el-dialog v-model="formVisible" :title="form.id ? '编辑院系部门' : '新增院系部门'" width="560px" destroy-on-close>
      <el-form ref="formRef" :model="form" :rules="formRules" label-width="90px">
        <el-form-item label="学校" prop="schoolId">
          <el-select v-model="form.schoolId" filterable style="width: 100%" @change="form.parentId = null">
            <el-option v-for="item in schools" :key="item.id" :label="item.name" :value="item.id" />
          </el-select>
        </el-form-item>
        <el-form-item label="上级部门">
          <el-select v-model="form.parentId" filterable clearable style="width: 100%">
            <el-option v-for="item in parentCandidates" :key="item.id" :label="item.name" :value="item.id" />
          </el-select>
        </el-form-item>
        <el-form-item label="类型" prop="departmentType">
          <el-select v-model="form.departmentType" style="width: 100%">
            <el-option v-for="item in DEPARTMENT_TYPES" :key="item.value" :label="item.label" :value="item.value" />
          </el-select>
        </el-form-item>
        <el-form-item label="编码" prop="code"><el-input v-model="form.code" maxlength="40" /></el-form-item>
        <el-form-item label="名称" prop="name"><el-input v-model="form.name" maxlength="150" /></el-form-item>
        <el-form-item label="排序"><el-input-number v-model="form.sort" :min="0" controls-position="right" /></el-form-item>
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
import { computed, onMounted, reactive, ref } from 'vue'
import { ElMessage, ElMessageBox, type FormInstance, type FormRules } from 'element-plus'
import {
  getSchoolDepartmentsApi, saveSchoolDepartmentApi, deleteSchoolDepartmentApi,
  loadSchoolOptions, DEPARTMENT_TYPES, dictLabel,
  type SchoolDepartmentDto, type SchoolDepartmentQuery, type SchoolDto
} from '@/api/school-base'
import EmptyState from '@/components/common/EmptyState.vue'
import ErrorState from '@/components/common/ErrorState.vue'

const query = reactive<SchoolDepartmentQuery>({ pageIndex: 1, pageSize: 20, keyword: '', schoolId: undefined, departmentType: '' })
const items = ref<SchoolDepartmentDto[]>([])
const total = ref(0)
const loading = ref(false)
const loadError = ref(false)
const schools = ref<SchoolDto[]>([])

const formVisible = ref(false)
const saving = ref(false)
const formRef = ref<FormInstance>()
const form = reactive<{ id?: string | null; schoolId: string; parentId: string | null; departmentType: string; code: string; name: string; sort: number; enabled: boolean }>({
  id: null, schoolId: '', parentId: null, departmentType: 'COLLEGE', code: '', name: '', sort: 0, enabled: true
})

const formRules: FormRules = {
  schoolId: [{ required: true, message: '请选择学校', trigger: 'change' }],
  departmentType: [{ required: true, message: '请选择类型', trigger: 'change' }],
  code: [{ required: true, message: '请填写编码', trigger: 'blur' }],
  name: [{ required: true, message: '请填写名称', trigger: 'blur' }]
}

const parentCandidates = computed(() =>
  items.value.filter(item => item.schoolId === form.schoolId && item.id !== form.id))

function schoolLabel(id?: string | null): string {
  if (!id) return '—'
  return schools.value.find(item => item.id === id)?.name || id
}

function departmentLabel(id?: string | null): string {
  if (!id) return '—'
  return items.value.find(item => item.id === id)?.name || id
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
    const result = await getSchoolDepartmentsApi({ ...query, keyword: query.keyword || undefined, schoolId: query.schoolId || undefined, departmentType: query.departmentType || undefined })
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
  query.departmentType = ''
  query.keyword = ''
  search()
}

function openForm(row?: SchoolDepartmentDto) {
  form.id = row?.id ?? null
  form.schoolId = row?.schoolId ?? ''
  form.parentId = row?.parentId ?? null
  form.departmentType = row?.departmentType ?? 'COLLEGE'
  form.code = row?.code ?? ''
  form.name = row?.name ?? ''
  form.sort = row?.sort ?? 0
  form.enabled = row?.enabled ?? true
  formVisible.value = true
}

async function save() {
  if (!formRef.value || !(await formRef.value.validate())) return
  saving.value = true
  try {
    await saveSchoolDepartmentApi({
      id: form.id, schoolId: form.schoolId, parentId: form.parentId || null,
      departmentType: form.departmentType, code: form.code.trim(), name: form.name.trim(),
      sort: form.sort, enabled: form.enabled
    })
    formVisible.value = false
    ElMessage.success('院系部门已保存')
    await loadData()
  } finally {
    saving.value = false
  }
}

async function remove(row: SchoolDepartmentDto) {
  try {
    await ElMessageBox.confirm(`删除「${row.name}」？若下挂子部门或被专业、师生引用将被拒绝。`, '删除院系部门', { type: 'warning' })
  } catch { return }
  await deleteSchoolDepartmentApi(row.id)
  ElMessage.success('院系部门已删除')
  await loadData()
}

const columns = ref<GridColumnItem[]>([
  { prop: '学校', label: '学校', visible: true },
  { prop: '上级', label: '上级', visible: true },
  { prop: 'code', label: '编码', visible: true },
])

function isColVisible(prop: string): boolean {
  const item = columns.value.find((c: GridColumnItem) => c.prop === prop)
  return item ? item.visible : true
}

onMounted(async () => {
  loadSchoolOptions().then(result => { schools.value = result }).catch(() => { schools.value = [] })
  await loadData()
})
</script>

<style scoped lang="scss">
.toolbar { display: flex; gap: 8px; margin: 4px 0 16px; }
.pagination { display: flex; justify-content: flex-end; margin-top: 16px; }
</style>
