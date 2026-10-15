<template>
  <div class="page">
    <header class="page-header">
      <div class="header-info">
        <h2 class="page-title">收货单</h2>
        <p class="page-desc">按已批准采购订单登记到货，确认后累计订单合格收货量</p>
      </div>
      <div class="header-actions">
        <el-button :disabled="!items.length" @click="handleExport">导出</el-button>
        <GridColumnSetting grid-key="erp-goods-receipt" :columns="columns" @change="columns = $event" />
        <el-button type="primary" @click="formVisible = true">新增收货单</el-button>
      </div>
    </header>

    <el-card shadow="never" class="search-card">
      <el-select v-model="query.warehouseId" placeholder="全部仓储" clearable filterable remote reserve-keyword
        :remote-method="searchWarehouseOptions" :loading="warehouseSearching" style="width: 220px" @change="search">
        <el-option v-for="item in warehouses" :key="item.id" :label="optionLabel(warehouses, item.id)" :value="item.id" />
      </el-select>
      <el-select v-model="query.status" placeholder="全部状态" clearable style="width: 140px" @change="search">
        <el-option v-for="(label, key) in receiptStatusOptions" :key="key" :label="label" :value="key" />
      </el-select>
      <el-button type="primary" @click="search">查询</el-button>
      <el-button @click="resetQuery">重置</el-button>
    </el-card>

    <el-card shadow="never" class="table-card">
      <GridTable :loading="loading" :columns="columns" :data="items" border>
        <template #documentNo="{ row }">
          <el-link type="primary" @click="openDetail(row as ErpStockDocumentRow)">{{ row.documentNo }}</el-link>
        </template>
        <template #status="{ row }">
          <el-tag :type="statusTag(row.status)" size="small">{{ statusText(row.status) }}</el-tag>
        </template>
        <template #warehouseName="{ row }">{{ warehouseLabel(row as ErpStockDocumentRow) }}</template>
        <template #createdAt="{ row }">{{ fmtDateTime(row.createdAt) }}</template>
        <template #append>
          <el-table-column label="操作" width="150" align="center" fixed="right">
            <template #default="{ row }">
              <el-button link type="primary" size="small" @click="openDetail(row as ErpStockDocumentRow)">详情</el-button>
              <el-button v-if="row.status === 'DRAFT'" link type="warning" size="small" @click="confirm(row as ErpStockDocumentRow)">确认收货</el-button>
            </template>
          </el-table-column>
        </template>
        <template #empty>
          <ErrorState v-if="loadError" @retry="loadData" />
          <EmptyState v-else description="暂无收货单" />
        </template>
      </GridTable>

      <PaginationBar
          :page-index="query.pageIndex ?? 1"
          :page-size="query.pageSize ?? 20"
          :total="total"
          @change="handlePageChange"
          @refresh="loadData"
        />
    </el-card>

    <GoodsReceiptFormDialog v-model:visible="formVisible" @saved="onSaved" />
  </div>
</template>

<script setup lang="ts">
import PaginationBar from '@/components/common/PaginationBar.vue'
import { onMounted, reactive, ref } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { ElMessage, ElMessageBox } from 'element-plus'
import { getGoodsReceiptsApi, confirmGoodsReceiptApi, getWarehouseOptionsApi, type ErpStockQuery, type ErpStockDocumentRow } from '@/api/erp-stock'
import type { MasterOption } from '@/api/procurement'
import { statusText, statusTag, fmtDateTime, optionLabel, cleanQuery } from '../purchase/shared'
import type { GridColumnItem } from '@/components/common/GridColumnSetting.vue'
import GridTable from '@/components/common/GridTable.vue'
import GridColumnSetting from '@/components/common/GridColumnSetting.vue'
import EmptyState from '@/components/common/EmptyState.vue'
import ErrorState from '@/components/common/ErrorState.vue'
import GoodsReceiptFormDialog from './GoodsReceiptFormDialog.vue'
import { exportToCsv, type ExportColumn } from '@/utils/export'

