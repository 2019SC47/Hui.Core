<template>
  <div class="page">
    <header class="page-header">
      <div class="header-info">
        <h2>学籍异动</h2>
        <p>休学（须在读）/ 复学（须休学）/ 转班转专业（在读，须指定不同目标班）；同一学生同时只允许一条待审异动</p>
      </div>
      <div class="header-actions">
        <el-select v-model="schoolId" placeholder="请选择学校" filterable style="width: 200px" @change="onSchoolChange">
          <el-option v-for="item in schools" :key="item.id" :label="item.name" :value="item.id" />
        </el-select>
        <el-button type="primary" :disabled="!schoolId" @click="openForm()">新建异动</el-button>
      </div>
    </header>

    <div class="toolbar">
      <el-select v-model="studentId" placeholder="全部学生" clearable filterable remote
        :remote-method="searchStudentOptions" :loading="studentSearching" style="width: 170px" @change="search">
        <el-option v-for="item in studentOptions" :key="item.id" :label="item.name" :value="item.id" />
      </el-select>
      <el-select v-model="status" placeholder="全部状态" clearable style="width: 120px" @change="search">
        <el-option v-for="(text, key) in CHANGE_STATUS" :key="key" :label="text" :value="key" />
      </el-select>
      <el-button @click="search">查询</el-button>
    </div>

    <div style="display:flex;justify-content:flex-end;margin-bottom:8px">
        <GridColumnSetting grid-key="school-academic-changes-index" :columns="columns" @change="columns = $event" />
      </div>
      <el-table v-loading="loading" :data="items" border>
      <el-table-column v-if="isColVisible('学生')" label="学生" min-width="130">
        <template #default="{ row }">
          <span>{{ row.studentName || '—' }}</span>
          <span v-if="row.studentNo" class="muted-no">{{ row.studentNo }}</span>
        </template>
      </el-table-column>
      <el-table-column v-if="isColVisible('类型')" label="类型" width="110">
        <template #default="{ row }">{{ CHANGE_TYPE[row.changeType] || row.changeType }}</template>
      </el-table-column>
      <el-table-column v-if="isColVisible('学籍变化')" label="学籍变化" width="150">
        <template #default="{ row }">{{ STATUS_TEXT[row.oldStatus] || row.oldStatus }} → {{ STATUS_TEXT[row.newStatus] || row.newStatus }}</template>
      </el-table-column>
      <el-table-column v-if="isColVisible('班级变化')" label="班级变化" min-width="180">
        <template #default="{ row }">{{ row.oldClassName || '—' }} → {{ row.newClassName || '—' }}</template>
      </el-table-column>
      <el-table-column v-if="isColVisible('reason')" prop="reason" label="原因" min-width="170">
        <template #default="{ row }">
          <LongTextTooltip :text="(row as any).reason" />
        </template>
      </el-table-column>
      <el-table-column v-if="isColVisible('状态')" label="状态" width="100">
        <template #default="{ row }">
          <el-tag :type="statusTagIn(row.status, CHANGE_STATUS)" effect="light">{{ statusTextIn(row.status, CHANGE_STATUS) }}</el-tag>
        </template>
      </el-table-column>
      <el-table-column v-if="isColVisible('审核意见')" label="审核意见" min-width="140" show-overflow-tooltip>
        <template #default="{ row }">{{ row.reviewComment || '—' }}</template>
      </el-table-column>
      <el-table-column v-if="isColVisible('申请时间')" label="申请时间" width="170">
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

    <PaginationBar
          :page-index="pageIndex ?? 1"
          :page-size="pageSize ?? 20"
          :total="total"
          @change="handlePageChange"
          @refresh="loadData"
        />

    <el-dialog v-model="formVisible" title="新建学籍异动" width="600px" destroy-on-close>
      <el-form ref="formRef" :model="form" :rules="formRules" label-width="100px">
        <el-form-item label="学生" prop="studentId">
          <el-select v-model="form.studentId" filterable remote :remote-method="searchStudentOptions"
            :loading="studentSearching" placeholder="输入姓名或学号搜索" style="width: 100%" @change="onFormStudentChange">
            <el-option v-for="item in studentOptions" :key="item.id" :label="item.name" :value="item.id" />
          </el-select>
        </el-form-item>
        <el-form-item label="异动类型" prop="changeType">
          <el-radio-group v-model="form.changeType">
            <el-radio-button v-for="(text, key) in CHANGE_TYPE" :key="key" :value="key">{{ text }}</el-radio-button>
          </el-radio-group>
        </el-form-item>
        <el-form-item v-if="form.changeType === 'TRANSFER'" label="目标行政班" prop="newClassId">
          <el-select v-model="form.newClassId" filterable remote :remote-method="searchClassOptions"
            :loading="classSearching" placeholder="输入班级名称搜索" style="width: 100%">
            <el-option v-for="item in classOptions" :key="item.id" :label="item.name" :value="item.id" />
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

    <el-dialog v-model="reviewVisible" :title="reviewForm.decision === 'APPROVE' ? '批准异动' : '驳回异动'" width="560px" destroy-on-close>
      <el-descriptions :column="2" border class="review-info">
        <el-descriptions-item label="学生">{{ reviewTarget ? (reviewTarget.studentName || '—') + '（' + (reviewTarget.studentNo || '无学号') + '）' : '—' }}</el-descriptions-item>
        <el-descriptions-item label="类型">{{ reviewTarget ? (CHANGE_TYPE[reviewTarget.changeType] || reviewTarget.changeType) : '—' }}</el-descriptions-item>
        <el-descriptions-item label="学籍变化">{{ reviewTarget ? `${STATUS_TEXT[reviewTarget.oldStatus] || reviewTarget.oldStatus} → ${STATUS_TEXT[reviewTarget.newStatus] || reviewTarget.newStatus}` : '—' }}</el-descriptions-item>
        <el-descriptions-item label="班级变化">{{ reviewTarget ? `${reviewTarget.oldClassName || '—'} → ${reviewTarget.newClassName || '—'}` : '—' }}</el-descriptions-item>
        <el-descriptions-item label="申请原因" :span="2">{{ reviewTarget?.reason || '—' }}</el-descriptions-item>
      </el-descriptions>
      <el-form label-width="100px">
        <el-form-item label="审核意见">
          <el-input v-model="reviewForm.comment" type="textarea" :rows="2" maxlength="1000"
            :placeholder="reviewForm.decision === 'REJECT' ? '驳回必须填写理由' : '可留空'" />
        </el-form-item>
      </el-form>
      <el-alert type="warning" :closable="false" show-icon
        :title="reviewForm.decision === 'APPROVE'
          ? `批准后该学生学籍将变更为「${reviewTarget ? (STATUS_TEXT[reviewTarget.newStatus] || reviewTarget.newStatus) : '新状态'}」，班级变更同步生效。`
          : '驳回后该异动申请结束，学生可重新提交。'" />
      <template #footer>
        <el-button @click="reviewVisible = false">取消</el-button>
        <el-button :type="reviewForm.decision === 'APPROVE' ? 'success' : 'danger'" :loading="reviewSaving" @click="saveReview">
          {{ reviewForm.decision === 'APPROVE' ? '确认批准' : '确认驳回' }}
        </el-button>
      </template>
    </el-dialog>
  </div>
