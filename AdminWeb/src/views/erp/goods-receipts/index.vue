<template>
  <div class="page">
    <header class="page-header">
      <div>
        <h2>收货单</h2>
        <p>按已批准采购订单登记到货，确认后累计订单合格收货量</p>
      </div>
      <el-button type="primary" @click="openCreate">新增收货单</el-button>
    </header>

    <div class="toolbar">
      <el-select v-model="query.warehouseId" placeholder="全部仓储" clearable filterable style="width: 200px" @change="search">
        <el-option v-for="item in warehouses" :key="item.id" :label="optionLabel(warehouses, item.id)" :value="item.id" />
      </el-select>
      <el-select v-model="query.status" placeholder="全部状态" clearable style="width: 130px" @change="search">
        <el-option v-for="(label, key) in receiptStatusOptions" :key="key" :label="label" :value="key" />
      </el-select>
      <el-button @click="search">查询</el-button>
      <el-button @click="resetQuery">重置</el-button>
    </div>

    <el-table v-loading="loading" :data="items" border>
      <el-table-column prop="documentNo" label="收货单号" width="200" />
      <el-table-column label="状态" width="100">
        <template #default="{ row }">
          <el-tag :type="statusTag(row.status)" size="small">{{ statusText(row.status) }}</el-tag>
        </template>
      </el-table-column>
      <el-table-column label="采购订单" min-width="200">
        <template #default="{ row }">{{ orderLabel(row.sourceId) }}</template>
      </el-table-column>
      <el-table-column label="收货仓储" min-width="170">
        <template #default="{ row }">{{ optionLabel(warehouses, row.warehouseId) }}</template>
      </el-table-column>
      <el-table-column label="创建时间" width="170">
        <template #default="{ row }">{{ fmtDateTime(row.createdAt) }}</template>
      </el-table-column>
      <el-table-column prop="revision" label="版本" width="70" align="center" />
      <el-table-column label="操作" width="170" fixed="right">
        <template #default="{ row }">
          <el-button link type="primary" @click="openDetail(row as ErpStockDocumentRow)">明细</el-button>
          <el-button v-if="row.status === 'DRAFT'" link type="warning" @click="confirm(row as ErpStockDocumentRow)">确认收货</el-button>
        </template>
      </el-table-column>
      <template #empty>
        <ErrorState v-if="loadError" @retry="loadData" />
        <EmptyState v-else description="暂无收货单" />
      </template>
    </el-table>

    <el-pagination v-model:current-page="query.pageIndex" v-model:page-size="query.pageSize"
      :total="total" :page-sizes="[10, 20, 50]" layout="total, sizes, prev, pager, next"
      class="pagination" @current-change="loadData" @size-change="loadData" />

    <el-dialog v-model="formVisible" title="新增收货单" width="1000px" destroy-on-close>
      <el-form ref="formRef" :model="form" :rules="formRules" label-width="90px">
        <el-row :gutter="16">
          <el-col :span="10">
            <el-form-item label="采购订单" prop="purchaseOrderId">
              <el-select v-model="form.purchaseOrderId" filterable style="width: 100%" @change="loadOrderItems">
                <el-option v-for="item in openOrders" :key="item.id" :label="item.documentNo" :value="item.id" />
              </el-select>
            </el-form-item>
          </el-col>
          <el-col :span="8">
            <el-form-item label="收货仓储" prop="warehouseId">
              <el-select v-model="form.warehouseId" filterable style="width: 100%">
                <el-option v-for="item in warehouses" :key="item.id" :label="optionLabel(warehouses, item.id)" :value="item.id" />
              </el-select>
            </el-form-item>
          </el-col>
          <el-col :span="6">
            <el-form-item label="收货日期" prop="receiptDate">
              <el-date-picker v-model="form.receiptDate" type="date" value-format="YYYY-MM-DD" style="width: 100%" />
            </el-form-item>
          </el-col>
        </el-row>
      </el-form>

      <div class="lines-toolbar">
        <span class="lines-title">收货明细（默认按订单数量全额到货，可改；合格量 + 拒收量须等于到货量）</span>
        <span class="lines-count" v-if="orderLoading">订单明细加载中…</span>
      </div>
      <el-table :data="form.items" border max-height="340">
        <el-table-column label="物料" min-width="220">
          <template #default="{ row }">{{ optionLabel(candidates.materials, row.materialId) }}</template>
        </el-table-column>
        <el-table-column label="订单数量" width="120" align="right">
          <template #default="{ row }">{{ row.orderedQty }}</template>
        </el-table-column>
        <el-table-column label="到货量" width="150">
          <template #default="{ row }">
            <el-input-number v-model="row.arrivedQty" :min="0" :precision="4" size="small" controls-position="right" style="width: 130px" @change="syncArrived(row as ReceiptLine)" />
          </template>
        </el-table-column>
        <el-table-column label="合格量" width="150">
          <template #default="{ row }">
            <el-input-number v-model="row.acceptedQty" :min="0" :precision="4" size="small" controls-position="right" style="width: 130px" @change="syncAccepted(row as ReceiptLine)" />
          </template>
        </el-table-column>
        <el-table-column label="拒收量" width="150">
          <template #default="{ row }">
            <el-input-number v-model="row.rejectedQty" :min="0" :precision="4" size="small" controls-position="right" style="width: 130px" />
          </template>
        </el-table-column>
        <template #empty>
          <EmptyState description="先选择采购订单，再带出订单明细" />
        </template>
      </el-table>

      <template #footer>
        <el-button @click="formVisible = false">取消</el-button>
        <el-button type="primary" :loading="saving" @click="save">保存</el-button>
      </template>
    </el-dialog>

    <el-dialog v-model="detailVisible" title="收货单明细" width="960px" destroy-on-close>
      <el-descriptions v-if="detail" :column="3" border>
        <el-descriptions-item label="收货单号">{{ detail.documentNo }}</el-descriptions-item>
        <el-descriptions-item label="状态">
          <el-tag :type="statusTag(detail.status)" size="small">{{ statusText(detail.status) }}</el-tag>
        </el-descriptions-item>
        <el-descriptions-item label="版本">{{ detail.revision }}</el-descriptions-item>
        <el-descriptions-item label="采购订单">{{ orderLabel(detail.sourceId) }}</el-descriptions-item>
        <el-descriptions-item label="收货仓储">{{ optionLabel(warehouses, detail.warehouseId) }}</el-descriptions-item>
        <el-descriptions-item label="创建时间">{{ fmtDateTime(detail.createdAt) }}</el-descriptions-item>
      </el-descriptions>
      <el-table :data="detail?.items || []" border max-height="360" class="detail-table">
        <el-table-column prop="lineNo" label="行号" width="70" align="center" />
        <el-table-column label="物料" min-width="220">
          <template #default="{ row }">{{ optionLabel(candidates.materials, row.materialId) }}</template>
        </el-table-column>
        <el-table-column prop="arrivedQty" label="到货量" width="110" align="right" />
        <el-table-column prop="acceptedQty" label="合格量" width="110" align="right" />
        <el-table-column prop="rejectedQty" label="拒收量" width="110" align="right" />
        <el-table-column prop="stockedQty" label="已入库量" width="110" align="right" />
        <el-table-column prop="unitCost" label="单位成本" width="120" align="right" />
      </el-table>
    </el-dialog>
  </div>
