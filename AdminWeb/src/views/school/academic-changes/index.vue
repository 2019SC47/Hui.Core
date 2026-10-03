<template>
  <div class="page">
    <header class="page-header">
      <div>
        <h2>学籍异动</h2>
        <p>休学（须在读）/ 复学（须休学）/ 转班转专业（在读，须指定不同目标班）；同一学生同时只允许一条待审异动</p>
      </div>
      <div>
        <el-select v-model="schoolId" placeholder="请选择学校" filterable style="width: 200px; margin-right: 8px" @change="search">
          <el-option v-for="item in schools" :key="item.id" :label="item.name" :value="item.id" />
        </el-select>
        <el-button type="primary" :disabled="!schoolId" @click="openForm()">新建异动</el-button>
      </div>
    </header>

    <div class="toolbar">
      <el-select v-model="studentId" placeholder="全部学生" clearable filterable style="width: 170px" @change="search">
        <el-option v-for="item in studentOptions" :key="item.id" :label="item.name" :value="item.id" />
      </el-select>
      <el-select v-model="status" placeholder="全部状态" clearable style="width: 120px" @change="search">
        <el-option v-for="(text, key) in CHANGE_STATUS" :key="key" :label="text" :value="key" />
      </el-select>
      <el-button @click="search">查询</el-button>
    </div>

    <el-table v-loading="loading" :data="items" border>
      <el-table-column label="学生" width="110">
        <template #default="{ row }">{{ studentLabel(row.studentId) }}</template>
      </el-table-column>
      <el-table-column label="类型" width="110">
        <template #default="{ row }">{{ CHANGE_TYPE[row.changeType] || row.changeType }}</template>
      </el-table-column>
      <el-table-column label="学籍变化" width="150">
        <template #default="{ row }">{{ STATUS_TEXT[row.oldStatus] || row.oldStatus }} → {{ STATUS_TEXT[row.newStatus] || row.newStatus }}</template>
      </el-table-column>
      <el-table-column label="班级变化" min-width="180">
        <template #default="{ row }">{{ classLabel(row.oldClassId) }} → {{ row.newClassId ? classLabel(row.newClassId) : '—' }}</template>
      </el-table-column>
      <el-table-column prop="reason" label="原因" min-width="170" show-overflow-tooltip />
      <el-table-column label="状态" width="100">
        <template #default="{ row }">
          <el-tag :type="statusTagIn(row.status, CHANGE_STATUS)" effect="light">{{ statusTextIn(row.status, CHANGE_STATUS) }}</el-tag>
        </template>
      </el-table-column>
      <el-table-column label="审核意见" min-width="140" show-overflow-tooltip>
        <template #default="{ row }">{{ row.reviewComment || '—' }}</template>
      </el-table-column>
      <el-table-column label="申请时间" width="170">
        <template #default="{ row }">{{ fmtDateTime(row.createdAt) }}</template>
      </el-table-column>
      <el-table-column label="操作" width="140" fixed="right">
        <template #default="{ row }">
          <template v-if="row.status === 'PENDING'">
            <el-button link type="success" @click="openReview(row as SchoolAcademicChangeDto, 'APPROVE')">批准</el-button>
            <el-button link type="danger" @click="openReview(row as SchoolAcademicChangeDto, 'REJECT')">驳回</el-button>
            <el-button link type="warning" @click="cancel(row as SchoolAcademicChangeDto)">取消</el-button>
          </template>
          <span v-else>—</span>
        </template>
      </el-table-column>
      <template #empty>
        <ErrorState v-if="loadError" @retry="loadData" />
        <EmptyState v-else description="暂无学籍异动" />
      </template>
    </el-table>

    <el-pagination v-model:current-page="pageIndex" v-model:page-size="pageSize"
      :total="total" :page-sizes="[10, 20, 50]" layout="total, sizes, prev, pager, next"
      class="pagination" @current-change="loadData" @size-change="loadData" />

    <el-dialog v-model="formVisible" title="新建学籍异动" width="600px" destroy-on-close>
      <el-form ref="formRef" :model="form" :rules="formRules" label-width="100px">
        <el-form-item label="学生" prop="studentId">
          <el-select v-model="form.studentId" filterable style="width: 100%" @change="form.newClassId = ''">
            <el-option v-for="item in studentOptions" :key="item.id" :label="item.name" :value="item.id" />
          </el-select>
        </el-form-item>
        <el-form-item label="异动类型" prop="changeType">
          <el-radio-group v-model="form.changeType">
            <el-radio-button v-for="(text, key) in CHANGE_TYPE" :key="key" :value="key">{{ text }}</el-radio-button>
          </el-radio-group>
        </el-form-item>
        <el-form-item v-if="form.changeType === 'TRANSFER'" label="目标行政班" prop="newClassId">
          <el-select v-model="form.newClassId" filterable style="width: 100%">
            <el-option v-for="item in transferClasses" :key="item.id" :label="item.name" :value="item.id" />
          </el-select>
        </el-form-item>
        <el-form-item label="原因" prop="reason">
          <el-input v-model="form.reason" type="textarea" :rows="3" maxlength="1000" show-word-limit />
        </el-form-item>
      </el-form>
      <el-alert type="info" :closable="false" show-icon
        title="休学要求学生在读，复学要求学生休学中，转班/转专业要求在读且指定不同的目标行政班。" />
      <template #footer>
        <el-button @click="formVisible = false">取消</el-button>
        <el-button type="primary" :loading="saving" @click="save">提交</el-button>
      </template>
    </el-dialog>

    <el-dialog v-model="reviewVisible" :title="reviewForm.decision === 'APPROVE' ? '批准异动' : '驳回异动'" width="540px" destroy-on-close>
      <el-form label-width="100px">
        <el-form-item label="审核意见">
          <el-input v-model="reviewForm.comment" type="textarea" :rows="2" maxlength="1000"
            :placeholder="reviewForm.decision === 'REJECT' ? '驳回必须填写理由' : '可留空'" />
        </el-form-item>
      </el-form>
      <template #footer>
        <el-button @click="reviewVisible = false">取消</el-button>
        <el-button type="primary" :loading="reviewSaving" @click="saveReview">确认</el-button>
      </template>
    </el-dialog>
  </div>
