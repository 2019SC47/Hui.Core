<template>
  <div class="page">
    <header class="page-header">
      <div>
        <h2>库存流水</h2>
        <p>库存变动的唯一事实记录：采购入库、销售出库与仓间调拨成对流水</p>
      </div>
      <div class="header-actions">
        <el-button :disabled="!items.length" @click="handleExport">导出</el-button>
        <GridColumnSetting grid-key="erp-inventory-flow" :columns="columns" @change="columns = $event" />
      </div>
    </header>

    <div class="toolbar">
      <el-select v-model="query.warehouseId" placeholder="全部仓储" clearable filterable remote reserve-keyword
        :remote-method="searchWarehouseOptions" :loading="warehouseSearching" style="width: 220px" @change="search">
        <el-option v-for="item in warehouses" :key="item.id" :label="optionLabel(warehouses, item.id)" :value="item.id" />
      </el-select>
      <el-select v-model="query.materialId" placeholder="全部物料" clearable filterable remote reserve-keyword
        :remote-method="searchMaterialOptions" :loading="materialSearching" style="width: 240px" @change="search">
        <el-option v-for="item in materials" :key="item.id" :label="optionLabel(materials, item.id)" :value="item.id" />
      </el-select>
      <el-button @click="search">查询</el-button>
      <el-button @click="resetQuery">重置</el-button>
    </div>

    <el-table v-loading="loading" :data="items" border>
      <el-table-column v-if="isColVisible('postedAt')" label="过账时间" width="170">
        <template #default="{ row }">{{ fmtDateTime(row.postedAt) }}</template>
      </el-table-column>
      <el-table-column v-if="isColVisible('flowType')" label="流水类型" width="120" align="center">
        <template #default="{ row }">
          <el-tag :type="flowTag(row.flowType)" size="small">{{ flowText(row.flowType) }}</el-tag>
        </template>
      </el-table-column>
      <el-table-column v-if="isColVisible('warehouse')" label="仓储" min-width="180">
        <template #default="{ row }">{{ row.warehouseName ? `${row.warehouseName}（${row.warehouseCode}）` : row.warehouseId }}</template>
      </el-table-column>
      <el-table-column v-if="isColVisible('material')" label="物料" min-width="220">
        <template #default="{ row }">{{ row.materialName ? `${row.materialName}（${row.materialCode}）` : row.materialId }}</template>
      </el-table-column>
      <el-table-column v-if="isColVisible('quantity')" label="变动数量" width="130" align="right">
        <template #default="{ row }">
          <span :class="row.quantity >= 0 ? 'qty-in' : 'qty-out'">{{ signed(row.quantity) }}</span>
        </template>
      </el-table-column>
      <el-table-column v-if="isColVisible('amount')" label="变动金额" width="140" align="right">
        <template #default="{ row }">
          <span :class="row.amount >= 0 ? 'qty-in' : 'qty-out'">{{ signed(row.amount) }}</span>
        </template>
      </el-table-column>
      <el-table-column v-if="isColVisible('qtyAfter')" prop="qtyAfter" label="过账后数量" width="130" align="right" />
      <el-table-column v-if="isColVisible('amountAfter')" prop="amountAfter" label="过账后金额" width="140" align="right" />
      <template #empty>
        <ErrorState v-if="loadError" @retry="loadData" />
        <EmptyState v-else description="暂无库存流水" />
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
import PaginationBar from '@/components/common/PaginationBar.vue'
import { onMounted, reactive, ref } from 'vue'
import { ElMessage } from 'element-plus'
import { getInventoryFlowsApi, getWarehouseOptionsApi, type ErpInventoryFlowRow, type ErpStockQuery } from '@/api/erp-stock'
import { getMaterialOptionsApi, type MasterOption } from '@/api/procurement'
import { fmtDateTime, optionLabel, cleanQuery } from '../../purchase/shared'
import type { GridColumnItem } from '@/components/common/GridColumnSetting.vue'
import EmptyState from '@/components/common/EmptyState.vue'
import ErrorState from '@/components/common/ErrorState.vue'
import { exportToCsv } from '@/utils/export'

