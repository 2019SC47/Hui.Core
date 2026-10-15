<template>
  <div class="page">
    <header class="page-header">
      <div class="header-info">
        <h2>资助申请</h2>
        <p>申请由学生端提交，管理端仅审核；批准占用名额与预算（Core 条件更新保证不超发）</p>
      </div>
      <div class="header-actions">
        <el-select v-model="schoolId" placeholder="请选择学校" filterable style="width: 200px" @change="onSchoolChange">
          <el-option v-for="item in schools" :key="item.id" :label="item.name" :value="item.id" />
        </el-select>
      </div>
    </header>

    <div class="toolbar">
      <el-select v-model="programId" placeholder="全部项目" clearable filterable remote
        :remote-method="searchProgramOptions" :loading="programSearching" style="width: 220px" @change="search">
        <el-option v-for="item in programOptions" :key="item.id" :label="item.name" :value="item.id" />
      </el-select>
      <el-select v-model="status" placeholder="全部状态" clearable style="width: 130px" @change="search">
        <el-option v-for="(text, key) in APPLICATION_STATUS" :key="key" :label="text" :value="key" />
      </el-select>
      <el-button @click="search">查询</el-button>
    </div>

    <div style="display:flex;justify-content:flex-end;margin-bottom:8px">
        <GridColumnSetting grid-key="school-aid-applications-index" :columns="columns" @change="columns = $event" />
      </div>
      <el-table v-loading="loading" :data="items" border>
      <el-table-column v-if="isColVisible('studentNo')" prop="studentNo" label="学号" width="120" />
      <el-table-column v-if="isColVisible('studentName')" prop="studentName" label="学生" width="110" />
      <el-table-column v-if="isColVisible('programName')" prop="programName" label="项目" min-width="160" show-overflow-tooltip />
      <el-table-column v-if="isColVisible('reason')" prop="reason" label="申请理由" min-width="200">
        <template #default="{ row }">
          <LongTextTooltip :text="(row as any).reason" />
        </template>
      </el-table-column>
      <el-table-column v-if="isColVisible('拟发金额')" label="拟发金额" width="110" align="right">
        <template #default="{ row }">{{ row.awardedAmount > 0 ? `¥${row.awardedAmount}` : '—' }}</template>
      </el-table-column>
      <el-table-column v-if="isColVisible('状态')" label="状态" width="100">
        <template #default="{ row }">
          <el-tag :type="statusTagIn(row.status, APPLICATION_STATUS)" effect="light">{{ statusTextIn(row.status, APPLICATION_STATUS) }}</el-tag>
        </template>
      </el-table-column>
      <el-table-column v-if="isColVisible('申请时间')" label="申请时间" width="170">
        <template #default="{ row }">{{ fmtDateTime(row.createdAt) }}</template>
      </el-table-column>
      <el-table-column v-if="isColVisible('审核时间')" label="审核时间" width="170">
        <template #default="{ row }">{{ row.reviewedAt ? fmtDateTime(row.reviewedAt) : '—' }}</template>
      </el-table-column>
      <el-table-column label="操作" width="140" fixed="right">
        <template #default="{ row }">
          <template v-if="row.status === 'PENDING'">
            <el-button link type="success" @click="openReview(row as SchoolAidApplicationDto, 'APPROVE')">批准</el-button>
            <el-button link type="danger" @click="openReview(row as SchoolAidApplicationDto, 'REJECT')">驳回</el-button>
          </template>
          <el-button v-else link type="info" @click="showActions(row as SchoolAidApplicationDto)">历史</el-button>
        </template>
      </el-table-column>
      <template #empty>
        <ErrorState v-if="loadError" @retry="loadData" />
        <EmptyState v-else description="暂无申请" />
      </template>
    </el-table>

    <PaginationBar
          :page-index="pageIndex ?? 1"
          :page-size="pageSize ?? 20"
          :total="total"
          @change="handlePageChange"
          @refresh="loadData"
        />

    <el-dialog v-model="reviewVisible" :title="reviewForm.decision === 'APPROVE' ? '批准资助申请' : '驳回资助申请'" width="560px" destroy-on-close>
      <el-descriptions :column="2" border class="review-info">
        <el-descriptions-item label="学生">{{ reviewTarget ? `${reviewTarget.studentName}（${reviewTarget.studentNo}）` : '—' }}</el-descriptions-item>
        <el-descriptions-item label="项目">{{ reviewTarget?.programName || '—' }}</el-descriptions-item>
        <el-descriptions-item label="申请理由" :span="2">{{ reviewTarget?.reason || '—' }}</el-descriptions-item>
      </el-descriptions>
      <el-form label-width="100px">
        <el-form-item label="审核意见">
          <el-input v-model="reviewForm.reason" type="textarea" :rows="2" maxlength="1000"
            :placeholder="reviewForm.decision === 'REJECT' ? '驳回必须填写原因' : '可留空'" />
        </el-form-item>
      </el-form>
      <el-alert type="info" :closable="false" show-icon
        :title="reviewForm.decision === 'APPROVE'
          ? '批准将按项目人均金额占用名额与预算；名额或预算不足会被 Core 拒绝。'
          : '驳回必须填写原因（Core 强校验）。'" />
      <template #footer>
        <el-button @click="reviewVisible = false">取消</el-button>
        <el-button type="primary" :loading="reviewSaving" @click="saveReview">确认{{ reviewForm.decision === 'APPROVE' ? '批准' : '驳回' }}</el-button>
      </template>
    </el-dialog>

    <el-dialog v-model="actionsVisible" title="处置历史" width="680px" destroy-on-close>
      <el-table :data="actions" border size="small">
        <el-table-column label="动作" width="110">
          <template #default="{ row }">{{ ACTION_TEXT[row.actionType] || row.actionType }}</template>
        </el-table-column>
        <el-table-column label="版本" width="120">
          <template #default="{ row }">{{ row.expectedRevision }} → {{ row.revision }}</template>
        </el-table-column>
        <el-table-column label="结果状态" width="110">
          <template #default="{ row }">{{ statusTextIn(row.status, APPLICATION_STATUS) }}</template>
        </el-table-column>
        <el-table-column label="拟发金额" width="110" align="right">
          <template #default="{ row }">{{ row.awardedAmount > 0 ? `¥${row.awardedAmount}` : '—' }}</template>
        </el-table-column>
        <el-table-column label="原因" min-width="140" show-overflow-tooltip>
          <template #default="{ row }">{{ row.reason || '—' }}</template>
        </el-table-column>
        <el-table-column label="时间" width="170">
          <template #default="{ row }">{{ fmtDateTime(row.createdAt) }}</template>
        </el-table-column>
        <template #empty><EmptyState description="暂无处置记录" /></template>
      </el-table>
    </el-dialog>
  </div>
