<template>
  <div class="rfq-detail-container" v-loading="loading">
    <!-- 顶部状态栏与操作条 -->
    <div class="action-topbar">
      <div class="left-nav">
        <el-button :icon="ArrowLeft" @click="router.push('/supplier/rfq')">返回询价列表</el-button>
        <span class="page-title">询价单详情与协同报价</span>
        <el-tag :type="getStatusTag(rfq.status)" size="default" class="status-tag">
          {{ formatStatus(rfq.status) }}
        </el-tag>
      </div>
      <div class="right-actions" v-if="canEditQuote">
        <el-button type="danger" plain @click="openRejectDialog">
          放弃 / 拒绝报价
        </el-button>
        <el-button :loading="savingDraft" @click="handleSaveDraft">
          暂存草稿
        </el-button>
        <el-button type="primary" :loading="submitting" @click="handleSubmitQuote">
          正式提交对外报价
        </el-button>
      </div>
    </div>

    <!-- 询价单基本信息卡片 -->
    <el-card class="box-card info-card" shadow="never">
      <template #header>
        <div class="card-header">
          <div class="header-left">
            <el-icon class="header-icon"><Document /></el-icon>
            <span class="title">询价基础信息 [ {{ rfq.rfqNo }} ]</span>
          </div>
          <div class="header-right">
            <span class="deadline-label">报价截止时间：</span>
            <span :class="['deadline-time', isUrgentOrExpired ? 'expired-text' : '']">
              {{ formatDate(rfq.quoteDeadline) }}
            </span>
          </div>
        </div>
      </template>

      <el-descriptions :column="3" border size="small">
        <el-descriptions-item label="询价标题" :span="2">
          <span class="font-medium">{{ rfq.title }}</span>
        </el-descriptions-item>
        <el-descriptions-item label="结算币种">
          <el-tag size="small" effect="plain">{{ rfq.currency || 'CNY' }}</el-tag>
        </el-descriptions-item>
        <el-descriptions-item label="付款条款">
          {{ rfq.paymentTerms || '货到验收合格后按约定账期结算' }}
        </el-descriptions-item>
        <el-descriptions-item label="指定交货地点" :span="2">
          {{ rfq.deliveryAddress || '按采购合同约定仓库/项目现场交付' }}
        </el-descriptions-item>
        <el-descriptions-item label="采购补充说明" :span="3">
          <span class="remarks-text">{{ rfq.remarks || '无特殊采购附加条款' }}</span>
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
            <span class="summary-tip">请如实填写未税单价、适用税率与交货天数，系统将自动核算税额与含税小计</span>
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
            <div class="mat-spec">{{ row.specifications || '-' }}</div>
            <div v-if="row.technicalRequirements" class="tech-req">
              <el-icon><InfoFilled /></el-icon> {{ row.technicalRequirements }}
            </div>
          </template>
        </el-table-column>

        <el-table-column label="询价数量" width="100" align="right">
          <template #default="{ row }">
            <span class="mat-qty">{{ row.quantity }}</span> {{ row.unit }}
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
              @change="recalculateTotals"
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
              @change="recalculateTotals"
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

        <el-table-column label="交期 (天) (*)" width="110" align="center">
          <template #default="{ row }">
            <el-input-number
              v-if="canEditQuote"
              v-model="row.leadTimeDays"
              :min="1"
              :max="365"
              size="small"
              controls-position="right"
              style="width: 100%;"
            />
            <span v-else>{{ row.leadTimeDays || '-' }} 天</span>
          </template>
        </el-table-column>

        <el-table-column label="品牌 / 替代型号" width="130">
          <template #default="{ row }">
            <el-input
              v-if="canEditQuote"
              v-model="row.brand"
              size="small"
              placeholder="品牌/产地"
            />
            <span v-else>{{ row.brand || '-' }}</span>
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

      <!-- 汇总与备注区域 -->
      <div class="quote-summary-box">
        <div class="summary-left">
          <el-form label-position="top">
            <el-form-item label="整单报价附言与商务承诺">
              <el-input
                v-if="canEditQuote"
                v-model="quoteForm.remarks"
                type="textarea"
                :rows="2"
                placeholder="在此说明包装运输方式、保修期限、发票开具时限或阶梯折扣等"
                style="max-width: 500px;"
              />
              <span v-else class="text-muted">{{ quoteForm.remarks || '无' }}</span>
            </el-form-item>
          </el-form>
        </div>
        <div class="summary-right">
          <div class="summary-item">
            <span class="label">未税报价合计：</span>
            <span class="val">{{ rfq.currency || 'CNY' }} {{ totalUntaxedAmount.toFixed(2) }}</span>
          </div>
          <div class="summary-item">
            <span class="label">增值税额合计：</span>
            <span class="val">{{ rfq.currency || 'CNY' }} {{ quoteForm.totalTaxAmount.toFixed(2) }}</span>
          </div>
          <div class="summary-item total-highlight">
            <span class="label">最终含税总报价：</span>
            <span class="val amount-strong">{{ rfq.currency || 'CNY' }} {{ quoteForm.totalAmount.toFixed(2) }}</span>
          </div>
        </div>
      </div>
    </el-card>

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
        <el-button @click="rejectDialogVisible = false">取消</el-button>
        <el-button type="danger" :loading="rejecting" @click="handleConfirmReject">确认放弃</el-button>
      </template>
    </el-dialog>
  </div>
