<template>
  <div class="page">
    <header class="page-header">
      <div>
        <h2>应付余额</h2>
        <p>按来源单据登记的应付金额、已付、付款预占与可申请余额</p>
      </div>
      <div class="header-actions">
        <el-button :disabled="!items.length" @click="handleExport">导出</el-button>
        <GridColumnSetting grid-key="erp-payable" :columns="columns" @change="columns = $event" />
      </div>
    </header>

    <div class="toolbar">
      <el-select v-model="query.supplierId" placeholder="全部供应商" clearable filterable remote reserve-keyword
        :remote-method="searchSupplierOptions" :loading="supplierSearching" style="width: 220px" @change="search">
        <el-option v-for="item in supplierOptions" :key="item.id" :label="optionLabel(supplierOptions, item.id)" :value="item.id" />
      </el-select>
      <el-select v-model="query.status" placeholder="全部状态" clearable style="width: 130px" @change="search">
        <el-option v-for="(label, key) in payableStatusOptions" :key="key" :label="label" :value="key" />
      </el-select>
      <el-date-picker v-model="dueRange" type="daterange" value-format="YYYY-MM-DD" range-separator="至"
        start-placeholder="到期起" end-placeholder="到期止" style="width: 260px" @change="search" />
      <el-button @click="search">查询</el-button>
      <el-button @click="resetQuery">重置</el-button>
    </div>

    <el-table v-loading="loading" :data="items" border>
      <el-table-column v-if="isColVisible('supplierName')" prop="supplierName" label="供应商" min-width="180" show-overflow-tooltip />
      <el-table-column v-if="isColVisible('sourceType')" label="来源类型" width="140">
        <template #default="{ row }">{{ row.sourceType || '—' }}</template>
      </el-table-column>
      <el-table-column v-if="isColVisible('currencyCode')" prop="currencyCode" label="币种" width="80" align="center" />
      <el-table-column v-if="isColVisible('originalAmount')" prop="originalAmount" label="原始金额" width="130" align="right" />
      <el-table-column v-if="isColVisible('adjustedAmount')" prop="adjustedAmount" label="调整金额" width="120" align="right" />
      <el-table-column v-if="isColVisible('paidAmount')" prop="paidAmount" label="已付金额" width="130" align="right" />
      <el-table-column v-if="isColVisible('reservedPaymentAmount')" prop="reservedPaymentAmount" label="付款预占" width="130" align="right" />
      <el-table-column v-if="isColVisible('outstandingAmount')" label="未付余额" width="130" align="right">
        <template #default="{ row }">
          <span class="amount-strong">{{ formatAmount(row.outstandingAmount) }}</span>
        </template>
      </el-table-column>
      <el-table-column v-if="isColVisible('availablePaymentAmount')" label="可申请余额" width="130" align="right">
        <template #default="{ row }">{{ formatAmount(row.availablePaymentAmount) }}</template>
      </el-table-column>
      <el-table-column v-if="isColVisible('dueDate')" label="到期日" width="120" align="center">
        <template #default="{ row }">{{ fmtDate(row.dueDate) }}</template>
      </el-table-column>
      <el-table-column v-if="isColVisible('status')" label="状态" width="100" align="center">
        <template #default="{ row }">
          <el-tag :type="payableStatusTag(row.status)" size="small">{{ payableStatusText(row.status) }}</el-tag>
        </template>
      </el-table-column>
      <template #empty>
        <ErrorState v-if="loadError" @retry="loadData" />
        <EmptyState v-else description="暂无应付记录" />
      </template>
    </el-table>

    <PaginationBar
          :page-index="query.pageIndex ?? 1"
          :page-size="query.pageSize ?? 20"
          :total="total"
          @change="handlePageChange"
          @refresh="loadData"
        />
  </div>
</template>

<script setup lang="ts">
import { formatAmount } from '@/utils/format'
import PaginationBar from '@/components/common/PaginationBar.vue'
import { useRoute } from 'vue-router'
import { onMounted, reactive, ref } from 'vue'
import { ElMessage } from 'element-plus'
import { getPayablesApi, type ErpPayableRow, type ErpPayableQuery } from '@/api/erp-finance'
import { getSupplierOptionsApi, type MasterOption } from '@/api/procurement'
import { fmtDate, optionLabel, cleanQuery } from '../purchase/shared'
import type { GridColumnItem } from '@/components/common/GridColumnSetting.vue'
import EmptyState from '@/components/common/EmptyState.vue'
import ErrorState from '@/components/common/ErrorState.vue'
import { exportToCsv } from '@/utils/export'