</template>

<script setup lang="ts">
import { computed, onMounted, reactive, ref } from 'vue'
import { ElMessage, ElMessageBox, type FormInstance, type FormRules } from 'element-plus'
import {
  getAcademicChangesApi, createAcademicChangeApi, reviewAcademicChangeApi, cancelAcademicChangeApi,
  type SchoolAcademicChangeDto
} from '@/api/school-affairs'
import {
  loadSchoolOptions, getStudentsApi, getSchoolClassesApi,
  type SchoolDto, type SchoolStudentDto, type SchoolClassDto
} from '@/api/school-base'
import { statusTextIn, statusTagIn, fmtDateTime } from '@/views/erp/purchase/shared'
import EmptyState from '@/components/common/EmptyState.vue'
import ErrorState from '@/components/common/ErrorState.vue'

const CHANGE_TYPE: Record<string, string> = { SUSPEND: '休学', RESUME: '复学', TRANSFER: '转班/转专业' }
const CHANGE_STATUS: Record<string, string> = { PENDING: '待审核', APPROVED: '已批准', REJECTED: '已驳回', CANCELLED: '已取消' }
const STATUS_TEXT: Record<string, string> = { ACTIVE: '在读', SUSPENDED: '休学' }

const schools = ref<SchoolDto[]>([])
const students = ref<SchoolStudentDto[]>([])
const classes = ref<SchoolClassDto[]>([])
const schoolId = ref('')
const studentId = ref<string | undefined>()
const status = ref<string | undefined>()
const pageIndex = ref(1)
const pageSize = ref(20)
const items = ref<SchoolAcademicChangeDto[]>([])
const total = ref(0)
const loading = ref(false)
const loadError = ref(false)

const formVisible = ref(false)
const saving = ref(false)
const formRef = ref<FormInstance>()
const form = reactive<{ studentId: string; changeType: string; newClassId: string; reason: string }>({
  studentId: '', changeType: 'SUSPEND', newClassId: '', reason: ''
})
const formRules: FormRules = {
  studentId: [{ required: true, message: '请选择学生', trigger: 'change' }],
  changeType: [{ required: true, message: '请选择类型', trigger: 'change' }],
  reason: [{ required: true, message: '请填写原因', trigger: 'blur' }]
}

const reviewVisible = ref(false)
const reviewSaving = ref(false)
const reviewTarget = ref<SchoolAcademicChangeDto | null>(null)
const reviewForm = reactive<{ decision: 'APPROVE' | 'REJECT'; comment: string }>({ decision: 'APPROVE', comment: '' })

