<template>
  <div class="page">
    <header class="page-header">
      <div>
        <h2>库存余额</h2>
        <p>按仓储与物料汇总的现存量、预占量与库存金额</p>
      </div>
      <div class="header-actions">
        <el-button :disabled="!items.length" @click="handleExport">导出</el-button>
        <GridColumnSetting grid-key="erp-inventory" :columns="columns" @change="columns = $event" />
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

    <el-table v-loading="loading" :data="items" border :row-key="rowKey">
      <el-table-column v-if="isColVisible('warehouse')" label="仓储" min-width="180">
        <template #default="{ row }">{{ row.warehouseName ? `${row.warehouseName}（${row.warehouseCode}）` : row.warehouseId }}</template>
      </el-table-column>
      <el-table-column v-if="isColVisible('material')" label="物料" min-width="220">
        <template #default="{ row }">{{ row.materialName ? `${row.materialName}（${row.materialCode}）` : row.materialId }}</template>
      </el-table-column>
      <el-table-column v-if="isColVisible('onHandQty')" prop="onHandQty" label="现存量" width="130" align="right" />
      <el-table-column v-if="isColVisible('reservedQty')" prop="reservedQty" label="预占量" width="120" align="right" />
      <el-table-column v-if="isColVisible('availableQty')" prop="availableQty" label="可用量" width="130" align="right" />
      <el-table-column v-if="isColVisible('inventoryAmount')" prop="inventoryAmount" label="库存金额" width="150" align="right" />
      <el-table-column v-if="isColVisible('revision')" prop="revision" label="版本" width="80" align="center" />
      <template #empty>
        <ErrorState v-if="loadError" @retry="loadData" />
        <EmptyState v-else description="暂无库存余额，入库过账后自动生成" />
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
import { getInventoryApi, getWarehouseOptionsApi, type ErpInventoryRow, type ErpStockQuery } from '@/api/erp-stock'
import { getMaterialOptionsApi, type MasterOption } from '@/api/procurement'
import { optionLabel, cleanQuery } from '../purchase/shared'
import type { GridColumnItem } from '@/components/common/GridColumnSetting.vue'
import EmptyState from '@/components/common/EmptyState.vue'
import ErrorState from '@/components/common/ErrorState.vue'
import { exportToCsv } from '@/utils/export'

const query = reactive<ErpStockQuery>({ pageIndex: 1, pageSize: 20, warehouseId: undefined, materialId: undefined })
const items = ref<ErpInventoryRow[]>([])
const total = ref(0)
const loading = ref(false)
const loadError = ref(false)
const warehouses = ref<MasterOption[]>([])
const materials = ref<MasterOption[]>([])
const warehouseSearching = ref(false)
const materialSearching = ref(false)

const columns = ref<GridColumnItem[]>([
  { prop: 'warehouse', label: '仓储', visible: true },
  { prop: 'material', label: '物料', visible: true },
  { prop: 'onHandQty', label: '现存量', visible: true },
  { prop: 'reservedQty', label: '预占量', visible: true },
  { prop: 'availableQty', label: '可用量', visible: true },
  { prop: 'inventoryAmount', label: '库存金额', visible: true },
  { prop: 'revision', label: '版本', visible: true }
])

/** 库存余额无代理主键，行唯一键由仓储 + 物料组成 */
function rowKey(row: ErpInventoryRow): string {
  return `${row.warehouseId}-${row.materialId}`
}

function isColVisible(prop: string): boolean {
  const item = columns.value.find((column: GridColumnItem) => column.prop === prop)
  return item ? item.visible : true
}

function handleExport() {
  exportToCsv(items.value, [
    { label: '仓储', prop: 'warehouseId', formatter: (_val, row) => row.warehouseName ? `${row.warehouseName}（${row.warehouseCode}）` : row.warehouseId },
    { label: '物料', prop: 'materialId', formatter: (_val, row) => row.materialName ? `${row.materialName}（${row.materialCode}）` : row.materialId },
    { label: '现存量', prop: 'onHandQty' },
    { label: '预占量', prop: 'reservedQty' },
    { label: '可用量', prop: 'availableQty' },
    { label: '库存金额', prop: 'inventoryAmount' },
    { label: '版本', prop: 'revision' }
  ], 'ERP库存余额')
  ElMessage.success('库存余额已导出')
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
    const result = await getInventoryApi(cleanQuery(query))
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
</style>