</template>

<script setup lang="ts">
import GridColumnSetting, { type GridColumnItem } from '@/components/common/GridColumnSetting.vue'
import LongTextTooltip from '@/components/common/LongTextTooltip.vue'
import PaginationBar from '@/components/common/PaginationBar.vue'
import { onMounted, reactive, ref } from 'vue'
import { ElMessage, ElMessageBox, type FormInstance, type FormRules } from 'element-plus'
import {
  getAcademicChangesApi, createAcademicChangeApi, reviewAcademicChangeApi, cancelAcademicChangeApi,
  type SchoolAcademicChangeDto
} from '@/api/school-affairs'
import {
  loadSchoolOptions, getStudentsApi, getStudentOptionsApi, getSchoolClassOptionsApi,
  type SchoolDto, type SchoolOptionDto
} from '@/api/school-base'
import { statusTextIn, statusTagIn, fmtDateTime } from '@/views/erp/purchase/shared'
import EmptyState from '@/components/common/EmptyState.vue'
import ErrorState from '@/components/common/ErrorState.vue'

const CHANGE_TYPE: Record<string, string> = { SUSPEND: '休学', RESUME: '复学', TRANSFER: '转班/转专业' }
const CHANGE_STATUS: Record<string, string> = { PENDING: '待审核', APPROVED: '已批准', REJECTED: '已驳回', CANCELLED: '已取消' }
const STATUS_TEXT: Record<string, string> = { ACTIVE: '在读', SUSPENDED: '休学' }

const schools = ref<SchoolDto[]>([])
const studentOptions = ref<SchoolOptionDto[]>([])
const classOptions = ref<SchoolOptionDto[]>([])
const studentSearching = ref(false)
const classSearching = ref(false)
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

