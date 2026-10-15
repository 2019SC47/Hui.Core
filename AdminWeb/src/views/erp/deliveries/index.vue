<template>
  <div class="page">
    <header class="page-header">
      <div>
        <h2>发货单</h2>
        <p>按销售订单登记发货，过账后扣减仓储库存并累计订单已发数量</p>
      </div>
      <el-button type="primary" @click="openCreate">新增发货单</el-button>
    </header>

    <div class="toolbar">
      <el-select v-model="query.warehouseId" placeholder="全部仓储" clearable filterable remote reserve-keyword
        :remote-method="searchWarehouseOptions" :loading="warehouseSearching" style="width: 200px" @change="search">
        <el-option v-for="item in warehouses" :key="item.id" :label="optionLabel(warehouses, item.id)" :value="item.id" />
      </el-select>
      <el-select v-model="query.status" placeholder="全部状态" clearable style="width: 130px" @change="search">
        <el-option v-for="(label, key) in deliveryStatusOptions" :key="key" :label="label" :value="key" />
      </el-select>
      <el-button @click="search">查询</el-button>
      <el-button @click="resetQuery">重置</el-button>
    </div>

    <div style="display:flex;justify-content:flex-end;margin-bottom:8px">
        <GridColumnSetting grid-key="erp-deliveries-index" :columns="columns" @change="columns = $event" />
      </div>
      <el-table v-loading="loading" :data="items" border>
      <el-table-column v-if="isColVisible('deliveryNo')" prop="deliveryNo" label="发货单号" width="200" />
      <el-table-column v-if="isColVisible('状态')" label="状态" width="100">
        <template #default="{ row }">
          <el-tag :type="statusTag(row.status)" size="small">{{ statusText(row.status) }}</el-tag>
        </template>
      </el-table-column>
      <el-table-column v-if="isColVisible('销售订单')" label="销售订单" min-width="200">
        <template #default="{ row }">{{ orderLabel(row.salesOrderId) }}</template>
      </el-table-column>
      <el-table-column v-if="isColVisible('发货仓储')" label="发货仓储" min-width="170">
        <template #default="{ row }">{{ row.warehouseName ? `${row.warehouseName}（${row.warehouseCode}）` : row.warehouseId }}</template>
      </el-table-column>
      <el-table-column v-if="isColVisible('创建时间')" label="创建时间" width="170">
        <template #default="{ row }">{{ fmtDateTime(row.createdAt) }}</template>
      </el-table-column>
      <el-table-column v-if="isColVisible('过账时间')" label="过账时间" width="170">
        <template #default="{ row }">{{ fmtDateTime(row.postedAt) }}</template>
      </el-table-column>
      <el-table-column v-if="isColVisible('revision')" prop="revision" label="版本" width="70" align="center" />
      <el-table-column label="操作" width="150" fixed="right">
        <template #default="{ row }">
          <el-button link type="primary" @click="router.push('/erp/deliveries/' + (row as ErpDeliveryRow).id)">详情</el-button>
          <el-button v-if="row.status === 'DRAFT'" link type="warning" @click="post(row as ErpDeliveryRow)">过账</el-button>
        </template>
      </el-table-column>
      <template #empty>
        <ErrorState v-if="loadError" @retry="loadData" />
        <EmptyState v-else description="暂无发货单" />
      </template>
    </el-table>

    <PaginationBar
          :page-index="query.pageIndex ?? 1"
          :page-size="query.pageSize ?? 20"
          :total="total"
          @change="handlePageChange"
          @refresh="loadData"
        />

    <el-dialog v-model="formVisible" title="新增发货单" width="1000px" destroy-on-close>
      <el-form ref="formRef" :model="form" :rules="formRules" label-width="90px">
        <el-row :gutter="16">
          <el-col :span="10">
            <el-form-item label="销售订单" prop="salesOrderId">
              <el-select v-model="form.salesOrderId" filterable style="width: 100%" @change="loadOrderItems">
                <el-option v-for="item in deliverableOrders" :key="item.id" :label="item.orderNo" :value="item.id" />
              </el-select>
            </el-form-item>
          </el-col>
          <el-col :span="8">
            <el-form-item label="发货仓储" prop="warehouseId">
              <el-select v-model="form.warehouseId" filterable remote reserve-keyword style="width: 100%"
                :remote-method="searchWarehouseOptions" :loading="warehouseSearching">
                <el-option v-for="item in warehouses" :key="item.id" :label="optionLabel(warehouses, item.id)" :value="item.id" />
              </el-select>
            </el-form-item>
          </el-col>
        </el-row>
      </el-form>

      <div class="lines-toolbar">
        <span class="lines-title">发货明细（默认按订单剩余量全额带出，可改；累计发货不得超过订单数量）</span>
        <span class="lines-count" v-if="orderLoading">订单明细加载中…</span>
      </div>
      <el-table :data="form.items" border max-height="340">
        <el-table-column label="物料" min-width="220">
          <template #default="{ row }">{{ row.materialName ? `${row.materialName}（${row.materialCode}）` : row.materialId }}</template>
        </el-table-column>
        <el-table-column label="订单数量" width="110" align="right">
          <template #default="{ row }">{{ row.orderQty }}</template>
        </el-table-column>
        <el-table-column label="已发数量" width="110" align="right">
          <template #default="{ row }">{{ row.deliveredQty }}</template>
        </el-table-column>
        <el-table-column label="本次发货量" width="170">
          <template #default="{ $index }">
            <el-input-number v-model="form.items[$index].quantity" :min="0" :precision="4" size="small" controls-position="right" style="width: 150px" />
          </template>
        </el-table-column>
        <template #empty>
          <EmptyState description="先选择销售订单，再带出可发货明细" />
        </template>
      </el-table>

      <template #footer>
        <el-button @click="formVisible = false">取消</el-button>
        <el-button type="primary" :loading="saving" @click="save">保存</el-button>
      </template>
    </el-dialog>
  </div>
