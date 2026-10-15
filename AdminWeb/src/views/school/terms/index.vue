<template>
  <div class="page">
    <header class="page-header">
      <div>
        <h2>学期管理</h2>
        <p>学年内学期维护，可标记当前学期；被开课、考勤、成绩引用，删除受阻时改为停用</p>
      </div>
      <el-button type="primary" @click="openForm()">新增学期</el-button>
    </header>

    <div class="toolbar">
      <el-select v-model="query.schoolId" placeholder="全部学校" clearable filterable style="width: 200px" @change="search">
        <el-option v-for="item in schools" :key="item.id" :label="item.name" :value="item.id" />
      </el-select>
      <el-select v-model="isCurrentFilter" placeholder="全部学期" clearable style="width: 140px" @change="search">
        <el-option label="当前学期" :value="'true'" />
        <el-option label="历史学期" :value="'false'" />
      </el-select>
      <el-button @click="search">查询</el-button>
      <el-button @click="resetQuery">重置</el-button>
    </div>

    <div style="display:flex;justify-content:flex-end;margin-bottom:8px">
        <GridColumnSetting grid-key="school-terms-index" :columns="columns" @change="columns = $event" />
      </div>
      <el-table v-loading="loading" :data="items" border>
      <el-table-column v-if="isColVisible('学校')" label="学校" min-width="160">
        <template #default="{ row }">{{ schoolLabel(row.schoolId) }}</template>
      </el-table-column>
      <el-table-column v-if="isColVisible('academicYear')" prop="academicYear" label="学年" width="120" />
      <el-table-column v-if="isColVisible('学期')" label="学期" width="80" align="center">
        <template #default="{ row }">第 {{ row.semester }} 学期</template>
      </el-table-column>
      <el-table-column v-if="isColVisible('name')" prop="name" label="名称" min-width="180" />
      <el-table-column v-if="isColVisible('起止日期')" label="起止日期" width="200">
        <template #default="{ row }">{{ row.startDate }} ~ {{ row.endDate }}</template>
      </el-table-column>
      <el-table-column v-if="isColVisible('当前学期')" label="当前学期" width="100" align="center">
        <template #default="{ row }">
          <el-tag v-if="row.isCurrent" type="success" size="small">当前</el-tag>
          <span v-else>—</span>
        </template>
      </el-table-column>
      <el-table-column v-if="isColVisible('启用')" label="启用" width="80" align="center">
        <template #default="{ row }">
          <el-tag :type="row.enabled ? 'success' : 'info'" size="small">{{ row.enabled ? '启用' : '停用' }}</el-tag>
        </template>
      </el-table-column>
      <el-table-column label="操作" width="210" fixed="right">
        <template #default="{ row }">
          <el-button link type="primary" @click="openForm(row as SchoolTermDto)">编辑</el-button>
          <el-button v-if="row.enabled && !row.isCurrent" link type="success" @click="setCurrent(row as SchoolTermDto)">设为当前</el-button>
          <el-button link type="danger" @click="remove(row as SchoolTermDto)">删除</el-button>
        </template>
      </el-table-column>
      <template #empty>
        <ErrorState v-if="loadError" @retry="loadData" />
        <EmptyState v-else description="暂无学期" />
      </template>
    </el-table>

    <PaginationBar
          :page-index="query.pageIndex ?? 1"
          :page-size="query.pageSize ?? 20"
          :total="total"
          @change="handlePageChange"
          @refresh="loadData"
        />

    <el-dialog v-model="formVisible" :title="form.id ? '编辑学期' : '新增学期'" width="600px" destroy-on-close>
      <el-form ref="formRef" :model="form" :rules="formRules" label-width="90px">
        <el-form-item label="学校" prop="schoolId">
          <el-select v-model="form.schoolId" filterable style="width: 100%">
            <el-option v-for="item in schools" :key="item.id" :label="item.name" :value="item.id" />
          </el-select>
        </el-form-item>
        <el-row :gutter="16">
          <el-col :span="12">
            <el-form-item label="学年" prop="academicYear">
              <el-input v-model="form.academicYear" maxlength="20" placeholder="如 2026-2027" />
            </el-form-item>
          </el-col>
          <el-col :span="12">
            <el-form-item label="学期" prop="semester">
              <el-input-number v-model="form.semester" :min="1" :max="4" controls-position="right" />
            </el-form-item>
          </el-col>
        </el-row>
        <el-form-item label="名称" prop="name"><el-input v-model="form.name" maxlength="100" /></el-form-item>
        <el-form-item label="起止日期" prop="dateRange">
          <el-date-picker v-model="form.dateRange" type="daterange" value-format="YYYY-MM-DD"
            start-placeholder="开始" end-placeholder="结束" style="width: 100%" />
        </el-form-item>
        <el-form-item label="当前学期">
          <!-- 保存无条件回写 isCurrent，编辑态锁定为原行值，防止改其他列时顺手摘掉当前标记 -->
          <el-switch v-model="form.isCurrent" :disabled="!!form.id" />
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
  getTermsApi, saveTermApi, setCurrentTermApi, deleteTermApi, loadSchoolOptions,
  type SchoolTermDto, type SchoolTermQuery, type SchoolDto
} from '@/api/school-base'
import EmptyState from '@/components/common/EmptyState.vue'
import ErrorState from '@/components/common/ErrorState.vue'

