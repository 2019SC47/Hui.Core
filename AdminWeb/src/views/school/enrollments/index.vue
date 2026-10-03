<template>
  <div class="page">
    <header class="page-header">
      <div>
        <h2>选课管理</h2>
        <p>教学班选课与退课；仅「开放选课」的开课计划可选，容量与重复选课由 Core 校验</p>
      </div>
      <el-button type="primary" @click="openForm()">新增选课</el-button>
    </header>

    <div class="toolbar">
      <el-select v-model="query.teachingClassId" placeholder="全部教学班" clearable filterable style="width: 240px" @change="search">
        <el-option v-for="item in teachingClasses" :key="item.id" :label="item.name" :value="item.id" />
      </el-select>
      <el-select v-model="query.status" placeholder="全部状态" clearable style="width: 130px" @change="search">
        <el-option label="在选" value="ACTIVE" />
        <el-option label="已退课" value="DROPPED" />
      </el-select>
      <el-button @click="search">查询</el-button>
      <el-button @click="resetQuery">重置</el-button>
    </div>

    <el-table v-loading="loading" :data="items" border>
      <el-table-column label="教学班" min-width="180">
        <template #default="{ row }">{{ teachingClassLabel(row.teachingClassId) }}</template>
      </el-table-column>
      <el-table-column label="开课计划" min-width="170">
        <template #default="{ row }">{{ offeringLabel(row.teachingClassId) }}</template>
      </el-table-column>
      <el-table-column label="学生" width="130">
        <template #default="{ row }">{{ studentLabel(row.studentId) }}</template>
      </el-table-column>
      <el-table-column label="状态" width="100" align="center">
        <template #default="{ row }">
          <el-tag :type="row.status === 'ACTIVE' ? 'success' : 'info'" size="small">{{ row.status === 'ACTIVE' ? '在选' : '已退课' }}</el-tag>
        </template>
      </el-table-column>
      <el-table-column label="选课时间" width="170">
        <template #default="{ row }">{{ fmtDateTime(row.enrolledAt) }}</template>
      </el-table-column>
      <el-table-column label="退课时间" width="170">
        <template #default="{ row }">{{ fmtDateTime(row.droppedAt) }}</template>
      </el-table-column>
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

    <el-pagination v-model:current-page="query.pageIndex" v-model:page-size="query.pageSize"
      :total="total" :page-sizes="[10, 20, 50]" layout="total, sizes, prev, pager, next"
      class="pagination" @current-change="loadData" @size-change="loadData" />

    <el-dialog v-model="formVisible" title="新增选课" width="600px" destroy-on-close>
      <el-form ref="formRef" :model="form" :rules="formRules" label-width="100px">
        <el-form-item label="教学班" prop="teachingClassId">
          <el-select v-model="form.teachingClassId" filterable style="width: 100%">
            <el-option v-for="item in enrollableClasses" :key="item.id"
              :label="`${item.name}（${offeringNameOf(item.offeringId)}）`" :value="item.id" />
          </el-select>
        </el-form-item>
        <el-form-item label="学生" prop="studentId">
          <el-select v-model="form.studentId" filterable style="width: 100%">
            <el-option v-for="item in formStudents" :key="item.id" :label="`${item.name}（${item.studentNo}）`" :value="item.id" />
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
import { computed, onMounted, reactive, ref } from 'vue'
import { ElMessage, ElMessageBox, type FormInstance, type FormRules } from 'element-plus'
import {
  getEnrollmentsApi, enrollStudentApi, dropEnrollmentApi, getTeachingClassesApi, getOfferingsApi,
  type SchoolEnrollmentDto, type SchoolEnrollmentQuery, type SchoolTeachingClassDto, type SchoolCourseOfferingDto
} from '@/api/school-teaching'
import { getStudentsApi, type SchoolStudentDto } from '@/api/school-base'
import { fmtDateTime } from '@/views/erp/purchase/shared'
import EmptyState from '@/components/common/EmptyState.vue'
import ErrorState from '@/components/common/ErrorState.vue'

