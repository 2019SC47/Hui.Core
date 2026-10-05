<template>
  <div class="page">
    <header class="page-header">
      <div>
        <h2>付款记录</h2>
        <p>登记实际付款并同事务更新应付已付金额与付款申请执行状态</p>
      </div>
      <el-button type="primary" @click="openCreate">登记付款</el-button>
    </header>

    <div class="toolbar">
      <el-select v-model="query.supplierId" placeholder="全部供应商" clearable filterable remote reserve-keyword
        :remote-method="searchSupplierOptions" :loading="supplierSearching" style="width: 220px" @change="search">
        <el-option v-for="item in supplierOptions" :key="item.id" :label="optionLabel(supplierOptions, item.id)" :value="item.id" />
      </el-select>
      <el-date-picker v-model="paidRange" type="daterange" value-format="YYYY-MM-DD" range-separator="至"
        start-placeholder="付款起" end-placeholder="付款止" style="width: 260px" @change="search" />
      <el-button @click="search">查询</el-button>
      <el-button @click="resetQuery">重置</el-button>
    </div>

    <el-table v-loading="loading" :data="items" border>
      <el-table-column prop="paymentNo" label="付款单号" width="210" />
      <el-table-column prop="supplierName" label="供应商" min-width="180" show-overflow-tooltip />
      <el-table-column prop="currencyCode" label="币种" width="80" align="center" />
      <el-table-column prop="amount" label="付款金额" width="140" align="right" />
      <el-table-column label="付款时间" width="170">
        <template #default="{ row }">{{ fmtDateTime(row.paidAt) }}</template>
      </el-table-column>
      <el-table-column prop="channel" label="付款渠道" width="130" />
      <el-table-column prop="referenceNo" label="参考号" min-width="160" show-overflow-tooltip />
      <el-table-column label="关联申请" width="120" align="center">
        <template #default="{ row }">
          <span v-if="row.requestId">{{ requestLabels[row.requestId] || '已关联' }}</span>
          <span v-else>线下付款</span>
        </template>
      </el-table-column>
      <el-table-column label="状态" width="100" align="center">
        <template #default="{ row }">
          <el-tag :type="statusTag(row.status)" size="small">{{ statusText(row.status) }}</el-tag>
        </template>
      </el-table-column>
      <el-table-column label="操作" width="90" fixed="right">
        <template #default="{ row }">
          <el-button link type="primary" @click="openDetail(row as ErpPaymentRow)">明细</el-button>
        </template>
      </el-table-column>
      <template #empty>
        <ErrorState v-if="loadError" @retry="loadData" />
        <EmptyState v-else description="暂无付款记录" />
      </template>
    </el-table>

    <el-pagination v-model:current-page="query.pageIndex" v-model:page-size="query.pageSize"
      :total="total" :page-sizes="[10, 20, 50]" layout="total, sizes, prev, pager, next"
      class="pagination" @current-change="loadData" @size-change="loadData" />

    <el-dialog v-model="formVisible" title="登记付款" width="1000px" destroy-on-close>
      <el-form ref="formRef" :model="form" :rules="formRules" label-width="90px">
        <el-form-item label="付款方式">
          <el-radio-group v-model="mode" @change="onModeChange">
            <el-radio-button :value="'request'">按已审批付款申请</el-radio-button>
            <el-radio-button :value="'offline'">线下付款</el-radio-button>
          </el-radio-group>
        </el-form-item>
        <el-row :gutter="16">
          <el-col v-if="mode === 'request'" :span="12">
            <el-form-item label="付款申请" prop="requestId">
              <el-select v-model="form.requestId" filterable style="width: 100%" @change="loadRequestDetail">
                <el-option v-for="item in approvedRequests" :key="item.id"
                  :label="`${item.documentNo} · ${item.supplierName} · ${item.totalAmount} ${item.currencyCode}`" :value="item.id" />
              </el-select>
            </el-form-item>
          </el-col>
          <el-col v-else :span="8">
            <el-form-item label="供应商" prop="supplierId">
              <el-select v-model="form.supplierId" filterable remote reserve-keyword style="width: 100%"
                :remote-method="searchSupplierOptions" :loading="supplierSearching" @change="onSupplierChange">
                <el-option v-for="item in supplierOptions" :key="item.id" :label="optionLabel(supplierOptions, item.id)" :value="item.id" />
              </el-select>
            </el-form-item>
          </el-col>
          <el-col v-if="mode === 'offline'" :span="8">
            <el-form-item label="币种" prop="currencyCode">
              <el-select v-model="form.currencyCode" filterable style="width: 100%" @change="onCurrencyChange">
                <el-option v-for="item in currencies" :key="item.id" :label="optionLabel(currencies, item.id)" :value="item.code ?? ''" />
              </el-select>
            </el-form-item>
          </el-col>
          <el-col :span="8">
            <el-form-item label="付款时间" prop="paidAt">
              <el-date-picker v-model="form.paidAt" type="date" value-format="YYYY-MM-DD" style="width: 100%" />
            </el-form-item>
          </el-col>
          <el-col :span="8">
            <el-form-item label="付款金额">
              <el-input :model-value="paymentAmount.toFixed(2)" disabled />
            </el-form-item>
          </el-col>
        </el-row>
        <el-row :gutter="16">
          <el-col :span="12">
            <el-form-item label="付款渠道" prop="channel">
              <el-input v-model="form.channel" maxlength="32" placeholder="如：银行转账 / 现金 / 票据" />
            </el-form-item>
          </el-col>
          <el-col :span="12">
            <el-form-item label="参考号" prop="referenceNo">
              <el-input v-model="form.referenceNo" maxlength="100" placeholder="银行流水号 / 票据号，渠道加参考号不可重复" />
            </el-form-item>
          </el-col>
        </el-row>
      </el-form>

      <div class="lines-toolbar">
        <span class="lines-title">{{ mode === 'request' ? '分摊明细（与审批通过的申请明细一致，不可修改）' : '分摊明细（金额合计须等于付款金额）' }}</span>
        <el-button v-if="mode === 'offline'" size="small" :disabled="!form.supplierId || !form.currencyCode" @click="addLine">加一行</el-button>
      </div>
      <el-table :data="form.allocations" border max-height="300">
        <el-table-column v-if="mode === 'request'" prop="sourceType" label="来源类型" width="150" />
        <el-table-column v-else label="应付来源" min-width="320">
          <template #default="{ row, $index }">
            <el-select v-model="row.payableId" filterable placeholder="选择应付" size="small" @change="onPayableChange(row as AllocationLine)">
              <el-option v-for="item in selectablePayables(row as AllocationLine, $index)" :key="item.id"
                :label="`${item.sourceType} · 未付 ${item.outstandingAmount} · 可申请 ${item.availablePaymentAmount}`" :value="item.id" />
            </el-select>
          </template>
        </el-table-column>
        <el-table-column label="可用余额" width="130" align="right">
          <template #default="{ row }">
            <span v-if="mode === 'offline'">{{ row.available ?? '—' }}</span>
            <span v-else>—</span>
          </template>
        </el-table-column>
        <el-table-column label="分摊金额" width="170">
          <template #default="{ row }">
            <el-input-number v-if="mode === 'offline'" v-model="row.amount" :min="0.01" :precision="2" size="small" controls-position="right" style="width: 150px" />
            <span v-else>{{ row.amount.toFixed(2) }}</span>
          </template>
        </el-table-column>
        <el-table-column v-if="mode === 'offline'" label="操作" width="70" align="center">
          <template #default="{ $index }">
            <el-button link type="danger" size="small" @click="form.allocations.splice($index, 1)">删</el-button>
          </template>
        </el-table-column>
        <template #empty>
          <EmptyState :description="mode === 'request' ? '先选择付款申请，自动带出分摊明细' : '先选择供应商与币种，再添加应付分摊'" />
        </template>
      </el-table>

      <template #footer>
        <el-button @click="formVisible = false">取消</el-button>
        <el-button type="primary" :loading="saving" @click="save">确认付款</el-button>
      </template>
    </el-dialog>

    <el-dialog v-model="detailVisible" title="付款明细" width="860px" destroy-on-close>
      <el-descriptions v-if="detail" :column="3" border>
        <el-descriptions-item label="付款单号">{{ detail.paymentNo }}</el-descriptions-item>
        <el-descriptions-item label="供应商">{{ detail.supplierName }}</el-descriptions-item>
        <el-descriptions-item label="币种">{{ detail.currencyCode }}</el-descriptions-item>
        <el-descriptions-item label="付款金额">{{ detail.amount }}</el-descriptions-item>
        <el-descriptions-item label="付款时间">{{ fmtDateTime(detail.paidAt) }}</el-descriptions-item>
        <el-descriptions-item label="状态">
          <el-tag :type="statusTag(detail.status)" size="small">{{ statusText(detail.status) }}</el-tag>
        </el-descriptions-item>
        <el-descriptions-item label="付款渠道">{{ detail.channel }}</el-descriptions-item>
        <el-descriptions-item label="参考号" :span="2">{{ detail.referenceNo }}</el-descriptions-item>
      </el-descriptions>
      <el-table :data="detail?.allocations || []" border max-height="320" class="detail-table">
        <el-table-column prop="sourceType" label="来源类型" width="160" />
        <el-table-column label="分摊金额" min-width="140" align="right">
          <template #default="{ row }">{{ row.amount }}</template>
        </el-table-column>
      </el-table>
    </el-dialog>
  </div>
