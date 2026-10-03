<template>
  <div class="page">
    <header class="page-header">
      <div>
        <h2>资助申请</h2>
        <p>申请由学生端提交，管理端仅审核；批准占用名额与预算（Core 条件更新保证不超发）</p>
      </div>
      <el-select v-model="schoolId" placeholder="请选择学校" filterable style="width: 200px" @change="search">
        <el-option v-for="item in schools" :key="item.id" :label="item.name" :value="item.id" />
      </el-select>
    </header>

    <div class="toolbar">
      <el-select v-model="programId" placeholder="全部项目" clearable filterable style="width: 220px" @change="search">
        <el-option v-for="item in programs" :key="item.id" :label="item.name" :value="item.id" />
      </el-select>
      <el-select v-model="status" placeholder="全部状态" clearable style="width: 130px" @change="search">
        <el-option v-for="(text, key) in APPLICATION_STATUS" :key="key" :label="text" :value="key" />
      </el-select>
      <el-button @click="search">查询</el-button>
    </div>

    <el-table v-loading="loading" :data="items" border>
      <el-table-column prop="studentNo" label="学号" width="120" />
      <el-table-column prop="studentName" label="学生" width="110" />
      <el-table-column prop="programName" label="项目" min-width="160" show-overflow-tooltip />
      <el-table-column prop="reason" label="申请理由" min-width="200" show-overflow-tooltip />
      <el-table-column label="拟发金额" width="110" align="right">
        <template #default="{ row }">{{ row.awardedAmount > 0 ? `¥${row.awardedAmount}` : '—' }}</template>
      </el-table-column>
      <el-table-column label="状态" width="100">
        <template #default="{ row }">
          <el-tag :type="statusTagIn(row.status, APPLICATION_STATUS)" effect="light">{{ statusTextIn(row.status, APPLICATION_STATUS) }}</el-tag>
        </template>
      </el-table-column>
      <el-table-column label="申请时间" width="170">
        <template #default="{ row }">{{ fmtDateTime(row.createdAt) }}</template>
      </el-table-column>
      <el-table-column label="审核时间" width="170">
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

    <el-pagination v-model:current-page="pageIndex" v-model:page-size="pageSize"
      :total="total" :page-sizes="[10, 20, 50]" layout="total, sizes, prev, pager, next"
      class="pagination" @current-change="loadData" @size-change="loadData" />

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

    <el-dialog v-model="actionsVisible" title="处置历史" width="640px" destroy-on-close>
      <el-table :data="actions" border size="small">
        <el-table-column prop="actionType" label="动作" width="110" />
        <el-table-column label="版本" width="120">
          <template #default="{ row }">{{ row.expectedRevision }} → {{ row.revision }}</template>
        </el-table-column>
        <el-table-column prop="status" label="结果状态" width="100" />
        <el-table-column prop="awardedAmount" label="拟发金额" width="100" align="right" />
        <el-table-column prop="reason" label="原因" min-width="140" show-overflow-tooltip />
        <el-table-column label="时间" width="170">
          <template #default="{ row }">{{ fmtDateTime(row.createdAt) }}</template>
        </el-table-column>
        <template #empty><EmptyState description="暂无处置记录" /></template>
      </el-table>
    </el-dialog>
  </div>
</template>

<script setup lang="ts">
import { computed, onMounted, reactive, ref } from 'vue'
import { ElMessage } from 'element-plus'
import {
  getAidApplicationsApi, reviewAidApplicationApi, getAidApplicationActionsApi, getAidProgramsApi,
  type SchoolAidApplicationDto, type SchoolAidProgramDto, type SchoolAidActionDto
} from '@/api/school-affairs'
import { loadSchoolOptions, type SchoolDto } from '@/api/school-base'
import { statusTextIn, statusTagIn, fmtDateTime } from '@/views/erp/purchase/shared'
import EmptyState from '@/components/common/EmptyState.vue'
import ErrorState from '@/components/common/ErrorState.vue'

const APPLICATION_STATUS: Record<string, string> = {
  PENDING: '待审核', APPROVED: '已批准', REJECTED: '已驳回'
}

const schools = ref<SchoolDto[]>([])
const programs = ref<SchoolAidProgramDto[]>([])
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

const programOptions = computed(() => programs.value.filter(item => item.schoolId === schoolId.value))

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
  actions.value = await getAidApplicationActionsApi(row.id, row.schoolId)
  actionsVisible.value = true
}

onMounted(async () => {
  const schoolList = await loadSchoolOptions().catch(() => [])
  schools.value = schoolList
  if (schoolList.length > 0) schoolId.value = schoolList[0].id
  getAidProgramsApi({ pageIndex: 1, pageSize: 500, schoolId: schoolId.value })
    .then(result => { programs.value = result.items }).catch(() => { programs.value = [] })
  await loadData()
})
</script>

<style scoped lang="scss">
.toolbar { display: flex; gap: 6px; margin: 4px 0 16px; flex-wrap: wrap; }
.pagination { display: flex; justify-content: flex-end; margin-top: 16px; }
.review-info { margin-bottom: 16px; }
</style>
