<template>
  <div class="page" v-loading="loading">
    <header class="page-header">
      <div class="header-info">
        <h2 class="page-title">
          {{ detail?.documentNo || '付款申请详情' }}
          <el-tag v-if="detail" :type="statusTag(detail.status)" size="small">{{ statusText(detail.status) }}</el-tag>
          <el-tag v-if="detail" size="small" effect="plain">{{ executionText(detail.executionStatus) }}</el-tag>
        </h2>
        <p class="page-desc">按应付核销生成付款申请；提审后走审批流，审批通过进入待执行</p>
      </div>
      <div class="header-actions">
        <el-button @click="goBack">返回列表</el-button>
        <el-button v-if="detail && editable(detail.status)" type="warning" :loading="submitting" @click="handleSubmit">提交审批</el-button>
        <el-button v-if="detail && cancelable(detail.status)" type="danger" :loading="cancelling" @click="handleCancel">撤销申请</el-button>
      </div>
    </header>

    <template v-if="detail">
      <el-card shadow="never" class="section-card">
        <div class="section-title">基本信息</div>
        <el-descriptions :column="3" border size="small">
          <el-descriptions-item label="申请单号">{{ detail.documentNo }}</el-descriptions-item>
          <el-descriptions-item label="状态">
            <el-tag :type="statusTag(detail.status)" size="small">{{ statusText(detail.status) }}</el-tag>
          </el-descriptions-item>
          <el-descriptions-item label="执行状态">{{ executionText(detail.executionStatus) }}</el-descriptions-item>
          <el-descriptions-item label="供应商">{{ detail.supplierName || '—' }}</el-descriptions-item>
          <el-descriptions-item label="币种">{{ detail.currencyCode }}</el-descriptions-item>
          <el-descriptions-item label="申请总金额">{{ formatAmount(detail.totalAmount) }}</el-descriptions-item>
          <el-descriptions-item label="单据日期">{{ detail.documentDate || '—' }}</el-descriptions-item>
          <el-descriptions-item label="提交时间">{{ detail.submittedAt ? fmtDateTime(detail.submittedAt) : '—' }}</el-descriptions-item>
          <el-descriptions-item label="审批时间">{{ detail.approvedAt ? fmtDateTime(detail.approvedAt) : '—' }}</el-descriptions-item>
          <el-descriptions-item label="创建时间">{{ fmtDateTime(detail.createdAt) }}</el-descriptions-item>
          <el-descriptions-item label="版本">V{{ detail.revision }}</el-descriptions-item>
          <el-descriptions-item label="审批流程">
            <el-link v-if="detail.workflowInstanceId" type="primary" @click="router.push(`/workflow/instance/${detail.workflowInstanceId}`)">查看审批流程</el-link>
            <span v-else>—</span>
          </el-descriptions-item>
        </el-descriptions>
      </el-card>

      <el-card shadow="never" class="section-card">
        <div class="section-title">核销明细</div>
        <el-table :data="detail.items || []" border size="small">
          <el-table-column prop="lineNo" label="#" width="50" align="center" />
          <el-table-column label="来源类型" width="120" align="center">
            <template #default="{ row }">{{ (row as ErpPaymentRequestItem).sourceType === 'PAYABLE' ? '应付账款' : (row as ErpPaymentRequestItem).sourceType }}</template>
          </el-table-column>
          <el-table-column prop="amount" label="本次申请金额" width="140" align="right">
            <template #default="{ row }">{{ formatAmount((row as ErpPaymentRequestItem).amount) }}</template>
          </el-table-column>
          <el-table-column label="到期日" width="130" align="center">
            <template #default="{ row }">{{ (row as ErpPaymentRequestItem).dueDate || '—' }}</template>
          </el-table-column>
          <template #empty>
            <EmptyState description="该申请没有核销明细" />
          </template>
        </el-table>
      </el-card>

      <el-card shadow="never" class="section-card">
        <div class="section-title">单据关系</div>
        <ErpDocumentRelationPanel type="PAYMENT_REQUEST" :document-id="detail.id" />
      </el-card>
    </template>

    <ErrorState v-else-if="loadError" @retry="loadDetail" />
  </div>
</template>

<script setup lang="ts">
import { computed, onMounted, ref, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { ElMessage, ElMessageBox } from 'element-plus'
import {
  getPaymentRequestApi, submitPaymentRequestApi, cancelPaymentRequestApi,
  type ErpPaymentRequestRow, type ErpPaymentRequestItem
} from '@/api/erp-finance'
import { statusText, statusTag, fmtDateTime } from '../purchase/shared'
import { formatAmount } from '@/utils/format'
import EmptyState from '@/components/common/EmptyState.vue'
import ErrorState from '@/components/common/ErrorState.vue'
import ErpDocumentRelationPanel from '../components/ErpDocumentRelationPanel.vue'

const route = useRoute()
const router = useRouter()
const requestId = computed(() => String(route.params.id || ''))

const detail = ref<ErpPaymentRequestRow | null>(null)
const loading = ref(false)
const loadError = ref(false)
const submitting = ref(false)
const cancelling = ref(false)

function editable(status: string): boolean {
  return status === 'DRAFT' || status === 'RETURNED' || status === 'REJECTED'
}

function cancelable(status: string): boolean {
  return editable(status) || status === 'PENDING_APPROVAL'
}

function executionText(status: string): string {
  const map: Record<string, string> = { NONE: '未执行', PARTIAL: '部分执行', COMPLETED: '已执行完毕' }
  return map[status] || status
}

async function loadDetail() {
  if (!requestId.value) return
  loading.value = true
  loadError.value = false
  try {
    detail.value = await getPaymentRequestApi(requestId.value)
  } catch {
    loadError.value = true
    detail.value = null
  } finally {
    loading.value = false
  }
}

function goBack() {
  router.push('/erp/payment-requests')
}

async function handleSubmit() {
  if (!detail.value) return
  try {
    await ElMessageBox.confirm(
      `确认提交申请「${detail.value.documentNo}」进入审批流程？提交后不可编辑。`,
      '提交审批', { type: 'warning' }
    )
  } catch { return }
  submitting.value = true
  try {
    await submitPaymentRequestApi(detail.value.id, { commandId: crypto.randomUUID(), expectedRevision: detail.value.revision })
    ElMessage.success('付款申请已提交审批')
    await loadDetail()
  } finally {
    submitting.value = false
  }
}

async function handleCancel() {
  if (!detail.value) return
  let comment = ''
  try {
    const result = await ElMessageBox.prompt('撤销将结束本次审批流程，请填写撤销原因：', '撤销付款申请', {
      confirmButtonText: '确认撤销',
      cancelButtonText: '取消',
      inputPlaceholder: '撤销原因（必填）',
      inputValidator: (value: string) => (value && value.trim() ? true : '请填写撤销原因')
    })
    comment = result.value
  } catch { return }
  cancelling.value = true
  try {
    await cancelPaymentRequestApi(detail.value.id, detail.value.revision, comment)
    ElMessage.success('付款申请已撤销')
    await loadDetail()
  } finally {
    cancelling.value = false
  }
}

watch(requestId, loadDetail)

onMounted(loadDetail)
</script>

<style scoped lang="scss">
.section-card { margin-bottom: 16px; }
.section-title { display: flex; align-items: center; gap: 8px; font-size: 14px; font-weight: 600; margin-bottom: 12px; }
</style>
