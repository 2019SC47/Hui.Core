<template>
  <div class="page">
    <header class="page-header">
      <div>
        <h2>请假管理</h2>
        <p>学生请假申请与审批；批准后 Core 自动把请假区间内的课次考勤同步为请假</p>
      </div>
      <el-button type="primary" @click="openForm()">新建申请</el-button>
    </header>

    <div class="toolbar">
      <el-select v-model="query.schoolId" placeholder="全部学校" clearable filterable style="width: 170px" @change="search">
        <el-option v-for="item in schools" :key="item.id" :label="item.name" :value="item.id" />
      </el-select>
      <el-select v-model="query.studentId" placeholder="全部学生" clearable filterable style="width: 170px" @change="search">
        <el-option v-for="item in students" :key="item.id" :label="item.name" :value="item.id" />
      </el-select>
      <el-select v-model="query.status" placeholder="全部状态" clearable style="width: 130px" @change="search">
        <el-option v-for="(text, key) in LEAVE_STATUS" :key="key" :label="text" :value="key" />
      </el-select>
      <el-button @click="search">查询</el-button>
      <el-button @click="resetQuery">重置</el-button>
    </div>

    <el-table v-loading="loading" :data="items" border>
      <el-table-column label="学生" min-width="120">
        <template #default="{ row }">{{ studentLabel(row.studentId) }}</template>
      </el-table-column>
      <el-table-column label="类型" width="90">
        <template #default="{ row }">{{ LEAVE_TYPE[row.leaveType] || row.leaveType }}</template>
      </el-table-column>
      <el-table-column label="起止日期" width="200">
        <template #default="{ row }">{{ row.startDate }} 至 {{ row.endDate }}</template>
      </el-table-column>
      <el-table-column prop="reason" label="事由" min-width="180" show-overflow-tooltip />
      <el-table-column label="状态" width="100">
        <template #default="{ row }">
          <el-tag :type="statusTagIn(row.status, LEAVE_STATUS)" effect="light">{{ statusTextIn(row.status, LEAVE_STATUS) }}</el-tag>
        </template>
      </el-table-column>
      <el-table-column label="申请时间" width="170">
        <template #default="{ row }">{{ fmtDateTime(row.appliedAt) }}</template>
      </el-table-column>
      <el-table-column label="审批时间" width="170">
        <template #default="{ row }">{{ row.reviewedAt ? fmtDateTime(row.reviewedAt) : '—' }}</template>
      </el-table-column>
      <el-table-column label="操作" width="150" fixed="right">
        <template #default="{ row }">
          <template v-if="row.status === 'PENDING'">
            <el-button link type="primary" @click="openReview(row as SchoolLeaveDto)">审批</el-button>
            <el-button link type="danger" @click="cancel(row as SchoolLeaveDto)">作废</el-button>
          </template>
          <!-- 已作废单 Core 不写留痕，无审批记录可查 -->
          <el-button v-else-if="row.status !== 'CANCELLED'" link type="primary" @click="openApprovals(row as SchoolLeaveDto)">审批记录</el-button>
          <span v-else>—</span>
        </template>
      </el-table-column>
      <template #empty>
        <ErrorState v-if="loadError" @retry="loadData" />
        <EmptyState v-else description="暂无请假申请" />
      </template>
    </el-table>

    <el-pagination v-model:current-page="query.pageIndex" v-model:page-size="query.pageSize"
      :total="total" :page-sizes="[10, 20, 50]" layout="total, sizes, prev, pager, next"
      class="pagination" @current-change="loadData" @size-change="loadData" />

    <el-dialog v-model="formVisible" title="新建请假申请" width="600px" destroy-on-close>
      <el-form ref="formRef" :model="form" :rules="formRules" label-width="100px">
        <el-form-item label="学校" prop="schoolId">
          <el-select v-model="form.schoolId" filterable style="width: 100%" @change="form.studentId = ''">
            <el-option v-for="item in schools" :key="item.id" :label="item.name" :value="item.id" />
          </el-select>
        </el-form-item>
        <el-form-item label="学生" prop="studentId">
          <el-select v-model="form.studentId" filterable style="width: 100%">
            <el-option v-for="item in formStudents" :key="item.id" :label="item.name" :value="item.id" />
          </el-select>
        </el-form-item>
        <el-row :gutter="16">
          <el-col :span="12">
            <el-form-item label="类型" prop="leaveType">
              <el-select v-model="form.leaveType" filterable allow-create default-first-option style="width: 100%">
                <el-option v-for="(text, key) in LEAVE_TYPE" :key="key" :label="text" :value="key" />
              </el-select>
            </el-form-item>
          </el-col>
          <el-col :span="12">
            <el-form-item label="起止日期" required>
              <el-date-picker v-model="form.range" type="daterange" value-format="YYYY-MM-DD"
                start-placeholder="开始" end-placeholder="结束" style="width: 100%" />
            </el-form-item>
          </el-col>
        </el-row>
        <el-form-item label="事由" prop="reason">
          <el-input v-model="form.reason" type="textarea" :rows="3" maxlength="1000" show-word-limit />
        </el-form-item>
      </el-form>
      <template #footer>
        <el-button @click="formVisible = false">取消</el-button>
        <el-button type="primary" :loading="saving" @click="save">提交申请</el-button>
      </template>
    </el-dialog>

    <el-dialog v-model="reviewVisible" title="请假审批" width="560px" destroy-on-close>
      <el-descriptions :column="2" border class="review-info">
        <el-descriptions-item label="学生">{{ review.target ? studentLabel(review.target.studentId) : '—' }}</el-descriptions-item>
        <el-descriptions-item label="类型">{{ review.target ? (LEAVE_TYPE[review.target.leaveType] || review.target.leaveType) : '—' }}</el-descriptions-item>
        <el-descriptions-item label="起止日期" :span="2">{{ review.target ? `${review.target.startDate} 至 ${review.target.endDate}` : '—' }}</el-descriptions-item>
        <el-descriptions-item label="事由" :span="2">{{ review.target?.reason || '—' }}</el-descriptions-item>
      </el-descriptions>
      <el-form ref="reviewFormRef" :model="reviewForm" :rules="reviewRules" label-width="100px">
        <el-form-item label="审批教师" prop="reviewerTeacherId">
          <el-select v-model="reviewForm.reviewerTeacherId" filterable style="width: 100%">
            <el-option v-for="item in reviewTeachers" :key="item.id" :label="item.name" :value="item.id" />
          </el-select>
        </el-form-item>
        <el-form-item label="结论" prop="approved">
          <el-radio-group v-model="reviewForm.approved">
            <el-radio-button :value="true">批准</el-radio-button>
            <el-radio-button :value="false">驳回</el-radio-button>
          </el-radio-group>
        </el-form-item>
        <el-form-item label="意见">
          <el-input v-model="reviewForm.comment" type="textarea" :rows="2" maxlength="500" />
        </el-form-item>
      </el-form>
      <el-alert v-if="reviewForm.approved" type="info" :closable="false" show-icon
        title="批准后将自动把请假区间内该生课次考勤同步为请假（已有考勤记录也会覆盖）。" />
      <template #footer>
        <el-button @click="reviewVisible = false">取消</el-button>
        <el-button type="primary" :loading="reviewing" @click="submitReview">提交审批</el-button>
      </template>
    </el-dialog>

    <el-dialog v-model="approvalsVisible" title="审批记录" width="640px" destroy-on-close>
      <el-table v-loading="approvalsLoading" :data="approvals" border size="small">
        <el-table-column label="步骤" width="70" align="center">
          <template #default="{ row }">{{ row.stepNo }}</template>
        </el-table-column>
        <el-table-column prop="reviewerTeacherName" label="审批教师" min-width="110" />
        <el-table-column label="结论" width="90">
          <template #default="{ row }">
            <el-tag :type="row.decision === 'APPROVED' ? 'success' : 'danger'" effect="light">
              {{ APPROVAL_DECISION[row.decision] || row.decision }}
            </el-tag>
          </template>
        </el-table-column>
        <el-table-column label="意见" min-width="140" show-overflow-tooltip>
          <template #default="{ row }">{{ row.comment || '—' }}</template>
        </el-table-column>
        <el-table-column label="时间" width="170">
          <template #default="{ row }">{{ fmtDateTime(row.actedAt) }}</template>
        </el-table-column>
        <template #empty>暂无审批记录</template>
      </el-table>
    </el-dialog>
  </div>
