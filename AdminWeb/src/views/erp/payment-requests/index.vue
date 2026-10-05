<template>
  <div class="page">
    <header class="page-header">
      <div>
        <h2>付款申请</h2>
        <p>按应付余额发起付款申请，提审通过后由付款执行</p>
      </div>
      <el-button type="primary" @click="openCreate">新增付款申请</el-button>
    </header>

    <div class="toolbar">
      <el-select v-model="query.supplierId" placeholder="全部供应商" clearable filterable remote reserve-keyword
        :remote-method="searchSupplierOptions" :loading="supplierSearching" style="width: 220px" @change="search">
        <el-option v-for="item in supplierOptions" :key="item.id" :label="optionLabel(supplierOptions, item.id)" :value="item.id" />
      </el-select>
      <el-select v-model="query.status" placeholder="全部状态" clearable style="width: 140px" @change="search">
        <el-option v-for="(label, key) in requestStatusOptions" :key="key" :label="label" :value="key" />
      </el-select>
      <el-select v-model="query.executionStatus" placeholder="执行状态" clearable style="width: 130px" @change="search">
        <el-option v-for="(label, key) in executionStatusOptions" :key="key" :label="label" :value="key" />
      </el-select>
      <el-button @click="search">查询</el-button>
      <el-button @click="resetQuery">重置</el-button>
    </div>

    <el-table v-loading="loading" :data="items" border>
      <el-table-column prop="documentNo" label="申请单号" width="210" />
      <el-table-column label="状态" width="110">
        <template #default="{ row }">
          <el-tag :type="statusTag(row.status)" size="small">{{ statusText(row.status) }}</el-tag>
        </template>
      </el-table-column>
      <el-table-column label="执行状态" width="110">
        <template #default="{ row }">
          <el-tag :type="statusTag(row.executionStatus)" size="small">{{ statusText(row.executionStatus) }}</el-tag>
        </template>
      </el-table-column>
      <el-table-column prop="supplierName" label="供应商" min-width="180" show-overflow-tooltip />
      <el-table-column prop="currencyCode" label="币种" width="80" align="center" />
      <el-table-column prop="totalAmount" label="申请金额" width="140" align="right" />
      <el-table-column label="提交时间" width="170">
        <template #default="{ row }">{{ fmtDateTime(row.submittedAt) }}</template>
      </el-table-column>
      <el-table-column label="批准时间" width="170">
        <template #default="{ row }">{{ fmtDateTime(row.approvedAt) }}</template>
      </el-table-column>
      <el-table-column prop="revision" label="版本" width="70" align="center" />
      <el-table-column label="操作" width="210" fixed="right">
        <template #default="{ row }">
          <el-button link type="primary" @click="openDetail(row as ErpPaymentRequestRow)">明细</el-button>
          <el-button v-if="editable(row.status)" link type="primary" @click="openEdit(row as ErpPaymentRequestRow)">编辑</el-button>
          <el-button v-if="editable(row.status)" link type="warning" @click="submit(row as ErpPaymentRequestRow)">提审</el-button>
          <el-button v-if="cancelable(row.status)" link type="danger" @click="cancel(row as ErpPaymentRequestRow)">取消</el-button>
        </template>
      </el-table-column>
      <template #empty>
        <ErrorState v-if="loadError" @retry="loadData" />
        <EmptyState v-else description="暂无付款申请" />
      </template>
    </el-table>

    <el-pagination v-model:current-page="query.pageIndex" v-model:page-size="query.pageSize"
      :total="total" :page-sizes="[10, 20, 50]" layout="total, sizes, prev, pager, next"
      class="pagination" @current-change="loadData" @size-change="loadData" />

    <el-dialog v-model="formVisible" :title="form.id ? '编辑付款申请' : '新增付款申请'" width="1080px" destroy-on-close>
      <el-form ref="formRef" :model="form" :rules="formRules" label-width="90px">
        <el-row :gutter="16">
          <el-col :span="8">
            <el-form-item label="供应商" prop="supplierId">
              <el-select v-model="form.supplierId" filterable remote reserve-keyword style="width: 100%"
                :remote-method="searchSupplierOptions" :loading="supplierSearching" @change="onSupplierChange">
                <el-option v-for="item in supplierOptions" :key="item.id" :label="optionLabel(supplierOptions, item.id)" :value="item.id" />
              </el-select>
            </el-form-item>
          </el-col>
          <el-col :span="8">
            <el-form-item label="币种" prop="currencyCode">
              <el-select v-model="form.currencyCode" filterable style="width: 100%" @change="onCurrencyChange">
                <el-option v-for="item in currencies" :key="item.id" :label="optionLabel(currencies, item.id)" :value="item.code ?? ''" />
              </el-select>
            </el-form-item>
          </el-col>
          <el-col :span="8">
            <el-form-item label="单据日期" prop="documentDate">
              <el-date-picker v-model="form.documentDate" type="date" value-format="YYYY-MM-DD" style="width: 100%" />
            </el-form-item>
          </el-col>
        </el-row>
      </el-form>

      <div class="lines-toolbar">
        <span class="lines-title">申请明细（仅可选同一供应商、同一币种的未结应付，金额不超过可申请余额）</span>
        <div class="lines-actions">
          <span class="lines-total">合计：{{ formTotal.toFixed(2) }}</span>
          <el-button size="small" :disabled="!form.supplierId || !form.currencyCode" @click="addLine">加一行</el-button>
        </div>
      </div>
      <el-table :data="form.items" border max-height="340">
        <el-table-column label="应付来源" min-width="300">
          <template #default="{ row, $index }">
            <el-select v-model="row.payableId" filterable placeholder="选择应付" size="small" @change="onPayableChange(row as RequestLine)">
              <el-option v-for="item in selectablePayables(row as RequestLine, $index)" :key="item.id"
                :label="`${item.sourceType} · 未付 ${item.outstandingAmount} · 可申请 ${item.availablePaymentAmount}`" :value="item.id" />
            </el-select>
          </template>
        </el-table-column>
        <el-table-column label="到期日" width="120" align="center">
          <template #default="{ row }">{{ fmtDate(row.dueDate) }}</template>
        </el-table-column>
        <el-table-column label="可申请余额" width="130" align="right">
          <template #default="{ row }">{{ row.available }}</template>
        </el-table-column>
        <el-table-column label="申请金额" width="160">
          <template #default="{ row }">
            <el-input-number v-model="row.amount" :min="0.01" :precision="2" size="small" controls-position="right" style="width: 140px" />
          </template>
        </el-table-column>
        <el-table-column label="操作" width="70" align="center">
          <template #default="{ $index }">
            <el-button link type="danger" size="small" @click="form.items.splice($index, 1)">删</el-button>
          </template>
        </el-table-column>
        <template #empty>
          <EmptyState description="先选择供应商与币种，再添加应付明细" />
        </template>
      </el-table>

      <template #footer>
        <el-button @click="formVisible = false">取消</el-button>
        <el-button type="primary" :loading="saving" @click="save">保存</el-button>
      </template>
    </el-dialog>

    <el-dialog v-model="detailVisible" title="付款申请明细" width="900px" destroy-on-close>
      <el-descriptions v-if="detail" :column="3" border>
        <el-descriptions-item label="申请单号">{{ detail.documentNo }}</el-descriptions-item>
        <el-descriptions-item label="状态">
          <el-tag :type="statusTag(detail.status)" size="small">{{ statusText(detail.status) }}</el-tag>
        </el-descriptions-item>
        <el-descriptions-item label="执行状态">
          <el-tag :type="statusTag(detail.executionStatus)" size="small">{{ statusText(detail.executionStatus) }}</el-tag>
        </el-descriptions-item>
        <el-descriptions-item label="供应商">{{ detail.supplierName }}</el-descriptions-item>
        <el-descriptions-item label="币种">{{ detail.currencyCode }}</el-descriptions-item>
        <el-descriptions-item label="申请金额">{{ detail.totalAmount }}</el-descriptions-item>
        <el-descriptions-item label="单据日期">{{ fmtDate(detail.documentDate) }}</el-descriptions-item>
        <el-descriptions-item label="提交时间">{{ fmtDateTime(detail.submittedAt) }}</el-descriptions-item>
        <el-descriptions-item label="批准时间">{{ fmtDateTime(detail.approvedAt) }}</el-descriptions-item>
      </el-descriptions>
      <el-table :data="detail?.items || []" border max-height="340" class="detail-table">
        <el-table-column prop="lineNo" label="行号" width="70" align="center" />
        <el-table-column prop="sourceType" label="来源类型" width="140" />
        <el-table-column label="到期日" width="130" align="center">
          <template #default="{ row }">{{ fmtDate(row.dueDate) }}</template>
        </el-table-column>
        <el-table-column prop="amount" label="申请金额" min-width="140" align="right" />
      </el-table>
    </el-dialog>
  </div>
