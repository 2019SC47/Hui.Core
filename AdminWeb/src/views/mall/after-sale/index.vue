<template>
  <div class="page">
    <header class="page-header">
      <div>
        <h2>售后治理</h2>
        <p>退款/退货退款工单审核与退款执行</p>
      </div>
    </header>

    <div class="toolbar">
      <el-input v-model="query.orderNo" placeholder="订单号" clearable style="width: 200px" @keyup.enter="search" @clear="search" />
      <el-select v-model="query.type" placeholder="全部类型" clearable style="width: 130px" @change="search">
        <el-option label="仅退款" :value="0" />
        <el-option label="退货退款" :value="1" />
      </el-select>
      <el-select v-model="query.status" placeholder="全部状态" clearable style="width: 130px" @change="search">
        <el-option v-for="(text, key) in afterSaleStatuses" :key="key" :label="text" :value="Number(key)" />
      </el-select>
      <el-button @click="search">查询</el-button>
      <el-button @click="resetQuery">重置</el-button>
    </div>

    <div style="display:flex;justify-content:flex-end;margin-bottom:8px">
        <GridColumnSetting grid-key="mall-after-sale-index" :columns="columns" @change="columns = $event" />
      </div>
      <el-table v-loading="loading" :data="items" border>
      <el-table-column v-if="isColVisible('afterSaleNo')" prop="afterSaleNo" label="售后单号" width="180" />
      <el-table-column v-if="isColVisible('orderNo')" prop="orderNo" label="订单号" width="180" />
      <el-table-column v-if="isColVisible('类型')" label="类型" width="100">
        <template #default="{ row }">{{ row.type === 1 ? '退货退款' : '仅退款' }}</template>
      </el-table-column>
      <el-table-column v-if="isColVisible('reason')" prop="reason" label="售后原因" min-width="200">
        <template #default="{ row }">
          <LongTextTooltip :text="(row as any).reason" />
        </template>
      </el-table-column>
      <el-table-column v-if="isColVisible('退款金额')" label="退款金额" width="110" align="right">
        <template #default="{ row }">{{ formatAmount(row.refundAmount) }}</template>
      </el-table-column>
      <el-table-column v-if="isColVisible('状态')" label="状态" width="100">
        <template #default="{ row }">
          <el-tag :type="statusMeta(row.status).tag" size="small">{{ statusMeta(row.status).text }}</el-tag>
        </template>
      </el-table-column>
      <el-table-column v-if="isColVisible('申请时间')" label="申请时间" width="160">
        <template #default="{ row }">{{ fmtDateTime(row.createdAt) }}</template>
      </el-table-column>
      <el-table-column label="操作" width="200" fixed="right">
        <template #default="{ row }">
          <el-button link type="primary" @click="openDetail(row as MallAfterSaleItem)">详情</el-button>
          <el-button v-if="row.status === 0" link type="success" @click="handle(row as MallAfterSaleItem, 'approve')">同意</el-button>
          <el-button v-if="row.status === 0" link type="danger" @click="handle(row as MallAfterSaleItem, 'reject')">驳回</el-button>
          <el-button v-if="row.status === 1" link type="warning" @click="handle(row as MallAfterSaleItem, 'refund')">退款</el-button>
        </template>
      </el-table-column>
      <template #empty>
        <ErrorState v-if="loadError" @retry="loadData" />
        <EmptyState v-else description="暂无售后工单" />
      </template>
    </el-table>

    <PaginationBar
      :page-index="query.pageIndex ?? 1"
      :page-size="query.pageSize ?? 20"
      :total="total"
      @change="handlePageChange"
      @refresh="loadData"
    />

    <el-drawer v-model="detailVisible" title="售后工单详情" size="480px">
      <template v-if="detail">
        <el-descriptions :column="1" border>
          <el-descriptions-item label="售后单号">{{ detail.afterSaleNo }}</el-descriptions-item>
          <el-descriptions-item label="订单号">{{ detail.orderNo }}</el-descriptions-item>
          <el-descriptions-item label="类型">{{ detail.type === 1 ? '退货退款' : '仅退款' }}</el-descriptions-item>
          <el-descriptions-item label="状态">{{ statusMeta(detail.status).text }}</el-descriptions-item>
          <el-descriptions-item label="退款金额">{{ detail.refundAmount }}</el-descriptions-item>
          <el-descriptions-item label="售后原因">{{ detail.reason }}</el-descriptions-item>
          <el-descriptions-item label="处理备注">{{ detail.adminRemark || '—' }}</el-descriptions-item>
          <el-descriptions-item label="申请时间">{{ fmtDateTime(detail.createdAt) }}</el-descriptions-item>
          <el-descriptions-item label="处理时间">{{ fmtDateTime(detail.handledAt) }}</el-descriptions-item>
          <el-descriptions-item label="退款时间">{{ fmtDateTime(detail.refundedAt) }}</el-descriptions-item>
        </el-descriptions>
        <h4 class="refund-title">退款流水</h4>
        <el-table :data="detail.refunds" border size="small">
          <el-table-column prop="provider" label="渠道" width="100" />
          <el-table-column prop="amount" label="金额" width="100" align="right" />
          <el-table-column prop="transactionNo" label="流水号" min-width="140" show-overflow-tooltip />
          <el-table-column label="时间" width="150">
            <template #default="{ row }">{{ fmtDateTime(row.refundedAt) }}</template>
          </el-table-column>
          <template #empty>
            <EmptyState description="暂无退款流水" />
          </template>
        </el-table>
      </template>
    </el-drawer>
  </div>