</template>

<script setup lang="ts">
import { computed, onMounted, reactive, ref } from 'vue'
import { ElMessage, type FormInstance, type FormRules } from 'element-plus'
import {
  getPaymentsApi, getPaymentApi, postPaymentApi, getPaymentRequestsApi, getPaymentRequestApi, getPayablesApi,
  type ErpPaymentRow, type ErpPaymentQuery, type ErpPaymentAllocation, type PostErpPaymentInput, type ErpPayableRow, type ErpPaymentRequestRow
} from '@/api/erp-finance'
import { getSupplierOptionsApi, loadCurrencyOptions, type MasterOption } from '@/api/procurement'
import { statusText, statusTag, fmtDateTime, optionLabel, cleanQuery } from '../purchase/shared'
import EmptyState from '@/components/common/EmptyState.vue'
import ErrorState from '@/components/common/ErrorState.vue'

/** 线下付款分摊行：附带可用余额与来源类型，仅用于录入 */
type AllocationLine = PostErpPaymentInput['allocations'][number] & {
  available?: number
  sourceType?: string
}

type PaymentMode = 'request' | 'offline'

const query = reactive<ErpPaymentQuery>({ pageIndex: 1, pageSize: 20, supplierId: undefined, requestId: undefined, paidFrom: undefined, paidTo: undefined })
const paidRange = ref<[string, string] | null>(null)
const items = ref<ErpPaymentRow[]>([])
const total = ref(0)
const loading = ref(false)
const loadError = ref(false)
const supplierOptions = ref<MasterOption[]>([])
const currencies = ref<MasterOption[]>([])
const supplierSearching = ref(false)
const requestLabels = reactive<Record<string, string>>({})