</template>

<script setup lang="ts">
import { onMounted, reactive, ref } from 'vue'
import { ElMessage, ElMessageBox, type FormInstance, type FormRules } from 'element-plus'
import {
  getGoodsReceiptsApi, getGoodsReceiptApi, createGoodsReceiptApi, confirmGoodsReceiptApi,
  loadWarehouseOptions, type ErpStockQuery, type ErpStockDocumentRow, type CreateErpGoodsReceiptInput
} from '@/api/erp-stock'
import {
  getPurchaseOrdersApi, getPurchaseOrderApi, loadMasterCandidates,
  type ErpDocumentRow, type MasterCandidates, type MasterOption
} from '@/api/procurement'
import { statusText, statusTag, fmtDateTime, optionLabel, cleanQuery } from '../purchase/shared'
import EmptyState from '@/components/common/EmptyState.vue'
import ErrorState from '@/components/common/ErrorState.vue'

const receiptStatusOptions: Record<string, string> = { DRAFT: '草稿', CONFIRMED: '已确认' }

type ReceiptLine = CreateErpGoodsReceiptInput['items'][number] & {
  materialId: string
  orderedQty: number
}

const query = reactive<ErpStockQuery>({ pageIndex: 1, pageSize: 20, warehouseId: undefined, status: '' })
const items = ref<ErpStockDocumentRow[]>([])
const total = ref(0)
const loading = ref(false)
const loadError = ref(false)
const warehouses = ref<MasterOption[]>([])
const candidates = reactive<MasterCandidates>({ projects: [], departments: [], materials: [], suppliers: [], currencies: [] })

/** 采购订单号只在列表/详情露出 sourceId，用单据字典回显可读编号 */
const orderLabels = ref<Record<string, string>>({})

const formVisible = ref(false)
const saving = ref(false)
const orderLoading = ref(false)
const formRef = ref<FormInstance>()
const openOrders = ref<ErpDocumentRow[]>([])

