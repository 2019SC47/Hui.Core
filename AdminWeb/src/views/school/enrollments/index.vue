<template>
  <div class="page">
    <header class="page-header">
      <div>
        <h2>选课管理</h2>
        <p>教学班选课与退课；仅开放选课的开课计划可新增选课，容量与重复选课由 Core 校验</p>
      </div>
      <el-button type="primary" @click="openForm">新增选课</el-button>
    </header>

    <div class="toolbar">
      <el-select v-model="query.teachingClassId" placeholder="全部教学班" clearable filterable remote reserve-keyword
        :remote-method="searchQueryClasses" :loading="queryClassSearching" style="width: 260px" @change="search">
        <el-option v-for="item in queryClassOptions" :key="item.id" :label="classOptionLabel(item)" :value="item.id" />
      </el-select>
      <el-select v-model="query.status" placeholder="全部状态" clearable style="width: 130px" @change="search">
        <el-option label="在选" value="ACTIVE" />
        <el-option label="已退课" value="DROPPED" />
      </el-select>
      <el-button @click="search">查询</el-button>
      <el-button @click="resetQuery">重置</el-button>
    </div>

    <div style="display:flex;justify-content:flex-end;margin-bottom:8px">
        <GridColumnSetting grid-key="school-enrollments-index" :columns="columns" @change="columns = $event" />
      </div>
      <el-table v-loading="loading" :data="items" border>
      <el-table-column v-if="isColVisible('教学班')" label="教学班" min-width="180">
        <template #default="{ row }">{{ row.teachingClassName ? `${row.teachingClassName}（${row.teachingClassCode}）` : row.teachingClassId }}</template>
      </el-table-column>
      <el-table-column v-if="isColVisible('开课计划')" label="开课计划" min-width="180">
        <template #default="{ row }">{{ row.offeringName ? `${row.offeringName}（${row.offeringCode}）` : row.offeringId }}</template>
      </el-table-column>
      <el-table-column v-if="isColVisible('学生')" label="学生" min-width="150">
        <template #default="{ row }">{{ row.studentName ? `${row.studentName}（${row.studentNo}）` : row.studentId }}</template>
      </el-table-column>
      <el-table-column v-if="isColVisible('状态')" label="状态" width="100" align="center">
        <template #default="{ row }">
          <el-tag :type="row.status === 'ACTIVE' ? 'success' : 'info'" size="small">{{ row.status === 'ACTIVE' ? '在选' : '已退课' }}</el-tag>
        </template>
      </el-table-column>
      <el-table-column v-if="isColVisible('选课时间')" label="选课时间" width="170"><template #default="{ row }">{{ fmtDateTime(row.enrolledAt) }}</template></el-table-column>
      <el-table-column v-if="isColVisible('退课时间')" label="退课时间" width="170"><template #default="{ row }">{{ fmtDateTime(row.droppedAt) }}</template></el-table-column>
      <el-table-column label="操作" width="100" fixed="right">
        <template #default="{ row }">
          <el-button v-if="row.status === 'ACTIVE'" link type="danger" @click="drop(row as SchoolEnrollmentDto)">退课</el-button>
        </template>
      </el-table-column>
      <template #empty>
        <ErrorState v-if="loadError" @retry="loadData" />
        <EmptyState v-else description="暂无选课记录" />
      </template>
    </el-table>

    <PaginationBar
          :page-index="query.pageIndex ?? 1"
          :page-size="query.pageSize ?? 20"
          :total="total"
          @change="handlePageChange"
          @refresh="loadData"
        />

    <el-dialog v-model="formVisible" title="新增选课" width="600px" destroy-on-close>
      <el-form ref="formRef" :model="form" :rules="formRules" label-width="100px">
        <el-form-item label="教学班" prop="teachingClassId">
          <el-select v-model="form.teachingClassId" filterable remote reserve-keyword :remote-method="searchFormClasses"
            :loading="formClassSearching" style="width: 100%" @change="onFormClassChange">
            <el-option v-for="item in formClassOptions" :key="item.id" :label="classOptionLabel(item)" :value="item.id" />
          </el-select>
        </el-form-item>
        <el-form-item label="学生" prop="studentId">
          <el-select v-model="form.studentId" filterable remote reserve-keyword :remote-method="searchFormStudents"
            :loading="formStudentSearching" :disabled="!form.teachingClassId" style="width: 100%">
            <el-option v-for="item in formStudentOptions" :key="item.id" :label="`${item.name}（${item.code}）`" :value="item.id" />
          </el-select>
        </el-form-item>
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
  getEnrollmentsApi, enrollStudentApi, dropEnrollmentApi, getTeachingClassOptionsApi,
  type SchoolEnrollmentDto, type SchoolEnrollmentQuery, type SchoolTeachingClassOptionDto
} from '@/api/school-teaching'
import { getStudentOptionsApi, type SchoolOptionDto } from '@/api/school-base'
import { fmtDateTime } from '@/views/erp/purchase/shared'
import EmptyState from '@/components/common/EmptyState.vue'
import ErrorState from '@/components/common/ErrorState.vue'

