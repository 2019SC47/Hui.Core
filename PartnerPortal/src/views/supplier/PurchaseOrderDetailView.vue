<template>
  <div class="po-detail-container" v-loading="loading">
    <!-- 顶部状态栏 -->
    <div class="action-topbar">
      <div class="left-nav">
        <el-button :icon="ArrowLeft" @click="router.push('/supplier/purchase-orders')">返回订单列表</el-button>
        <span class="page-title">采购订单详情</span>
        <el-tag :type="getStatusTag(order.status)" size="default" class="status-tag" effect="plain">
          {{ formatStatus(order.status) }}
        </el-tag>
        <el-tag v-if="order.id" type="info" size="default" effect="plain">
          版次 v{{ order.revision }}
        </el-tag>
      </div>
    </div>

    <!-- 加载失败 / 无权访问 -->
    <el-card v-if="loadError" class="box-card" shadow="never">
      <el-result icon="warning" title="采购订单未能加载" :sub-title="loadError">
        <template #extra>
          <el-button type="primary" @click="loadDetail()">重新加载</el-button>
          <el-button @click="router.push('/supplier/purchase-orders')">返回订单列表</el-button>
        </template>
      </el-result>
    </el-card>

    <template v-else>
      <!-- 订单头信息 -->
      <el-card class="box-card info-card" shadow="never">
        <template #header>
          <div class="card-header">
            <div class="header-left">
              <el-icon class="header-icon"><Document /></el-icon>
              <span class="title">订单基础信息 [ {{ order.orderNo }} ]</span>
            </div>
          </div>
        </template>

        <el-descriptions :column="3" border size="small">
          <el-descriptions-item label="订单号" :span="2">
            <span class="font-medium order-no">{{ order.orderNo }}</span>
          </el-descriptions-item>
          <el-descriptions-item label="结算币种">
            <el-tag size="small" effect="plain">{{ order.currencyCode || '-' }}</el-tag>
          </el-descriptions-item>
          <el-descriptions-item label="供应商名称" :span="2">
            {{ order.supplierName || '-' }}
          </el-descriptions-item>
          <el-descriptions-item label="下单日期">
            {{ formatDateOnly(order.orderDate) }}
          </el-descriptions-item>
          <el-descriptions-item label="期望交付">
            {{ formatDateOnly(order.expectedDate) }}
          </el-descriptions-item>
          <el-descriptions-item label="生效时间">
            {{ formatDate(order.approvedAt) }}
          </el-descriptions-item>
          <el-descriptions-item label="订单版次">
            v{{ order.revision }}
          </el-descriptions-item>
        </el-descriptions>
      </el-card>

      <!-- 行明细与交付进度 -->
      <el-card class="box-card material-card" shadow="never">
        <template #header>
          <div class="card-header">
            <div class="header-left">
              <el-icon class="header-icon"><GoodsFilled /></el-icon>
              <span class="title">订单行明细与交付进度</span>
            </div>
            <div class="header-right">
              <span class="summary-tip">
                共 {{ order.items.length }} 行 · 已收齐 {{ completedLineCount }} 行 · 部分收货 {{ partialLineCount }} 行
              </span>
            </div>
          </div>
        </template>

        <el-table :data="order.items" border style="width: 100%" class="po-table" empty-text="该订单暂无行明细">
          <el-table-column prop="lineNo" label="行号" width="60" align="center" />

          <el-table-column label="物料" min-width="200">
            <template #default="{ row }">
              <div class="mat-name">{{ row.materialName }}</div>
              <div class="mat-spec">{{ row.specification || '-' }}</div>
            </template>
          </el-table-column>

          <el-table-column label="订购数量" width="120" align="right">
            <template #default="{ row }">
              <span class="qty-strong">{{ formatQty(row.orderedQty) }}</span> {{ row.uomName }}
            </template>
          </el-table-column>

          <el-table-column label="交付进度（已收 / 订购）" width="220">
            <template #default="{ row }">
              <el-progress
                :percentage="deliveryPercent(row)"
                :status="progressStatus(row)"
                :stroke-width="10"
              />
              <div class="qty-text">
                已收 {{ formatQty(row.receivedQty) }} / 订购 {{ formatQty(row.orderedQty) }} {{ row.uomName }}
              </div>
            </template>
          </el-table-column>

          <el-table-column label="未税单价" width="110" align="right">
            <template #default="{ row }">
              {{ formatQty(row.unitPrice) }}
            </template>
          </el-table-column>

          <el-table-column label="税率" width="80" align="center">
            <template #default="{ row }">
              {{ row.taxRate }}%
            </template>
          </el-table-column>

          <el-table-column label="行金额小计（未税）" width="150" align="right">
            <template #default="{ row }">
              <span class="line-amount">{{ formatQty(row.orderedQty * row.unitPrice) }}</span>
            </template>
          </el-table-column>

          <el-table-column label="行期望交付" width="120" align="center">
            <template #default="{ row }">
              {{ formatDateOnly(row.expectedDate) }}
            </template>
          </el-table-column>
        </el-table>

        <!-- 汇总区域 -->
        <div class="po-summary-box">
          <div class="summary-left">
            <span class="summary-note">交付数量以采购方实际收货结果为准，此处为回看视图</span>
          </div>
          <div class="summary-right">
            <div class="summary-item">
              <span class="label">行金额合计（未税）：</span>
              <span class="val">{{ order.currencyCode || '-' }} {{ formatQty(totalLineAmount) }}</span>
            </div>
          </div>
        </div>
      </el-card>
    </template>
  </div>
