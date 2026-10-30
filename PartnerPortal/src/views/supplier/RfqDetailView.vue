<template>
  <div class="rfq-detail-container" v-loading="loading">
    <!-- 顶部状态栏与操作条 -->
    <div class="action-topbar">
      <div class="left-nav">
        <el-button :icon="ArrowLeft" @click="router.push('/supplier/rfqs')">返回询价列表</el-button>
        <span class="page-title">询价单详情与协同报价</span>
        <el-tag :type="getStatusTag()" size="default" class="status-tag">
          {{ formatStatus() }}
        </el-tag>
      </div>
      <div class="right-actions" v-if="canEditQuote && !loadError">
        <el-button type="danger" plain :disabled="busy" @click="openRejectDialog">
          放弃 / 拒绝报价
        </el-button>
        <el-button :loading="savingDraft" :disabled="busy" @click="handleSaveDraft">
          暂存草稿
        </el-button>
        <el-button type="primary" :loading="submitting" :disabled="busy" @click="handleSubmitQuote">
          正式提交对外报价
        </el-button>
      </div>
    </div>

    <!-- 询价单基本信息卡片 -->
    <el-card v-if="loadError" class="box-card" shadow="never">
      <el-result icon="warning" title="询价单未能加载" :sub-title="loadError">
        <template #extra>
          <el-button type="primary" @click="loadDetail()">重新加载</el-button>
          <el-button @click="router.push('/supplier/rfqs')">返回询价列表</el-button>
        </template>
      </el-result>
    </el-card>

    <template v-else>
    <el-card class="box-card info-card" shadow="never">
      <template #header>
        <div class="card-header">
          <div class="header-left">
            <el-icon class="header-icon"><Document /></el-icon>
            <span class="title">询价基础信息 [ {{ rfq.inquiryNo }} ]</span>
          </div>
          <div class="header-right">
            <span class="deadline-label">报价截止时间：</span>
            <span :class="['deadline-time', isUrgentOrExpired ? 'expired-text' : '']">
              {{ formatDate(rfq.quoteDeadlineAt) }}
            </span>
          </div>
        </div>
      </template>

      <el-descriptions :column="3" border size="small">
        <el-descriptions-item label="询价标题" :span="2">
          <span class="font-medium">{{ rfq.title }}</span>
        </el-descriptions-item>
        <el-descriptions-item label="结算币种">
          <el-tag size="small" effect="plain">{{ quoteForm.currencyId || 'CNY' }}</el-tag>
        </el-descriptions-item>
        <el-descriptions-item label="指定采购受邀供应商" :span="2">
          {{ rfq.supplierName || '-' }}
        </el-descriptions-item>
        <el-descriptions-item label="发布时间">
          {{ formatDate(rfq.publishedAt) }}
        </el-descriptions-item>
        <el-descriptions-item v-if="rfq.responseReason" label="放弃报价原因" :span="3">
          <span class="text-danger">{{ rfq.responseReason }}</span>
        </el-descriptions-item>
      </el-descriptions>
    </el-card>

    <!-- 物料明细与报价表单 -->
    <el-card class="box-card material-card" shadow="never">
      <template #header>
        <div class="card-header">
          <div class="header-left">
            <el-icon class="header-icon"><GoodsFilled /></el-icon>
            <span class="title">询价物料清单与含税报价表单</span>
          </div>
          <div class="header-right">
            <span class="summary-tip">请如实填写未税单价、适用税率与承诺交付日期，系统将自动核算税额与含税小计</span>
          </div>
        </div>
      </template>

      <el-table
        :data="quoteForm.items"
        border
        style="width: 100%"
        class="quote-table"
      >
        <el-table-column type="index" label="行号" width="55" align="center" />

        <el-table-column label="物料编码" width="130">
          <template #default="{ row }">
            <span class="mat-code">{{ row.materialCode }}</span>
          </template>
        </el-table-column>

        <el-table-column label="物料名称与规格" min-width="180">
          <template #default="{ row }">
            <div class="mat-name">{{ row.materialName }}</div>
            <div class="mat-spec">{{ row.specification || '-' }}</div>
            <div v-if="row.remark" class="tech-req">
              <el-icon><InfoFilled /></el-icon> {{ row.remark }}
            </div>
          </template>
        </el-table-column>

        <el-table-column label="询价数量" width="110" align="right">
          <template #default="{ row }">
            <span class="mat-qty">{{ row.quantity }}</span> {{ row.uomName }}
          </template>
        </el-table-column>

        <el-table-column label="要求到货期" width="120" align="center">
          <template #default="{ row }">
            <span>{{ formatDateOnly(row.requiredDate) }}</span>
          </template>
        </el-table-column>

        <el-table-column label="未税单价 (*)" width="140" align="center">
          <template #default="{ row }">
            <el-input-number
              v-if="canEditQuote"
              v-model="row.unitPrice"
              :min="0"
              :precision="2"
              :step="1"
              size="small"
              controls-position="right"
              style="width: 100%;"
            />
            <span v-else class="font-medium">
              {{ Number(row.unitPrice || 0).toFixed(2) }}
            </span>
          </template>
        </el-table-column>

        <el-table-column label="税率 % (*)" width="110" align="center">
          <template #default="{ row }">
            <el-select
              v-if="canEditQuote"
              v-model="row.taxRate"
              size="small"
              style="width: 100%;"
            >
              <el-option label="13%" :value="13" />
              <el-option label="9%" :value="9" />
              <el-option label="6%" :value="6" />
              <el-option label="3%" :value="3" />
              <el-option label="0%" :value="0" />
            </el-select>
            <span v-else>{{ row.taxRate }}%</span>
          </template>
        </el-table-column>

        <el-table-column label="承诺交付日期" width="150" align="center">
          <template #default="{ row }">
            <el-date-picker
              v-if="canEditQuote"
              v-model="row.deliveryDate"
              type="date"
              size="small"
              placeholder="承诺日期"
              value-format="YYYY-MM-DD"
              style="width: 100%;"
            />
            <span v-else>{{ formatDateOnly(row.deliveryDate) }}</span>
          </template>
        </el-table-column>

        <el-table-column label="报价备注" min-width="140">
          <template #default="{ row }">
            <el-input
              v-if="canEditQuote"
              v-model="row.quoteRemark"
              size="small"
              placeholder="品牌/交期说明"
            />
            <span v-else>{{ row.quoteRemark || '-' }}</span>
          </template>
        </el-table-column>

        <el-table-column label="税额" width="110" align="right">
          <template #default="{ row }">
            <span class="sub-tax">
              {{ computeItemTax(row).toFixed(2) }}
            </span>
          </template>
        </el-table-column>

        <el-table-column label="含税小计" width="130" align="right">
          <template #default="{ row }">
            <span class="sub-amount font-medium">
              {{ computeItemTotal(row).toFixed(2) }}
            </span>
          </template>
        </el-table-column>
      </el-table>

      <!-- 汇总区域 -->
      <div class="quote-summary-box">
        <div class="summary-left">
          <div v-if="rfq.latestQuotation" class="version-badge-box">
            <el-tag type="info" size="small">
              当前报价版本：v{{ rfq.latestQuotation.versionNo }} (Revision: {{ rfq.latestQuotation.revision }})
            </el-tag>
            <span v-if="rfq.latestQuotation.submittedAt" class="submit-time">
              提交于 {{ formatDate(rfq.latestQuotation.submittedAt) }}
            </span>
          </div>
        </div>
        <div class="summary-right">
          <div class="summary-item">
            <span class="label">未税报价合计：</span>
            <span class="val">{{ quoteForm.currencyId }} {{ totalUntaxedAmount.toFixed(2) }}</span>
          </div>
          <div class="summary-item">
            <span class="label">增值税额合计：</span>
            <span class="val">{{ quoteForm.currencyId }} {{ totalTaxAmount.toFixed(2) }}</span>
          </div>
          <div class="summary-item total-highlight">
            <span class="label">最终含税总报价：</span>
            <span class="val amount-strong">{{ quoteForm.currencyId }} {{ totalAmount.toFixed(2) }}</span>
          </div>
        </div>
      </div>
    </el-card>
    </template>

    <!-- 拒绝报价原因弹窗 -->
    <el-dialog
      v-model="rejectDialogVisible"
      title="放弃 / 拒绝本次询价"
      width="480px"
    >
      <el-alert
        type="warning"
        title="放弃报价说明"
        description="放弃后采购团队将收到您无法履约的反馈，且此单将无法再次提交报价。"
        show-icon
        :closable="false"
        style="margin-bottom: 16px;"
      />
      <el-form label-position="top">
        <el-form-item label="请输入放弃/拒绝原因 (*)">
          <el-input
            v-model="rejectReason"
            type="textarea"
            :rows="3"
            placeholder="例如：产能已饱和无法满足交期 / 暂无该规格物料货源 / 最小起订量不满足等"
          />
        </el-form-item>
      </el-form>
      <template #footer>
        <el-button :disabled="rejecting" @click="rejectDialogVisible = false">取消</el-button>
        <el-button type="danger" :loading="rejecting" :disabled="rejecting" @click="handleConfirmReject">确认放弃</el-button>
      </template>
    </el-dialog>
  </div>