</template>

<script setup lang="ts">
import GridColumnSetting, { type GridColumnItem } from '@/components/common/GridColumnSetting.vue'
import { formatAmount } from '@/utils/format'
import LongTextTooltip from '@/components/common/LongTextTooltip.vue'
import { useRoute } from 'vue-router'
import { onMounted, reactive, ref } from 'vue'
import { ElMessage, ElMessageBox } from 'element-plus'
import {
  getMallAfterSalesApi, getMallAfterSaleDetailApi, approveMallAfterSaleApi,
  rejectMallAfterSaleApi, refundMallAfterSaleApi,
  type MallAfterSaleItem, type MallAfterSaleDetail, type MallAfterSaleQuery
} from '@/api/mall'
import { fmtDateTime } from '@/views/erp/purchase/shared'
import EmptyState from '@/components/common/EmptyState.vue'
import ErrorState from '@/components/common/ErrorState.vue'
import PaginationBar from '@/components/common/PaginationBar.vue'

const afterSaleStatuses: Record<number, string> = {
  0: '待审核', 1: '已同意', 2: '已驳回', 3: '已退款', 4: '已取消'
}

function statusMeta(status: number): { text: string; tag: 'success' | 'info' | 'warning' | 'danger' | 'primary' } {
  if (status === 1) return { text: '已同意', tag: 'primary' }
  if (status === 2) return { text: '已驳回', tag: 'danger' }
  if (status === 3) return { text: '已退款', tag: 'success' }
  if (status === 4) return { text: '已取消', tag: 'info' }
  return { text: '待审核', tag: 'warning' }
}

const route = useRoute()
const query = reactive<MallAfterSaleQuery>({ pageIndex: 1, pageSize: 20, orderNo: '', type: null, status: route.query.status ? Number(route.query.status) : null })
const items = ref<MallAfterSaleItem[]>([])
const total = ref(0)
const loading = ref(false)
const loadError = ref(false)
const detailVisible = ref(false)
const detail = ref<MallAfterSaleDetail | null>(null)

async function loadData() {
  loading.value = true
  loadError.value = false
  try {
    const result = await getMallAfterSalesApi({ ...query, orderNo: query.orderNo?.trim() || undefined })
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

function handlePageChange(page: { pageIndex: number; pageSize: number }) {
  query.pageIndex = page.pageIndex
  query.pageSize = page.pageSize
  loadData()
}
function resetQuery() {
  query.orderNo = ''
  query.type = null
  query.status = null
  search()
}

async function openDetail(row: MallAfterSaleItem) {
  detail.value = await getMallAfterSaleDetailApi(row.id)
  detailVisible.value = true
}

async function handle(row: MallAfterSaleItem, action: 'approve' | 'reject' | 'refund') {
  const labels = {
    approve: { text: `确认同意售后单「${row.afterSaleNo}」？同意后可执行退款。`, title: '同意售后', verb: '已同意' },
    reject: { text: `确认驳回售后单「${row.afterSaleNo}」？`, title: '驳回售后', verb: '已驳回' },
    refund: { text: `确认对售后单「${row.afterSaleNo}」执行退款？金额 ${row.refundAmount}。`, title: '执行退款', verb: '已退款' }
  }[action]
  const { value: remark } = await ElMessageBox.prompt(labels.text, labels.title, {
    inputPlaceholder: '处理备注（可选）',
    inputValue: row.adminRemark || '',
    inputValidator: (input: string) => !input || input.length <= 500 || '备注不超过 500 字',
    type: action === 'reject' ? 'warning' : 'info'
  }).catch(() => ({ value: undefined }))
  if (remark === undefined) return
  const payload = { remark: remark || '' }
  if (action === 'approve') await approveMallAfterSaleApi(row.id, payload)
  else if (action === 'reject') await rejectMallAfterSaleApi(row.id, payload)
  else await refundMallAfterSaleApi(row.id, payload)
  ElMessage.success(`售后单${labels.verb}`)
  await loadData()
}

const columns = ref<GridColumnItem[]>([
  { prop: 'afterSaleNo', label: '售后单号', visible: true },
  { prop: 'orderNo', label: '订单号', visible: true },
  { prop: '类型', label: '类型', visible: true },
  { prop: 'reason', label: '售后原因', visible: true },
  { prop: '退款金额', label: '退款金额', visible: true },
  { prop: '状态', label: '状态', visible: true },
  { prop: '申请时间', label: '申请时间', visible: true },
])

function isColVisible(prop: string): boolean {
  const item = columns.value.find((c: GridColumnItem) => c.prop === prop)
  return item ? item.visible : true
}

onMounted(loadData)
</script>

<style scoped lang="scss">
.toolbar { display: flex; gap: 8px; margin: 4px 0 16px; }
.pagination { display: flex; justify-content: flex-end; margin-top: 16px; }
.refund-title { margin: 16px 0 8px; }
</style>