</template>

<script setup lang="ts">
import { ref, computed, onMounted, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { ArrowLeft, Document, GoodsFilled } from '@element-plus/icons-vue'
import { useCompanyStore } from '@/stores/company'
import { isStaleCompanyError } from '@/api/http'
import {
  getPurchaseOrderDetailApi,
  type PartnerPurchaseOrderDetailDto,
  type PartnerPurchaseOrderItemDto
} from '@/api/purchaseOrder'

const route = useRoute()
const router = useRouter()
const companyStore = useCompanyStore()

const orderId = computed(() => route.params.id as string)
const loading = ref(false)
const loadError = ref('')

const order = ref<PartnerPurchaseOrderDetailDto>({
  id: '',
  orderNo: '',
  supplierName: '',
  status: '',
  revision: 0,
  currencyId: '',
  currencyCode: '',
  orderDate: '',
  items: []
})

const completedLineCount = computed(() =>
  order.value.items.filter((item) => item.orderedQty > 0 && item.receivedQty >= item.orderedQty).length
)

const partialLineCount = computed(() =>
  order.value.items.filter((item) => item.receivedQty > 0 && item.receivedQty < item.orderedQty).length
)

const totalLineAmount = computed(() =>
  order.value.items.reduce((sum, item) => sum + (Number(item.orderedQty) || 0) * (Number(item.unitPrice) || 0), 0)
)

const deliveryPercent = (item: PartnerPurchaseOrderItemDto) => {
  if (!item.orderedQty || item.orderedQty <= 0) return 0
  const percent = Math.round((item.receivedQty / item.orderedQty) * 100)
  // 超量收货时进度条封顶，实际数量以文字为准
  return Math.min(100, Math.max(0, percent))
}

const progressStatus = (item: PartnerPurchaseOrderItemDto) => {
  if (item.orderedQty > 0 && item.receivedQty >= item.orderedQty) return 'success'
  if (item.receivedQty > 0) return 'warning'
  return undefined
}

const formatStatus = (status: string) => {
  switch (status) {
    case 'OPEN': return '待交付'
    case 'PARTIALLY_RECEIVED': return '部分收货'
    case 'RECEIVED': return '已收货完成'
    default: return status || '-'
  }
}

const getStatusTag = (status: string) => {
  switch (status) {
    case 'OPEN': return 'primary'
    case 'PARTIALLY_RECEIVED': return 'warning'
    case 'RECEIVED': return 'success'
    default: return 'info'
  }
}

const formatQty = (value: number) => {
  return (Number(value) || 0).toLocaleString(undefined, { maximumFractionDigits: 4 })
}

const formatDate = (dateStr?: string) => {
  if (!dateStr) return '-'
  return dateStr.replace('T', ' ').substring(0, 16)
}

const formatDateOnly = (dateStr?: string) => {
  if (!dateStr) return '-'
  return dateStr.substring(0, 10)
}

let detailSeq = 0

const loadDetail = async () => {
  const companyId = companyStore.currentCompanyId
  if (!orderId.value || !companyId) {
    loadError.value = '缺少订单编号或企业上下文，无法加载。'
    return
  }
  const seq = ++detailSeq
  loading.value = true
  loadError.value = ''
  try {
    const res = await getPurchaseOrderDetailApi(orderId.value)
    if (seq !== detailSeq || companyStore.currentCompanyId !== companyId || !res) return
    order.value = res
  } catch (err: unknown) {
    // 错误提示已由请求层统一处理，这里只接管页面级失败态
    if (!isStaleCompanyError(err) && seq === detailSeq) {
      loadError.value = '订单可能不在可见范围、已不存在，或您没有该企业的访问权限。'
    }
  } finally {
    if (seq === detailSeq) loading.value = false
  }
}

watch(orderId, () => {
  loadDetail()
})

watch(() => companyStore.currentCompanyId, () => {
  loadDetail()
})

onMounted(() => {
  loadDetail()
})
</script>

<style scoped>
.po-detail-container {
  max-width: 1200px;
  margin: 0 auto;
  display: flex;
  flex-direction: column;
  gap: 16px;
}

.action-topbar {
  display: flex;
  justify-content: space-between;
  align-items: center;
  background: #ffffff;
  padding: 12px 20px;
  border-radius: 8px;
  border: 1px solid #e2e8f0;
}

.left-nav {
  display: flex;
  align-items: center;
  gap: 12px;
}

.page-title {
  font-size: 16px;
  font-weight: 600;
  color: #0f172a;
}

.status-tag {
  margin-left: 4px;
}

.box-card {
  border-radius: 8px;
  border: 1px solid #e2e8f0;
}

.card-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
}

