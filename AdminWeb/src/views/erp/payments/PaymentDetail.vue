<template>
  <div class="page" v-loading="loading">
    <header class="page-header">
      <div class="header-info">
        <h2 class="page-title">
          {{ detail?.paymentNo || '付款记录详情' }}
          <el-tag v-if="detail" :type="detail.status === 'COMPLETED' ? 'success' : 'info'" size="small">{{ detail.status }}</el-tag>
        </h2>
        <p class="page-desc">付款执行记录：线下支付登记或申请审批通过后执行</p>
      </div>
      <div class="header-actions">
        <el-button @click="goBack">返回列表</el-button>
      </div>
    </header>

    <template v-if="detail">
      <el-card shadow="never" class="section-card">
        <div class="section-title">基本信息</div>
        <el-descriptions :column="3" border size="small">
          <el-descriptions-item label="付款单号">{{ detail.paymentNo }}</el-descriptions-item>
          <el-descriptions-item label="供应商">{{ detail.supplierName || '—' }}</el-descriptions-item>
          <el-descriptions-item label="币种">{{ detail.currencyCode }}</el-descriptions-item>
          <el-descriptions-item label="付款金额">{{ formatAmount(detail.amount) }}</el-descriptions-item>
          <el-descriptions-item label="付款时间">{{ fmtDateTime(detail.paidAt) }}</el-descriptions-item>
          <el-descriptions-item label="付款渠道">{{ detail.channel || '—' }}</el-descriptions-item>
          <el-descriptions-item label="参考号">{{ detail.referenceNo || '—' }}</el-descriptions-item>
          <el-descriptions-item label="状态">{{ detail.status }}</el-descriptions-item>
          <el-descriptions-item label="创建时间">{{ fmtDateTime(detail.createdAt) }}</el-descriptions-item>
          <el-descriptions-item label="来源付款申请">
            <el-link v-if="detail.requestId" type="primary" @click="router.push(`/erp/payment-requests/${detail.requestId}`)">
              {{ requestNo || '查看来源付款申请' }}
            </el-link>
            <span v-else>线下直付</span>
          </el-descriptions-item>
        </el-descriptions>
      </el-card>

      <el-card shadow="never" class="section-card">
        <div class="section-title">核销明细</div>
        <el-table :data="detail.allocations || []" border size="small">
          <el-table-column label="来源类型" width="120" align="center">
            <template #default="{ row }">{{ (row as ErpPaymentAllocation).sourceType === 'PAYABLE' ? '应付账款' : (row as ErpPaymentAllocation).sourceType }}</template>
          </el-table-column>
          <el-table-column prop="amount" label="核销金额" width="140" align="right">
            <template #default="{ row }">{{ formatAmount((row as ErpPaymentAllocation).amount) }}</template>
          </el-table-column>
          <template #empty>
            <EmptyState description="该付款没有核销明细" />
          </template>
        </el-table>
      </el-card>

      <el-card shadow="never" class="section-card">
        <div class="section-title">单据关系</div>
        <ErpDocumentRelationPanel type="PAYMENT" :document-id="detail.id" />
      </el-card>
    </template>

    <ErrorState v-else-if="loadError" @retry="loadDetail" />
  </div>
</template>

<script setup lang="ts">
import { computed, onMounted, ref, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { getPaymentApi, getPaymentRequestApi, type ErpPaymentRow, type ErpPaymentAllocation } from '@/api/erp-finance'
import { fmtDateTime } from '../purchase/shared'
import { formatAmount } from '@/utils/format'
import EmptyState from '@/components/common/EmptyState.vue'
import ErrorState from '@/components/common/ErrorState.vue'
import ErpDocumentRelationPanel from '../components/ErpDocumentRelationPanel.vue'

const route = useRoute()
const router = useRouter()
const paymentId = computed(() => String(route.params.id || ''))

const detail = ref<ErpPaymentRow | null>(null)
const loading = ref(false)
const loadError = ref(false)
const requestNo = ref('')

async function loadDetail() {
  if (!paymentId.value) return
  loading.value = true
  loadError.value = false
  try {
    const payment = await getPaymentApi(paymentId.value)
    detail.value = payment
    await loadRequestNo(payment.requestId)
  } catch {
    loadError.value = true
    detail.value = null
  } finally {
    loading.value = false
  }
}

/** 来源付款申请 Id 补一次查询换取可读单号 */
async function loadRequestNo(requestId?: string | null) {
  requestNo.value = ''
  if (!requestId) return
  try {
    requestNo.value = (await getPaymentRequestApi(requestId)).documentNo
  } catch {
    requestNo.value = ''
  }
}

function goBack() {
  router.push('/erp/payments')
}

watch(paymentId, loadDetail)

onMounted(loadDetail)
</script>

<style scoped lang="scss">
.section-card { margin-bottom: 16px; }
.section-title { display: flex; align-items: center; gap: 8px; font-size: 14px; font-weight: 600; margin-bottom: 12px; }
</style>
