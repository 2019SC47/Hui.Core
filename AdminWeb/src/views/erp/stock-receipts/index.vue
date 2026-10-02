<template>
  <div class="page">
    <header class="page-header">
      <div>
        <h2>入库单</h2>
        <p>按已确认收货单生成入库，过账后增加现存量并记录库存流水</p>
      </div>
      <el-button type="primary" @click="openCreate">新增入库单</el-button>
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
      <el-table-column prop="documentNo" label="入库单号" width="200" />
      <el-table-column label="状态" width="100">
        <template #default="{ row }">
          <el-tag :type="statusTag(row.status)" size="small">{{ statusText(row.status) }}</el-tag>
        </template>
      </el-table-column>
      <el-table-column label="来源收货单" min-width="200">
        <template #default="{ row }">{{ sourceLabel(row.sourceId) }}</template>
      </el-table-column>
      <el-table-column label="入库仓储" min-width="170">
        <template #default="{ row }">{{ optionLabel(warehouses, row.warehouseId) }}</template>
      </el-table-column>
      <el-table-column label="创建时间" width="170">
        <template #default="{ row }">{{ fmtDateTime(row.createdAt) }}</template>
      </el-table-column>
      <el-table-column prop="revision" label="版本" width="70" align="center" />
      <el-table-column label="操作" width="170" fixed="right">
        <template #default="{ row }">
          <el-button link type="primary" @click="openDetail(row as ErpStockDocumentRow)">明细</el-button>
          <el-button v-if="row.status === 'DRAFT'" link type="warning" @click="post(row as ErpStockDocumentRow)">过账</el-button>
        </template>
      </el-table-column>
      <template #empty>
        <ErrorState v-if="loadError" @retry="loadData" />
        <EmptyState v-else description="暂无入库单" />
      </template>
    </el-table>

    <el-pagination v-model:current-page="query.pageIndex" v-model:page-size="query.pageSize"
      :total="total" :page-sizes="[10, 20, 50]" layout="total, sizes, prev, pager, next"
      class="pagination" @current-change="loadData" @size-change="loadData" />

    <el-dialog v-model="formVisible" title="新增入库单" width="1000px" destroy-on-close>
      <el-form label-width="90px">
        <el-row :gutter="16">
          <el-col :span="12">
            <el-form-item label="来源收货单" required>
              <el-select v-model="form.goodsReceiptId" filterable style="width: 100%" @change="loadReceiptItems">
                <el-option v-for="item in confirmedReceipts" :key="item.id" :label="item.documentNo" :value="item.id" />
              </el-select>
            </el-form-item>
          </el-col>
          <el-col :span="12">
            <el-form-item label="入库仓储">
              <el-input :model-value="form.warehouseId ? optionLabel(warehouses, form.warehouseId) : '随来源收货单确定'" disabled />
            </el-form-item>
          </el-col>
        </el-row>
      </el-form>

      <div class="lines-toolbar">
        <span class="lines-title">入库明细（默认按收货未入库余量，可改，不得超过余量）</span>
        <span class="lines-count" v-if="sourceLoading">收货明细加载中…</span>
      </div>
      <el-table :data="form.items" border max-height="340">
        <el-table-column label="物料" min-width="220">
          <template #default="{ row }">{{ optionLabel(candidates.materials, row.materialId) }}</template>
        </el-table-column>
        <el-table-column prop="acceptedQty" label="合格量" width="110" align="right" />
        <el-table-column prop="stockedQty" label="已入库量" width="110" align="right" />
        <el-table-column label="本次入库" width="150">
          <template #default="{ row }">
            <el-input-number v-model="row.quantity" :min="0" :precision="4" size="small" controls-position="right" style="width: 130px" />
          </template>
        </el-table-column>
        <template #empty>
          <EmptyState description="先选择已确认的收货单，再带出可入库明细" />
        </template>
      </el-table>

      <template #footer>
        <el-button @click="formVisible = false">取消</el-button>
        <el-button type="primary" :loading="saving" @click="save">保存</el-button>
      </template>
    </el-dialog>

    <el-dialog v-model="detailVisible" title="入库单明细" width="960px" destroy-on-close>
      <el-descriptions v-if="detail" :column="3" border>
        <el-descriptions-item label="入库单号">{{ detail.documentNo }}</el-descriptions-item>
        <el-descriptions-item label="状态">
          <el-tag :type="statusTag(detail.status)" size="small">{{ statusText(detail.status) }}</el-tag>
        </el-descriptions-item>
        <el-descriptions-item label="版本">{{ detail.revision }}</el-descriptions-item>
        <el-descriptions-item label="来源收货单">{{ sourceLabel(detail.sourceId) }}</el-descriptions-item>
        <el-descriptions-item label="入库仓储">{{ optionLabel(warehouses, detail.warehouseId) }}</el-descriptions-item>
        <el-descriptions-item label="创建时间">{{ fmtDateTime(detail.createdAt) }}</el-descriptions-item>
      </el-descriptions>
      <el-table :data="detail?.items || []" border max-height="360" class="detail-table">
        <el-table-column prop="lineNo" label="行号" width="70" align="center" />
        <el-table-column label="物料" min-width="220">
          <template #default="{ row }">{{ optionLabel(candidates.materials, row.materialId) }}</template>
        </el-table-column>
        <el-table-column prop="quantity" label="入库数量" width="120" align="right" />
        <el-table-column prop="unitCost" label="单位成本" width="120" align="right" />
        <el-table-column prop="amount" label="入库金额" width="130" align="right" />
      </el-table>
    </el-dialog>
  </div>
