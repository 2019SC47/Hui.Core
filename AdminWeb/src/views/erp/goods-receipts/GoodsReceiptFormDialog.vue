<template>
  <el-dialog :model-value="visible" title="新增收货单" width="1000px" :close-on-click-modal="false"
    destroy-on-close @update:model-value="handleVisibleChange" @opened="handleOpened">
    <el-form ref="formRef" :model="form" :rules="formRules" label-width="90px">
      <el-row :gutter="16">
        <el-col :span="10">
          <el-form-item label="采购订单" prop="purchaseOrderId">
            <el-select v-model="form.purchaseOrderId" filterable remote reserve-keyword
              :remote-method="searchOpenOrders" :loading="orderSearching" placeholder="输入订单号搜索" style="width: 100%" @change="loadOrderItems">
              <el-option v-for="item in openOrders" :key="item.id" :label="item.documentNo" :value="item.id" />
            </el-select>
          </el-form-item>
        </el-col>
        <el-col :span="8">
          <el-form-item label="收货仓储" prop="warehouseId">
            <el-select v-model="form.warehouseId" filterable remote reserve-keyword
              :remote-method="searchWarehouseOptions" :loading="warehouseSearching" placeholder="输入仓储名称搜索" style="width: 100%">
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
      <span v-if="orderLoading" class="lines-count">订单明细加载中…</span>
    </div>
    <el-table :data="form.items" border max-height="340">
      <el-table-column label="物料" min-width="220">
        <template #default="{ row }">{{ row.materialName || '—' }}</template>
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
      <el-button @click="close">取消</el-button>
      <el-button type="primary" :loading="saving" @click="save">保存</el-button>
    </template>
  </el-dialog>
</template>

<script setup lang="ts">
import { reactive, ref } from 'vue'
import { ElMessage, type FormInstance, type FormRules } from 'element-plus'
import { createGoodsReceiptApi, getWarehouseOptionsApi, type CreateErpGoodsReceiptInput } from '@/api/erp-stock'
import { getPurchaseOrdersApi, getPurchaseOrderApi, type ErpDocumentRow, type MasterOption } from '@/api/procurement'
import { optionLabel } from '@/views/erp/purchase/shared'
import EmptyState from '@/components/common/EmptyState.vue'

/** 明细行额外携带订单原始数量与物料名，仅前端展示，提交时丢弃 */
type ReceiptLine = CreateErpGoodsReceiptInput['items'][number] & {
  materialId: string
  materialName?: string
  orderedQty: number
}

defineProps<{
  visible: boolean
}>()

const emit = defineEmits<{
  'update:visible': [value: boolean]
  saved: [id: string]
}>()

const formRef = ref<FormInstance>()
const saving = ref(false)
const orderLoading = ref(false)
const orderSearching = ref(false)
const warehouseSearching = ref(false)
const warehouses = ref<MasterOption[]>([])
const openOrders = ref<ErpDocumentRow[]>([])

const form = reactive<{ purchaseOrderId: string; warehouseId: string; receiptDate: string; items: ReceiptLine[] }>(emptyForm())

const formRules: FormRules = {
  purchaseOrderId: [{ required: true, message: '请选择采购订单', trigger: 'change' }],
  warehouseId: [{ required: true, message: '请选择收货仓储', trigger: 'change' }],
  receiptDate: [{ required: true, message: '请选择收货日期', trigger: 'change' }]
}

function emptyForm() {
  return { purchaseOrderId: '', warehouseId: '', receiptDate: new Date().toISOString().slice(0, 10), items: [] as ReceiptLine[] }
}

/** 到货量变化时把合格量同步为到货量、拒收归零，减少手工录入 */
function syncArrived(row: ReceiptLine) {
  row.acceptedQty = row.arrivedQty
  row.rejectedQty = 0
}

function syncAccepted(row: ReceiptLine) {
  row.rejectedQty = Number((row.arrivedQty - row.acceptedQty).toFixed(4))
}

async function handleOpened() {
  Object.assign(form, emptyForm())
  searchOpenOrders()
  searchWarehouseOptions()
}

/** 采购订单与仓储均为远程候选，避免一次性拉取全量主数据 */
async function searchOpenOrders(keyword = '') {
  orderSearching.value = true
  try {
    const result = await getPurchaseOrdersApi({ pageIndex: 1, pageSize: 30, status: 'OPEN', keyword: keyword || undefined })
    openOrders.value = result.items
  } catch {
    openOrders.value = []
  } finally {
    orderSearching.value = false
  }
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

function handleVisibleChange(value: boolean) {
  if (!value) close()
}

function close() {
  emit('update:visible', false)
}

async function loadOrderItems() {
  form.items = []
  if (!form.purchaseOrderId) return
  orderLoading.value = true
  try {
    const order = await getPurchaseOrderApi(form.purchaseOrderId)
    form.items = order.items.map(item => ({
      orderItemId: item.id || '',
      materialId: item.materialId,
      materialName: item.materialName,
      orderedQty: item.orderedQty,
      arrivedQty: item.orderedQty,
      acceptedQty: item.orderedQty,
      rejectedQty: 0
    }))
  } catch {
    ElMessage.error('加载采购订单明细失败，请稍后重试')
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
    const id = await createGoodsReceiptApi({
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
    ElMessage.success('收货单已保存')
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