</template>

<script setup lang="ts">
import { ref, computed, onMounted, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { ElMessage, ElMessageBox } from 'element-plus'
import {
  ArrowLeft, Document, GoodsFilled, InfoFilled
} from '@element-plus/icons-vue'
import { useCompanyStore } from '@/stores/company'
import { isStaleCompanyError } from '@/api/http'
import {
  getRfqDetailApi,
  saveQuotationDraftApi,
  submitQuotationApi,
  declineRfqApi,
  type PartnerRfqDetailDto,
  type PartnerRfqItemDto
} from '@/api/rfq'

const route = useRoute()
const router = useRouter()
const companyStore = useCompanyStore()

const inquiryId = computed(() => route.params.inquiryId as string)
const loading = ref(false)
const loadError = ref('')
const submitting = ref(false)
const savingDraft = ref(false)
const rejecting = ref(false)

// 草稿、提交、放弃共用同一询价单，任何一路在途时其余写操作都必须停下
const busy = computed(() => submitting.value || savingDraft.value || rejecting.value)

const rfq = ref<PartnerRfqDetailDto>({
  inquiryId: '',
  inquiryNo: '',
  title: '',
  status: 'Published',
  supplierId: '',
  supplierName: '',
  responseStatus: 'Pending',
  items: []
})

interface DetailFormItem {
  inquiryItemId: string
  lineNo: number
  materialCode: string
  materialName: string
  specification?: string
  quantity: number
  uomName: string
  requiredDate?: string
  remark?: string
  unitPrice: number
  taxRate: number
  deliveryDate?: string
  quoteRemark?: string
}

const quoteForm = ref<{
  currencyId: string
  expectedRevision: number
  items: DetailFormItem[]
}>({
  currencyId: 'CNY',
  expectedRevision: 0,
  items: []
})

// 拒绝弹窗
const rejectDialogVisible = ref(false)
const rejectReason = ref('')

const canEditQuote = computed(() => {
  if (rfq.value.responseStatus === 'Declined') return false
  if (rfq.value.latestQuotation?.status === 'Submitted') return false
  return true
})

const isUrgentOrExpired = computed(() => {
  if (!rfq.value.quoteDeadlineAt) return false
  return new Date(rfq.value.quoteDeadlineAt).getTime() < Date.now()
})

const computeItemTax = (item: DetailFormItem) => {
  const qty = Number(item.quantity) || 0
  const price = Number(item.unitPrice) || 0
  const rate = Number(item.taxRate) || 0
  return (qty * price * rate) / 100
}

const computeItemTotal = (item: DetailFormItem) => {
  const qty = Number(item.quantity) || 0
  const price = Number(item.unitPrice) || 0
  const tax = computeItemTax(item)
  return qty * price + tax
}

const totalUntaxedAmount = computed(() => {
  return quoteForm.value.items.reduce((sum, item) => {
    return sum + (Number(item.quantity) || 0) * (Number(item.unitPrice) || 0)
  }, 0)
})

const totalTaxAmount = computed(() => {
  return quoteForm.value.items.reduce((sum, item) => sum + computeItemTax(item), 0)
})

const totalAmount = computed(() => {
  return totalUntaxedAmount.value + totalTaxAmount.value
})

let detailSeq = 0

const loadDetail = async (options?: { silent?: boolean }) => {
  const silent = options?.silent ?? false
  const companyId = companyStore.currentCompanyId
  if (!inquiryId.value || !companyId) {
    loadError.value = '缺少询价单编号或企业上下文，无法加载。'
    return
  }
  const seq = ++detailSeq
  // 写操作成功后的刷新保持页面内容，不整页转圈
  if (!silent) {
    loading.value = true
    loadError.value = ''
  }
  try {
    const res = await getRfqDetailApi(inquiryId.value)
    if (seq !== detailSeq || companyStore.currentCompanyId !== companyId || !res) return
    if (res) {
      rfq.value = res
      quoteForm.value.currencyId = res.latestQuotation?.currencyId || 'CNY'
      quoteForm.value.expectedRevision = res.latestQuotation?.revision ?? 0

      const quotationItems = res.latestQuotation?.items || []

      quoteForm.value.items = res.items.map((matItem: PartnerRfqItemDto) => {
        const quoted = quotationItems.find((q) => q.inquiryItemId === matItem.inquiryItemId)
        return {
          inquiryItemId: matItem.inquiryItemId,
          lineNo: matItem.lineNo,
          materialCode: matItem.materialCode,
          materialName: matItem.materialName,
          specification: matItem.specification,
          quantity: matItem.quantity,
          uomName: matItem.uomName,
          requiredDate: matItem.requiredDate,
          remark: matItem.remark,
          unitPrice: quoted?.unitPrice ?? 0,
          taxRate: quoted?.taxRate ?? 13,
          deliveryDate: quoted?.deliveryDate,
          quoteRemark: quoted?.remark || ''
        }
      })
    }
  } catch (err: unknown) {
    // 静默刷新保留原内容；错误提示已由请求层统一处理
    if (!silent && !isStaleCompanyError(err) && seq === detailSeq) {
      loadError.value = '询价单可能已被撤回、不存在，或您没有该企业的访问权限。'
    }
  } finally {
    // 静默刷新也可能接替掉在途的整页加载，必须由最新请求收掉 loading
    if (seq === detailSeq) loading.value = false
  }
}

const handleSaveDraft = async () => {
  if (busy.value) return
  const companyId = companyStore.currentCompanyId
  savingDraft.value = true
  try {
    const payload = {
      currencyId: quoteForm.value.currencyId,
      expectedRevision: quoteForm.value.expectedRevision,
      items: quoteForm.value.items.map((x) => ({
        inquiryItemId: x.inquiryItemId,
        unitPrice: x.unitPrice,
        taxRate: x.taxRate,
        deliveryDate: x.deliveryDate,
        remark: x.quoteRemark
      }))
    }
    await saveQuotationDraftApi(inquiryId.value, payload)
    if (companyStore.currentCompanyId !== companyId) return
    ElMessage.success('报价草稿暂存成功')
    await loadDetail({ silent: true })
  } catch {
    // 请求层已统一提示失败
  } finally {
    savingDraft.value = false
  }
}

const handleSubmitQuote = async () => {
  if (busy.value) return
  // 校验必须填写真实单价
  for (const item of quoteForm.value.items) {
    if (!item.unitPrice || item.unitPrice <= 0) {
      ElMessage.warning(`请为物料【${item.materialName}】填写有效的未税单价（必须大于 0）`)
      return
    }
  }

  const companyId = companyStore.currentCompanyId
  // 确认框阶段就置忙，防止连点弹出多个确认框
  submitting.value = true
  try {
    await ElMessageBox.confirm(
      `本次含税总报价为 ${quoteForm.value.currencyId} ${totalAmount.value.toFixed(2)}。提交后将向内部采购单位正式确认报价，是否确认提交？`,
      '正式报价确认',
      {
        confirmButtonText: '确认提交',
        cancelButtonText: '再核对一下',
        type: 'info'
      }
    )

    if (companyStore.currentCompanyId !== companyId) return
    const payload = {
      currencyId: quoteForm.value.currencyId,
      expectedRevision: quoteForm.value.expectedRevision,
      items: quoteForm.value.items.map((x) => ({
        inquiryItemId: x.inquiryItemId,
        unitPrice: x.unitPrice,
        taxRate: x.taxRate,
        deliveryDate: x.deliveryDate,
        remark: x.quoteRemark
      }))
    }
    await submitQuotationApi(inquiryId.value, payload)
    if (companyStore.currentCompanyId !== companyId) return
    ElMessage.success('报价已成功提交给内部采购团队！')
    await loadDetail({ silent: true })
  } catch (action: unknown) {
    // 取消确认不是请求失败；其余失败由请求层统一提示
    if (action === 'cancel' || action === 'close') return
  } finally {
    submitting.value = false
  }
}

const openRejectDialog = () => {
  if (busy.value) return
  rejectReason.value = ''
  rejectDialogVisible.value = true
}

const handleConfirmReject = async () => {
  if (busy.value) return
  if (!rejectReason.value.trim()) {
    ElMessage.warning('请填写放弃或拒绝本次报价的原因')
    return
  }
  const companyId = companyStore.currentCompanyId
  rejecting.value = true
  try {
    await declineRfqApi(inquiryId.value, { reason: rejectReason.value.trim() })
    if (companyStore.currentCompanyId !== companyId) return
    ElMessage.success('已反馈放弃报价信息')
    rejectDialogVisible.value = false
    await loadDetail({ silent: true })
  } catch {
    // 请求层已统一提示失败
  } finally {
    rejecting.value = false
  }
}

const formatStatus = () => {
  if (rfq.value.responseStatus === 'Declined') return '已放弃报价'
  if (rfq.value.latestQuotation?.status === 'Submitted') return '已提交报价'
  if (rfq.value.latestQuotation?.status === 'Draft') return '报价草稿'
  if (rfq.value.responseStatus === 'Pending') return '待响应报价'
  return rfq.value.status || '待处理'
}

const getStatusTag = () => {
  if (rfq.value.responseStatus === 'Declined') return 'danger'
  if (rfq.value.latestQuotation?.status === 'Submitted') return 'success'
  if (rfq.value.latestQuotation?.status === 'Draft') return 'warning'
  if (rfq.value.responseStatus === 'Pending') return 'warning'
  return 'info'
}

const formatDate = (dateStr?: string) => {
  if (!dateStr) return '-'
  return dateStr.replace('T', ' ').substring(0, 16)
}

const formatDateOnly = (dateStr?: string) => {
  if (!dateStr) return '-'
  return dateStr.substring(0, 10)
}

watch(inquiryId, () => {
  loadDetail()
})

watch(() => companyStore.currentCompanyId, () => {
  loadDetail()
})

onMounted(() => {
  loadDetail()
})
</script>

<style scoped>
.rfq-detail-container {
  max-width: 1200px;
  margin: 0 auto;
  display: flex;
  flex-direction: column;
  gap: 16px;
}

.action-topbar {
  display: flex;
  justify-content: space-between;
  align-items: center;
  background: #ffffff;
  padding: 12px 20px;
  border-radius: 8px;
  border: 1px solid #e2e8f0;
}

.left-nav {
  display: flex;
  align-items: center;
  gap: 12px;
}

.page-title {
  font-size: 16px;
  font-weight: 600;
  color: #0f172a;
}

.status-tag {
  margin-left: 4px;
}

.right-actions {
  display: flex;
  align-items: center;
  gap: 10px;
}

.box-card {
  border-radius: 8px;
  border: 1px solid #e2e8f0;
}

.card-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
}