/** 应付结算状态与采购单据状态语义不同，单独定义 */
const payableStatusOptions: Record<string, string> = { OPEN: '未结', CLOSED: '已结清' }

const route = useRoute()
const query = reactive<ErpPayableQuery>({ pageIndex: 1, pageSize: 20, supplierId: undefined, status: route.query.status ? String(route.query.status) : '', dueFrom: undefined, dueTo: undefined })
const dueRange = ref<[string, string] | null>(null)
const items = ref<ErpPayableRow[]>([])
const total = ref(0)
const loading = ref(false)
const loadError = ref(false)
const supplierOptions = ref<MasterOption[]>([])
const supplierSearching = ref(false)

const columns = ref<GridColumnItem[]>([
  { prop: 'supplierName', label: '供应商', visible: true },
  { prop: 'sourceType', label: '来源类型', visible: true },
  { prop: 'currencyCode', label: '币种', visible: true },
  { prop: 'originalAmount', label: '原始金额', visible: true },
  { prop: 'adjustedAmount', label: '调整金额', visible: true },
  { prop: 'paidAmount', label: '已付金额', visible: true },
  { prop: 'reservedPaymentAmount', label: '付款预占', visible: true },
  { prop: 'outstandingAmount', label: '未付余额', visible: true },
  { prop: 'availablePaymentAmount', label: '可申请余额', visible: true },
  { prop: 'dueDate', label: '到期日', visible: true },
  { prop: 'status', label: '状态', visible: true }
])

function isColVisible(prop: string): boolean {
  const item = columns.value.find((column: GridColumnItem) => column.prop === prop)
  return item ? item.visible : true
}

function payableStatusText(status: string): string {
  return payableStatusOptions[status] || status
}

function payableStatusTag(status: string): 'success' | 'info' | 'warning' {
  return status === 'OPEN' ? 'warning' : 'info'
}

function handleExport() {
  exportToCsv(items.value, [
    { label: '供应商', prop: 'supplierName' },
    { label: '来源类型', prop: 'sourceType' },
    { label: '币种', prop: 'currencyCode' },
    { label: '原始金额', prop: 'originalAmount' },
    { label: '调整金额', prop: 'adjustedAmount' },
    { label: '已付金额', prop: 'paidAmount' },
    { label: '付款预占', prop: 'reservedPaymentAmount' },
    { label: '未付余额', prop: 'outstandingAmount' },
    { label: '可申请余额', prop: 'availablePaymentAmount' },
    { label: '到期日', prop: 'dueDate', formatter: val => fmtDate(val ? String(val) : null) },
    { label: '状态', prop: 'status', formatter: val => payableStatusText(String(val)) }
  ], 'ERP应付余额')
  ElMessage.success('应付余额已导出')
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
    const result = await getPayablesApi(cleanQuery(query))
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

function search() {
  query.dueFrom = dueRange.value?.[0] ?? undefined
  query.dueTo = dueRange.value?.[1] ?? undefined
  query.pageIndex = 1
  loadData()
}

function resetQuery() {
  query.supplierId = undefined
  query.status = ''
  dueRange.value = null
  search()
}

async function searchSupplierOptions(keyword = '') {
  supplierSearching.value = true
  try {
    const result = await getSupplierOptionsApi({ pageIndex: 1, pageSize: 30, keyword: keyword || undefined })
    const keep = query.supplierId ? supplierOptions.value.filter(item => item.id === query.supplierId) : []
    supplierOptions.value = Array.from(new Map([...keep, ...result.items].map(item => [item.id, item])).values())
  } finally { supplierSearching.value = false }
}

onMounted(async () => {
  searchSupplierOptions()
  await loadData()
})
</script>

<style scoped lang="scss">
.toolbar { display: flex; gap: 8px; flex-wrap: wrap; margin: 4px 0 16px; }
.pagination { display: flex; justify-content: flex-end; margin-top: 16px; }
.header-actions { display: flex; gap: 8px; }
.amount-strong { font-weight: 600; }
</style>
