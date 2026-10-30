<template>
  <div class="page" v-loading="loading">
    <header class="page-header">
      <div class="header-info">
        <h2 class="page-title">
          {{ detail?.inquiryNo || '询价详情' }}
          <el-tag v-if="detail" :type="statusTag(detail.status)" size="small">{{ statusText(detail.status) }}</el-tag>
        </h2>
        <p class="page-desc">{{ detail?.title || '维护询价明细、邀请供应商并查看报价台账' }}</p>
      </div>
      <div class="header-actions">
        <el-button @click="goBack">返回列表</el-button>
        <template v-if="detail && detail.status === 'DRAFT'">
          <el-button @click="openInvite">邀请供应商</el-button>
          <el-button @click="openEdit">编辑</el-button>
          <el-button type="primary" :loading="publishing" @click="handlePublish">发布</el-button>
        </template>
      </div>
    </header>

    <template v-if="detail">
      <el-card shadow="never" class="section-card">
        <div class="section-title">基本信息</div>
        <el-descriptions :column="3" border size="small">
          <el-descriptions-item label="询价单号">{{ detail.inquiryNo }}</el-descriptions-item>
          <el-descriptions-item label="状态">
            <el-tag :type="statusTag(detail.status)" size="small">{{ statusText(detail.status) }}</el-tag>
          </el-descriptions-item>
          <el-descriptions-item label="版本">V{{ detail.revision }}</el-descriptions-item>
          <el-descriptions-item label="标题" :span="2">{{ detail.title }}</el-descriptions-item>
          <el-descriptions-item label="项目">{{ detail.projectName ? `${detail.projectName}（${detail.projectNo}）` : '—' }}</el-descriptions-item>
          <el-descriptions-item label="报价截止" :span="3">{{ fmtDateTime(detail.quoteDeadlineAt) }}</el-descriptions-item>
        </el-descriptions>
      </el-card>

      <el-card shadow="never" class="section-card">
        <div class="section-title">询价明细</div>
        <el-table :data="detail.items" border size="small">
          <el-table-column prop="lineNo" label="#" width="50" align="center" />
          <el-table-column label="物料" min-width="200" show-overflow-tooltip>
            <template #default="{ row }">{{ row.materialName ? `${row.materialName}（${row.materialCode}）` : row.materialId }}</template>
          </el-table-column>
          <el-table-column prop="quantity" label="数量" width="110" align="right" />
          <el-table-column label="需求日期" width="120" align="center">
            <template #default="{ row }">{{ fmtDate(row.requiredDate) }}</template>
          </el-table-column>
          <el-table-column label="请购来源" width="100" align="center">
            <template #default="{ row }">{{ row.requestAllocations.length ? `${row.requestAllocations.length} 项` : '—' }}</template>
          </el-table-column>
          <el-table-column prop="remark" label="备注" min-width="160" show-overflow-tooltip />
        </el-table>
      </el-card>

      <el-card shadow="never" class="section-card">
        <div class="section-title">
          邀请供应商
          <el-button v-if="detail.status === 'DRAFT'" link type="primary" size="small" @click="openInvite">调整邀请</el-button>
        </div>
        <el-table :data="detail.suppliers" border size="small">
          <el-table-column label="供应商" min-width="220" show-overflow-tooltip>
            <template #default="{ row }">{{ row.supplierName }}{{ row.supplierCode ? `（${row.supplierCode}）` : '' }}</template>
          </el-table-column>
          <el-table-column label="响应状态" width="110" align="center">
            <template #default="{ row }">
              <el-tag :type="supplierResponseTag(row.responseStatus)" size="small">{{ supplierResponseText(row.responseStatus) }}</el-tag>
            </template>
          </el-table-column>
          <el-table-column label="邀请时间" width="170" align="center">
            <template #default="{ row }">{{ fmtDateTime(row.invitedAt) }}</template>
          </el-table-column>
          <el-table-column label="响应时间" width="170" align="center">
            <template #default="{ row }">{{ fmtDateTime(row.respondedAt) }}</template>
          </el-table-column>
          <el-table-column label="响应说明" min-width="160" show-overflow-tooltip>
            <template #default="{ row }">{{ row.responseReason || '—' }}</template>
          </el-table-column>
          <template #empty>
            <EmptyState description="尚未邀请供应商" />
          </template>
        </el-table>
      </el-card>

      <el-card shadow="never" class="section-card">
        <div class="section-title">关联报价</div>
        <el-table :data="quotations" border size="small" v-loading="quotationsLoading">
          <el-table-column prop="documentNo" label="报价单号" width="180" />
          <el-table-column label="供应商" min-width="200" show-overflow-tooltip>
            <template #default="{ row }">{{ row.supplierName ? `${row.supplierName}${row.supplierCode ? `（${row.supplierCode}）` : ''}` : row.supplierId }}</template>
          </el-table-column>
          <el-table-column label="状态" width="100" align="center">
            <template #default="{ row }">
              <el-tag :type="statusTag(row.status)" size="small">{{ statusText(row.status) }}</el-tag>
            </template>
          </el-table-column>
          <el-table-column label="版本" width="80" align="center">
            <template #default="{ row }">{{ row.versionNo ? `V${row.versionNo}` : '—' }}</template>
          </el-table-column>
          <el-table-column label="创建时间" width="170" align="center">
            <template #default="{ row }">{{ fmtDateTime(row.createdAt) }}</template>
          </el-table-column>
          <el-table-column label="操作" width="90" align="center">
            <template #default="{ row }">
              <el-button link type="primary" @click="openReview(row as ErpDocumentRow)">回看</el-button>
            </template>
          </el-table-column>
          <template #empty>
            <EmptyState description="该询价单暂无报价" />
          </template>
        </el-table>
      </el-card>

      <InquiryComparison v-if="detail.status === 'PUBLISHED' || detail.status === 'CLOSED'"
        :inquiry-id="detail.id" @refresh="loadDetail" />
    </template>

    <ErrorState v-else-if="loadError" @retry="loadDetail" />

    <!-- 邀请供应商 -->
    <el-dialog v-model="inviteVisible" title="邀请供应商" width="520px" :close-on-click-modal="false">
      <el-form label-width="80px">
        <el-form-item label="供应商" required>
          <el-select v-model="inviteSupplierIds" multiple filterable remote reserve-keyword placeholder="选择受邀供应商"
            :remote-method="searchSupplierOptions" :loading="supplierSearching" style="width: 100%">
            <el-option v-for="item in supplierOptions" :key="item.id" :label="optionLabel(supplierOptions, item.id)" :value="item.id" />
          </el-select>
        </el-form-item>
      </el-form>
      <p class="hint">发布前至少邀请一个供应商；已有报价后不能再调整名单。保存会整单替换当前邀请名单。</p>
      <template #footer>
        <el-button @click="inviteVisible = false">取消</el-button>
        <el-button type="primary" :loading="saving" @click="saveInvite">保存</el-button>
      </template>
    </el-dialog>

    <InquiryFormDialog v-model:visible="formVisible" :inquiry-id="inquiryId" @saved="loadDetail" />
    <QuotationReviewDrawer v-model="reviewVisible" :quotation-id="reviewId" :line-labels="reviewLineLabels" />
  </div>