</template>

<script setup lang="ts">
import GridColumnSetting, { type GridColumnItem } from '@/components/common/GridColumnSetting.vue'
import LongTextTooltip from '@/components/common/LongTextTooltip.vue'
import PaginationBar from '@/components/common/PaginationBar.vue'
import { onMounted, reactive, ref } from 'vue'
import { ElMessage } from 'element-plus'
import {
  getAidApplicationsApi, reviewAidApplicationApi, getAidApplicationActionsApi, getAidProgramOptionsApi,
  type SchoolAidApplicationDto, type SchoolAidActionDto
} from '@/api/school-affairs'
import { loadSchoolOptions, type SchoolDto, type SchoolOptionDto } from '@/api/school-base'
import { statusTextIn, statusTagIn, fmtDateTime } from '@/views/erp/purchase/shared'
import EmptyState from '@/components/common/EmptyState.vue'
import ErrorState from '@/components/common/ErrorState.vue'

const APPLICATION_STATUS: Record<string, string> = {
  PENDING: '待审核', APPROVED: '已批准', REJECTED: '已驳回'
}
const ACTION_TEXT: Record<string, string> = {
  APPROVE: '批准', REJECT: '驳回'
}

const schools = ref<SchoolDto[]>([])
const programOptions = ref<SchoolOptionDto[]>([])
const programSearching = ref(false)
const schoolId = ref('')
const programId = ref<string | undefined>()
const status = ref<string | undefined>()
const pageIndex = ref(1)
const pageSize = ref(20)
const items = ref<SchoolAidApplicationDto[]>([])
const total = ref(0)
const loading = ref(false)
const loadError = ref(false)

