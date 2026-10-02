<template>
  <div class="page">
    <header class="page-header">
      <div>
        <h2>采购订单</h2>
        <p>按报价或直采下达采购订单并提审</p>
      </div>
      <el-button type="primary" @click="openCreate">新增采购订单</el-button>
    </header>

    <div class="toolbar">
      <el-input v-model="query.keyword" placeholder="单号 / 关键字" clearable style="width: 220px" @keyup.enter="search" @clear="search" />
      <el-select v-model="query.status" placeholder="全部状态" clearable style="width: 130px" @change="search">
        <el-option v-for="(item, key) in orderStatusOptions" :key="key" :label="item" :value="key" />
      </el-select>
      <el-button @click="search">查询</el-button>
      <el-button @click="resetQuery">重置</el-button>
    </div>

    <el-table v-loading="loading" :data="items" border>
      <el-table-column prop="documentNo" label="订单号" width="180" />
      <el-table-column label="状态" width="110">
        <template #default="{ row }">
          <el-tag :type="statusTag(row.status)" size="small">{{ statusText(row.status) }}</el-tag>
        </template>
      </el-table-column>
      <el-table-column label="供应商" min-width="170">
        <template #default="{ row }">{{ optionLabel(candidates.suppliers, row.supplierId) }}</template>
      </el-table-column>
      <el-table-column label="项目" min-width="150">
        <template #default="{ row }">{{ optionLabel(candidates.projects, row.projectId) }}</template>
      </el-table-column>
      <el-table-column label="创建时间" width="170">
        <template #default="{ row }">{{ fmtDateTime(row.createdAt) }}</template>
      </el-table-column>
      <el-table-column prop="revision" label="版本" width="70" align="center" />
      <el-table-column label="操作" width="150" fixed="right">
        <template #default="{ row }">
          <el-button v-if="row.status === 'DRAFT'" link type="primary" @click="openEdit(row as ErpDocumentRow)">编辑</el-button>
          <el-button v-if="row.status === 'DRAFT'" link type="warning" @click="submit(row as ErpDocumentRow)">提审</el-button>
        </template>
      </el-table-column>
      <template #empty>
        <ErrorState v-if="loadError" @retry="loadData" />
        <EmptyState v-else description="暂无采购订单" />
      </template>
    </el-table>

    <el-pagination v-model:current-page="query.pageIndex" v-model:page-size="query.pageSize"
      :total="total" :page-sizes="[10, 20, 50]" layout="total, sizes, prev, pager, next"
      class="pagination" @current-change="loadData" @size-change="loadData" />

    <el-dialog v-model="dialogVisible" :title="form.id ? '编辑采购订单' : '新增采购订单'" width="1120px" destroy-on-close>
      <el-form ref="formRef" :model="form" :rules="rules" label-width="90px">
        <el-row :gutter="16">
          <el-col :span="6">
            <el-form-item label="供应商" prop="supplierId">
              <el-select v-model="form.supplierId" filterable style="width: 100%">
                <el-option v-for="item in candidates.suppliers" :key="item.id" :label="optionLabel(candidates.suppliers, item.id)" :value="item.id" />
              </el-select>
            </el-form-item>
          </el-col>
          <el-col :span="6">
            <el-form-item label="币种" prop="currencyId">
              <el-select v-model="form.currencyId" filterable style="width: 100%">
                <el-option v-for="item in candidates.currencies" :key="item.id" :label="optionLabel(candidates.currencies, item.id)" :value="item.id" />
              </el-select>
            </el-form-item>
          </el-col>
          <el-col :span="6">
            <el-form-item label="项目">
              <el-select v-model="form.projectId" clearable filterable style="width: 100%">
                <el-option v-for="item in candidates.projects" :key="item.id" :label="optionLabel(candidates.projects, item.id)" :value="item.id" />
              </el-select>
            </el-form-item>
          </el-col>
          <el-col :span="6">
            <el-form-item label="期望到货">
              <el-date-picker v-model="form.expectedDate" type="date" value-format="YYYY-MM-DD" style="width: 100%" />
            </el-form-item>
          </el-col>
        </el-row>
        <el-form-item label="直采原因">
          <el-input v-model="form.directPurchaseReason" type="textarea" :rows="2" maxlength="1000"
            placeholder="明细行无请购来源时必须说明直采原因" />
        </el-form-item>
      </el-form>

      <div class="lines-toolbar">
        <span class="lines-title">订单明细（请购来源数量须等于行数量；无来源行需填直采原因）</span>
        <el-button size="small" @click="addLine">加一行</el-button>
      </div>
      <el-table :data="form.items" border max-height="340">
        <el-table-column label="物料" min-width="180">
          <template #default="{ row }">
            <el-select v-model="row.materialId" filterable placeholder="选择物料" size="small" @change="clearSource(row as OrderLine)">
              <el-option v-for="item in candidates.materials" :key="item.id" :label="optionLabel(candidates.materials, item.id)" :value="item.id" />
            </el-select>
          </template>
        </el-table-column>
        <el-table-column label="数量" width="150">
          <template #default="{ row }">
            <el-input-number v-model="row.orderedQty" :min="0.0001" :precision="4" size="small" controls-position="right" style="width: 130px" />
          </template>
        </el-table-column>
        <el-table-column label="单价" width="150">
          <template #default="{ row }">
            <el-input-number v-model="row.unitPrice" :min="0" :precision="4" size="small" controls-position="right" style="width: 130px" />
          </template>
        </el-table-column>
        <el-table-column label="税率" width="130">
          <template #default="{ row }">
            <el-input-number v-model="row.taxRate" :min="0" :max="1" :precision="4" :step="0.01" size="small" controls-position="right" style="width: 110px" />
          </template>
        </el-table-column>
        <el-table-column label="报价来源" width="150" align="center">
          <template #default="{ row }">
            <el-button link type="primary" size="small" @click="openQuotationPicker(row as OrderLine)">
              {{ (row as OrderLine).quotationItemId ? '已选报价' : '选报价' }}
            </el-button>
          </template>
        </el-table-column>
        <el-table-column label="请购来源" width="110" align="center">
          <template #default="{ row, $index }">
            <el-button link type="primary" size="small" :disabled="!(row as OrderLine).materialId" @click="openAllocation(row as OrderLine, $index)">
              {{ row.requestAllocations.length ? `${row.requestAllocations.length} 项` : '分配' }}
            </el-button>
          </template>
        </el-table-column>
        <el-table-column label="期望到货" width="150">
          <template #default="{ row }">
            <el-date-picker v-model="row.expectedDate" type="date" value-format="YYYY-MM-DD" size="small" style="width: 130px" />
          </template>
        </el-table-column>
        <el-table-column label="备注" min-width="130">
          <template #default="{ row }">
            <el-input v-model="row.remark" maxlength="500" size="small" />
          </template>
        </el-table-column>
        <el-table-column label="操作" width="70" align="center">
          <template #default="{ $index }">
            <el-button link type="danger" size="small" @click="form.items.splice($index, 1)">删</el-button>
          </template>
        </el-table-column>
      </el-table>

      <template #footer>
        <el-button @click="dialogVisible = false">取消</el-button>
        <el-button type="primary" :loading="saving" @click="save">保存</el-button>
      </template>
    </el-dialog>

    <AllocationEditor
      v-model:visible="allocationVisible"
      :title="allocationTitle"
      :candidates="allocationCandidates"
      :existing="allocationExisting"
      :line-quantity="allocationQuantity"
      @confirm="applyAllocation"
    />

    <el-dialog v-model="pickerVisible" title="选择报价来源" width="860px" destroy-on-close>
      <el-table :data="quotationCandidates" border max-height="360" highlight-current-row @current-change="pickedQuotation = $event as QuotationSourceCandidate | null">
        <el-table-column prop="quotationNo" label="报价单号" width="170" />
        <el-table-column label="供应商" min-width="150">
          <template #default="{ row }">{{ optionLabel(candidates.suppliers, row.supplierId) }}</template>
        </el-table-column>
        <el-table-column prop="quantity" label="数量" width="110" align="right" />
        <el-table-column label="可购数量" width="110" align="right">
          <template #default="{ row }">{{ row.availableQuantity }}</template>
        </el-table-column>
        <el-table-column prop="unitPrice" label="单价" width="110" align="right" />
        <el-table-column label="税率" width="90" align="right">
          <template #default="{ row }">{{ (row.taxRate * 100).toFixed(2) }}%</template>
        </el-table-column>
        <template #empty>
          <EmptyState description="该物料下没有匹配表头供应商的可用报价（需已提交、未过期）" />
        </template>
      </el-table>
      <template #footer>
        <el-button @click="pickerVisible = false">取消</el-button>
        <el-button type="primary" :disabled="!pickedQuotation" @click="confirmQuotation">选定</el-button>
      </template>
    </el-dialog>
  </div>