</template>

<script setup lang="ts">
import { computed, onMounted, reactive, ref, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { ElMessage, ElMessageBox } from 'element-plus'
import {
  getInquiryApi, getInquiryQuotationsApi, publishInquiryApi, saveInquirySuppliersApi, getSupplierOptionsApi,
  type ErpDocumentRow, type InquiryDetail, type MasterOption
} from '@/api/procurement'
import { statusText, statusTag, fmtDate, fmtDateTime, optionLabel } from '../purchase/shared'
import EmptyState from '@/components/common/EmptyState.vue'
import ErrorState from '@/components/common/ErrorState.vue'
import InquiryFormDialog from './InquiryFormDialog.vue'
import InquiryComparison from './InquiryComparison.vue'
import QuotationReviewDrawer from './QuotationReviewDrawer.vue'

type TagType = 'success' | 'warning' | 'info' | 'danger' | 'primary'

const SUPPLIER_RESPONSE: Record<string, { text: string; tag: TagType }> = {
  INVITED: { text: '已邀请', tag: 'primary' },
  RESPONDED: { text: '已报价', tag: 'success' },
  DECLINED: { text: '已拒绝', tag: 'danger' },
  CLOSED: { text: '已关闭', tag: 'info' }
}

function supplierResponseText(status?: string | null): string {
  return (status && SUPPLIER_RESPONSE[status]?.text) || status || '—'
}

function supplierResponseTag(status?: string | null): TagType {
  return (status && SUPPLIER_RESPONSE[status]?.tag) || 'info'
}

const route = useRoute()
const router = useRouter()
const inquiryId = computed(() => String(route.params.id || ''))

const detail = ref<InquiryDetail | null>(null)
const quotations = ref<ErpDocumentRow[]>([])
const loading = ref(false)
const loadError = ref(false)
const quotationsLoading = ref(false)
const publishing = ref(false)
const saving = ref(false)
const supplierOptions = ref<MasterOption[]>([])
const supplierSearching = ref(false)

const inviteVisible = ref(false)
const inviteSupplierIds = ref<string[]>([])
const formVisible = ref(false)
const reviewVisible = ref(false)
const reviewId = ref<string | null>(null)
const reviewLineLabels = computed(() => {
  const labels: Record<string, string> = {}
  for (const item of detail.value?.items ?? []) {
    if (!item.id) continue
    labels[item.id] = item.materialName
      ? `${item.materialName}${item.materialCode ? `（${item.materialCode}）` : ''}`
      : item.materialId
  }
  return labels
})

function openReview(row: ErpDocumentRow) {
  reviewId.value = row.id
  reviewVisible.value = true
}

async function loadDetail() {
  if (!inquiryId.value) return
  loading.value = true
  loadError.value = false
  try {
    detail.value = await getInquiryApi(inquiryId.value)
  } catch {
    loadError.value = true
    detail.value = null
  } finally {
    loading.value = false
  }
}

async function loadQuotations() {
  if (!inquiryId.value) return
  quotationsLoading.value = true
  try {
    const result = await getInquiryQuotationsApi(inquiryId.value)
    quotations.value = result.items
  } catch {
    quotations.value = []
  } finally {
    quotationsLoading.value = false
  }
}

function goBack() {
  router.push('/erp/purchase/inquiry')
}

function openEdit() {
  formVisible.value = true
}

function openInvite() {
  if (!detail.value) return
  inviteSupplierIds.value = detail.value.suppliers.map(item => item.supplierId)
  const existing = detail.value.suppliers.map(item => ({ id: item.supplierId, code: item.supplierCode, name: item.supplierName }))
  supplierOptions.value = Array.from(new Map([...existing, ...supplierOptions.value].map(item => [item.id, item])).values())
  searchSupplierOptions()
  inviteVisible.value = true
}

async function searchSupplierOptions(keyword = '') {
  supplierSearching.value = true
  try {
    const result = await getSupplierOptionsApi({ pageIndex: 1, pageSize: 30, keyword: keyword || undefined })
    const keep = supplierOptions.value.filter(item => inviteSupplierIds.value.includes(item.id))
    supplierOptions.value = Array.from(new Map([...keep, ...result.items].map(item => [item.id, item])).values())
  } finally { supplierSearching.value = false }
}

async function saveInvite() {
  if (!detail.value) return
  saving.value = true
  try {
    await saveInquirySuppliersApi(detail.value.id, {
      revision: detail.value.revision,
      supplierIds: inviteSupplierIds.value
    })
    inviteVisible.value = false
    ElMessage.success('邀请名单已保存')
    await loadDetail()
  } finally {
    saving.value = false
  }
}

async function handlePublish() {
  if (!detail.value) return
  try {
    await ElMessageBox.confirm(
      `确认发布询价单「${detail.value.inquiryNo}」？发布后供应商可报价，且不能再修改明细与邀请名单。`,
      '发布', { type: 'warning' }
    )
  } catch { return }
  publishing.value = true
  try {
    await publishInquiryApi(detail.value.id, detail.value.revision)
    ElMessage.success('询价单已发布')
    await loadDetail()
    await loadQuotations()
  } finally {
    publishing.value = false
  }
}

watch(inquiryId, async () => {
  await loadDetail()
  await loadQuotations()
})

onMounted(async () => {
  await loadDetail()
  await loadQuotations()
})
</script>

<style scoped lang="scss">
.section-card { margin-bottom: 16px; }
.section-title { display: flex; align-items: center; gap: 8px; font-size: 14px; font-weight: 600; margin-bottom: 12px; }
.hint { font-size: 12px; color: var(--el-text-color-secondary); }
</style>