</template>

<script setup lang="ts">
import { ref, computed, onMounted } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { ElMessage, ElMessageBox } from 'element-plus'
import {
  ArrowLeft, Document, GoodsFilled, InfoFilled
} from '@element-plus/icons-vue'
import { useCompanyStore } from '@/stores/company'
import {
  getSupplierRfqDetailApi,
  saveSupplierQuoteDraftApi,
  submitSupplierQuoteApi,
  rejectSupplierRfqApi,
  type SupplierRfqDetailDto,
  type SupplierQuoteDto,
  type SupplierQuoteItemDto
} from '@/api/rfq'

const route = useRoute()
const router = useRouter()
const companyStore = useCompanyStore()

const rfqId = computed(() => route.params.id as string)
const loading = ref(false)
const submitting = ref(false)
const savingDraft = ref(false)
const rejecting = ref(false)

const rfq = ref<SupplierRfqDetailDto>({
  rfqId: '',
  rfqNo: '',
  title: '',
  status: 'Pending',
  currency: 'CNY',
  items: []
})

interface FormQuoteItem extends SupplierQuoteItemDto {
  materialCode: string
  materialName: string
  specifications?: string
  quantity: number
  unit: string
  technicalRequirements?: string
}

const quoteForm = ref<{
  currency: string
  totalTaxAmount: number
  totalAmount: number
  remarks: string
  items: FormQuoteItem[]
}>({
  currency: 'CNY',
  totalTaxAmount: 0,
  totalAmount: 0,
  remarks: '',
  items: []
})

// 拒绝弹窗
const rejectDialogVisible = ref(false)
const rejectReason = ref('')

const canEditQuote = computed(() => {
  return rfq.value.status === 'Pending' || rfq.value.status === 'New' || rfq.value.status === 'Draft'
})

const isUrgentOrExpired = computed(() => {
  if (!rfq.value.quoteDeadline) return false
  return new Date(rfq.value.quoteDeadline).getTime() < Date.now()
})

const computeItemTax = (item: FormQuoteItem) => {
  const qty = Number(item.quantity) || 0
  const price = Number(item.unitPrice) || 0
  const rate = Number(item.taxRate) || 0
  return (qty * price * rate) / 100
}