</template>

<script setup lang="ts">
import { useRouter } from 'vue-router'
import GridColumnSetting, { type GridColumnItem } from '@/components/common/GridColumnSetting.vue'
import PaginationBar from '@/components/common/PaginationBar.vue'
import { onMounted, reactive, ref } from 'vue'
import { ElMessage, ElMessageBox, type FormInstance, type FormRules } from 'element-plus'
import {
  getDeliveriesApi, createDeliveryApi, postDeliveryApi,
  getSalesOrdersApi, getSalesOrderApi,
  type ErpSalesQuery, type ErpDeliveryRow, type ErpSalesOrderRow, type CreateErpDeliveryInput
} from '@/api/erp-sales'
import { getWarehouseOptionsApi } from '@/api/erp-stock'
import { statusText, statusTag, fmtDateTime, optionLabel, cleanQuery } from '../purchase/shared'
import EmptyState from '@/components/common/EmptyState.vue'
import ErrorState from '@/components/common/ErrorState.vue'
import type { MasterOption } from '@/api/procurement'

const deliveryStatusOptions: Record<string, string> = { DRAFT: '草稿', POSTED: '已过账' }

type DeliveryLine = CreateErpDeliveryInput['items'][number] & {
  materialId: string
  materialCode: string
  materialName: string
  orderQty: number
  deliveredQty: number
}

const query = reactive<ErpSalesQuery>({ pageIndex: 1, pageSize: 20, warehouseId: undefined, status: '' })
const router = useRouter()

const items = ref<ErpDeliveryRow[]>([])
const total = ref(0)
const loading = ref(false)
const loadError = ref(false)
const warehouses = ref<MasterOption[]>([])
const warehouseSearching = ref(false)

/** 销售订单号只在列表/详情露出 salesOrderId，用单据字典回显可读编号 */
const orderLabels = ref<Record<string, string>>({})

const formVisible = ref(false)
const saving = ref(false)
const orderLoading = ref(false)
const formRef = ref<FormInstance>()
const deliverableOrders = ref<ErpSalesOrderRow[]>([])

const form = reactive<{ salesOrderId: string; warehouseId: string; items: DeliveryLine[] }>(emptyForm())

const formRules: FormRules = {
  salesOrderId: [{ required: true, message: '请选择销售订单', trigger: 'change' }],
  warehouseId: [{ required: true, message: '请选择发货仓储', trigger: 'change' }]
}


function emptyForm() {
  return { salesOrderId: '', warehouseId: '', items: [] as DeliveryLine[] }
}

function orderLabel(id?: string | null): string {
  if (!id) return '—'
  return orderLabels.value[id] || id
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
    const result = await getDeliveriesApi(cleanQuery(query))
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
  query.status = ''
  search()
}

async function searchWarehouseOptions(keyword = '') {
  warehouseSearching.value = true
  try {
    const result = await getWarehouseOptionsApi({ pageIndex: 1, pageSize: 30, keyword: keyword || undefined })
    const selected = [query.warehouseId, form.warehouseId].filter((id): id is string => !!id)
    const keep = warehouses.value.filter(item => selected.includes(item.id))
    warehouses.value = Array.from(new Map([...keep, ...result.items].map(item => [item.id, item])).values())
  } finally { warehouseSearching.value = false }
}