const reviewVisible = ref(false)
const reviewSaving = ref(false)
const reviewTarget = ref<SchoolAidApplicationDto | null>(null)
const reviewForm = reactive<{ decision: 'APPROVE' | 'REJECT'; reason: string }>({ decision: 'APPROVE', reason: '' })

const actionsVisible = ref(false)
const actions = ref<SchoolAidActionDto[]>([])

// 远程分页搜索候选；token 防止旧请求覆盖新结果
let programQueryToken = 0

async function searchProgramOptions(keyword?: string) {
  if (!schoolId.value) { programOptions.value = []; return }
  const token = ++programQueryToken
  programSearching.value = true
  try {
    const result = await getAidProgramOptionsApi({
      pageIndex: 1, pageSize: 20, schoolId: schoolId.value, keyword: keyword || undefined
    })
    if (token === programQueryToken) programOptions.value = result.items
  } catch {
    if (token === programQueryToken) programOptions.value = []
  } finally {
    if (token === programQueryToken) programSearching.value = false
  }
}

function onSchoolChange() {
  programId.value = undefined
  programOptions.value = []
  search()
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
    const result = await getAidApplicationsApi({
      pageIndex: pageIndex.value, pageSize: pageSize.value, schoolId: schoolId.value,
      programId: programId.value || undefined, status: status.value || undefined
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

function openReview(row: SchoolAidApplicationDto, decision: 'APPROVE' | 'REJECT') {
  reviewTarget.value = row
  reviewForm.decision = decision
  reviewForm.reason = ''
  reviewVisible.value = true
}

async function saveReview() {
  if (!reviewTarget.value) return
  if (reviewForm.decision === 'REJECT' && !reviewForm.reason.trim()) {
    ElMessage.warning('驳回必须填写原因')
    return
  }
  reviewSaving.value = true
  try {
    await reviewAidApplicationApi(reviewTarget.value.id, {
      schoolId: reviewTarget.value.schoolId,
      commandId: crypto.randomUUID(),
      expectedRevision: reviewTarget.value.revision,
      decision: reviewForm.decision,
      reason: reviewForm.reason.trim() || null
    })
    reviewVisible.value = false
    ElMessage.success(reviewForm.decision === 'APPROVE' ? '已批准' : '已驳回')
    await loadData()
  } finally {
    reviewSaving.value = false
  }
}

async function showActions(row: SchoolAidApplicationDto) {
  actionsVisible.value = true
  actions.value = []
  try {
    actions.value = await getAidApplicationActionsApi(row.id, row.schoolId)
  } catch {
    actions.value = []
  }
}

const columns = ref<GridColumnItem[]>([
  { prop: 'studentNo', label: '学号', visible: true },
  { prop: 'studentName', label: '学生', visible: true },
  { prop: 'programName', label: '项目', visible: true },
  { prop: 'reason', label: '申请理由', visible: true },
  { prop: '拟发金额', label: '拟发金额', visible: true },
  { prop: '状态', label: '状态', visible: true },
  { prop: '申请时间', label: '申请时间', visible: true },
  { prop: '审核时间', label: '审核时间', visible: true },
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
    searchProgramOptions()
  }
  await loadData()
})
</script>

<style scoped lang="scss">
.toolbar { display: flex; gap: 6px; margin: 4px 0 16px; flex-wrap: wrap; }
.pagination { display: flex; justify-content: flex-end; margin-top: 16px; }
.review-info { margin-bottom: 16px; }
</style>