const receiptStatusOptions: Record<string, string> = { DRAFT: '草稿', CONFIRMED: '已确认' }

const route = useRoute()
const router = useRouter()

const query = reactive<ErpStockQuery>({
  pageIndex: 1,
  pageSize: 20,
  warehouseId: typeof route.query.warehouseId === 'string' ? route.query.warehouseId : undefined,
  status: typeof route.query.status === 'string' ? route.query.status : ''
})
const items = ref<ErpStockDocumentRow[]>([])
const total = ref(0)
const loading = ref(false)
const loadError = ref(false)
const formVisible = ref(false)
const warehouses = ref<MasterOption[]>([])
const warehouseSearching = ref(false)

const columns = ref<GridColumnItem[]>([
  { prop: 'documentNo', label: '收货单号', visible: true, minWidth: 180 },
  { prop: 'status', label: '状态', visible: true, width: 110, align: 'center' },
  { prop: 'warehouseName', label: '收货仓储', visible: true, minWidth: 180, showOverflowTooltip: true },
  { prop: 'createdAt', label: '创建时间', visible: true, width: 170, align: 'center' },
  { prop: 'revision', label: '版本', visible: true, width: 70, align: 'center' }
])

const exportColumns: ExportColumn<ErpStockDocumentRow>[] = [
  { prop: 'documentNo', label: '收货单号' },
  { prop: 'status', label: '状态', formatter: value => statusText(String(value)) },
  { prop: 'warehouseName', label: '收货仓储', formatter: (_value, row) => warehouseLabel(row) },
  { prop: 'createdAt', label: '创建时间', formatter: value => fmtDateTime(String(value)) },
  { prop: 'revision', label: '版本' }
]

/** Core 已回填仓储编码与名称，缺失时回落远程候选项 */
function warehouseLabel(row: ErpStockDocumentRow): string {
  if (row.warehouseName) return `${row.warehouseName}（${row.warehouseCode}）`
  return optionLabel(warehouses.value, row.warehouseId)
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
    const result = await getGoodsReceiptsApi(cleanQuery(query))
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

/** 查询条件写回地址栏，支持刷新与从详情返回时保留筛选 */
function syncQueryToUrl() {
  const next: Record<string, string> = {}
  if (query.warehouseId) next.warehouseId = query.warehouseId
  if (query.status) next.status = query.status
  router.replace({ query: next })
}

function search() {
  query.pageIndex = 1
  syncQueryToUrl()
  loadData()
}

function resetQuery() {
  query.warehouseId = undefined
  query.status = ''
  search()
}

function openDetail(row: ErpStockDocumentRow) {
  router.push(`/erp/goods-receipts/${row.id}`)
}

function onSaved() {
  loadData()
}

async function confirm(row: ErpStockDocumentRow) {
  try {
    await ElMessageBox.confirm(`确认收货单「${row.documentNo}」的到货数量？确认后累计采购订单合格收货量。`, '确认收货', { type: 'warning' })
  } catch { return }
  await confirmGoodsReceiptApi(row.id, { commandId: crypto.randomUUID(), expectedRevision: row.revision })
  ElMessage.success('收货单已确认')
  await loadData()
}

function handleExport() {
  exportToCsv(items.value, exportColumns, '收货单')
}

async function searchWarehouseOptions(keyword = '') {
  warehouseSearching.value = true
  try {
    const result = await getWarehouseOptionsApi({ pageIndex: 1, pageSize: 30, keyword: keyword || undefined })
    warehouses.value = result.items
  } catch {
    warehouses.value = []
  } finally {
    warehouseSearching.value = false
  }
}

onMounted(async () => {
  searchWarehouseOptions()
  await loadData()
})
</script>

<style scoped lang="scss">
.search-card { margin-bottom: 16px; }
.search-card :deep(.el-card__body) { display: flex; gap: 8px; align-items: center; flex-wrap: wrap; }
.pagination { display: flex; justify-content: flex-end; margin-top: 16px; }
</style>