const query = reactive<SchoolTermQuery>({ pageIndex: 1, pageSize: 20, schoolId: undefined, isCurrent: undefined })
const isCurrentFilter = ref<string>('')
const items = ref<SchoolTermDto[]>([])
const total = ref(0)
const loading = ref(false)
const loadError = ref(false)
const schools = ref<SchoolDto[]>([])

const formVisible = ref(false)
const saving = ref(false)
const formRef = ref<FormInstance>()
const form = reactive<{ id?: string | null; schoolId: string; academicYear: string; semester: number; name: string; dateRange: [string, string] | null; isCurrent: boolean; enabled: boolean }>({
  id: null, schoolId: '', academicYear: '', semester: 1, name: '', dateRange: null, isCurrent: false, enabled: true
})

const formRules: FormRules = {
  schoolId: [{ required: true, message: '请选择学校', trigger: 'change' }],
  academicYear: [{ required: true, message: '请填写学年', trigger: 'blur' }],
  semester: [{ required: true, message: '请填写学期序号', trigger: 'blur' }],
  name: [{ required: true, message: '请填写名称', trigger: 'blur' }],
  dateRange: [{ required: true, message: '请选择起止日期', trigger: 'change' }]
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
    const result = await getTermsApi({
      ...query,
      schoolId: query.schoolId || undefined,
      isCurrent: isCurrentFilter.value === '' ? undefined : isCurrentFilter.value === 'true'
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
  isCurrentFilter.value = ''
  search()
}

function openForm(row?: SchoolTermDto) {
  form.id = row?.id ?? null
  form.schoolId = row?.schoolId ?? ''
  form.academicYear = row?.academicYear ?? ''
  form.semester = row?.semester ?? 1
  form.name = row?.name ?? ''
  form.dateRange = row ? [row.startDate, row.endDate] : null
  form.isCurrent = row?.isCurrent ?? false
  form.enabled = row?.enabled ?? true
  formVisible.value = true
}

async function save() {
  if (!formRef.value || !(await formRef.value.validate())) return
  saving.value = true
  try {
    await saveTermApi({
      id: form.id, schoolId: form.schoolId, academicYear: form.academicYear.trim(),
      semester: form.semester, name: form.name.trim(),
      startDate: form.dateRange![0], endDate: form.dateRange![1],
      isCurrent: form.isCurrent, enabled: form.enabled
    })
    formVisible.value = false
    ElMessage.success('学期已保存')
    await loadData()
  } finally {
    saving.value = false
  }
}

async function remove(row: SchoolTermDto) {
  try {
    await ElMessageBox.confirm(`删除学期「${row.name}」？已有教学或资助数据将被拒绝，可改为停用。`, '删除学期', { type: 'warning' })
  } catch { return }
  await deleteTermApi(row.id)
  ElMessage.success('学期已删除')
  await loadData()
}

async function setCurrent(row: SchoolTermDto) {
  try {
    await ElMessageBox.confirm(`将「${row.name}」设为当前学期？同校其他当前学期会被自动取消标记。`, '设为当前学期', { type: 'warning' })
  } catch { return }
  await setCurrentTermApi(row.id)
  ElMessage.success('已设为当前学期')
  await loadData()
}

const columns = ref<GridColumnItem[]>([
  { prop: '学校', label: '学校', visible: true },
  { prop: 'academicYear', label: '学年', visible: true },
  { prop: '学期', label: '学期', visible: true },
  { prop: 'name', label: '名称', visible: true },
  { prop: '起止日期', label: '起止日期', visible: true },
  { prop: '当前学期', label: '当前学期', visible: true },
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
