<template>
  <div class="page">
    <header class="page-header">
      <div>
        <h2>仓间调拨</h2>
        <p>同组织内仓储间转移库存，过账后同事务扣减调出仓、增加调入仓并生成成对流水</p>
      </div>
      <el-button type="primary" @click="openCreate">新增调拨单</el-button>
    </header>

    <div class="toolbar">
      <el-select v-model="query.fromWarehouseId" placeholder="调出仓储" clearable filterable remote reserve-keyword
        :remote-method="searchWarehouseOptions" :loading="warehouseSearching" style="width: 190px" @change="search">
        <el-option v-for="item in warehouses" :key="item.id" :label="optionLabel(warehouses, item.id)" :value="item.id" />
      </el-select>
      <el-select v-model="query.toWarehouseId" placeholder="调入仓储" clearable filterable remote reserve-keyword
        :remote-method="searchWarehouseOptions" :loading="warehouseSearching" style="width: 190px" @change="search">
        <el-option v-for="item in warehouses" :key="item.id" :label="optionLabel(warehouses, item.id)" :value="item.id" />
      </el-select>
      <el-select v-model="query.status" placeholder="全部状态" clearable style="width: 130px" @change="search">
        <el-option v-for="(label, key) in transferStatusOptions" :key="key" :label="label" :value="key" />
      </el-select>
      <el-button @click="search">查询</el-button>
      <el-button @click="resetQuery">重置</el-button>
    </div>

    <el-table v-loading="loading" :data="items" border>
      <el-table-column prop="transferNo" label="调拨单号" width="190" />
      <el-table-column label="状态" width="100">
        <template #default="{ row }">
          <el-tag :type="statusTag(row.status)" size="small">{{ statusText(row.status) }}</el-tag>
        </template>
      </el-table-column>
      <el-table-column label="调出仓储" min-width="170">
        <template #default="{ row }">{{ row.fromWarehouseName ? `${row.fromWarehouseName}（${row.fromWarehouseCode}）` : row.fromWarehouseId }}</template>
      </el-table-column>
      <el-table-column label="调入仓储" min-width="170">
        <template #default="{ row }">{{ row.toWarehouseName ? `${row.toWarehouseName}（${row.toWarehouseCode}）` : row.toWarehouseId }}</template>
      </el-table-column>
      <el-table-column prop="remark" label="备注" min-width="160" show-overflow-tooltip />
      <el-table-column label="创建时间" width="170">
        <template #default="{ row }">{{ fmtDateTime(row.createdAt) }}</template>
      </el-table-column>
      <el-table-column label="过账时间" width="170">
        <template #default="{ row }">{{ fmtDateTime(row.postedAt) }}</template>
      </el-table-column>
      <el-table-column prop="revision" label="版本" width="70" align="center" />
      <el-table-column label="操作" width="190" fixed="right">
        <template #default="{ row }">
          <el-button link type="primary" @click="openDetail(row as ErpStockTransferRow)">明细</el-button>
          <el-button v-if="row.status === 'DRAFT'" link type="warning" @click="post(row as ErpStockTransferRow)">过账</el-button>
          <el-button v-if="row.status === 'DRAFT'" link type="danger" @click="cancel(row as ErpStockTransferRow)">取消</el-button>
        </template>
      </el-table-column>
      <template #empty>
        <ErrorState v-if="loadError" @retry="loadData" />
        <EmptyState v-else description="暂无调拨单" />
      </template>
    </el-table>

    <el-pagination v-model:current-page="query.pageIndex" v-model:page-size="query.pageSize"
      :total="total" :page-sizes="[10, 20, 50]" layout="total, sizes, prev, pager, next"
      class="pagination" @current-change="loadData" @size-change="loadData" />

    <el-dialog v-model="formVisible" title="新增调拨单" width="900px" destroy-on-close>
      <el-form ref="formRef" :model="form" :rules="formRules" label-width="90px">
        <el-row :gutter="16">
          <el-col :span="10">
            <el-form-item label="调出仓储" prop="fromWarehouseId">
              <el-select v-model="form.fromWarehouseId" filterable remote reserve-keyword style="width: 100%"
                :remote-method="searchWarehouseOptions" :loading="warehouseSearching">
                <el-option v-for="item in warehouses" :key="item.id" :label="optionLabel(warehouses, item.id)" :value="item.id" />
              </el-select>
            </el-form-item>
          </el-col>
          <el-col :span="10">
            <el-form-item label="调入仓储" prop="toWarehouseId">
              <el-select v-model="form.toWarehouseId" filterable remote reserve-keyword style="width: 100%"
                :remote-method="searchWarehouseOptions" :loading="warehouseSearching">
                <el-option v-for="item in warehouses" :key="item.id" :label="optionLabel(warehouses, item.id)" :value="item.id" />
              </el-select>
            </el-form-item>
          </el-col>
        </el-row>
        <el-form-item label="备注">
          <el-input v-model="form.remark" type="textarea" :rows="2" maxlength="500" show-word-limit />
        </el-form-item>
      </el-form>

      <div class="lines-toolbar">
        <span class="lines-title">调拨明细</span>
        <el-button size="small" @click="addLine">加一行</el-button>
      </div>
      <el-table :data="form.items" border max-height="320">
        <el-table-column label="物料" min-width="240">
          <template #default="{ row }">
            <el-select v-model="row.materialId" filterable remote reserve-keyword placeholder="选择物料" size="small"
              :remote-method="searchMaterialOptions" :loading="materialSearching">
              <el-option v-for="item in materials" :key="item.id" :label="optionLabel(materials, item.id)" :value="item.id" />
            </el-select>
          </template>
        </el-table-column>
        <el-table-column label="调拨数量" width="170">
          <template #default="{ row }">
            <el-input-number v-model="row.quantity" :min="0.0001" :precision="4" size="small" controls-position="right" style="width: 150px" />
          </template>
        </el-table-column>
        <el-table-column label="操作" width="70" align="center">
          <template #default="{ $index }">
            <el-button link type="danger" size="small" @click="form.items.splice($index, 1)">删</el-button>
          </template>
        </el-table-column>
      </el-table>

      <template #footer>
        <el-button @click="formVisible = false">取消</el-button>
        <el-button type="primary" :loading="saving" @click="save">保存</el-button>
      </template>
    </el-dialog>

    <el-dialog v-model="detailVisible" title="调拨单明细" width="900px" destroy-on-close>
      <el-descriptions v-if="detail" :column="3" border>
        <el-descriptions-item label="调拨单号">{{ detail.transferNo }}</el-descriptions-item>
        <el-descriptions-item label="状态">
          <el-tag :type="statusTag(detail.status)" size="small">{{ statusText(detail.status) }}</el-tag>
        </el-descriptions-item>
        <el-descriptions-item label="版本">{{ detail.revision }}</el-descriptions-item>
        <el-descriptions-item label="调出仓储">{{ detail.fromWarehouseName ? `${detail.fromWarehouseName}（${detail.fromWarehouseCode}）` : detail.fromWarehouseId }}</el-descriptions-item>
        <el-descriptions-item label="调入仓储">{{ detail.toWarehouseName ? `${detail.toWarehouseName}（${detail.toWarehouseCode}）` : detail.toWarehouseId }}</el-descriptions-item>
        <el-descriptions-item label="过账时间">{{ fmtDateTime(detail.postedAt) }}</el-descriptions-item>
        <el-descriptions-item label="备注" :span="3">{{ detail.remark || '—' }}</el-descriptions-item>
      </el-descriptions>
      <el-table :data="detail?.items || []" border max-height="340" class="detail-table">
        <el-table-column prop="lineNo" label="行号" width="70" align="center" />
        <el-table-column label="物料" min-width="240">
          <template #default="{ row }">{{ row.materialName ? `${row.materialName}（${row.materialCode}）` : row.materialId }}</template>
        </el-table-column>
        <el-table-column prop="quantity" label="调拨数量" width="140" align="right" />
      </el-table>
    </el-dialog>
  </div>
