<template>
  <div class="page">
    <header class="page-header">
      <div>
        <h2>供应商报价</h2>
        <p>选择询价单维护供应商报价并提交</p>
      </div>
    </header>

    <div class="toolbar">
      <el-input v-model="query.keyword" placeholder="询价单号 / 标题" clearable style="width: 220px" @keyup.enter="search" @clear="search" />
      <el-button @click="search">查询</el-button>
    </div>

    <div style="display:flex;justify-content:flex-end;margin-bottom:8px">
        <GridColumnSetting grid-key="erp-purchase-Quotation" :columns="columns" @change="columns = $event" />
      </div>
      <el-table v-loading="loading" :data="inquiries" border highlight-current-row @current-change="selectInquiry">
      <el-table-column v-if="isColVisible('documentNo')" prop="documentNo" label="询价单号" width="180" />
      <el-table-column v-if="isColVisible('状态')" label="状态" width="100">
        <template #default="{ row }">
          <el-tag :type="statusTag(row.status)" size="small">{{ statusText(row.status) }}</el-tag>
        </template>
      </el-table-column>
      <el-table-column v-if="isColVisible('项目')" label="项目" min-width="160">
        <template #default="{ row }">{{ row.projectName ? `${row.projectName}（${row.projectNo}）` : '—' }}</template>
      </el-table-column>
      <el-table-column v-if="isColVisible('创建时间')" label="创建时间" width="170">
        <template #default="{ row }">{{ fmtDateTime(row.createdAt) }}</template>
      </el-table-column>
      <template #empty>
        <ErrorState v-if="loadError" @retry="loadInquiries" />
        <EmptyState v-else description="暂无可报价的询价单" />
      </template>
    </el-table>

    <PaginationBar
          :page-index="query.pageIndex ?? 1"
          :page-size="query.pageSize ?? 20"
          :total="total"
          @change="handlePageChange"
          @refresh="loadInquiries"
        />

    <div class="quotations-block">
      <div class="lines-toolbar">
        <span class="lines-title">询价单「{{ currentInquiry?.documentNo || '—' }}」的报价单</span>
        <el-button type="primary" size="small" :disabled="!currentInquiry" @click="openCreate">新增报价</el-button>
      </div>
      <el-table v-loading="quotationsLoading" :data="quotations" border>
        <el-table-column prop="documentNo" label="报价单号" width="180" />
        <el-table-column label="状态" width="100">
          <template #default="{ row }">
            <el-tag :type="statusTag(row.status)" size="small">{{ statusText(row.status) }}</el-tag>
          </template>
        </el-table-column>
        <el-table-column label="供应商" min-width="180">
          <template #default="{ row }">{{ row.supplierName ? `${row.supplierName}${row.supplierCode ? `（${row.supplierCode}）` : ''}` : row.supplierId }}</template>
        </el-table-column>
        <el-table-column label="版本" width="80" align="center">
          <template #default="{ row }">{{ row.versionNo ? `V${row.versionNo}` : '—' }}</template>
        </el-table-column>
        <el-table-column label="创建时间" width="170">
          <template #default="{ row }">{{ fmtDateTime(row.createdAt) }}</template>
        </el-table-column>
        <el-table-column label="操作" width="200" fixed="right">
          <template #default="{ row }">
            <el-button link type="primary" @click="openReview(row as ErpDocumentRow)">回看</el-button>
            <el-button v-if="row.status === 'DRAFT'" link type="primary" @click="openEdit(row as ErpDocumentRow)">编辑</el-button>
            <el-button v-if="row.status === 'DRAFT'" link type="warning" @click="submit(row as ErpDocumentRow)">提交</el-button>
          </template>
        </el-table-column>
        <template #empty>
          <EmptyState :description="currentInquiry ? '该询价单还没有报价' : '先在上方选择询价单'" />
        </template>
      </el-table>
    </div>

    <el-dialog v-model="dialogVisible" :title="form.id ? '编辑报价单' : '新增报价单'" width="1020px" destroy-on-close>
      <el-form ref="formRef" :model="form" :rules="rules" label-width="90px">
        <el-row :gutter="16">
          <el-col :span="8">
            <el-form-item label="供应商" prop="supplierId">
              <el-select v-model="form.supplierId" filterable style="width: 100%" :disabled="!!form.id">
                <el-option v-for="item in supplierOptions" :key="item.id" :label="optionLabel(supplierOptions, item.id)" :value="item.id" />
              </el-select>
            </el-form-item>
          </el-col>
          <el-col :span="8">
            <el-form-item label="币种" prop="currencyId">
              <el-select v-model="form.currencyId" filterable style="width: 100%">
                <el-option v-for="item in currencies" :key="item.id" :label="optionLabel(currencies, item.id)" :value="item.id" />
              </el-select>
            </el-form-item>
          </el-col>
          <el-col :span="8">
            <el-form-item label="有效期至">
              <el-date-picker v-model="form.validUntil" type="date" value-format="YYYY-MM-DD" style="width: 100%" />
            </el-form-item>
          </el-col>
        </el-row>
      </el-form>

      <div class="lines-toolbar">
        <span class="lines-title">报价明细（按询价单明细行报价）</span>
      </div>
      <el-table :data="form.items" border max-height="340">
        <el-table-column label="物料" min-width="200">
          <template #default="{ row }">{{ inquiryMaterialLabel(row.inquiryItemId) }}</template>
        </el-table-column>
        <el-table-column label="数量" width="160">
          <template #default="{ row }">
            <el-input-number v-model="row.quantity" :min="0.0001" :precision="4" size="small" controls-position="right" style="width: 140px" />
          </template>
        </el-table-column>
        <el-table-column label="单价" width="170">
          <template #default="{ row }">
            <el-input-number v-model="row.unitPrice" :min="0" :precision="4" size="small" controls-position="right" style="width: 150px" />
          </template>
        </el-table-column>
        <el-table-column label="税率" width="140">
          <template #default="{ row }">
            <el-input-number v-model="row.taxRate" :min="0" :max="1" :precision="4" :step="0.01" size="small" controls-position="right" style="width: 120px" />
          </template>
        </el-table-column>
        <el-table-column label="交货日期" width="150">
          <template #default="{ row }">
            <el-date-picker v-model="row.deliveryDate" type="date" value-format="YYYY-MM-DD" size="small" style="width: 130px" />
          </template>
        </el-table-column>
        <el-table-column label="备注" min-width="140">
          <template #default="{ row }">
            <el-input v-model="row.remark" maxlength="500" size="small" />
          </template>
        </el-table-column>
      </el-table>

      <template #footer>
        <el-button @click="dialogVisible = false">取消</el-button>
        <el-button type="primary" :loading="saving" @click="save">保存</el-button>
      </template>
    </el-dialog>

    <QuotationReviewDrawer v-model="reviewVisible" :quotation-id="reviewId" :line-labels="reviewLineLabels" />
  </div>