.header-left {
  display: flex;
  align-items: center;
  gap: 8px;
}

.header-icon {
  font-size: 20px;
  color: #2563eb;
}

.title {
  font-size: 15px;
  font-weight: 600;
  color: #0f172a;
}

.deadline-label {
  font-size: 13px;
  color: #64748b;
}

.deadline-time {
  font-size: 13px;
  font-weight: 600;
  color: #1e293b;
}

.expired-text {
  color: #dc2626;
}

.summary-tip {
  font-size: 12px;
  color: #64748b;
}

.font-medium {
  font-weight: 500;
}

.text-danger {
  color: #dc2626;
}

.mat-code {
  font-family: Consolas, monospace;
  font-weight: 600;
  color: #2563eb;
}

.mat-name {
  font-weight: 600;
  color: #1e293b;
}

.mat-spec {
  font-size: 12px;
  color: #64748b;
}

.tech-req {
  font-size: 11px;
  color: #d97706;
  margin-top: 2px;
  display: flex;
  align-items: center;
  gap: 4px;
}

.mat-qty {
  font-weight: 600;
  color: #0f172a;
}

.sub-tax {
  color: #64748b;
  font-size: 13px;
}

.sub-amount {
  color: #059669;
  font-size: 13px;
}

.quote-summary-box {
  margin-top: 20px;
  display: flex;
  justify-content: space-between;
  align-items: center;
  padding: 16px;
  background-color: #f8fafc;
  border-radius: 6px;
  border: 1px solid #e2e8f0;
}

.summary-left {
  flex: 1;
}

.version-badge-box {
  display: flex;
  align-items: center;
  gap: 12px;
}

.submit-time {
  font-size: 12px;
  color: #64748b;
}

.summary-right {
  display: flex;
  flex-direction: column;
  gap: 8px;
  min-width: 280px;
  text-align: right;
}

.summary-item {
  display: flex;
  justify-content: space-between;
  font-size: 14px;
  color: #64748b;
}

.summary-item .val {
  font-weight: 600;
  color: #1e293b;
  font-family: Consolas, monospace;
}

.total-highlight {
  margin-top: 6px;
  padding-top: 8px;
  border-top: 1px dashed #cbd5e1;
  font-size: 16px;
}

.total-highlight .label {
  color: #0f172a;
  font-weight: 600;
}

.amount-strong {
  font-size: 18px;
  color: #059669 !important;
}
</style>
