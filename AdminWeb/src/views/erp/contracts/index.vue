<template>
  <div class="page">
    <header class="page-header">
      <div>
        <h2>合同管理</h2>
        <p>采购 / 销售 / 项目合同登记，版本留痕，签署后冻结版本</p>
      </div>
      <el-button type="primary" @click="openCreate">新增合同</el-button>
    </header>

    <div class="toolbar">
      <el-input v-model="query.keyword" placeholder="标题 / 单号关键词" clearable style="width: 220px" @keyup.enter="search" />
      <el-select v-model="query.contractType" placeholder="全部类型" clearable style="width: 130px" @change="search">
        <el-option v-for="item in contractTypeOptions" :key="item.value" :label="item.label" :value="item.value" />
      </el-select>
      <el-select v-model="query.status" placeholder="全部状态" clearable style="width: 130px" @change="search">
        <el-option v-for="(label, key) in contractStatusOptions" :key="key" :label="label" :value="key" />
      </el-select>
      <el-button @click="search">查询</el-button>
      <el-button @click="resetQuery">重置</el-button>
    </div>

    <div style="display:flex;justify-content:flex-end;margin-bottom:8px">
        <GridColumnSetting grid-key="erp-contracts-index" :columns="columns" @change="columns = $event" />
      </div>
      <el-table v-loading="loading" :data="items" border>
      <el-table-column v-if="isColVisible('documentNo')" prop="documentNo" label="合同编号" width="200" />
      <el-table-column v-if="isColVisible('title')" prop="title" label="标题" min-width="220" show-overflow-tooltip />
      <el-table-column v-if="isColVisible('类型')" label="类型" width="90">
        <template #default="{ row }">{{ contractTypeText(row.contractType) }}</template>
      </el-table-column>
      <el-table-column v-if="isColVisible('相对方')" label="相对方" min-width="180">
        <template #default="{ row }">{{ counterpartyLabel(row as ErpContractRow) }}</template>
      </el-table-column>
      <el-table-column v-if="isColVisible('合同金额')" label="合同金额" width="140" align="right">
        <template #default="{ row }">{{ row.currencyCode }} {{ fmtAmount(row.totalAmount) }}</template>
      </el-table-column>
      <el-table-column v-if="isColVisible('状态')" label="状态" width="100">
        <template #default="{ row }">
          <el-tag :type="statusTag(row.status)" size="small">{{ statusText(row.status) }}</el-tag>
        </template>
      </el-table-column>
      <el-table-column v-if="isColVisible('签署时间')" label="签署时间" width="170">
        <template #default="{ row }">{{ fmtDateTime(row.signedAt) }}</template>
      </el-table-column>
      <el-table-column v-if="isColVisible('创建时间')" label="创建时间" width="170">
        <template #default="{ row }">{{ fmtDateTime(row.createdAt) }}</template>
      </el-table-column>
      <el-table-column label="操作" width="90" fixed="right">
        <template #default="{ row }">
          <el-button link type="primary" @click="openDetail(row as ErpContractRow)">明细</el-button>
        </template>
      </el-table-column>
      <template #empty>
        <ErrorState v-if="loadError" @retry="loadData" />
        <EmptyState v-else description="暂无合同" />
      </template>
    </el-table>

    <PaginationBar
          :page-index="query.pageIndex ?? 1"
          :page-size="query.pageSize ?? 20"
          :total="total"
          @change="handlePageChange"
          @refresh="loadData"
        />

    <el-dialog v-model="formVisible" title="新增合同" width="860px" destroy-on-close>
      <el-form ref="formRef" :model="form" :rules="formRules" label-width="100px">
        <el-row :gutter="16">
          <el-col :span="8">
            <el-form-item label="合同类型" prop="contractType">
              <el-select v-model="form.contractType" style="width: 100%" @change="onContractTypeChange">
                <el-option v-for="item in contractTypeOptions" :key="item.value" :label="item.label" :value="item.value" />
              </el-select>
            </el-form-item>
          </el-col>
          <el-col :span="8">
            <el-form-item label="相对方类型" prop="counterpartyType">
              <el-select v-model="form.counterpartyType" style="width: 100%" @change="onCounterpartyTypeChange">
                <el-option label="供应商" value="SUPPLIER" :disabled="form.contractType === 'SALES'" />
                <el-option label="客户" value="CUSTOMER" :disabled="form.contractType === 'PURCHASE'" />
              </el-select>
            </el-form-item>
          </el-col>
          <el-col :span="8">
            <el-form-item label="相对方" prop="counterpartyId">
              <el-select v-model="form.counterpartyId" filterable remote reserve-keyword style="width: 100%"
                :remote-method="searchCounterpartyOptions" :loading="counterpartySearching">
                <template v-if="form.counterpartyType === 'SUPPLIER'">
                  <el-option v-for="item in suppliers" :key="item.id" :label="optionLabel(suppliers, item.id)" :value="item.id" />
                </template>
                <template v-else>
                  <el-option v-for="item in customers" :key="item.id" :label="optionLabel(customers, item.id)" :value="item.id" />
                </template>
              </el-select>
            </el-form-item>
          </el-col>
        </el-row>
        <el-row :gutter="16">
          <el-col :span="8">
            <el-form-item label="项目">
              <el-select v-model="form.projectId" filterable remote reserve-keyword clearable style="width: 100%"
                :remote-method="searchProjectOptions" :loading="projectSearching">
                <el-option v-for="item in projects" :key="item.id" :label="optionLabel(projects, item.id)" :value="item.id" />
              </el-select>
            </el-form-item>
          </el-col>
          <el-col :span="16">
            <el-form-item label="标题" prop="title">
              <el-input v-model="form.title" maxlength="200" show-word-limit />
            </el-form-item>
          </el-col>
        </el-row>
        <el-row :gutter="16">
          <el-col :span="8">
            <el-form-item label="起止日期">
              <el-date-picker v-model="form.dateRange" type="daterange" value-format="YYYY-MM-DD"
                start-placeholder="开始" end-placeholder="结束" style="width: 100%" />
            </el-form-item>
          </el-col>
          <el-col :span="8">
            <el-form-item label="合同金额" prop="totalAmount">
              <el-input-number v-model="form.totalAmount" :min="0" :precision="2" controls-position="right" style="width: 100%" />
            </el-form-item>
          </el-col>
          <el-col :span="8">
            <el-form-item label="币种" prop="currencyCode">
              <el-select v-model="form.currencyCode" style="width: 100%">
                <el-option v-for="item in currencies" :key="item.id" :label="item.code ? `${item.name}（${item.code}）` : item.name" :value="item.code ?? ''" />
              </el-select>
            </el-form-item>
          </el-col>
        </el-row>
      </el-form>
      <template #footer>
        <el-button @click="formVisible = false">取消</el-button>
        <el-button type="primary" :loading="saving" @click="save">保存</el-button>
      </template>
    </el-dialog>

    <el-dialog v-model="detailVisible" title="合同明细与版本" width="1000px" destroy-on-close>
      <el-descriptions v-if="detail" :column="3" border>
        <el-descriptions-item label="合同编号">{{ detail.documentNo }}</el-descriptions-item>
        <el-descriptions-item label="标题">{{ detail.title }}</el-descriptions-item>
        <el-descriptions-item label="状态">
          <el-tag :type="statusTag(detail.status)" size="small">{{ statusText(detail.status) }}</el-tag>
        </el-descriptions-item>
        <el-descriptions-item label="类型">{{ contractTypeText(detail.contractType) }}</el-descriptions-item>
        <el-descriptions-item label="相对方">{{ counterpartyLabel(detail) }}</el-descriptions-item>
        <el-descriptions-item label="项目">{{ detail.projectName ? `${detail.projectName}（${detail.projectNo}）` : '—' }}</el-descriptions-item>
        <el-descriptions-item label="起止日期">{{ fmtDate(detail.startDate) }} ~ {{ fmtDate(detail.endDate) }}</el-descriptions-item>
        <el-descriptions-item label="合同金额">{{ detail.currencyCode }} {{ fmtAmount(detail.totalAmount) }}</el-descriptions-item>
        <el-descriptions-item label="版本号">{{ detail.revision }}</el-descriptions-item>
      </el-descriptions>

      <div class="lines-toolbar">
        <span class="lines-title">版本记录（签署冻结后不能再新增版本）</span>
        <el-button v-if="detail?.status === 'DRAFT'" size="small" type="primary" plain @click="versionFormVisible = true">新增版本</el-button>
      </div>
      <el-table :data="versions" border max-height="280">
        <el-table-column prop="versionNo" label="版本号" width="80" align="center" />
        <el-table-column label="金额" width="140" align="right">
          <template #default="{ row }">{{ detail?.currencyCode }} {{ fmtAmount(row.amount) }}</template>
        </el-table-column>
        <el-table-column prop="terms" label="条款" min-width="300" show-overflow-tooltip />
        <el-table-column label="校验码" width="150">
          <template #default="{ row }">
            <span class="checksum" :title="row.checksum">{{ row.checksum.slice(0, 12) }}…</span>
          </template>
        </el-table-column>
        <el-table-column label="创建时间" width="170">
          <template #default="{ row }">{{ fmtDateTime(row.createdAt) }}</template>
        </el-table-column>
        <el-table-column label="操作" width="90" align="center">
          <template #default="{ row }">
            <el-button v-if="detail?.status === 'DRAFT'" link type="warning"
              @click="sign(row as ErpContractVersion)">签署</el-button>
          </template>
        </el-table-column>
        <template #empty>
          <EmptyState description="暂无版本记录" />
        </template>
      </el-table>

      <el-dialog v-model="versionFormVisible" title="新增合同版本" width="640px" append-to-body destroy-on-close>
        <el-form ref="versionFormRef" :model="versionForm" :rules="versionFormRules" label-width="90px">
          <el-form-item label="版本金额" prop="amount">
            <el-input-number v-model="versionForm.amount" :min="0" :precision="2" controls-position="right" style="width: 220px" />
          </el-form-item>
          <el-form-item label="条款" prop="terms">
            <el-input v-model="versionForm.terms" type="textarea" :rows="6" maxlength="20000" show-word-limit />
          </el-form-item>
        </el-form>
        <template #footer>
          <el-button @click="versionFormVisible = false">取消</el-button>
          <el-button type="primary" :loading="versionSaving" @click="saveVersion">保存版本</el-button>
        </template>
      </el-dialog>
    </el-dialog>
  </div>
