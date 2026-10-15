<template>
  <div class="page" v-loading="loading">
    <header class="page-header">
      <div class="header-info">
        <h2 class="page-title">
          {{ detail?.orderNo || '采购订单详情' }}
          <el-tag v-if="detail" :type="statusTag(detail.status)" size="small">{{ statusText(detail.status) }}</el-tag>
        </h2>
        <p class="page-desc">查看订单明细、报价来源与请购来源分配，草稿状态可直接提交审批</p>
      </div>
      <div class="header-actions">
        <el-button @click="goBack">返回列表</el-button>
        <template v-if="detail && detail.status === 'DRAFT'">
          <el-button @click="openEdit">编辑</el-button>
          <el-button type="primary" :loading="submitting" @click="handleSubmit">提交审批</el-button>
        </template>
      </div>
    </header>

    <template v-if="detail">
      <el-card shadow="never" class="section-card">
        <div class="section-title">基本信息</div>
        <el-descriptions :column="3" border size="small">
          <el-descriptions-item label="订单号">{{ detail.orderNo }}</el-descriptions-item>
          <el-descriptions-item label="状态">
            <el-tag :type="statusTag(detail.status)" size="small">{{ statusText(detail.status) }}</el-tag>
          </el-descriptions-item>
          <el-descriptions-item label="版本">V{{ detail.revision }}</el-descriptions-item>
          <el-descriptions-item label="供应商">{{ detail.supplierName ? `${detail.supplierName}${detail.supplierCode ? `（${detail.supplierCode}）` : ''}` : detail.supplierId }}</el-descriptions-item>
          <el-descriptions-item label="币种">{{ detail.currencyName ? `${detail.currencyName}（${detail.currencyCode}）` : detail.currencyId }}</el-descriptions-item>
          <el-descriptions-item label="项目">{{ detail.projectName ? `${detail.projectName}（${detail.projectNo}）` : '—' }}</el-descriptions-item>
          <el-descriptions-item label="下单日期">{{ fmtDate(detail.orderDate) }}</el-descriptions-item>
          <el-descriptions-item label="期望到货">{{ fmtDate(detail.expectedDate) }}</el-descriptions-item>
          <el-descriptions-item label="直采原因">{{ detail.directPurchaseReason || '—' }}</el-descriptions-item>
        </el-descriptions>
      </el-card>

      <PurchaseOrderAssistant v-if="detail.id === orderId" :key="detail.id" :order-id="detail.id" :revision="detail.revision" />

      <el-card shadow="never" class="section-card">
        <div class="section-title">
          订单明细
          <span class="amount">合计金额：{{ totalAmount }}</span>
        </div>
        <el-table :data="detail.items" border size="small">
          <el-table-column prop="lineNo" label="#" width="50" align="center" />
          <el-table-column label="物料" min-width="200" show-overflow-tooltip>
            <template #default="{ row }">{{ row.materialName || row.materialId }}</template>
          </el-table-column>
          <el-table-column prop="specification" label="规格" min-width="120" show-overflow-tooltip />
          <el-table-column prop="orderedQty" label="数量" width="110" align="right" />
          <el-table-column prop="unitPrice" label="单价" width="110" align="right" />
          <el-table-column label="税率" width="90" align="right">
            <template #default="{ row }">{{ (row.taxRate * 100).toFixed(2) }}%</template>
          </el-table-column>
          <el-table-column label="金额" width="120" align="right">
            <template #default="{ row }">{{ lineAmount(row as PurchaseOrderItem) }}</template>
          </el-table-column>
          <el-table-column label="期望到货" width="120" align="center">
            <template #default="{ row }">{{ fmtDate(row.expectedDate) }}</template>
          </el-table-column>
          <el-table-column prop="remark" label="备注" min-width="140" show-overflow-tooltip />
        </el-table>
      </el-card>

      <el-card shadow="never" class="section-card">
        <div class="section-title">来源追踪</div>
        <el-table :data="detail.items" border size="small">
          <el-table-column prop="lineNo" label="#" width="50" align="center" />
          <el-table-column label="物料" min-width="200" show-overflow-tooltip>
            <template #default="{ row }">{{ row.materialName || row.materialId }}</template>
          </el-table-column>
          <el-table-column label="报价来源" width="120" align="center">
            <template #default="{ row }">
              <el-tag v-if="row.quotationItemId" type="success" size="small">关联报价</el-tag>
              <el-tag v-else type="info" size="small">直接采购</el-tag>
            </template>
          </el-table-column>
          <el-table-column label="请购来源" min-width="320">
            <template #default="{ row }">
              <template v-if="row.requestAllocations.length">
                <el-tag v-for="(alloc, index) in row.requestAllocations" :key="index" class="alloc-tag" size="small" type="primary">
                  {{ alloc.requestItemId }} × {{ alloc.quantity }}
                </el-tag>
              </template>
              <span v-else class="muted">—</span>
            </template>
          </el-table-column>
        </el-table>
        <p class="hint">每行若无请购来源即为直采，须在单据头填写直采原因；来源数量守恒由 Core 保存时校验。</p>
      </el-card>
    </template>

    <ErrorState v-else-if="loadError" @retry="loadDetail" />

    <OrderFormDialog v-model:visible="formVisible" :order-id="orderId" @saved="loadDetail" />
  </div>