</template>

<script setup lang="ts">
import { onMounted, reactive, ref } from 'vue'
import { ElMessage, ElMessageBox, type FormInstance, type FormRules } from 'element-plus'
import {
  getStockTransfersApi, getStockTransferApi, createStockTransferApi, postStockTransferApi, cancelStockTransferApi,
  getWarehouseOptionsApi, type ErpStockTransferQuery, type ErpStockTransferRow, type CreateErpStockTransferInput
} from '@/api/erp-stock'
import { getMaterialOptionsApi, type MasterOption } from '@/api/procurement'
import { statusText, statusTag, fmtDateTime, optionLabel, cleanQuery } from '../purchase/shared'
import EmptyState from '@/components/common/EmptyState.vue'
import ErrorState from '@/components/common/ErrorState.vue'

const transferStatusOptions: Record<string, string> = { DRAFT: '草稿', POSTED: '已过账', CANCELED: '已取消' }

const query = reactive<ErpStockTransferQuery>({ pageIndex: 1, pageSize: 20, fromWarehouseId: undefined, toWarehouseId: undefined, status: '' })
const items = ref<ErpStockTransferRow[]>([])
const total = ref(0)
const loading = ref(false)
const loadError = ref(false)
const warehouses = ref<MasterOption[]>([])
const materials = ref<MasterOption[]>([])
const warehouseSearching = ref(false)
const materialSearching = ref(false)