</template>

<script setup lang="ts">
import GridColumnSetting, { type GridColumnItem } from '@/components/common/GridColumnSetting.vue'
import { formatAmount } from '@/utils/format'
import PaginationBar from '@/components/common/PaginationBar.vue'
import { useRoute } from 'vue-router'
import { onMounted, reactive, ref } from 'vue'
import { ElMessage, ElMessageBox, type FormInstance, type FormRules } from 'element-plus'
import {
  getContractsApi, getContractApi, getContractVersionsApi, createContractApi,
  createContractVersionApi, signContractApi,
  type ErpContractQuery, type ErpContractRow, type ErpContractVersion
} from '@/api/erp-contract'
import { getCustomerOptionsApi } from '@/api/erp-sales'
import { getProjectOptionsApi, getSupplierOptionsApi, loadCurrencyOptions, type MasterOption } from '@/api/procurement'
import { statusText, statusTag, fmtDate, fmtDateTime, optionLabel, cleanQuery } from '../purchase/shared'
import EmptyState from '@/components/common/EmptyState.vue'
import ErrorState from '@/components/common/ErrorState.vue'

const contractTypeOptions = [
  { value: 'PURCHASE', label: '采购合同' },
  { value: 'SALES', label: '销售合同' },
  { value: 'PROJECT', label: '项目合同' }
]