</template>

<script setup lang="ts">
import { computed, onMounted, reactive, ref } from 'vue'
import { ElMessage, ElMessageBox, type FormInstance, type FormRules } from 'element-plus'
import {
  getPaymentRequestsApi, getPaymentRequestApi, savePaymentRequestApi, submitPaymentRequestApi, cancelPaymentRequestApi,
  getPayablesApi, type ErpPaymentRequestRow, type ErpPaymentRequestQuery, type SaveErpPaymentRequestInput, type ErpPayableRow
} from '@/api/erp-finance'
import { getSupplierOptionsApi, loadCurrencyOptions, type MasterOption } from '@/api/procurement'
import { statusText, statusTag, fmtDate, fmtDateTime, optionLabel, cleanQuery } from '../purchase/shared'
import EmptyState from '@/components/common/EmptyState.vue'
import ErrorState from '@/components/common/ErrorState.vue'

const requestStatusOptions: Record<string, string> = {
  DRAFT: '草稿', PENDING_APPROVAL: '待审批', RETURNED: '已退回', REJECTED: '已驳回', APPROVED: '已批准', CANCELED: '已取消'
}
const executionStatusOptions: Record<string, string> = { UNPAID: '未付款', PAID: '已付款' }

/** 申请行：附带可选应付的到期日与可申请余额，仅用于录入，提交时只发 payableId + amount */
type RequestLine = SaveErpPaymentRequestInput['items'][number] & {
  dueDate?: string | null
  available?: number
}