const form = reactive<{ purchaseOrderId: string; warehouseId: string; receiptDate: string; items: ReceiptLine[] }>(emptyForm())

const formRules: FormRules = {
  purchaseOrderId: [{ required: true, message: '请选择采购订单', trigger: 'change' }],
  warehouseId: [{ required: true, message: '请选择收货仓储', trigger: 'change' }],
  receiptDate: [{ required: true, message: '请选择收货日期', trigger: 'change' }]
}

const detailVisible = ref(false)
const detail = ref<ErpStockDocumentRow | null>(null)

function emptyForm() {
  return { purchaseOrderId: '', warehouseId: '', receiptDate: new Date().toISOString().slice(0, 10), items: [] as ReceiptLine[] }
}

function orderLabel(id?: string | null): string {
  if (!id) return '—'
  return orderLabels.value[id] || id
}

/** 到货量变化时把合格量同步为到货量，拒收归零，减少手工录入 */
function syncArrived(row: ReceiptLine) {
  row.acceptedQty = row.arrivedQty
  row.rejectedQty = 0
}

function syncAccepted(row: ReceiptLine) {
  row.rejectedQty = Number((row.arrivedQty - row.acceptedQty).toFixed(4))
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

function search() { query.pageIndex = 1; loadData() }

function resetQuery() {
  query.warehouseId = undefined
  query.status = ''
  search()
}

async function openCreate() {
  Object.assign(form, emptyForm())
  formVisible.value = true
  try {
    const orderResult = await getPurchaseOrdersApi({ pageIndex: 1, pageSize: 200, status: 'OPEN' })
    openOrders.value = orderResult.items
  } catch {
    openOrders.value = []
  }
}

async function loadOrderItems() {
  form.items = []
  if (!form.purchaseOrderId) return
  orderLoading.value = true
  try {
    const order = await getPurchaseOrderApi(form.purchaseOrderId)
    orderLabels.value[order.id] = order.orderNo
    form.items = order.items.map(item => ({
      orderItemId: item.id || '',
      materialId: item.materialId,
      orderedQty: item.orderedQty,
      arrivedQty: item.orderedQty,
      acceptedQty: item.orderedQty,
      rejectedQty: 0
    }))
  } catch {
    form.items = []
  } finally {
    orderLoading.value = false
  }
}

function validateLines(): string | null {
  if (!form.items.length) return '采购订单没有可收货明细'
  const seen = new Set<string>()
  for (let i = 0; i < form.items.length; i++) {
    const line = form.items[i]
    if (!line.orderItemId || seen.has(line.orderItemId)) return `第 ${i + 1} 行来源重复或缺失`
    seen.add(line.orderItemId)
    if (!(line.arrivedQty > 0)) return `第 ${i + 1} 行到货量必须大于 0`
    if (line.acceptedQty < 0 || line.rejectedQty < 0) return `第 ${i + 1} 行合格量 / 拒收量不能为负`
    if (Number((line.acceptedQty + line.rejectedQty).toFixed(4)) !== Number(line.arrivedQty.toFixed(4))) {
      return `第 ${i + 1} 行合格量与拒收量之和必须等于到货量`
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
    await createGoodsReceiptApi({
      purchaseOrderId: form.purchaseOrderId,
      warehouseId: form.warehouseId,
      receiptDate: form.receiptDate,
      items: form.items.map(line => ({
        orderItemId: line.orderItemId,
        arrivedQty: line.arrivedQty,
        acceptedQty: line.acceptedQty,
        rejectedQty: line.rejectedQty
      }))
    })
    formVisible.value = false
    ElMessage.success('收货单已保存')
    await loadData()
  } finally {
    saving.value = false
  }
}

async function openDetail(row: ErpStockDocumentRow) {
  try {
    detail.value = await getGoodsReceiptApi(row.id)
    detailVisible.value = true
  } catch {
    // 详情失败提示已由请求层统一弹出
  }
}

async function confirm(row: ErpStockDocumentRow) {
  try {
    await ElMessageBox.confirm(`确认收货单「${row.documentNo}」的到货数量？确认后累计采购订单合格收货量。`, '确认收货', { type: 'warning' })
  } catch { return }
  await confirmGoodsReceiptApi(row.id, { commandId: crypto.randomUUID(), expectedRevision: row.revision })
  ElMessage.success('收货单已确认')
  await loadData()
}

onMounted(async () => {
  loadWarehouseOptions().then(result => { warehouses.value = result }).catch(() => { warehouses.value = [] })
  loadMasterCandidates().then(result => Object.assign(candidates, result))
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