const contractStatusOptions: Record<string, string> = { DRAFT: '草稿', SIGNED: '已签署' }

function contractTypeText(type?: string): string {
  return contractTypeOptions.find(item => item.value === type)?.label || type || '—'
}

function counterpartyLabel(row: ErpContractRow): string {
  const label = row.counterpartyName ? `${row.counterpartyName}（${row.counterpartyCode}）` : row.counterpartyId
  return `${row.counterpartyType === 'SUPPLIER' ? '供应商' : '客户'}：${label}`
}

const fmtAmount = (value?: number | null) => formatAmount(value, '0.00')

const route = useRoute()
const query = reactive<ErpContractQuery>({ pageIndex: 1, pageSize: 20, keyword: '', contractType: '', status: route.query.status ? String(route.query.status) : '' })
const items = ref<ErpContractRow[]>([])
const total = ref(0)
const loading = ref(false)
const loadError = ref(false)
const customers = ref<MasterOption[]>([])
const suppliers = ref<MasterOption[]>([])
const projects = ref<MasterOption[]>([])
const currencies = ref<MasterOption[]>([])
const counterpartySearching = ref(false)
const projectSearching = ref(false)

const formVisible = ref(false)
const saving = ref(false)
const formRef = ref<FormInstance>()
const form = reactive({
  contractType: 'PURCHASE',
  counterpartyType: 'SUPPLIER',
  counterpartyId: '',
  projectId: null as string | null,
  title: '',
  dateRange: null as [string, string] | null,
  totalAmount: 0,
  currencyCode: 'CNY'
})