const formVisible = ref(false)
const saving = ref(false)
const formRef = ref<FormInstance>()
const mode = ref<PaymentMode>('request')
const approvedRequests = ref<ErpPaymentRequestRow[]>([])
const payables = ref<ErpPayableRow[]>([])
const form = reactive<{ requestId: string; supplierId: string; currencyCode: string; amount: number; paidAt: string; channel: string; referenceNo: string; allocations: AllocationLine[] }>(emptyForm())

const detailVisible = ref(false)
const detail = ref<ErpPaymentRow | null>(null)

const paymentAmount = computed(() => {
  if (mode.value === 'request') return Number(form.amount) || 0
  return form.allocations.reduce((sum, line) => sum + (Number(line.amount) || 0), 0)
})

function emptyForm() {
  return {
    requestId: '', supplierId: '', currencyCode: '', amount: 0,
    paidAt: new Date().toISOString().slice(0, 10), channel: '', referenceNo: '',
    allocations: [] as AllocationLine[]
  }
}

const formRules: FormRules = {
  requestId: [{ required: true, message: '请选择付款申请', trigger: 'change' }],
  supplierId: [{ required: true, message: '请选择供应商', trigger: 'change' }],
  currencyCode: [{ required: true, message: '请选择币种', trigger: 'change' }],
  paidAt: [{ required: true, message: '请选择付款时间', trigger: 'change' }],
  channel: [{ required: true, message: '请填写付款渠道', trigger: 'blur' }],
  referenceNo: [{ required: true, message: '请填写参考号', trigger: 'blur' }]
}

function selectablePayables(line: AllocationLine, index: number): ErpPayableRow[] {
  const chosen = new Set(form.allocations.filter((_item, i) => i !== index).map(item => item.payableId))
  return payables.value.filter(item => !chosen.has(item.id))
}