</template>

<script setup lang="ts">
import { computed, onMounted, ref, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { ElMessage, ElMessageBox } from 'element-plus'
import { getPurchaseOrderApi, submitPurchaseOrderApi, type PurchaseOrderDetail, type PurchaseOrderItem } from '@/api/procurement'
import { statusText, statusTag, fmtDate } from './shared'
import ErrorState from '@/components/common/ErrorState.vue'
import OrderFormDialog from './OrderFormDialog.vue'
import PurchaseOrderAssistant from './PurchaseOrderAssistant.vue'

const route = useRoute()
const router = useRouter()
const orderId = computed(() => String(route.params.id || ''))

const detail = ref<PurchaseOrderDetail | null>(null)
const loading = ref(false)
const loadError = ref(false)
const submitting = ref(false)
const formVisible = ref(false)

const totalAmount = computed(() => {
  if (!detail.value) return '—'
  const sum = detail.value.items.reduce((acc, item) => acc + item.orderedQty * item.unitPrice, 0)
  return sum.toFixed(2)
})

function lineAmount(row: PurchaseOrderDetail['items'][number]): string {
  return (row.orderedQty * row.unitPrice).toFixed(2)
}

async function loadDetail() {
  if (!orderId.value) return
  loading.value = true
  loadError.value = false
  try {
    detail.value = await getPurchaseOrderApi(orderId.value)
  } catch {
    loadError.value = true
    detail.value = null
  } finally {
    loading.value = false
  }
}

function goBack() {
  router.push('/erp/purchase/order')
}

function openEdit() {
  formVisible.value = true
}

async function handleSubmit() {
  if (!detail.value) return
  try {
    await ElMessageBox.confirm(`确认提交采购订单「${detail.value.orderNo}」进入审批？`, '提交审批', { type: 'warning' })
  } catch { return }
  submitting.value = true
  try {
    await submitPurchaseOrderApi(detail.value.id, detail.value.revision)
    ElMessage.success('采购订单已提交审批')
    await loadDetail()
  } finally {
    submitting.value = false
  }
}

watch(orderId, loadDetail)

onMounted(async () => {
  await loadDetail()
})
</script>

<style scoped lang="scss">
.section-card { margin-bottom: 16px; }
.section-title { display: flex; align-items: center; gap: 8px; font-size: 14px; font-weight: 600; margin-bottom: 12px; }
.amount { margin-left: auto; font-size: 13px; color: var(--el-color-danger); font-weight: normal; }
.alloc-tag { margin: 2px 4px 2px 0; }
.muted { color: var(--el-text-color-secondary); }
.hint { margin: 8px 0 0; font-size: 12px; color: var(--el-text-color-secondary); }
</style>
