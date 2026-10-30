<template>
  <el-dialog :model-value="visible" title="新增入库单" width="1000px" :close-on-click-modal="false"
    destroy-on-close @update:model-value="handleVisibleChange" @opened="handleOpened">
    <el-form label-width="90px">
      <el-row :gutter="16">
        <el-col :span="12">
          <el-form-item label="来源收货单" required>
            <el-select v-model="form.goodsReceiptId" filterable :loading="receiptSearching"
              placeholder="选择已确认收货单" style="width: 100%" @change="loadReceiptItems">
              <el-option v-for="item in confirmedReceipts" :key="item.id" :label="item.documentNo" :value="item.id" />
            </el-select>
          </el-form-item>
        </el-col>
        <el-col :span="12">
          <el-form-item label="入库仓储">
            <el-input :model-value="form.warehouseLabel || '随来源收货单确定'" disabled />
          </el-form-item>
        </el-col>
      </el-row>
    </el-form>

    <div class="lines-toolbar">
      <span class="lines-title">入库明细（默认按收货未入库余量，可改，不得超过余量）</span>
      <span v-if="sourceLoading" class="lines-count">收货明细加载中…</span>
    </div>
    <el-table :data="form.items" border max-height="340">
      <el-table-column label="物料" min-width="220">
        <template #default="{ row }">{{ materialLabel(row as StockReceiptLine) }}</template>
      </el-table-column>
      <el-table-column prop="acceptedQty" label="合格量" width="120" align="right" />
      <el-table-column prop="stockedQty" label="已入库量" width="120" align="right" />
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
      <el-button @click="close">取消</el-button>
      <el-button type="primary" :loading="saving" @click="save">保存</el-button>
    </template>
  </el-dialog>
</template>

<script setup lang="ts">
import { reactive, ref } from 'vue'
import { ElMessage } from 'element-plus'
import {
  createStockReceiptApi, getGoodsReceiptApi, getGoodsReceiptsApi,
  type CreateErpStockReceiptInput, type ErpStockDocumentRow
} from '@/api/erp-stock'
import EmptyState from '@/components/common/EmptyState.vue'

/** 明细行携带收货行信息，仅前端展示与校验，提交时只取 sourceItemId + quantity */
type StockReceiptLine = CreateErpStockReceiptInput['items'][number] & {
  materialCode: string
  materialName: string
  acceptedQty: number
  stockedQty: number
}

defineProps<{
  visible: boolean
}>()

const emit = defineEmits<{
  'update:visible': [value: boolean]
  saved: [id: string]
}>()

const saving = ref(false)
const sourceLoading = ref(false)
const receiptSearching = ref(false)
const confirmedReceipts = ref<ErpStockDocumentRow[]>([])
const form = reactive<{ goodsReceiptId: string; warehouseId: string; warehouseLabel: string; items: StockReceiptLine[] }>(emptyForm())

function emptyForm() {
  return { goodsReceiptId: '', warehouseId: '', warehouseLabel: '', items: [] as StockReceiptLine[] }
}

function materialLabel(line: StockReceiptLine): string {
  return line.materialName ? `${line.materialName}（${line.materialCode}）` : '—'
}

async function handleOpened() {
  Object.assign(form, emptyForm())
  searchConfirmedReceipts()
}

/** 已确认收货单候选：Core ErpStockQuery 暂无 keyword，取最近 30 条本地过滤 */
async function searchConfirmedReceipts() {
  receiptSearching.value = true
  try {
    const result = await getGoodsReceiptsApi({ pageIndex: 1, pageSize: 30, status: 'CONFIRMED' })
    confirmedReceipts.value = result.items
  } catch {
    confirmedReceipts.value = []
  } finally {
    receiptSearching.value = false
  }
}

function handleVisibleChange(value: boolean) {
  if (!value) close()
}

function close() {
  emit('update:visible', false)
}

/** 选中收货单后带出可入库余量与仓储；仓储由来源收货单确定，不单独选择 */
async function loadReceiptItems() {
  form.items = []
  form.warehouseId = ''
  form.warehouseLabel = ''
  if (!form.goodsReceiptId) return
  sourceLoading.value = true
  try {
    const receipt = await getGoodsReceiptApi(form.goodsReceiptId)
    form.warehouseId = receipt.warehouseId
    form.warehouseLabel = receipt.warehouseName ? `${receipt.warehouseName}（${receipt.warehouseCode}）` : receipt.warehouseId
    form.items = (receipt.items || []).map(line => {
      const remaining = Number((line.acceptedQty - line.stockedQty).toFixed(4))
      return {
        sourceItemId: line.id,
        materialCode: line.materialCode,
        materialName: line.materialName,
        acceptedQty: line.acceptedQty,
        stockedQty: line.stockedQty,
        quantity: remaining > 0 ? remaining : 0
      }
    })
  } catch {
    ElMessage.error('加载来源收货单明细失败，请稍后重试')
    form.items = []
  } finally {
    sourceLoading.value = false
  }
}

function validateLines(): string | null {
  if (!form.goodsReceiptId) return '请选择来源收货单'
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
    const id = await createStockReceiptApi({
      goodsReceiptId: form.goodsReceiptId,
      items: form.items.map(line => ({ sourceItemId: line.sourceItemId, quantity: line.quantity }))
    })
    ElMessage.success('入库单已保存')
    emit('saved', id)
    close()
  } finally {
    saving.value = false
  }
}
</script>

<style scoped lang="scss">
.lines-toolbar { display: flex; justify-content: space-between; align-items: center; margin: 8px 0; }
.lines-title { font-size: 13px; font-weight: 600; }
.lines-count { font-size: 12px; color: var(--el-text-color-secondary); }
</style>