async function openCreate() {
  Object.assign(form, emptyForm())
  formVisible.value = true
  // Core 仅允许 OPEN / DELIVERING 状态的订单发货，两次查询合并
  const [open, delivering] = await Promise.allSettled([
    getSalesOrdersApi({ pageIndex: 1, pageSize: 200, status: 'OPEN' }),
    getSalesOrdersApi({ pageIndex: 1, pageSize: 200, status: 'DELIVERING' })
  ])
  deliverableOrders.value = [
    ...(open.status === 'fulfilled' ? open.value.items : []),
    ...(delivering.status === 'fulfilled' ? delivering.value.items : [])
  ]
}

async function loadOrderItems() {
  form.items = []
  if (!form.salesOrderId) return
  orderLoading.value = true
  try {
    const order = await getSalesOrderApi(form.salesOrderId)
    orderLabels.value[order.id] = order.orderNo
    form.items = (order.items || [])
      .filter(item => item.quantity - item.deliveredQty > 0)
      .map(item => ({
        salesOrderItemId: item.id,
        materialId: item.materialId,
        materialCode: item.materialCode,
        materialName: item.materialName,
        orderQty: item.quantity,
        deliveredQty: item.deliveredQty,
        quantity: Number((item.quantity - item.deliveredQty).toFixed(4))
      }))
  } catch {
    form.items = []
  } finally {
    orderLoading.value = false
  }
}

function validateLines(): string | null {
  if (!form.items.length) return '销售订单没有剩余可发货明细'
  const seen = new Set<string>()
  for (let i = 0; i < form.items.length; i++) {
    const line = form.items[i]
    if (!line.salesOrderItemId || seen.has(line.salesOrderItemId)) return `第 ${i + 1} 行来源行重复或缺失`
    seen.add(line.salesOrderItemId)
    if (!(line.quantity > 0)) return `第 ${i + 1} 行发货数量必须大于 0`
    if (Number((line.deliveredQty + line.quantity).toFixed(4)) > Number(line.orderQty.toFixed(4))) {
      return `第 ${i + 1} 行累计发货超过订单数量`
    }
  }
  return null
}

async function save() {
  if (!formRef.value || !(await formRef.value.validate())) return
  const lineError = validateLines()
  if (lineError) {
    ElMessage.warning(lineError)
    return
  }
  saving.value = true
  try {
    await createDeliveryApi({
      salesOrderId: form.salesOrderId,
      warehouseId: form.warehouseId,
      items: form.items.map(line => ({
        salesOrderItemId: line.salesOrderItemId,
        quantity: line.quantity
      }))
    })
    formVisible.value = false
    ElMessage.success('发货单已保存')
    await loadData()
  } finally {
    saving.value = false
  }
}


async function post(row: ErpDeliveryRow) {
  try {
    await ElMessageBox.confirm(`对发货单「${row.deliveryNo}」过账？过账将扣减仓储可用库存并累计销售订单已发数量。`, '发货过账', { type: 'warning' })
  } catch { return }
  await postDeliveryApi(row.id, { commandId: crypto.randomUUID(), expectedRevision: row.revision })
  ElMessage.success('发货单已过账')
  await loadData()
}

const columns = ref<GridColumnItem[]>([
  { prop: 'deliveryNo', label: '发货单号', visible: true },
  { prop: '状态', label: '状态', visible: true },
  { prop: '销售订单', label: '销售订单', visible: true },
  { prop: '发货仓储', label: '发货仓储', visible: true },
  { prop: '创建时间', label: '创建时间', visible: true },
  { prop: '过账时间', label: '过账时间', visible: true },
  { prop: 'revision', label: '版本', visible: true },
])

function isColVisible(prop: string): boolean {
  const item = columns.value.find((c: GridColumnItem) => c.prop === prop)
  return item ? item.visible : true
}

onMounted(async () => {
  searchWarehouseOptions()
  await loadData()
})
</script>

<style scoped lang="scss">
.toolbar { display: flex; gap: 8px; margin: 4px 0 16px; }
.pagination { display: flex; justify-content: flex-end; margin-top: 16px; }
.lines-toolbar { display: flex; justify-content: space-between; align-items: center; margin: 8px 0; }
.lines-title { font-size: 13px; font-weight: 600; }
.lines-count { font-size: 12px; color: var(--el-text-color-secondary); }
.detail-table { margin-top: 16px; }
</style>