</template>

<script setup lang="ts">
import GridColumnSetting, { type GridColumnItem } from '@/components/common/GridColumnSetting.vue'
import PaginationBar from '@/components/common/PaginationBar.vue'
import { onMounted, reactive, ref } from 'vue'
import { ElMessage, ElMessageBox, type FormInstance, type FormRules } from 'element-plus'
import {
  getInquiriesApi, getInquiryApi, getInquiryQuotationsApi, getQuotationApi, saveQuotationApi, submitQuotationApi,
  loadCurrencyOptions, type ErpDocumentQuery, type ErpDocumentRow, type SaveQuotationInput, type MasterOption
} from '@/api/procurement'
import { statusText, statusTag, fmtDateTime, optionLabel, cleanQuery } from './shared'
import { isPortalQuotation } from './quotationSource'
import QuotationReviewDrawer from './QuotationReviewDrawer.vue'
import EmptyState from '@/components/common/EmptyState.vue'
import ErrorState from '@/components/common/ErrorState.vue'

const query = reactive<ErpDocumentQuery>({ pageIndex: 1, pageSize: 20, keyword: '', status: '' })
const inquiries = ref<ErpDocumentRow[]>([])
const total = ref(0)
const loading = ref(false)
const loadError = ref(false)

const currentInquiry = ref<ErpDocumentRow | null>(null)
const quotations = ref<ErpDocumentRow[]>([])
const quotationsLoading = ref(false)