const computeItemTotal = (item: FormQuoteItem) => {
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

const recalculateTotals = () => {
  let totalTax = 0
  let totalAmt = 0
  quoteForm.value.items.forEach(item => {
    const tax = computeItemTax(item)
    const lineTotal = (Number(item.quantity) || 0) * (Number(item.unitPrice) || 0) + tax
    totalTax += tax
    totalAmt += lineTotal
  })
  quoteForm.value.totalTaxAmount = Number(totalTax.toFixed(2))
  quoteForm.value.totalAmount = Number(totalAmt.toFixed(2))
}

const loadDetail = async () => {
  if (!rfqId.value || !companyStore.currentCompanyId) return
  loading.value = true
  try {
    const res = await getSupplierRfqDetailApi(rfqId.value)
    if (res) {
      rfq.value = res
      quoteForm.value.currency = res.currency || 'CNY'

      // 构建报价表单项
      const existingQuote = res.myQuote
      quoteForm.value.remarks = existingQuote?.remarks || ''

      quoteForm.value.items = res.items.map(matItem => {
        const quotedItem = existingQuote?.items?.find(x => x.rfqItemId === matItem.itemId)
        return {
          rfqItemId: matItem.itemId,
          materialCode: matItem.materialCode,
          materialName: matItem.materialName,
          specifications: matItem.specifications,
          quantity: matItem.quantity,
          unit: matItem.unit,
          technicalRequirements: matItem.technicalRequirements,
          unitPrice: quotedItem?.unitPrice ?? 0,
          taxRate: quotedItem?.taxRate ?? 13,
          leadTimeDays: quotedItem?.leadTimeDays ?? 7,
          brand: quotedItem?.brand || '',
          remarks: quotedItem?.remarks || ''
        }
      })

      recalculateTotals()
    }
  } catch (err: any) {
    ElMessage.error(err.response?.data?.message || err.message || '加载询价详情失败')
  } finally {
    loading.value = false
  }
}

const handleSaveDraft = async () => {
  savingDraft.value = true
  try {
    recalculateTotals()
    const payload: SupplierQuoteDto = {
      currency: quoteForm.value.currency,
      totalTaxAmount: quoteForm.value.totalTaxAmount,
      totalAmount: quoteForm.value.totalAmount,
      remarks: quoteForm.value.remarks,
      status: 'Draft',
      items: quoteForm.value.items.map(x => ({
        rfqItemId: x.rfqItemId,
        unitPrice: x.unitPrice,
        taxRate: x.taxRate,
        leadTimeDays: x.leadTimeDays,
        brand: x.brand,
        remarks: x.remarks
      }))
    }
    await saveSupplierQuoteDraftApi(rfqId.value, payload)
    ElMessage.success('报价草稿暂存成功')
  } catch (err: any) {
    ElMessage.error(err.response?.data?.message || err.message || '草稿暂存失败')
  } finally {
    savingDraft.value = false
  }
}

const handleSubmitQuote = async () => {
  // 校验必须填写真实单价与交期
  for (const item of quoteForm.value.items) {
    if (!item.unitPrice || item.unitPrice <= 0) {
      ElMessage.warning(`请为物料【${item.materialName}】填写有效的未税单价（必须大于 0）`)
      return
    }
    if (!item.leadTimeDays || item.leadTimeDays < 1) {
      ElMessage.warning(`请为物料【${item.materialName}】填写承诺交货周期天数（至少 1 天）`)
      return
    }
  }

  try {
    await ElMessageBox.confirm(
      `本次含税总报价为 ${rfq.value.currency || 'CNY'} ${quoteForm.value.totalAmount.toFixed(2)}。提交后将向内部采购单位正式确认报价，是否确认提交？`,
      '正式报价确认',
      {
        confirmButtonText: '确认提交',
        cancelButtonText: '再核对一下',
        type: 'info'
      }
    )

    submitting.value = true
    recalculateTotals()
    const payload: SupplierQuoteDto = {
      currency: quoteForm.value.currency,
      totalTaxAmount: quoteForm.value.totalTaxAmount,
      totalAmount: quoteForm.value.totalAmount,
      remarks: quoteForm.value.remarks,
      status: 'Submitted',
      items: quoteForm.value.items.map(x => ({
        rfqItemId: x.rfqItemId,
        unitPrice: x.unitPrice,
        taxRate: x.taxRate,
        leadTimeDays: x.leadTimeDays,
        brand: x.brand,
        remarks: x.remarks
      }))
    }
    await submitSupplierQuoteApi(rfqId.value, payload)
    ElMessage.success('报价已成功提交给内部采购团队！')
    await loadDetail()
  } catch (action) {
    if (action !== 'cancel') {
      ElMessage.error('提交报价发生异常')
    }
  } finally {
    submitting.value = false
  }
}

const openRejectDialog = () => {
  rejectReason.value = ''
  rejectDialogVisible.value = true
}

const handleConfirmReject = async () => {
  if (!rejectReason.value.trim()) {
    ElMessage.warning('请填写放弃或拒绝本次报价的原因')
    return
  }
  rejecting.value = true
  try {
    await rejectSupplierRfqApi(rfqId.value, rejectReason.value.trim())
    ElMessage.success('已反馈放弃报价信息')
    rejectDialogVisible.value = false
    await loadDetail()
  } catch (err: any) {
    ElMessage.error(err.response?.data?.message || err.message || '操作失败')
  } finally {
    rejecting.value = false
  }
}

const formatStatus = (status: string) => {
  switch (status) {
    case 'Pending':
    case 'New': return '待响应报价'
    case 'Quoted':
    case 'Submitted': return '已提交报价'
    case 'Rejected': return '已放弃报价'
    case 'Expired': return '已过截止期'
    case 'Closed': return '询价已截止'
    case 'Awarded': return '已采纳中标'
    default: return status
  }
}

const getStatusTag = (status: string) => {
  switch (status) {
    case 'Pending':
    case 'New': return 'warning'
    case 'Quoted':
    case 'Submitted': return 'success'
    case 'Rejected': return 'danger'
    default: return 'info'
  }
}

const formatDate = (dateStr?: string) => {
  if (!dateStr) return '-'
  return dateStr.replace('T', ' ').substring(0, 16)
}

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

.remarks-text {
  color: #475569;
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
  align-items: flex-start;
  padding: 16px;
  background-color: #f8fafc;
  border-radius: 6px;
  border: 1px solid #e2e8f0;
}

.summary-left {
  flex: 1;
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

.text-muted {
  color: #94a3b8;
}
</style>