const formVisible = ref(false)
const saving = ref(false)
const formRef = ref<FormInstance>()
const form = reactive<CreateErpStockTransferInput>(emptyForm())

const formRules: FormRules = {
  fromWarehouseId: [{ required: true, message: '请选择调出仓储', trigger: 'change' }],
  toWarehouseId: [
    { required: true, message: '请选择调入仓储', trigger: 'change' },
    { validator: (_rule, value, callback) => {
        if (value && value === form.fromWarehouseId) callback(new Error('调出与调入仓储不能相同'))
        else callback()
      }, trigger: 'change' }
  ]
}

const detailVisible = ref(false)
const detail = ref<ErpStockTransferRow | null>(null)

function emptyForm(): CreateErpStockTransferInput {
  return { fromWarehouseId: '', toWarehouseId: '', remark: null, items: [] }
}

function addLine() {
  form.items.push({ materialId: '', quantity: 1 })
}

async function loadData() {
  loading.value = true
  loadError.value = false
  try {
    const result = await getStockTransfersApi(cleanQuery(query))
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
  query.fromWarehouseId = undefined
  query.toWarehouseId = undefined
  query.status = ''
  search()
}

async function searchWarehouseOptions(keyword = '') {
  warehouseSearching.value = true
  try {
    const result = await getWarehouseOptionsApi({ pageIndex: 1, pageSize: 30, keyword: keyword || undefined })
    const selected = [query.fromWarehouseId, query.toWarehouseId, form.fromWarehouseId, form.toWarehouseId]
      .filter((id): id is string => !!id)
    const keep = warehouses.value.filter(item => selected.includes(item.id))
    warehouses.value = Array.from(new Map([...keep, ...result.items].map(item => [item.id, item])).values())
  } finally { warehouseSearching.value = false }
}

async function searchMaterialOptions(keyword = '') {
  materialSearching.value = true
  try {
    const result = await getMaterialOptionsApi({ pageIndex: 1, pageSize: 30, keyword: keyword || undefined })
    const selected = form.items.map(item => item.materialId).filter(Boolean)
    const keep = materials.value.filter(item => selected.includes(item.id))
    materials.value = Array.from(new Map([...keep, ...result.items].map(item => [item.id, item])).values())
  } finally { materialSearching.value = false }
}

function openCreate() {
  Object.assign(form, emptyForm(), { items: [] })
  Promise.all([searchWarehouseOptions(), searchMaterialOptions()])
  formVisible.value = true
}

function validateLines(): string | null {
  if (!form.items.length) return '调拨明细至少一行'
  for (let i = 0; i < form.items.length; i++) {
    const line = form.items[i]
    if (!line.materialId) return `第 ${i + 1} 行未选择物料`
    if (!(line.quantity > 0)) return `第 ${i + 1} 行数量必须大于 0`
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
    await createStockTransferApi({
      fromWarehouseId: form.fromWarehouseId,
      toWarehouseId: form.toWarehouseId,
      remark: (form.remark || '').trim() || null,
      items: form.items
    })
    formVisible.value = false
    ElMessage.success('调拨单已保存')
    await loadData()
  } finally {
    saving.value = false
  }
}

async function openDetail(row: ErpStockTransferRow) {
  try {
    detail.value = await getStockTransferApi(row.id)
    detailVisible.value = true
  } catch {
    // 详情失败提示已由请求层统一弹出
  }
}

async function post(row: ErpStockTransferRow) {
  try {
    await ElMessageBox.confirm(`确认调拨单「${row.transferNo}」过账？过账后同事务扣减调出仓、增加调入仓并写入成对流水，且不可撤销。`, '调拨过账', { type: 'warning' })
  } catch { return }
  await postStockTransferApi(row.id, { commandId: crypto.randomUUID(), expectedRevision: row.revision })
  ElMessage.success('调拨单已过账')
  await loadData()
}

async function cancel(row: ErpStockTransferRow) {
  try {
    await ElMessageBox.confirm(`确认取消调拨单「${row.transferNo}」？取消后不可过账。`, '取消调拨', { type: 'warning' })
  } catch { return }
  await cancelStockTransferApi(row.id, row.revision)
  ElMessage.success('调拨单已取消')
  await loadData()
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
.detail-table { margin-top: 16px; }
</style>