</template>

<script setup lang="ts">
import { computed, onMounted, reactive, ref } from 'vue'
import { ElMessage, ElMessageBox, type FormInstance, type FormRules } from 'element-plus'
import {
  getLeavesApi, createLeaveApi, reviewLeaveApi, cancelLeaveApi, getLeaveApprovalsApi,
  type SchoolLeaveDto, type SchoolLeaveQuery, type SchoolLeaveApprovalDto
} from '@/api/school-teaching-operation'
import {
  loadSchoolOptions, getStudentsApi, getTeachersApi,
  type SchoolDto, type SchoolStudentDto, type SchoolTeacherDto
} from '@/api/school-base'
import { statusTextIn, statusTagIn, fmtDateTime } from '@/views/erp/purchase/shared'
import EmptyState from '@/components/common/EmptyState.vue'
import ErrorState from '@/components/common/ErrorState.vue'

const LEAVE_STATUS: Record<string, string> = {
  PENDING: '待审批', APPROVED: '已批准', REJECTED: '已驳回', CANCELLED: '已作废'
}
const APPROVAL_DECISION: Record<string, string> = {
  APPROVED: '通过', REJECTED: '驳回'
}
/** Core 仅 Normalize 大写不校验取值，PERSONAL 为默认值，其余类型可自由扩展 */
const LEAVE_TYPE: Record<string, string> = {
  PERSONAL: '事假', SICK: '病假', OTHER: '其他'
}