const dialogVisible = ref(false)
const reviewVisible = ref(false)
const reviewId = ref<string | null>(null)
const reviewLineLabels = ref<Record<string, string>>({})
const saving = ref(false)
const formRef = ref<FormInstance>()
const supplierOptions = ref<MasterOption[]>([])
const currencies = ref<MasterOption[]>([])

/** 新增时保存询价明细行（inquiryItemId → 物料），编辑时由详情回填 */
const inquiryItems = ref<{ id: string; materialId: string; materialCode?: string; materialName?: string; quantity: number }[]>([])

const form = reactive<SaveQuotationInput>(emptyForm())

function emptyForm(): SaveQuotationInput {
  return { id: null, inquiryId: '', supplierId: '', currencyId: '', validUntil: null, items: [] }
}

const rules: FormRules = {
  supplierId: [{ required: true, message: '请选择供应商', trigger: 'change' }],
  currencyId: [{ required: true, message: '请选择币种', trigger: 'change' }]
}

function handlePageChange(page: { pageIndex: number; pageSize: number }) {
  query.pageIndex = page.pageIndex
  query.pageSize = page.pageSize
  loadInquiries()
}

async function loadInquiries() {
  loading.value = true
  loadError.value = false
  try {
    const result = await getInquiriesApi(cleanQuery(query))
    inquiries.value = result.items
    total.value = result.totalCount
  } catch {
    loadError.value = true
    inquiries.value = []
    total.value = 0
  } finally {
    loading.value = false
  }
}

function search() { query.pageIndex = 1; loadInquiries() }

async function selectInquiry(row: ErpDocumentRow | null) {
  currentInquiry.value = row
  quotations.value = []
  if (!row) return
  quotationsLoading.value = true
  try {
    const result = await getInquiryQuotationsApi(row.id)
    quotations.value = result.items
  } catch {
    quotations.value = []
  } finally {
    quotationsLoading.value = false
  }
}

function inquiryMaterialLabel(inquiryItemId: string): string {
  const item = inquiryItems.value.find(row => row.id === inquiryItemId)
  if (!item) return '—'
  return item.materialName ? `${item.materialName}${item.materialCode ? `（${item.materialCode}）` : ''}` : item.materialId
}

async function openCreate() {
  if (!currentInquiry.value) return
  try {
    const detail = await getInquiryApi(currentInquiry.value.id)
    inquiryItems.value = detail.items.map(item => ({
      id: item.id || '', materialId: item.materialId, materialCode: item.materialCode,
      materialName: item.materialName, quantity: item.quantity
    }))
    supplierOptions.value = detail.suppliers
      .filter(item => item.responseStatus !== 'DECLINED' && item.responseStatus !== 'CLOSED')
      .map(item => ({ id: item.supplierId, code: item.supplierCode, name: item.supplierName }))
    Object.assign(form, emptyForm(), {
      inquiryId: detail.id,
      items: detail.items.map(item => ({
        inquiryItemId: item.id,
        quantity: item.quantity,
        unitPrice: 0,
        taxRate: 0,
        deliveryDate: null,
        remark: null
      }))
    })
    dialogVisible.value = true
  } catch {
    // 询价详情失败提示已由请求层弹出
  }
}

async function openReview(row: ErpDocumentRow) {
  reviewId.value = row.id
  reviewVisible.value = true
  if (!currentInquiry.value) return
  try {
    const inquiry = await getInquiryApi(currentInquiry.value.id)
    reviewLineLabels.value = Object.fromEntries(inquiry.items.map(item => [
      item.id || '',
      item.materialName ? `${item.materialName}${item.materialCode ? `（${item.materialCode}）` : ''}` : item.materialId
    ]))
  } catch {
    reviewLineLabels.value = {}
  }
}