async function loadData() {
  loading.value = true
  loadError.value = false
  try {
    const result = await getPaymentsApi(cleanQuery(query))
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

function search() {
  query.paidFrom = paidRange.value?.[0] ?? undefined
  query.paidTo = paidRange.value?.[1] ?? undefined
  query.pageIndex = 1
  loadData()
}

function resetQuery() {
  query.supplierId = undefined
  paidRange.value = null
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

async function openCreate() {
  Object.assign(form, emptyForm(), { allocations: [] })
  mode.value = 'request'
  payables.value = []
  searchSupplierOptions()
  formVisible.value = true
  try {
    const result = await getPaymentRequestsApi({ pageIndex: 1, pageSize: 200, status: 'APPROVED', executionStatus: 'UNPAID' })
    approvedRequests.value = result.items
  } catch {
    approvedRequests.value = []
  }
}

function onModeChange() {
  form.requestId = ''
  form.supplierId = ''
  form.currencyCode = ''
  form.amount = 0
  form.allocations = []
  payables.value = []
}

/** 按已审批申请付款时，金额、供应商、币种与分摊全部由申请决定，不允许前端改写 */
async function loadRequestDetail() {
  form.allocations = []
  form.amount = 0
  if (!form.requestId) return
  try {
    const record = await getPaymentRequestApi(form.requestId)
    requestLabels[record.id] = record.documentNo
    form.supplierId = record.supplierId
    if (!supplierOptions.value.some(item => item.id === record.supplierId))
      supplierOptions.value.unshift({ id: record.supplierId, name: record.supplierName || record.supplierId })
    form.currencyCode = record.currencyCode
    form.amount = record.totalAmount
    form.allocations = (record.items || []).map(item => ({
      payableId: item.payableId,
      amount: item.amount,
      sourceType: item.sourceType
    }))
  } catch {
    form.allocations = []
  }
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

function onSupplierChange() {
  form.allocations = []
  loadPayables()
}

function onCurrencyChange() {
  form.allocations = []
  loadPayables()
}

function addLine() {
  form.allocations.push({ payableId: '', amount: 0, available: 0, sourceType: '' })
}

function onPayableChange(line: AllocationLine) {
  const found = payables.value.find(item => item.id === line.payableId)
  line.available = found?.availablePaymentAmount ?? 0
  line.sourceType = found?.sourceType ?? ''
  line.amount = found?.availablePaymentAmount ?? 0
}

function validateAllocations(): string | null {
  if (!form.allocations.length) return '付款分摊至少一行'
  if (mode.value === 'request') return null
  const seen = new Set<string>()
  for (let i = 0; i < form.allocations.length; i++) {
    const line = form.allocations[i]
    if (!line.payableId) return `第 ${i + 1} 行未选择应付`
    if (seen.has(line.payableId)) return `第 ${i + 1} 行应付重复`
    seen.add(line.payableId)
    if (!(line.amount > 0)) return `第 ${i + 1} 行金额必须大于 0`
    if (line.available != null && line.amount > line.available) return `第 ${i + 1} 行金额超过应付未预占余额 ${line.available}`
  }
  return null
}

async function save() {
  if (!formRef.value || !(await formRef.value.validate())) return
  const lineError = validateAllocations()
  if (lineError) {
    ElMessage.warning(lineError)
    return
  }
  saving.value = true
  try {
    await postPaymentApi({
      requestId: mode.value === 'request' ? form.requestId : null,
      supplierId: form.supplierId,
      currencyCode: form.currencyCode,
      amount: paymentAmount.value,
      paidAt: form.paidAt,
      channel: form.channel.trim(),
      referenceNo: form.referenceNo.trim(),
      commandId: crypto.randomUUID(),
      allocations: form.allocations.map(line => ({ payableId: line.payableId, amount: line.amount }))
    })
    formVisible.value = false
    ElMessage.success('付款已登记')
    await loadData()
  } finally {
    saving.value = false
  }
}

async function openDetail(row: ErpPaymentRow) {
  try {
    detail.value = await getPaymentApi(row.id)
    detailVisible.value = true
  } catch {
    // 详情失败提示已由请求层统一弹出
  }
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
.detail-table { margin-top: 16px; }
</style>
