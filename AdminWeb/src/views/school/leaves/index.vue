<template>
  <div class="page">
    <header class="page-header">
      <div class="header-info">
        <h2>请假管理</h2>
        <p>学生请假申请与审批；批准后 Core 自动把请假区间内的课次考勤同步为请假</p>
      </div>
      <div class="header-actions">
        <el-button type="primary" @click="openForm()">新建申请</el-button>
      </div>
    </header>

    <div class="toolbar">
      <el-select v-model="query.schoolId" placeholder="全部学校" clearable filterable style="width: 170px" @change="onFilterSchoolChange">
        <el-option v-for="item in schools" :key="item.id" :label="item.name" :value="item.id" />
      </el-select>
      <el-select v-model="query.studentId" placeholder="全部学生" clearable filterable remote
        :remote-method="searchStudentOptions" :loading="studentSearching" style="width: 170px" @change="search">
        <el-option v-for="item in studentOptions" :key="item.id" :label="item.name" :value="item.id" />
      </el-select>
      <el-select v-model="query.status" placeholder="全部状态" clearable style="width: 130px" @change="search">
        <el-option v-for="(text, key) in LEAVE_STATUS" :key="key" :label="text" :value="key" />
      </el-select>
      <el-button @click="search">查询</el-button>
      <el-button @click="resetQuery">重置</el-button>
    </div>

    <div style="display:flex;justify-content:flex-end;margin-bottom:8px">
        <GridColumnSetting grid-key="school-leaves-index" :columns="columns" @change="columns = $event" />
      </div>
      <el-table v-loading="loading" :data="items" border>
      <el-table-column v-if="isColVisible('学生')" label="学生" min-width="140">
        <template #default="{ row }">
          <span>{{ row.studentName || '—' }}</span>
          <span v-if="row.studentNo" class="muted-no">{{ row.studentNo }}</span>
        </template>
      </el-table-column>
      <el-table-column v-if="isColVisible('类型')" label="类型" width="90">
        <template #default="{ row }">{{ LEAVE_TYPE[row.leaveType] || row.leaveType }}</template>
      </el-table-column>
      <el-table-column v-if="isColVisible('起止日期')" label="起止日期" width="200">
        <template #default="{ row }">{{ row.startDate }} 至 {{ row.endDate }}</template>
      </el-table-column>
      <el-table-column v-if="isColVisible('reason')" prop="reason" label="事由" min-width="180">
        <template #default="{ row }">
          <LongTextTooltip :text="(row as any).reason" />
        </template>
      </el-table-column>
      <el-table-column v-if="isColVisible('状态')" label="状态" width="100">
        <template #default="{ row }">
          <el-tag :type="statusTagIn(row.status, LEAVE_STATUS)" effect="light">{{ statusTextIn(row.status, LEAVE_STATUS) }}</el-tag>
        </template>
      </el-table-column>
      <el-table-column v-if="isColVisible('申请时间')" label="申请时间" width="170">
        <template #default="{ row }">{{ fmtDateTime(row.appliedAt) }}</template>
      </el-table-column>
      <el-table-column v-if="isColVisible('审批时间')" label="审批时间" width="170">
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

    <PaginationBar
          :page-index="query.pageIndex ?? 1"
          :page-size="query.pageSize ?? 20"
          :total="total"
          @change="handlePageChange"
          @refresh="loadData"
        />

    <el-dialog v-model="formVisible" title="新建请假申请" width="600px" destroy-on-close>
      <el-form ref="formRef" :model="form" :rules="formRules" label-width="100px">
        <el-form-item label="学校" prop="schoolId">
          <el-select v-model="form.schoolId" filterable style="width: 100%" @change="onFormSchoolChange">
            <el-option v-for="item in schools" :key="item.id" :label="item.name" :value="item.id" />
          </el-select>
        </el-form-item>
        <el-form-item label="学生" prop="studentId">
          <el-select v-model="form.studentId" filterable remote :remote-method="searchFormStudentOptions"
            :loading="studentSearching" placeholder="输入姓名或学号搜索" style="width: 100%">
            <el-option v-for="item in studentOptions" :key="item.id" :label="item.name" :value="item.id" />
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
        <el-descriptions-item label="学生">{{ review.target ? (review.target.studentName || review.target.studentNo || '—') : '—' }}</el-descriptions-item>
        <el-descriptions-item label="类型">{{ review.target ? (LEAVE_TYPE[review.target.leaveType] || review.target.leaveType) : '—' }}</el-descriptions-item>
        <el-descriptions-item label="起止日期" :span="2">{{ review.target ? `${review.target.startDate} 至 ${review.target.endDate}` : '—' }}</el-descriptions-item>
        <el-descriptions-item label="事由" :span="2">{{ review.target?.reason || '—' }}</el-descriptions-item>
      </el-descriptions>
      <el-form ref="reviewFormRef" :model="reviewForm" :rules="reviewRules" label-width="100px">
        <el-form-item label="审批教师" prop="reviewerTeacherId">
          <el-select v-model="reviewForm.reviewerTeacherId" filterable remote :remote-method="searchTeacherOptions"
            :loading="teacherSearching" placeholder="输入教师姓名搜索" style="width: 100%">
            <el-option v-for="item in teacherOptions" :key="item.id" :label="item.name" :value="item.id" />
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
        <el-button :type="reviewForm.approved ? 'success' : 'danger'" :loading="reviewing" @click="submitReview">
          {{ reviewForm.approved ? '确认批准' : '确认驳回' }}
        </el-button>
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
        <template #empty><EmptyState description="暂无审批记录" /></template>
      </el-table>
    </el-dialog>
  </div>