const formRules: FormRules = {
  contractType: [{ required: true, message: '请选择合同类型', trigger: 'change' }],
  counterpartyType: [{ required: true, message: '请选择相对方类型', trigger: 'change' }],
  counterpartyId: [{ required: true, message: '请选择相对方', trigger: 'change' }],
  title: [{ required: true, message: '请填写合同标题', trigger: 'blur' }],
  currencyCode: [{ required: true, message: '请选择币种', trigger: 'change' }]
}

/** 采购合同相对方必须供应商、销售合同必须客户（Core 强校验），切换类型即联动 */
function onContractTypeChange() {
  if (form.contractType === 'PURCHASE') form.counterpartyType = 'SUPPLIER'
  if (form.contractType === 'SALES') form.counterpartyType = 'CUSTOMER'
  form.counterpartyId = ''
  searchCounterpartyOptions()
}

function onCounterpartyTypeChange() {
  form.counterpartyId = ''
  searchCounterpartyOptions()
}

const detailVisible = ref(false)
const detail = ref<ErpContractRow | null>(null)
const versions = ref<ErpContractVersion[]>([])

const versionFormVisible = ref(false)
const versionSaving = ref(false)
const versionFormRef = ref<FormInstance>()
const versionForm = reactive({ terms: '', amount: 0 })
const versionFormRules: FormRules = {
  terms: [{ required: true, message: '请填写合同条款', trigger: 'blur' }]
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
    const result = await getContractsApi(cleanQuery(query))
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
  query.contractType = ''
  query.status = ''
  search()
}

function mergeOptions(current: MasterOption[], incoming: MasterOption[], selectedId?: string | null): MasterOption[] {
  const keep = selectedId ? current.filter(item => item.id === selectedId) : []
  return Array.from(new Map([...keep, ...incoming].map(item => [item.id, item])).values())
}

async function searchCounterpartyOptions(keyword = '') {
  counterpartySearching.value = true
  try {
    const query = { pageIndex: 1, pageSize: 30, keyword: keyword || undefined }
    if (form.counterpartyType === 'SUPPLIER') {
      const result = await getSupplierOptionsApi(query)
      suppliers.value = mergeOptions(suppliers.value, result.items, form.counterpartyId)
    } else {
      const result = await getCustomerOptionsApi(query)
      customers.value = mergeOptions(customers.value, result.items, form.counterpartyId)
    }
  } finally {
    counterpartySearching.value = false
  }
}

async function searchProjectOptions(keyword = '') {
  projectSearching.value = true
  try {
    const result = await getProjectOptionsApi({ pageIndex: 1, pageSize: 30, keyword: keyword || undefined })
    projects.value = mergeOptions(projects.value, result.items, form.projectId)
  } finally {
    projectSearching.value = false
  }
}