</template>

<script setup lang="ts">
import { onMounted, reactive, ref } from 'vue'
import { ElMessage, ElMessageBox, type FormInstance, type FormRules } from 'element-plus'
import {
  getPurchaseOrdersApi, getPurchaseOrderApi, savePurchaseOrderApi, submitPurchaseOrderApi,
  getRequestSourceCandidatesApi, getQuotationSourceCandidatesApi, getQuotationApi, getInquiryApi,
  loadMasterCandidates, type ErpDocumentQuery, type ErpDocumentRow, type SavePurchaseOrderInput,
  type PurchaseOrderItem, type RequestSourceCandidate, type RequestAllocationInput,
  type QuotationSourceCandidate, type MasterCandidates
} from '@/api/procurement'
import { statusText, statusTag, fmtDateTime, optionLabel, cleanQuery } from './shared'
import EmptyState from '@/components/common/EmptyState.vue'
import ErrorState from '@/components/common/ErrorState.vue'
import AllocationEditor from './AllocationEditor.vue'

/** 编辑行内部携带 quotationId，用于反查允许的请购来源；提交时只发 quotationItemId */
type OrderLine = PurchaseOrderItem & { quotationId?: string | null }

const orderStatusOptions: Record<string, string> = {
  DRAFT: '草稿', PENDING_APPROVAL: '待审批', RETURNED: '已退回', REJECTED: '已驳回',
  OPEN: '执行中', PARTIALLY_RECEIVED: '部分收货', RECEIVED: '已收货', CLOSED: '已关闭'
}