const query = reactive<SchoolLeaveQuery>({
  pageIndex: 1, pageSize: 20, schoolId: undefined, studentId: undefined, status: undefined
})
const items = ref<SchoolLeaveDto[]>([])
const total = ref(0)
const loading = ref(false)
const loadError = ref(false)
const schools = ref<SchoolDto[]>([])
const students = ref<SchoolStudentDto[]>([])
const teachers = ref<SchoolTeacherDto[]>([])

const formVisible = ref(false)
const saving = ref(false)
const formRef = ref<FormInstance>()
const form = reactive<{
  schoolId: string; studentId: string; leaveType: string; range: string[]; reason: string
}>({ schoolId: '', studentId: '', leaveType: 'PERSONAL', range: [], reason: '' })

const formRules: FormRules = {
  schoolId: [{ required: true, message: '请选择学校', trigger: 'change' }],
  studentId: [{ required: true, message: '请选择学生', trigger: 'change' }],
  leaveType: [{ required: true, message: '请选择类型', trigger: 'change' }],
  reason: [{ required: true, message: '请填写事由', trigger: 'blur' }]
}

const reviewVisible = ref(false)
const reviewing = ref(false)
const reviewFormRef = ref<FormInstance>()
const review = reactive<{ target?: SchoolLeaveDto | null }>({ target: null })
const reviewForm = reactive<{ reviewerTeacherId: string; approved: boolean; comment: string }>({
  reviewerTeacherId: '', approved: true, comment: ''
})
const reviewRules: FormRules = {
  reviewerTeacherId: [{ required: true, message: '请选择审批教师', trigger: 'change' }]
}

