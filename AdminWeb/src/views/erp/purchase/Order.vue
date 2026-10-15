<template>
  <div class="page">
    <header class="page-header">
      <div class="header-info">
        <h2 class="page-title">采购订单</h2>
        <p class="page-desc">按报价或直采下达采购订单，进入详情查看来源并提交审批</p>
      </div>
      <div class="header-actions">
        <el-button :disabled="!items.length" @click="handleExport">导出</el-button>
        <GridColumnSetting grid-key="erp-purchase-order" :columns="columns" @change="columns = $event" />
        <el-button type="primary" @click="openCreate">新增采购订单</el-button>
      </div>
    </header>

    <el-card shadow="never" class="search-card">
      <el-input v-model="query.keyword" placeholder="单号 / 关键字" clearable style="width: 220px" @keyup.enter="search" @clear="search" />
      <el-select v-model="query.status" placeholder="全部状态" clearable style="width: 140px" @change="search">
        <el-option v-for="(label, key) in orderStatusOptions" :key="key" :label="label" :value="key" />
      </el-select>
      <el-button type="primary" @click="search">查询</el-button>
      <el-button @click="resetQuery">重置</el-button>
    </el-card>

    <el-card shadow="never" class="table-card">
      <GridTable :loading="loading" :columns="columns" :data="items" border>
        <template #documentNo="{ row }">
          <el-link type="primary" @click="openDetail(row as ErpDocumentRow)">{{ row.documentNo }}</el-link>
        </template>
        <template #status="{ row }">
          <el-tag :type="statusTag(row.status)" size="small">{{ statusText(row.status) }}</el-tag>
        </template>
        <template #supplierId="{ row }">{{ row.supplierName ? `${row.supplierName}${row.supplierCode ? `（${row.supplierCode}）` : ''}` : row.supplierId }}</template>
        <template #projectId="{ row }">{{ row.projectName ? `${row.projectName}（${row.projectNo}）` : '—' }}</template>
        <template #createdAt="{ row }">{{ fmtDateTime(row.createdAt) }}</template>
        <template #append>
          <el-table-column label="操作" width="130" align="center" fixed="right">
            <template #default="{ row }">
              <el-button link type="primary" size="small" @click="openDetail(row as ErpDocumentRow)">详情</el-button>
              <el-button v-if="row.status === 'DRAFT'" link type="warning" size="small" @click="submit(row as ErpDocumentRow)">提审</el-button>
            </template>
          </el-table-column>
        </template>
        <template #empty>
          <ErrorState v-if="loadError" @retry="loadData" />
          <EmptyState v-else description="暂无采购订单" />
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

    <OrderFormDialog v-model:visible="formVisible" @saved="onSaved" />
  </div>
</template>

<script setup lang="ts">
import PaginationBar from '@/components/common/PaginationBar.vue'
import { onMounted, reactive, ref } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { ElMessage, ElMessageBox } from 'element-plus'
import { getPurchaseOrdersApi, submitPurchaseOrderApi, type ErpDocumentQuery, type ErpDocumentRow } from '@/api/procurement'
import { statusText, statusTag, fmtDateTime, cleanQuery } from './shared'
import type { GridColumnItem } from '@/components/common/GridColumnSetting.vue'
import GridTable from '@/components/common/GridTable.vue'
import GridColumnSetting from '@/components/common/GridColumnSetting.vue'
import EmptyState from '@/components/common/EmptyState.vue'
import ErrorState from '@/components/common/ErrorState.vue'
import OrderFormDialog from './OrderFormDialog.vue'
import { exportToCsv, type ExportColumn } from '@/utils/export'

const orderStatusOptions: Record<string, string> = {
  DRAFT: '草稿', PENDING_APPROVAL: '待审批', RETURNED: '已退回', REJECTED: '已驳回',
  OPEN: '执行中', PARTIALLY_RECEIVED: '部分收货', RECEIVED: '已收货', CLOSED: '已关闭'
}

const route = useRoute()
const router = useRouter()

const query = reactive<ErpDocumentQuery>({
  pageIndex: 1,
  pageSize: 20,
  keyword: typeof route.query.keyword === 'string' ? route.query.keyword : '',
  status: typeof route.query.status === 'string' ? route.query.status : ''
})
const items = ref<ErpDocumentRow[]>([])
const total = ref(0)
const loading = ref(false)
const loadError = ref(false)
const formVisible = ref(false)

const columns = ref<GridColumnItem[]>([
  { prop: 'documentNo', label: '订单号', visible: true, minWidth: 180 },
  { prop: 'status', label: '状态', visible: true, width: 110, align: 'center' },
  { prop: 'supplierId', label: '供应商', visible: true, minWidth: 180, showOverflowTooltip: true },
  { prop: 'projectId', label: '项目', visible: true, minWidth: 160, showOverflowTooltip: true },
  { prop: 'createdAt', label: '创建时间', visible: true, width: 170, align: 'center' },
  { prop: 'revision', label: '版本', visible: true, width: 70, align: 'center' }
])

const exportColumns: ExportColumn<ErpDocumentRow>[] = [
  { prop: 'documentNo', label: '订单号' },
  { prop: 'status', label: '状态', formatter: value => statusText(String(value)) },
  { prop: 'supplierId', label: '供应商', formatter: (_value, row) => row.supplierName ? `${row.supplierName}${row.supplierCode ? `（${row.supplierCode}）` : ''}` : row.supplierId || '—' },
  { prop: 'projectId', label: '项目', formatter: (_value, row) => row.projectName ? `${row.projectName}（${row.projectNo}）` : '—' },
  { prop: 'createdAt', label: '创建时间', formatter: value => fmtDateTime(String(value)) },
  { prop: 'revision', label: '版本' }
]

function handlePageChange(page: { pageIndex: number; pageSize: number }) {
  query.pageIndex = page.pageIndex
  query.pageSize = page.pageSize
  loadData()
}

async function loadData() {
  loading.value = true
  loadError.value = false
  try {
    const result = await getPurchaseOrdersApi(cleanQuery(query))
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
  if (query.keyword) next.keyword = query.keyword
  if (query.status) next.status = query.status
  router.replace({ query: next })
}

function search() {
  query.pageIndex = 1
  syncQueryToUrl()
  loadData()
}

function resetQuery() {
  query.keyword = ''
  query.status = ''
  search()
}

function openCreate() {
  formVisible.value = true
}

function openDetail(row: ErpDocumentRow) {
  router.push(`/erp/purchase/order/${row.id}`)
}

function onSaved() {
  loadData()
}

async function submit(row: ErpDocumentRow) {
  try {
    await ElMessageBox.confirm(`确认提交采购订单「${row.documentNo}」进入审批？`, '提审', { type: 'warning' })
  } catch { return }
  await submitPurchaseOrderApi(row.id, row.revision)
  ElMessage.success('采购订单已提交审批')
  await loadData()
}

function handleExport() {
  exportToCsv(items.value, exportColumns, '采购订单')
}

onMounted(async () => {
  await loadData()
})
</script>

<style scoped lang="scss">
.search-card { margin-bottom: 16px; }
.search-card :deep(.el-card__body) { display: flex; gap: 8px; align-items: center; flex-wrap: wrap; }
.pagination { display: flex; justify-content: flex-end; margin-top: 16px; }
</style>