// 远程分页搜索候选；token 防止旧请求覆盖新结果
let studentQueryToken = 0
let classQueryToken = 0

async function searchStudentOptions(keyword?: string) {
  if (!schoolId.value) { studentOptions.value = []; return }
  const token = ++studentQueryToken
  studentSearching.value = true
  try {
    const result = await getStudentOptionsApi({
      pageIndex: 1, pageSize: 20, schoolId: schoolId.value, keyword: keyword || undefined, enabled: true
    })
    if (token === studentQueryToken) studentOptions.value = result.items
  } catch {
    if (token === studentQueryToken) studentOptions.value = []
  } finally {
    if (token === studentQueryToken) studentSearching.value = false
  }
}

async function searchClassOptions(keyword?: string) {
  if (!schoolId.value) { classOptions.value = []; return }
  const token = ++classQueryToken
  classSearching.value = true
  try {
    const result = await getSchoolClassOptionsApi({
      pageIndex: 1, pageSize: 20, schoolId: schoolId.value, keyword: keyword || undefined, enabled: true
    })
    if (token === classQueryToken) classOptions.value = result.items
  } catch {
    if (token === classQueryToken) classOptions.value = []
  } finally {
    if (token === classQueryToken) classSearching.value = false
  }
}

function onSchoolChange() {
  studentId.value = undefined
  studentOptions.value = []
  classOptions.value = []
  search()
}

/** 转班校验需要学生当前班级；候选 options 不含 classId，按 id 精确回查一条 */
const studentCurrentClassId = ref('')

async function onFormStudentChange(id: string) {
  form.newClassId = ''
  studentCurrentClassId.value = ''
  if (!id || form.changeType !== 'TRANSFER') return
  try {
    const result = await getStudentsApi({ pageIndex: 1, pageSize: 1, id, schoolId: schoolId.value })
    studentCurrentClassId.value = result.items[0]?.classId || ''
  } catch {
    studentCurrentClassId.value = ''
  }
}

function handlePageChange(page: { pageIndex: number; pageSize: number }) {
  pageIndex.value = page.pageIndex
  pageSize.value = page.pageSize
  loadData()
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
    if (!form.newClassId) {
      ElMessage.warning('转班/转专业必须指定目标行政班')
      return
    }
    if (studentCurrentClassId.value && form.newClassId === studentCurrentClassId.value) {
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
    ElMessage.success(reviewForm.decision === 'APPROVE' ? '异动已批准' : '异动已驳回')
    await loadData()
  } finally {
    reviewSaving.value = false
  }
}

async function cancel(row: SchoolAcademicChangeDto) {
  const typeText = CHANGE_TYPE[row.changeType] || row.changeType
  try {
    await ElMessageBox.confirm(
      `确定取消「${row.studentName || row.studentNo || '该学生'}」的${typeText}申请吗？取消后该申请结束，不可再审批。`,
      '取消异动', { type: 'warning' }
    )
  } catch { return }
  try {
    await cancelAcademicChangeApi(row.id, { schoolId: row.schoolId, expectedRevision: row.revision })
  } catch { return }
  ElMessage.success('异动申请已取消')
  await loadData()
}

const columns = ref<GridColumnItem[]>([
  { prop: '学生', label: '学生', visible: true },
  { prop: '类型', label: '类型', visible: true },
  { prop: '学籍变化', label: '学籍变化', visible: true },
  { prop: '班级变化', label: '班级变化', visible: true },
  { prop: 'reason', label: '原因', visible: true },
  { prop: '状态', label: '状态', visible: true },
  { prop: '审核意见', label: '审核意见', visible: true },
  { prop: '申请时间', label: '申请时间', visible: true },
])

function isColVisible(prop: string): boolean {
  const item = columns.value.find((c: GridColumnItem) => c.prop === prop)
  return item ? item.visible : true
}

onMounted(async () => {
  const schoolList = await loadSchoolOptions().catch(() => [])
  schools.value = schoolList
  if (schoolList.length > 0) {
    schoolId.value = schoolList[0].id
    searchStudentOptions()
    searchClassOptions()
  }
  await loadData()
})
</script>

<style scoped lang="scss">
.toolbar { display: flex; gap: 6px; margin: 4px 0 16px; flex-wrap: wrap; }
.pagination { display: flex; justify-content: flex-end; margin-top: 16px; }
.review-info { margin-bottom: 16px; }
.muted-no { margin-left: 6px; font-size: 12px; color: var(--el-text-color-secondary); }
</style>