const query = reactive<SchoolEnrollmentQuery>({ pageIndex: 1, pageSize: 20, teachingClassId: undefined, status: '' })
const items = ref<SchoolEnrollmentDto[]>([])
const total = ref(0)
const loading = ref(false)
const loadError = ref(false)
const teachingClasses = ref<SchoolTeachingClassDto[]>([])
const offerings = ref<SchoolCourseOfferingDto[]>([])
const students = ref<SchoolStudentDto[]>([])

const formVisible = ref(false)
const saving = ref(false)
const formRef = ref<FormInstance>()
const form = reactive<{ teachingClassId: string; studentId: string }>({ teachingClassId: '', studentId: '' })

const formRules: FormRules = {
  teachingClassId: [{ required: true, message: '请选择教学班', trigger: 'change' }],
  studentId: [{ required: true, message: '请选择学生', trigger: 'change' }]
}

/** 只允许给「开放选课」开课计划下的教学班选人，与服务端校验一致 */
const enrollableClasses = computed(() =>
  teachingClasses.value.filter(item => offerings.value.find(o => o.id === item.offeringId)?.enrollmentEnabled))

const formStudents = computed(() => students.value.filter(item => item.enabled))

function teachingClassLabel(id?: string | null): string {
  if (!id) return '—'
  return teachingClasses.value.find(item => item.id === id)?.name || id
}

function offeringIdOf(teachingClassId: string): string {
  return teachingClasses.value.find(item => item.id === teachingClassId)?.offeringId ?? ''
}

function offeringLabel(teachingClassId?: string | null): string {
  if (!teachingClassId) return '—'
  return offeringNameOf(offeringIdOf(teachingClassId))
}

function offeringNameOf(offeringId: string): string {
  return offerings.value.find(item => item.id === offeringId)?.name || '—'
}

function studentLabel(id?: string | null): string {
  if (!id) return '—'
  const found = students.value.find(item => item.id === id)
  return found ? `${found.name}（${found.studentNo}）` : id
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
  } finally {
    loading.value = false
  }
}

function search() { query.pageIndex = 1; loadData() }

function resetQuery() {
  query.teachingClassId = undefined
  query.status = ''
  search()
}

function openForm() {
  form.teachingClassId = ''
  form.studentId = ''
  formVisible.value = true
}

async function save() {
  if (!formRef.value || !(await formRef.value.validate())) return
  saving.value = true
  try {
    await enrollStudentApi({ teachingClassId: form.teachingClassId, studentId: form.studentId })
    formVisible.value = false
    ElMessage.success('选课成功')
    await loadData()
  } finally {
    saving.value = false
  }
}

async function drop(row: SchoolEnrollmentDto) {
  try {
    await ElMessageBox.confirm(`将「${studentLabel(row.studentId)}」移出「${teachingClassLabel(row.teachingClassId)}」？`, '退课', { type: 'warning' })
  } catch { return }
  await dropEnrollmentApi(row.id)
  ElMessage.success('已退课')
  await loadData()
}

onMounted(async () => {
  getTeachingClassesApi({ pageIndex: 1, pageSize: 500 }).then(result => { teachingClasses.value = result.items }).catch(() => { teachingClasses.value = [] })
  getOfferingsApi({ pageIndex: 1, pageSize: 500 }).then(result => { offerings.value = result.items }).catch(() => { offerings.value = [] })
  getStudentsApi({ pageIndex: 1, pageSize: 500, enabled: true }).then(result => { students.value = result.items }).catch(() => { students.value = [] })
  await loadData()
})
</script>

<style scoped lang="scss">
.toolbar { display: flex; gap: 8px; margin: 4px 0 16px; }
.pagination { display: flex; justify-content: flex-end; margin-top: 16px; }
</style>