function editable(status: string): boolean {
  return status === 'DRAFT' || status === 'RETURNED' || status === 'REJECTED'
}

function cancelable(status: string): boolean {
  return editable(status) || status === 'PENDING_APPROVAL'
}

const query = reactive<ErpPaymentRequestQuery>({ pageIndex: 1, pageSize: 20, supplierId: undefined, status: '', executionStatus: '' })
const items = ref<ErpPaymentRequestRow[]>([])
const total = ref(0)
const loading = ref(false)
const loadError = ref(false)
const supplierOptions = ref<MasterOption[]>([])
const currencies = ref<MasterOption[]>([])
const supplierSearching = ref(false)

const formVisible = ref(false)
const saving = ref(false)
const formRef = ref<FormInstance>()
const form = reactive<SaveErpPaymentRequestInput & { items: RequestLine[] }>(emptyForm())
const payables = ref<ErpPayableRow[]>([])

const detailVisible = ref(false)
const detail = ref<ErpPaymentRequestRow | null>(null)

const formTotal = computed(() => form.items.reduce((sum, line) => sum + (Number(line.amount) || 0), 0))

function emptyForm() {
  return {
    id: null, supplierId: '', currencyCode: '', documentDate: new Date().toISOString().slice(0, 10),
    expectedRevision: 0, items: [] as RequestLine[]
  }
}

const formRules: FormRules = {
  supplierId: [{ required: true, message: '请选择供应商', trigger: 'change' }],
  currencyCode: [{ required: true, message: '请选择币种', trigger: 'change' }],
  documentDate: [{ required: true, message: '请选择单据日期', trigger: 'change' }]
}

/** 已选行之外的应付才可再选，避免同一应付重复出现 */
function selectablePayables(line: RequestLine, index: number): ErpPayableRow[] {
  const chosen = new Set(form.items.filter((_item, i) => i !== index).map(item => item.payableId))
  return payables.value.filter(item => !chosen.has(item.id))
}

async function loadPayables() {
  if (!form.supplierId || !form.currencyCode) {
    payables.value = []
    return
  }
  try {
    const result = await getPayablesApi({ pageIndex: 1, pageSize: 200, supplierId: form.supplierId, status: 'OPEN' })
    payables.value = result.items.filter(item => item.currencyCode === form.currencyCode)
  } catch {
    payables.value = []
  }
}

/** 供应商或币种变更后，已有明细的来源可能失效，整单清空重选 */
function onSupplierChange() {
  form.items = []
  loadPayables()
}

function onCurrencyChange() {
  form.items = []
  loadPayables()
}

function addLine() {
  form.items.push({ payableId: '', amount: 0, dueDate: null, available: 0 })
}

function onPayableChange(line: RequestLine) {
  const found = payables.value.find(item => item.id === line.payableId)
  line.dueDate = found?.dueDate ?? null
  line.available = found?.availablePaymentAmount ?? 0
  line.amount = found?.availablePaymentAmount ?? 0
}

