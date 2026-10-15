<template>
  <div class="page">
    <header class="page-header">
      <div>
        <h2>年级管理</h2>
        <p>按入学年份组织年级；被行政班、学生引用，删除受阻时改为停用</p>
      </div>
      <el-button type="primary" @click="openForm()">新增年级</el-button>
    </header>

    <div class="toolbar">
      <el-select v-model="query.schoolId" placeholder="全部学校" clearable filterable style="width: 200px" @change="search">
        <el-option v-for="item in schools" :key="item.id" :label="item.name" :value="item.id" />
      </el-select>
      <el-input v-model="query.keyword" placeholder="编码 / 名称关键词" clearable style="width: 200px" @keyup.enter="search" />
      <el-button @click="search">查询</el-button>
      <el-button @click="resetQuery">重置</el-button>
    </div>

    <div style="display:flex;justify-content:flex-end;margin-bottom:8px">
        <GridColumnSetting grid-key="school-grades-index" :columns="columns" @change="columns = $event" />
      </div>
      <el-table v-loading="loading" :data="items" border>
      <el-table-column v-if="isColVisible('学校')" label="学校" min-width="160">
        <template #default="{ row }">{{ schoolLabel(row.schoolId) }}</template>
      </el-table-column>
      <el-table-column v-if="isColVisible('code')" prop="code" label="编码" width="130" />
      <el-table-column v-if="isColVisible('name')" prop="name" label="名称" min-width="160" />
      <el-table-column v-if="isColVisible('entryYear')" prop="entryYear" label="入学年份" width="100" align="center" />
      <el-table-column v-if="isColVisible('毕业年份')" label="毕业年份" width="100" align="center">
        <template #default="{ row }">{{ row.graduationYear ?? '—' }}</template>
      </el-table-column>
      <el-table-column v-if="isColVisible('启用')" label="启用" width="80" align="center">
        <template #default="{ row }">
          <el-tag :type="row.enabled ? 'success' : 'info'" size="small">{{ row.enabled ? '启用' : '停用' }}</el-tag>
        </template>
      </el-table-column>
      <el-table-column label="操作" width="140" fixed="right">
        <template #default="{ row }">
          <el-button link type="primary" @click="openForm(row as SchoolGradeDto)">编辑</el-button>
          <el-button link type="danger" @click="remove(row as SchoolGradeDto)">删除</el-button>
        </template>
      </el-table-column>
      <template #empty>
        <ErrorState v-if="loadError" @retry="loadData" />
        <EmptyState v-else description="暂无年级" />
      </template>
    </el-table>

    <PaginationBar
          :page-index="query.pageIndex ?? 1"
          :page-size="query.pageSize ?? 20"
          :total="total"
          @change="handlePageChange"
          @refresh="loadData"
        />

    <el-dialog v-model="formVisible" :title="form.id ? '编辑年级' : '新增年级'" width="520px" destroy-on-close>
      <el-form ref="formRef" :model="form" :rules="formRules" label-width="90px">
        <el-form-item label="学校" prop="schoolId">
          <el-select v-model="form.schoolId" filterable style="width: 100%">
            <el-option v-for="item in schools" :key="item.id" :label="item.name" :value="item.id" />
          </el-select>
        </el-form-item>
        <el-form-item label="编码" prop="code"><el-input v-model="form.code" maxlength="40" /></el-form-item>
        <el-form-item label="名称" prop="name"><el-input v-model="form.name" maxlength="100" /></el-form-item>
        <el-form-item label="入学年份" prop="entryYear">
          <el-input-number v-model="form.entryYear" :min="1900" :max="3000" controls-position="right" />
        </el-form-item>
        <el-form-item label="毕业年份">
          <el-input-number v-model="form.graduationYear" :min="1900" :max="3000" controls-position="right" />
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
  getGradesApi, saveGradeApi, deleteGradeApi, loadSchoolOptions,
  type SchoolGradeDto, type SchoolBaseQuery, type SchoolDto
} from '@/api/school-base'
import EmptyState from '@/components/common/EmptyState.vue'
import ErrorState from '@/components/common/ErrorState.vue'

const query = reactive<SchoolBaseQuery>({ pageIndex: 1, pageSize: 20, keyword: '', schoolId: undefined })
const items = ref<SchoolGradeDto[]>([])
const total = ref(0)
const loading = ref(false)
const loadError = ref(false)
const schools = ref<SchoolDto[]>([])

const formVisible = ref(false)
const saving = ref(false)
const formRef = ref<FormInstance>()
const form = reactive<{ id?: string | null; schoolId: string; code: string; name: string; entryYear: number; graduationYear: number | null; enabled: boolean }>({
  id: null, schoolId: '', code: '', name: '', entryYear: new Date().getFullYear(), graduationYear: null, enabled: true
})

const formRules: FormRules = {
  schoolId: [{ required: true, message: '请选择学校', trigger: 'change' }],
  code: [{ required: true, message: '请填写编码', trigger: 'blur' }],
  name: [{ required: true, message: '请填写名称', trigger: 'blur' }],
  entryYear: [{ required: true, message: '请填写入学年份', trigger: 'blur' }]
}

function schoolLabel(id?: string | null): string {
  if (!id) return '—'
  return schools.value.find(item => item.id === id)?.name || id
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
    const result = await getGradesApi({ ...query, keyword: query.keyword || undefined, schoolId: query.schoolId || undefined })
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
  query.keyword = ''
  search()
}

function openForm(row?: SchoolGradeDto) {
  form.id = row?.id ?? null
  form.schoolId = row?.schoolId ?? ''
  form.code = row?.code ?? ''
  form.name = row?.name ?? ''
  form.entryYear = row?.entryYear ?? new Date().getFullYear()
  form.graduationYear = row?.graduationYear ?? null
  form.enabled = row?.enabled ?? true
  formVisible.value = true
}

async function save() {
  if (!formRef.value || !(await formRef.value.validate())) return
  if (form.graduationYear && form.graduationYear < form.entryYear) {
    ElMessage.warning('毕业年份不能早于入学年份')
    return
  }
  saving.value = true
  try {
    await saveGradeApi({
      id: form.id, schoolId: form.schoolId, code: form.code.trim(), name: form.name.trim(),
      entryYear: form.entryYear, graduationYear: form.graduationYear, enabled: form.enabled
    })
    formVisible.value = false
    ElMessage.success('年级已保存')
    await loadData()
  } finally {
    saving.value = false
  }
}

async function remove(row: SchoolGradeDto) {
  try {
    await ElMessageBox.confirm(`删除年级「${row.name}」？已有班级或学生将被拒绝，可改为停用。`, '删除年级', { type: 'warning' })
  } catch { return }
  await deleteGradeApi(row.id)
  ElMessage.success('年级已删除')
  await loadData()
}

const columns = ref<GridColumnItem[]>([
  { prop: '学校', label: '学校', visible: true },
  { prop: 'code', label: '编码', visible: true },
  { prop: 'name', label: '名称', visible: true },
  { prop: 'entryYear', label: '入学年份', visible: true },
  { prop: '毕业年份', label: '毕业年份', visible: true },
  { prop: '启用', label: '启用', visible: true },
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