.header-left {
  display: flex;
  align-items: center;
  gap: 8px;
}

.header-icon {
  font-size: 20px;
  color: #2563eb;
}

.title {
  font-size: 15px;
  font-weight: 600;
  color: #0f172a;
}

.order-no {
  font-family: Consolas, monospace;
  color: #2563eb;
}

.summary-tip {
  font-size: 12px;
  color: #64748b;
}

.font-medium {
  font-weight: 500;
}

.mat-name {
  font-weight: 600;
  color: #1e293b;
}

.mat-spec {
  font-size: 12px;
  color: #64748b;
}

.qty-strong {
  font-weight: 600;
  color: #0f172a;
}

.qty-text {
  font-size: 12px;
  color: #64748b;
  margin-top: 4px;
}

.line-amount {
  color: #059669;
  font-weight: 500;
}

.po-summary-box {
  margin-top: 20px;
  display: flex;
  justify-content: space-between;
  align-items: center;
  padding: 16px;
  background-color: #f8fafc;
  border-radius: 6px;
  border: 1px solid #e2e8f0;
}

.summary-left {
  flex: 1;
}

.summary-note {
  font-size: 12px;
  color: #94a3b8;
}

.summary-right {
  display: flex;
  flex-direction: column;
  gap: 8px;
  min-width: 240px;
  text-align: right;
}

.summary-item {
  display: flex;
  justify-content: space-between;
  font-size: 14px;
  color: #64748b;
}

.summary-item .val {
  font-weight: 600;
  color: #1e293b;
  font-family: Consolas, monospace;
}
</style>