const studentOptions = computed(() => students.value.filter(item => item.schoolId === schoolId.value))
const transferClasses = computed(() => classes.value.filter(item => item.schoolId === schoolId.value))
/** 学生当前行政班（用于转班约束与班级回显） */
const studentClassMap = computed(() => {
  const map = new Map<string, string>()
  students.value.forEach(item => map.set(item.id, item.classId))
  return map
})

function studentLabel(id?: string | null): string {
  return id ? students.value.find(item => item.id === id)?.name || id : '—'
}
function classLabel(id?: string | null): string {
  return id ? classes.value.find(item => item.id === id)?.name || id : '—'
}

async function loadData() {
  if (!schoolId.value) {
    items.value = []
    total.value = 0
    return
  }
  loading.value = true
  loadError.value = false
  try {
    const result = await getAcademicChangesApi({
      pageIndex: pageIndex.value, pageSize: pageSize.value, schoolId: schoolId.value,
      studentId: studentId.value || undefined, status: status.value || undefined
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

function search() { pageIndex.value = 1; loadData() }

function openForm() {
  form.studentId = ''
  form.changeType = 'SUSPEND'
  form.newClassId = ''
  form.reason = ''
  formVisible.value = true
}

async function save() {
  if (!formRef.value || !(await formRef.value.validate())) return
  if (form.changeType === 'TRANSFER') {
    const currentClass = studentClassMap.value.get(form.studentId)
    if (!form.newClassId) {
      ElMessage.warning('转班/转专业必须指定目标行政班')
      return
    }
    if (currentClass && form.newClassId === currentClass) {
      ElMessage.warning('目标行政班不能与学生当前班级相同')
      return
    }
  }
  saving.value = true
  try {
    await createAcademicChangeApi({
      schoolId: schoolId.value, studentId: form.studentId, changeType: form.changeType,
      newClassId: form.changeType === 'TRANSFER' ? form.newClassId : null,
      reason: form.reason.trim()
    })
    formVisible.value = false
    ElMessage.success('异动已提交，等待审核')
    await loadData()
  } finally {
    saving.value = false
  }
}

function openReview(row: SchoolAcademicChangeDto, decision: 'APPROVE' | 'REJECT') {
  reviewTarget.value = row
  reviewForm.decision = decision
  reviewForm.comment = ''
  reviewVisible.value = true
}

async function saveReview() {
  if (!reviewTarget.value) return
  if (reviewForm.decision === 'REJECT' && !reviewForm.comment.trim()) {
    ElMessage.warning('驳回必须填写理由')
    return
  }
  reviewSaving.value = true
  try {
    await reviewAcademicChangeApi(reviewTarget.value.id, {
      schoolId: reviewTarget.value.schoolId,
      commandId: crypto.randomUUID(),
      expectedRevision: reviewTarget.value.revision,
      decision: reviewForm.decision,
      comment: reviewForm.comment.trim() || null
    })
    reviewVisible.value = false
    ElMessage.success('审核完成')
    await loadData()
  } finally {
    reviewSaving.value = false
  }
}

async function cancel(row: SchoolAcademicChangeDto) {
  try {
    await ElMessageBox.confirm(`取消「${studentLabel(row.studentId)}」的异动申请？`, '取消异动', { type: 'warning' })
  } catch { return }
  await cancelAcademicChangeApi(row.id, { schoolId: row.schoolId, expectedRevision: row.revision })
  ElMessage.success('已取消')
  await loadData()
}

onMounted(async () => {
  const schoolList = await loadSchoolOptions().catch(() => [])
  schools.value = schoolList
  if (schoolList.length > 0) schoolId.value = schoolList[0].id
  getStudentsApi({ pageIndex: 1, pageSize: 500, enabled: true }).then(result => { students.value = result.items }).catch(() => { students.value = [] })
  getSchoolClassesApi({ pageIndex: 1, pageSize: 500, enabled: true }).then(result => { classes.value = result.items }).catch(() => { classes.value = [] })
  await loadData()
})
</script>

<style scoped lang="scss">
.toolbar { display: flex; gap: 6px; margin: 4px 0 16px; flex-wrap: wrap; }
.pagination { display: flex; justify-content: flex-end; margin-top: 16px; }
</style>