const query = reactive<ErpDocumentQuery>({ pageIndex: 1, pageSize: 20, keyword: '', status: '' })
const items = ref<ErpDocumentRow[]>([])
const total = ref(0)
const loading = ref(false)
const loadError = ref(false)
const dialogVisible = ref(false)
const saving = ref(false)
const formRef = ref<FormInstance>()
const candidates = reactive<MasterCandidates>({ projects: [], departments: [], materials: [], suppliers: [], currencies: [] })

const form = reactive<SavePurchaseOrderInput>(emptyForm())

function emptyForm(): SavePurchaseOrderInput {
  return {
    id: null, revision: null, projectId: null, supplierId: '', currencyId: '',
    expectedDate: null, directPurchaseReason: null, items: []
  }
}

const rules: FormRules = {
  supplierId: [{ required: true, message: '请选择供应商', trigger: 'change' }],
  currencyId: [{ required: true, message: '请选择币种', trigger: 'change' }]
}

// 请购来源分配弹窗
const allocationVisible = ref(false)
const allocationTitle = ref('')
const allocationCandidates = ref<RequestSourceCandidate[]>([])
const allocationExisting = ref<RequestAllocationInput[]>([])
const allocationQuantity = ref(0)
let allocationTarget: OrderLine | null = null

// 报价来源选择弹窗
const pickerVisible = ref(false)
const quotationCandidates = ref<QuotationSourceCandidate[]>([])
const pickedQuotation = ref<QuotationSourceCandidate | null>(null)
let pickerTarget: OrderLine | null = null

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

function search() { query.pageIndex = 1; loadData() }
function resetQuery() {
  query.keyword = ''
  query.status = ''
  search()
}

function addLine() {
  form.items.push({
    materialId: '', orderedQty: 1, unitPrice: 0, taxRate: 0,
    expectedDate: null, remark: null, quotationItemId: null, requestAllocations: []
  })
}

function clearSource(row: OrderLine) {
  row.quotationItemId = null
  row.quotationId = null
  row.requestAllocations = []
}

// ---- 报价来源 ----

async function openQuotationPicker(row: OrderLine) {
  if (!row.materialId) {
    ElMessage.warning('先给该行选择物料')
    return
  }
  if (!form.supplierId) {
    ElMessage.warning('先在单据头选择供应商')
    return
  }
  try {
    const all = await getQuotationSourceCandidatesApi(row.materialId)
    // Core 按物料返回全部可用报价，表头供应商一致性由前端过滤
    quotationCandidates.value = all.filter(candidate => candidate.supplierId === form.supplierId)
    pickedQuotation.value = null
    pickerTarget = row
    pickerVisible.value = true
  } catch {
    // 候选加载失败提示已由请求层弹出
  }
}

function confirmQuotation() {
  if (!pickerTarget || !pickedQuotation.value) return
  pickerTarget.quotationId = pickedQuotation.value.quotationId
  pickerTarget.quotationItemId = pickedQuotation.value.quotationItemId
  pickerTarget.unitPrice = pickedQuotation.value.unitPrice
  pickerTarget.taxRate = pickedQuotation.value.taxRate
  // 报价变化后允许的请购来源集合随之变化，旧分配不再有效
  pickerTarget.requestAllocations = []
  pickerVisible.value = false
}

// ---- 请购来源 ----