const query = reactive<SchoolEnrollmentQuery>({ pageIndex: 1, pageSize: 20, teachingClassId: undefined, status: '' })
const items = ref<SchoolEnrollmentDto[]>([])
const total = ref(0)
const loading = ref(false)
const loadError = ref(false)
const queryClassOptions = ref<SchoolTeachingClassOptionDto[]>([])
const queryClassSearching = ref(false)

const formVisible = ref(false)
const saving = ref(false)
const formRef = ref<FormInstance>()
const form = reactive<{ teachingClassId: string; studentId: string }>({ teachingClassId: '', studentId: '' })
const formClassOptions = ref<SchoolTeachingClassOptionDto[]>([])
const formStudentOptions = ref<SchoolOptionDto[]>([])
const formClassSearching = ref(false)
const formStudentSearching = ref(false)

const formRules: FormRules = {
  teachingClassId: [{ required: true, message: '请选择教学班', trigger: 'change' }],
  studentId: [{ required: true, message: '请选择学生', trigger: 'change' }]
}

function mergeById<T extends { id: string }>(current: T[], incoming: T[], selectedId?: string | null): T[] {
  const selected = selectedId ? current.filter(item => item.id === selectedId) : []
  const merged = [...selected, ...incoming]
  return merged.filter((item, index) => merged.findIndex(other => other.id === item.id) === index)
}

function classOptionLabel(item: SchoolTeachingClassOptionDto): string {
  return `${item.name}（${item.code}） · ${item.offeringName}`
}

async function searchQueryClasses(keyword = '') {
  queryClassSearching.value = true
  try {
    const result = await getTeachingClassOptionsApi({ pageIndex: 1, pageSize: 30, keyword: keyword.trim() || undefined })
    queryClassOptions.value = mergeById(queryClassOptions.value, result.items, query.teachingClassId)
  } finally { queryClassSearching.value = false }
}

async function searchFormClasses(keyword = '') {
  formClassSearching.value = true
  try {
    const result = await getTeachingClassOptionsApi({
      pageIndex: 1, pageSize: 30, enrollmentEnabled: true,
      keyword: keyword.trim() || undefined
    })
    formClassOptions.value = mergeById(formClassOptions.value, result.items, form.teachingClassId)
  } finally { formClassSearching.value = false }
}

async function searchFormStudents(keyword = '') {
  const teachingClass = formClassOptions.value.find(item => item.id === form.teachingClassId)
  if (!teachingClass) return
  formStudentSearching.value = true
  try {
    const result = await getStudentOptionsApi({
      pageIndex: 1, pageSize: 30, schoolId: teachingClass.schoolId,
      keyword: keyword.trim() || undefined
    })
    formStudentOptions.value = mergeById(formStudentOptions.value, result.items, form.studentId)
  } finally { formStudentSearching.value = false }
}

function onFormClassChange() {
  form.studentId = ''
  formStudentOptions.value = []
  searchFormStudents()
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
    const result = await getEnrollmentsApi({ ...query, teachingClassId: query.teachingClassId || undefined, status: query.status || undefined })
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
  query.teachingClassId = undefined
  query.status = ''
  queryClassOptions.value = []
  searchQueryClasses()
  search()
}

function openForm() {
  form.teachingClassId = ''
  form.studentId = ''
  formClassOptions.value = []
  formStudentOptions.value = []
  formVisible.value = true
  searchFormClasses()
}

async function save() {
  if (!formRef.value || !(await formRef.value.validate())) return
  saving.value = true
  try {
    await enrollStudentApi({ teachingClassId: form.teachingClassId, studentId: form.studentId })
    formVisible.value = false
    ElMessage.success('选课成功')
    await loadData()
  } finally { saving.value = false }
}

async function drop(row: SchoolEnrollmentDto) {
  try {
    await ElMessageBox.confirm(
      `将「${row.studentName || row.studentNo}」移出「${row.teachingClassName || row.teachingClassCode}」？`,
      '退课', { type: 'warning' }
    )
  } catch { return }
  await dropEnrollmentApi(row.id)
  ElMessage.success('已退课')
  await loadData()
}

const columns = ref<GridColumnItem[]>([
  { prop: '教学班', label: '教学班', visible: true },
  { prop: '开课计划', label: '开课计划', visible: true },
  { prop: '学生', label: '学生', visible: true },
  { prop: '状态', label: '状态', visible: true },
  { prop: '选课时间', label: '选课时间', visible: true },
  { prop: '退课时间', label: '退课时间', visible: true },
])

function isColVisible(prop: string): boolean {
  const item = columns.value.find((c: GridColumnItem) => c.prop === prop)
  return item ? item.visible : true
}

onMounted(async () => {
  await searchQueryClasses()
  await loadData()
})
</script>

<style scoped lang="scss">
.toolbar { display: flex; gap: 8px; margin: 4px 0 16px; }
.pagination { display: flex; justify-content: flex-end; margin-top: 16px; }
</style>