const formStudents = computed(() => students.value.filter(item => item.schoolId === form.schoolId))
const reviewTeachers = computed(() => teachers.value.filter(item => review.target && item.schoolId === review.target.schoolId && item.enabled))

function studentLabel(id?: string | null): string {
  if (!id) return '—'
  return students.value.find(item => item.id === id)?.name || id
}

async function loadData() {
  loading.value = true
  loadError.value = false
  try {
    const result = await getLeavesApi({
      ...query,
      schoolId: query.schoolId || undefined,
      studentId: query.studentId || undefined,
      status: query.status || undefined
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
  query.studentId = undefined
  query.status = undefined
  search()
}

function openForm() {
  form.schoolId = ''
  form.studentId = ''
  form.leaveType = 'PERSONAL'
  form.range = []
  form.reason = ''
  formVisible.value = true
}

async function save() {
  if (!formRef.value || !(await formRef.value.validate())) return
  if (!form.range || form.range.length !== 2) {
    ElMessage.warning('请选择起止日期')
    return
  }
  if (form.range[1] < form.range[0]) {
    ElMessage.warning('结束日期不能早于开始日期')
    return
  }
  saving.value = true
  try {
    await createLeaveApi({
      schoolId: form.schoolId, studentId: form.studentId,
      leaveType: form.leaveType.trim().toUpperCase(),
      startDate: form.range[0], endDate: form.range[1],
      reason: form.reason.trim()
    })
    formVisible.value = false
    ElMessage.success('申请已提交，等待审批')
    await loadData()
  } finally {
    saving.value = false
  }
}

function openReview(row: SchoolLeaveDto) {
  review.target = row
  reviewForm.reviewerTeacherId = ''
  reviewForm.approved = true
  reviewForm.comment = ''
  reviewVisible.value = true
}

async function submitReview() {
  if (!reviewFormRef.value || !(await reviewFormRef.value.validate())) return
  if (!review.target) return
  reviewing.value = true
  try {
    await reviewLeaveApi(review.target.id, {
      reviewerTeacherId: reviewForm.reviewerTeacherId,
      approved: reviewForm.approved,
      comment: reviewForm.comment.trim() || null
    })
    reviewVisible.value = false
    ElMessage.success(reviewForm.approved ? '已批准，考勤将自动同步' : '已驳回')
    await loadData()
  } finally {
    reviewing.value = false
  }
}

async function cancel(row: SchoolLeaveDto) {
  const confirmed = await ElMessageBox.confirm(
    `确定作废 ${studentLabel(row.studentId)} 的这条请假申请吗？作废后不可再审批。`,
    '作废确认', { type: 'warning' }
  ).catch(() => false)
  if (!confirmed) return
  await cancelLeaveApi(row.id)
  ElMessage.success('已作废')
  await loadData()
}

const approvalsVisible = ref(false)
const approvalsLoading = ref(false)
const approvals = ref<SchoolLeaveApprovalDto[]>([])

async function openApprovals(row: SchoolLeaveDto) {
  approvalsVisible.value = true
  approvalsLoading.value = true
  approvals.value = []
  try {
    const result = await getLeaveApprovalsApi(row.id, 1, 50)
    approvals.value = result.items
  } finally {
    approvalsLoading.value = false
  }
}

onMounted(async () => {
  loadSchoolOptions().then(result => { schools.value = result }).catch(() => { schools.value = [] })
  getStudentsApi({ pageIndex: 1, pageSize: 500, enabled: true }).then(result => { students.value = result.items }).catch(() => { students.value = [] })
  getTeachersApi({ pageIndex: 1, pageSize: 500, enabled: true }).then(result => { teachers.value = result.items }).catch(() => { teachers.value = [] })
  await loadData()
})
</script>

<style scoped lang="scss">
.toolbar { display: flex; gap: 6px; margin: 4px 0 16px; flex-wrap: wrap; }
.pagination { display: flex; justify-content: flex-end; margin-top: 16px; }
.review-info { margin-bottom: 16px; }
</style>