function openCreate() {
  form.contractType = 'PURCHASE'
  form.counterpartyType = 'SUPPLIER'
  form.counterpartyId = ''
  form.projectId = null
  form.title = ''
  form.dateRange = null
  form.totalAmount = 0
  form.currencyCode = 'CNY'
  Promise.all([searchCounterpartyOptions(), searchProjectOptions()])
  formVisible.value = true
}

async function save() {
  if (!formRef.value || !(await formRef.value.validate())) return
  saving.value = true
  try {
    await createContractApi({
      contractType: form.contractType,
      counterpartyType: form.counterpartyType,
      counterpartyId: form.counterpartyId,
      projectId: form.projectId || null,
      title: form.title.trim(),
      startDate: form.dateRange?.[0] ?? null,
      endDate: form.dateRange?.[1] ?? null,
      totalAmount: form.totalAmount,
      currencyCode: form.currencyCode
    })
    formVisible.value = false
    ElMessage.success('合同已保存')
    await loadData()
  } finally {
    saving.value = false
  }
}

async function openDetail(row: ErpContractRow) {
  try {
    detail.value = await getContractApi(row.id)
    versions.value = await getContractVersionsApi(row.id)
    detailVisible.value = true
  } catch {
    // 详情失败提示已由请求层统一弹出
  }
}

async function saveVersion() {
  if (!detail.value || !versionFormRef.value || !(await versionFormRef.value.validate())) return
  versionSaving.value = true
  try {
    const version = await createContractVersionApi(detail.value.id, {
      expectedRevision: detail.value.revision,
      terms: versionForm.terms,
      amount: versionForm.amount
    })
    versionFormVisible.value = false
    versionForm.terms = ''
    versionForm.amount = 0
    ElMessage.success(`版本 v${version.versionNo} 已保存`)
    detail.value = await getContractApi(detail.value.id)
    versions.value = await getContractVersionsApi(detail.value.id)
    await loadData()
  } finally {
    versionSaving.value = false
  }
}

async function sign(version: ErpContractVersion) {
  if (!detail.value) return
  try {
    await ElMessageBox.confirm(
      `签署合同「${detail.value.documentNo}」版本 v${version.versionNo}？签署后合同与版本一并冻结。`,
      '合同签署', { type: 'warning' })
  } catch { return }
  await signContractApi(detail.value.id, {
    versionId: version.id,
    commandId: crypto.randomUUID(),
    expectedRevision: detail.value.revision
  })
  ElMessage.success('合同已签署')
  detail.value = await getContractApi(detail.value.id)
  versions.value = await getContractVersionsApi(detail.value.id)
  await loadData()
}

const columns = ref<GridColumnItem[]>([
  { prop: 'documentNo', label: '合同编号', visible: true },
  { prop: 'title', label: '标题', visible: true },
  { prop: '类型', label: '类型', visible: true },
  { prop: '相对方', label: '相对方', visible: true },
  { prop: '合同金额', label: '合同金额', visible: true },
  { prop: '状态', label: '状态', visible: true },
  { prop: '签署时间', label: '签署时间', visible: true },
  { prop: '创建时间', label: '创建时间', visible: true },
])

function isColVisible(prop: string): boolean {
  const item = columns.value.find((c: GridColumnItem) => c.prop === prop)
  return item ? item.visible : true
}

onMounted(async () => {
  loadCurrencyOptions().then(result => { currencies.value = result }).catch(() => { currencies.value = [] })
  await loadData()
})
</script>

<style scoped lang="scss">
.toolbar { display: flex; gap: 8px; margin: 4px 0 16px; }
.pagination { display: flex; justify-content: flex-end; margin-top: 16px; }
.lines-toolbar { display: flex; justify-content: space-between; align-items: center; margin: 16px 0 8px; }
.lines-title { font-size: 13px; font-weight: 600; }
.checksum { font-family: monospace; color: var(--el-text-color-secondary); }
</style>