</template>

<script setup lang="ts">
import { onMounted, reactive, ref } from 'vue'
import { ElMessage, ElMessageBox } from 'element-plus'
import {
  getStockReceiptsApi, getStockReceiptApi, createStockReceiptApi, postStockReceiptApi,
  getGoodsReceiptApi, getGoodsReceiptsApi, loadWarehouseOptions,
  type ErpStockQuery, type ErpStockDocumentRow, type CreateErpStockReceiptInput
} from '@/api/erp-stock'
import { loadMasterCandidates, type MasterCandidates, type MasterOption } from '@/api/procurement'
import { statusText, statusTag, fmtDateTime, optionLabel, cleanQuery } from '../purchase/shared'
import EmptyState from '@/components/common/EmptyState.vue'
import ErrorState from '@/components/common/ErrorState.vue'

const receiptStatusOptions: Record<string, string> = { DRAFT: '草稿', POSTED: '已过账' }

type StockReceiptLine = CreateErpStockReceiptInput['items'][number] & {
  materialId: string
  acceptedQty: number
  stockedQty: number
}

const query = reactive<ErpStockQuery>({ pageIndex: 1, pageSize: 20, warehouseId: undefined, status: '' })
const items = ref<ErpStockDocumentRow[]>([])
const total = ref(0)
const loading = ref(false)
const loadError = ref(false)
const warehouses = ref<MasterOption[]>([])
const candidates = reactive<MasterCandidates>({ projects: [], departments: [], materials: [], suppliers: [], currencies: [] })

const sourceLabels = ref<Record<string, string>>({})

const formVisible = ref(false)
const saving = ref(false)
const sourceLoading = ref(false)
const confirmedReceipts = ref<ErpStockDocumentRow[]>([])
const form = reactive<{ goodsReceiptId: string; warehouseId: string; items: StockReceiptLine[] }>({
  goodsReceiptId: '', warehouseId: '', items: []
})

const detailVisible = ref(false)
const detail = ref<ErpStockDocumentRow | null>(null)

function sourceLabel(id?: string | null): string {
  if (!id) return '—'
  return sourceLabels.value[id] || id
}

async function loadData() {
  loading.value = true
  loadError.value = false
  try {
    const result = await getStockReceiptsApi(cleanQuery(query))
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
  form.goodsReceiptId = ''
  form.warehouseId = ''
  form.items = []
  formVisible.value = true
  try {
    const result = await getGoodsReceiptsApi({ pageIndex: 1, pageSize: 200, status: 'CONFIRMED' })
    confirmedReceipts.value = result.items
  } catch {
    confirmedReceipts.value = []
  }
}

async function loadReceiptItems() {
  form.items = []
  form.warehouseId = ''
  if (!form.goodsReceiptId) return
  sourceLoading.value = true
  try {
    const receipt = await getGoodsReceiptApi(form.goodsReceiptId)
    sourceLabels.value[receipt.id] = receipt.documentNo
    form.warehouseId = receipt.warehouseId
    form.items = (receipt.items || []).map(line => {
      const remaining = Number((line.acceptedQty - line.stockedQty).toFixed(4))
      return {
        sourceItemId: line.id,
        materialId: line.materialId,
        acceptedQty: line.acceptedQty,
        stockedQty: line.stockedQty,
        quantity: remaining > 0 ? remaining : 0
      }
    })
  } catch {
    form.items = []
  } finally {
    sourceLoading.value = false
  }
}

function validateLines(): string | null {
  if (!form.items.length) return '来源收货单没有可入库明细'
  const seen = new Set<string>()
  for (let i = 0; i < form.items.length; i++) {
    const line = form.items[i]
    if (!line.sourceItemId || seen.has(line.sourceItemId)) return `第 ${i + 1} 行来源重复或缺失`
    seen.add(line.sourceItemId)
    if (!(line.quantity > 0)) return `第 ${i + 1} 行入库数量必须大于 0`
    const remaining = Number((line.acceptedQty - line.stockedQty).toFixed(4))
    if (line.quantity > remaining) return `第 ${i + 1} 行入库数量超过收货未入库余量 ${remaining}`
  }
  return null
}

async function save() {
  const lineError = validateLines()
  if (lineError) {
    ElMessage.warning(lineError)
    return
  }
  saving.value = true
  try {
    await createStockReceiptApi({
      goodsReceiptId: form.goodsReceiptId,
      items: form.items.map(line => ({ sourceItemId: line.sourceItemId, quantity: line.quantity }))
    })
    formVisible.value = false
    ElMessage.success('入库单已保存')
    await loadData()
  } finally {
    saving.value = false
  }
}

async function openDetail(row: ErpStockDocumentRow) {
  try {
    detail.value = await getStockReceiptApi(row.id)
    detailVisible.value = true
  } catch {
    // 详情失败提示已由请求层统一弹出
  }
}

async function post(row: ErpStockDocumentRow) {
  try {
    await ElMessageBox.confirm(`确认入库单「${row.documentNo}」过账？过账后增加库存现存量并写入流水，且不可撤销。`, '入库过账', { type: 'warning' })
  } catch { return }
  await postStockReceiptApi(row.id, { commandId: crypto.randomUUID(), expectedRevision: row.revision })
  ElMessage.success('入库单已过账')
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