</template>

<script setup lang="ts">
import GridColumnSetting, { type GridColumnItem } from '@/components/common/GridColumnSetting.vue'
import LongTextTooltip from '@/components/common/LongTextTooltip.vue'
import { useRoute } from 'vue-router'
import PaginationBar from '@/components/common/PaginationBar.vue'
import { onMounted, reactive, ref } from 'vue'
import { ElMessage, ElMessageBox, type FormInstance, type FormRules } from 'element-plus'
import {
  getLeavesApi, createLeaveApi, reviewLeaveApi, cancelLeaveApi, getLeaveApprovalsApi,
  type SchoolLeaveDto, type SchoolLeaveQuery, type SchoolLeaveApprovalDto
} from '@/api/school-teaching-operation'
import {
  loadSchoolOptions, getStudentOptionsApi, getTeacherOptionsApi,
  type SchoolDto, type SchoolOptionDto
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

const route = useRoute()
const query = reactive<SchoolLeaveQuery>({
  pageIndex: 1, pageSize: 20, schoolId: undefined, studentId: undefined, status: (route.query.status as string) || undefined
})
const items = ref<SchoolLeaveDto[]>([])
const total = ref(0)
const loading = ref(false)
const loadError = ref(false)
const schools = ref<SchoolDto[]>([])
const studentOptions = ref<SchoolOptionDto[]>([])
const teacherOptions = ref<SchoolOptionDto[]>([])
const studentSearching = ref(false)
const teacherSearching = ref(false)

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

// 远程分页搜索候选；token 防止旧请求覆盖新结果
let studentQueryToken = 0
let teacherQueryToken = 0

async function searchStudentOptions(keyword?: string) {
  const token = ++studentQueryToken
  studentSearching.value = true
  try {
    const result = await getStudentOptionsApi({
      pageIndex: 1, pageSize: 20, schoolId: query.schoolId || undefined, keyword: keyword || undefined, enabled: true
    })
    if (token === studentQueryToken) studentOptions.value = result.items
  } catch {
    if (token === studentQueryToken) studentOptions.value = []
  } finally {
    if (token === studentQueryToken) studentSearching.value = false
  }
}

async function searchFormStudentOptions(keyword?: string) {
  if (!form.schoolId) { studentOptions.value = []; return }
  const token = ++studentQueryToken
  studentSearching.value = true
  try {
    const result = await getStudentOptionsApi({
      pageIndex: 1, pageSize: 20, schoolId: form.schoolId, keyword: keyword || undefined, enabled: true
    })
    if (token === studentQueryToken) studentOptions.value = result.items
  } catch {
    if (token === studentQueryToken) studentOptions.value = []
  } finally {
    if (token === studentQueryToken) studentSearching.value = false
  }
}

async function searchTeacherOptions(keyword?: string) {
  if (!review.target) { teacherOptions.value = []; return }
  const token = ++teacherQueryToken
  teacherSearching.value = true
  try {
    const result = await getTeacherOptionsApi({
      pageIndex: 1, pageSize: 20, schoolId: review.target.schoolId, keyword: keyword || undefined, enabled: true
    })
    if (token === teacherQueryToken) teacherOptions.value = result.items
  } catch {
    if (token === teacherQueryToken) teacherOptions.value = []
  } finally {
    if (token === teacherQueryToken) teacherSearching.value = false
  }
}

function onFilterSchoolChange() {
  query.studentId = undefined
  studentOptions.value = []
  search()
}

function onFormSchoolChange() {
  form.studentId = ''
  studentOptions.value = []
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
  teacherOptions.value = []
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
    `确定作废 ${row.studentName || row.studentNo || '该学生'} 的这条请假申请吗？作废后不可再审批。`,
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
  } catch {
    approvals.value = []
  } finally {
    approvalsLoading.value = false
  }
}

const columns = ref<GridColumnItem[]>([
  { prop: '学生', label: '学生', visible: true },
  { prop: '类型', label: '类型', visible: true },
  { prop: '起止日期', label: '起止日期', visible: true },
  { prop: 'reason', label: '事由', visible: true },
  { prop: '状态', label: '状态', visible: true },
  { prop: '申请时间', label: '申请时间', visible: true },
  { prop: '审批时间', label: '审批时间', visible: true },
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
.toolbar { display: flex; gap: 6px; margin: 4px 0 16px; flex-wrap: wrap; }
.pagination { display: flex; justify-content: flex-end; margin-top: 16px; }
.review-info { margin-bottom: 16px; }
.muted-no { margin-left: 6px; font-size: 12px; color: var(--el-text-color-secondary); }
</style>