type TagType = 'success' | 'warning' | 'info' | 'danger' | 'primary'

const FLOW_TYPE: Record<string, { text: string; tag: TagType }> = {
  PURCHASE_IN: { text: '采购入库', tag: 'primary' },
  SALE_OUT: { text: '销售出库', tag: 'warning' },
  TRANSFER_OUT: { text: '调拨出库', tag: 'warning' },
  TRANSFER_IN: { text: '调拨入库', tag: 'primary' }
}

const query = reactive<ErpStockQuery>({ pageIndex: 1, pageSize: 20, warehouseId: undefined, materialId: undefined })
const items = ref<ErpInventoryFlowRow[]>([])
const total = ref(0)
const loading = ref(false)
const loadError = ref(false)
const warehouses = ref<MasterOption[]>([])
const materials = ref<MasterOption[]>([])
const warehouseSearching = ref(false)
const materialSearching = ref(false)

const columns = ref<GridColumnItem[]>([
  { prop: 'postedAt', label: '过账时间', visible: true },
  { prop: 'flowType', label: '流水类型', visible: true },
  { prop: 'warehouse', label: '仓储', visible: true },
  { prop: 'material', label: '物料', visible: true },
  { prop: 'quantity', label: '变动数量', visible: true },
  { prop: 'amount', label: '变动金额', visible: true },
  { prop: 'qtyAfter', label: '过账后数量', visible: true },
  { prop: 'amountAfter', label: '过账后金额', visible: true }
])

function isColVisible(prop: string): boolean {
  const item = columns.value.find((column: GridColumnItem) => column.prop === prop)
  return item ? item.visible : true
}

function flowText(type: string): string {
  return FLOW_TYPE[type]?.text || type
}

function flowTag(type: string): TagType {
  return FLOW_TYPE[type]?.tag || 'info'
}

/** 增加用红、减少用绿，并显式带出正负号 */
function signed(value: number): string {
  return value > 0 ? `+${value}` : String(value)
}

function handleExport() {
  exportToCsv(items.value, [
    { label: '过账时间', prop: 'postedAt', formatter: val => fmtDateTime(String(val)) },
    { label: '流水类型', prop: 'flowType', formatter: val => flowText(String(val)) },
    { label: '仓储', prop: 'warehouseId', formatter: (_val, row) => row.warehouseName ? `${row.warehouseName}（${row.warehouseCode}）` : row.warehouseId },
    { label: '物料', prop: 'materialId', formatter: (_val, row) => row.materialName ? `${row.materialName}（${row.materialCode}）` : row.materialId },
    { label: '变动数量', prop: 'quantity' },
    { label: '变动金额', prop: 'amount' },
    { label: '过账后数量', prop: 'qtyAfter' },
    { label: '过账后金额', prop: 'amountAfter' }
  ], 'ERP库存流水')
  ElMessage.success('库存流水已导出')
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
    const result = await getInventoryFlowsApi(cleanQuery(query))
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

function resetQuery() {
  query.warehouseId = undefined
  query.materialId = undefined
  search()
}

async function searchWarehouseOptions(keyword = '') {
  warehouseSearching.value = true
  try {
    const result = await getWarehouseOptionsApi({ pageIndex: 1, pageSize: 30, keyword: keyword || undefined })
    warehouses.value = result.items
  } finally { warehouseSearching.value = false }
}

async function searchMaterialOptions(keyword = '') {
  materialSearching.value = true
  try {
    const result = await getMaterialOptionsApi({ pageIndex: 1, pageSize: 30, keyword: keyword || undefined })
    materials.value = result.items
  } finally { materialSearching.value = false }
}

onMounted(async () => {
  Promise.all([searchWarehouseOptions(), searchMaterialOptions()])
  await loadData()
})
</script>

<style scoped lang="scss">
.toolbar { display: flex; gap: 8px; margin: 4px 0 16px; }
.pagination { display: flex; justify-content: flex-end; margin-top: 16px; }
.header-actions { display: flex; gap: 8px; }
.qty-in { color: var(--el-color-danger); font-weight: 600; }
.qty-out { color: var(--el-color-success); font-weight: 600; }
</style>