async function openAllocation(row: OrderLine, index: number) {
  try {
    let allowed: RequestSourceCandidate[] = await getRequestSourceCandidatesApi(row.materialId)
    if (row.quotationItemId && !row.quotationId) {
      // 编辑回显的行没有 quotationId，按报价候选反查
      const all = await getQuotationSourceCandidatesApi(row.materialId)
      row.quotationId = all.find(candidate => candidate.quotationItemId === row.quotationItemId)?.quotationId || null
    }
    if (row.quotationId && row.quotationItemId) {
      // 带报价来源时，按 报价→询价→询价行来源 反查允许的请购行
      const quotation = await getQuotationApi(row.quotationId)
      const quotationItem = quotation.items.find(item => item.id === row.quotationItemId)
      if (quotationItem) {
        const inquiry = await getInquiryApi(quotation.inquiryId)
        const inquiryItem = inquiry.items.find(item => item.id === quotationItem.inquiryItemId)
        const allowedIds = new Set((inquiryItem?.requestAllocations || []).map(alloc => alloc.requestItemId))
        allowed = allowed.filter(candidate => allowedIds.has(candidate.requestItemId))
      }
    }
    allocationCandidates.value = allowed
    allocationExisting.value = row.requestAllocations
    allocationQuantity.value = row.orderedQty
    allocationTarget = form.items[index] as OrderLine
    allocationTitle.value = `请购来源分配 · ${optionLabel(candidates.materials, row.materialId)}`
    allocationVisible.value = true
  } catch {
    // 候选加载失败提示已由请求层弹出
  }
}

function applyAllocation(allocations: RequestAllocationInput[]) {
  if (allocationTarget) allocationTarget.requestAllocations = allocations
}

// ---- 编辑与保存 ----

function openCreate() {
  Object.assign(form, emptyForm(), { items: [] })
  dialogVisible.value = true
}

async function openEdit(row: ErpDocumentRow) {
  try {
    const detail = await getPurchaseOrderApi(row.id)
    Object.assign(form, emptyForm(), {
      id: detail.id,
      revision: detail.revision,
      projectId: detail.projectId,
      supplierId: detail.supplierId,
      currencyId: detail.currencyId,
      expectedDate: detail.expectedDate ? detail.expectedDate.slice(0, 10) : null,
      directPurchaseReason: detail.directPurchaseReason,
      items: detail.items.map(item => ({
        materialId: item.materialId,
        orderedQty: item.orderedQty,
        unitPrice: item.unitPrice,
        taxRate: item.taxRate,
        expectedDate: item.expectedDate ? item.expectedDate.slice(0, 10) : null,
        remark: item.remark,
        quotationItemId: item.quotationItemId,
        quotationId: null,
        requestAllocations: item.requestAllocations || []
      }))
    })
    dialogVisible.value = true
  } catch {
    // 详情失败提示已由请求层统一弹出
  }
}

function validateLines(): string | null {
  if (!form.items.length) return '订单明细至少一行'
  for (let i = 0; i < form.items.length; i++) {
    const item = form.items[i] as OrderLine
    if (!item.materialId) return `第 ${i + 1} 行未选择物料`
    if (!(item.orderedQty > 0)) return `第 ${i + 1} 行数量必须大于 0`
    const allocated = item.requestAllocations.reduce((sum, alloc) => sum + alloc.quantity, 0)
    if (allocated > 0 && allocated !== item.orderedQty) return `第 ${i + 1} 行请购来源数量与行数量不一致`
    if (allocated === 0 && !(form.directPurchaseReason || '').trim()) {
      return `第 ${i + 1} 行无请购来源，请先在单据头填写直采原因`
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
    await savePurchaseOrderApi({
      id: form.id,
      revision: form.revision,
      projectId: form.projectId || null,
      supplierId: form.supplierId,
      currencyId: form.currencyId,
      expectedDate: form.expectedDate || null,
      directPurchaseReason: (form.directPurchaseReason || '').trim() || null,
      items: form.items.map(item => {
        const { quotationId: _ignored, ...rest } = item as OrderLine
        return rest
      })
    })
    dialogVisible.value = false
    ElMessage.success('采购订单已保存')
    await loadData()
  } finally {
    saving.value = false
  }
}

async function submit(row: ErpDocumentRow) {
  try {
    await ElMessageBox.confirm(`确认提交采购订单「${row.documentNo}」进入审批？`, '提审', { type: 'warning' })
  } catch { return }
  await submitPurchaseOrderApi(row.id, row.revision)
  ElMessage.success('采购订单已提交审批')
  await loadData()
}

onMounted(async () => {
  loadMasterCandidates().then(result => Object.assign(candidates, result))
  await loadData()
})
</script>

<style scoped lang="scss">
.toolbar { display: flex; gap: 8px; margin: 4px 0 16px; }
.pagination { display: flex; justify-content: flex-end; margin-top: 16px; }
.lines-toolbar { display: flex; justify-content: space-between; align-items: center; margin: 8px 0; }
.lines-title { font-size: 13px; font-weight: 600; }
</style>