async function openEdit(row: ErpDocumentRow) {
  try {
    const detail = await getQuotationApi(row.id)
    if (isPortalQuotation(detail.source)) {
      ElMessage.warning('外部协作报价由供应商维护，内部只回看。')
      return
    }
    const inquiry = await getInquiryApi(detail.inquiryId)
    inquiryItems.value = inquiry.items.map(item => ({
      id: item.id || '', materialId: item.materialId, materialCode: item.materialCode,
      materialName: item.materialName, quantity: item.quantity
    }))
    supplierOptions.value = [{ id: detail.supplierId, code: detail.supplierCode, name: detail.supplierName || detail.supplierId }]
    if (!currencies.value.some(item => item.id === detail.currencyId))
      currencies.value.unshift({ id: detail.currencyId, code: detail.currencyCode, name: detail.currencyName || detail.currencyId })
    Object.assign(form, emptyForm(), {
      id: detail.id,
      inquiryId: detail.inquiryId,
      supplierId: detail.supplierId,
      currencyId: detail.currencyId,
      validUntil: detail.validUntil ? detail.validUntil.slice(0, 10) : null,
      items: detail.items.map(item => ({
        id: item.id,
        inquiryItemId: item.inquiryItemId,
        quantity: item.quantity,
        unitPrice: item.unitPrice,
        taxRate: item.taxRate,
        deliveryDate: item.deliveryDate ? item.deliveryDate.slice(0, 10) : null,
        remark: item.remark
      }))
    })
    dialogVisible.value = true
  } catch {
    // 详情失败提示已由请求层统一弹出
  }
}

function validateLines(): string | null {
  if (!form.items.length) return '报价明细至少一行'
  for (let i = 0; i < form.items.length; i++) {
    const item = form.items[i]
    if (!(item.quantity > 0)) return `第 ${i + 1} 行数量必须大于 0`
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
    await saveQuotationApi({
      id: form.id,
      inquiryId: form.inquiryId,
      supplierId: form.supplierId,
      currencyId: form.currencyId,
      validUntil: form.validUntil || null,
      items: form.items
    })
    dialogVisible.value = false
    ElMessage.success('报价单已保存')
    await selectInquiry(currentInquiry.value)
  } finally {
    saving.value = false
  }
}

async function submit(row: ErpDocumentRow) {
  try {
    const detail = await getQuotationApi(row.id)
    if (isPortalQuotation(detail.source)) {
      ElMessage.warning('外部协作报价由供应商提交，内部只回看。')
      return
    }
    await ElMessageBox.confirm(`确认提交报价单「${row.documentNo}」？`, '提交', { type: 'warning' })
  } catch { return }
  await submitQuotationApi(row.id)
  ElMessage.success('报价单已提交')
  await selectInquiry(currentInquiry.value)
}

const columns = ref<GridColumnItem[]>([
  { prop: 'documentNo', label: '询价单号', visible: true },
  { prop: '状态', label: '状态', visible: true },
  { prop: '项目', label: '项目', visible: true },
  { prop: '创建时间', label: '创建时间', visible: true },
])

function isColVisible(prop: string): boolean {
  const item = columns.value.find((c: GridColumnItem) => c.prop === prop)
  return item ? item.visible : true
}

onMounted(async () => {
  currencies.value = await loadCurrencyOptions().catch(() => [])
  await loadInquiries()
})
</script>

<style scoped lang="scss">
.toolbar { display: flex; gap: 8px; margin: 4px 0 16px; }
.pagination { display: flex; justify-content: flex-end; margin-top: 16px; }
.quotations-block { margin-top: 20px; }
.lines-toolbar { display: flex; justify-content: space-between; align-items: center; margin: 8px 0; }
.lines-title { font-size: 13px; font-weight: 600; }
</style>