async function loadData() {
  loading.value = true
  loadError.value = false
  try {
    const result = await getPaymentRequestsApi(cleanQuery(query))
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
  query.supplierId = undefined
  query.status = ''
  query.executionStatus = ''
  search()
}

async function searchSupplierOptions(keyword = '') {
  supplierSearching.value = true
  try {
    const result = await getSupplierOptionsApi({ pageIndex: 1, pageSize: 30, keyword: keyword || undefined })
    const selectedIds = [query.supplierId, form.supplierId].filter((id): id is string => !!id)
    const keep = supplierOptions.value.filter(item => selectedIds.includes(item.id))
    supplierOptions.value = Array.from(new Map([...keep, ...result.items].map(item => [item.id, item])).values())
  } finally { supplierSearching.value = false }
}

function openCreate() {
  Object.assign(form, emptyForm(), { items: [] })
  payables.value = []
  searchSupplierOptions()
  formVisible.value = true
}

async function openEdit(row: ErpPaymentRequestRow) {
  try {
    const record = await getPaymentRequestApi(row.id)
    await loadPayablesFor(record.supplierId, record.currencyCode)
    Object.assign(form, emptyForm(), {
      id: record.id,
      supplierId: record.supplierId,
      currencyCode: record.currencyCode,
      documentDate: record.documentDate ? record.documentDate.slice(0, 10) : new Date().toISOString().slice(0, 10),
      expectedRevision: record.revision,
      items: (record.items || []).map(item => {
        const source = payables.value.find(payable => payable.id === item.payableId)
        return {
          payableId: item.payableId,
          amount: item.amount,
          dueDate: item.dueDate ?? source?.dueDate ?? null,
          available: source?.availablePaymentAmount ?? item.amount
        }
      })
    })
    if (!supplierOptions.value.some(item => item.id === record.supplierId))
      supplierOptions.value.unshift({ id: record.supplierId, name: record.supplierName || record.supplierId })
    formVisible.value = true
  } catch {
    // 详情失败提示已由请求层统一弹出
  }
}

async function loadPayablesFor(supplierId: string, currencyCode: string) {
  try {
    const result = await getPayablesApi({ pageIndex: 1, pageSize: 200, supplierId, status: 'OPEN' })
    payables.value = result.items.filter(item => item.currencyCode === currencyCode)
  } catch {
    payables.value = []
  }
}

function validateLines(): string | null {
  if (!form.items.length) return '付款申请明细至少一行'
  const seen = new Set<string>()
  for (let i = 0; i < form.items.length; i++) {
    const line = form.items[i]
    if (!line.payableId) return `第 ${i + 1} 行未选择应付`
    if (seen.has(line.payableId)) return `第 ${i + 1} 行应付重复`
    seen.add(line.payableId)
    if (!(line.amount > 0)) return `第 ${i + 1} 行金额必须大于 0`
    if (line.available != null && line.amount > line.available) return `第 ${i + 1} 行金额超过应付可申请余额 ${line.available}`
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
    await savePaymentRequestApi({
      id: form.id,
      supplierId: form.supplierId,
      currencyCode: form.currencyCode,
      documentDate: form.documentDate,
      expectedRevision: form.expectedRevision,
      items: form.items.map(line => ({ payableId: line.payableId, amount: line.amount }))
    })
    formVisible.value = false
    ElMessage.success('付款申请已保存')
    await loadData()
  } finally {
    saving.value = false
  }
}

async function openDetail(row: ErpPaymentRequestRow) {
  try {
    detail.value = await getPaymentRequestApi(row.id)
    detailVisible.value = true
  } catch {
    // 详情失败提示已由请求层统一弹出
  }
}

async function submit(row: ErpPaymentRequestRow) {
  try {
    await ElMessageBox.confirm(`确认提交付款申请「${row.documentNo}」进入审批？提交后将预占对应应付可申请余额。`, '提审', { type: 'warning' })
  } catch { return }
  await submitPaymentRequestApi(row.id, { commandId: crypto.randomUUID(), expectedRevision: row.revision })
  ElMessage.success('付款申请已提交审批')
  await loadData()
}

async function cancel(row: ErpPaymentRequestRow) {
  try {
    await ElMessageBox.confirm(`确认取消付款申请「${row.documentNo}」？审批中的申请会同时终止其审批实例。`, '取消申请', { type: 'warning' })
  } catch { return }
  await cancelPaymentRequestApi(row.id, row.revision, '管理端取消')
  ElMessage.success('付款申请已取消')
  await loadData()
}

onMounted(async () => {
  currencies.value = await loadCurrencyOptions().catch(() => [])
  searchSupplierOptions()
  await loadData()
})
</script>

<style scoped lang="scss">
.toolbar { display: flex; gap: 8px; flex-wrap: wrap; margin: 4px 0 16px; }
.pagination { display: flex; justify-content: flex-end; margin-top: 16px; }
.lines-toolbar { display: flex; justify-content: space-between; align-items: center; margin: 8px 0; }
.lines-title { font-size: 13px; font-weight: 600; }
.lines-actions { display: flex; align-items: center; gap: 12px; }
.lines-total { font-size: 13px; font-weight: 600; }
.detail-table { margin-top: 16px; }
</style>
