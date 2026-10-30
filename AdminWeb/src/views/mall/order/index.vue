<template>
  <div class="mall-order-container">
    <div class="page-header">
      <div class="header-info">
        <h2 class="page-title">商城订单履约与支付台账</h2>
        <p class="page-desc">支付核销、物流发货、订单快照全链路</p>
      </div>
      <div class="header-actions">
        <el-button :icon="Download" @click="handleExport">导出订单</el-button>
        <GridColumnSetting grid-key="mall-order" v-model:columns="tableColumns" />
      </div>
    </div>

    <el-card shadow="never" class="search-card">
      <el-form :inline="true" :model="queryForm" class="search-form">
        <el-form-item label="订单编号">
          <el-input
            v-model="queryForm.orderNo"
            placeholder="搜索订单编号"
            clearable
            style="width: 200px;"
            @keyup.enter="handleSearch"
          />
        </el-form-item>
        <el-form-item label="订单状态">
          <el-select v-model="queryForm.orderStatus" placeholder="全部状态" clearable style="width: 130px;">
            <el-option label="待支付 (10)" :value="10" />
            <el-option label="待发货 (20)" :value="20" />
            <el-option label="已发货 (30)" :value="30" />
            <el-option label="已完成 (40)" :value="40" />
            <el-option label="已取消 (90)" :value="90" />
          </el-select>
        </el-form-item>
        <el-form-item label="支付状态">
          <el-select v-model="queryForm.paymentStatus" placeholder="全部状态" clearable style="width: 130px;">
            <el-option label="未支付 (0)" :value="0" />
            <el-option label="定金已付 (1)" :value="1" />
            <el-option label="全额已付 (2)" :value="2" />
            <el-option label="已退款 (9)" :value="9" />
          </el-select>
        </el-form-item>
        <el-form-item>
          <el-button type="primary" :icon="Search" @click="handleSearch">查询</el-button>
          <el-button :icon="Refresh" @click="handleReset">重置</el-button>
        </el-form-item>
      </el-form>
    </el-card>

    <el-card shadow="never" class="table-card">
      <el-table v-loading="loading" :data="orderList" border stripe style="width: 100%;">
        <el-table-column v-if="isColVisible('orderNo')" prop="orderNo" label="订单编号" min-width="160">
          <template #default="{ row }">
            <span class="order-no-text">{{ (row as any).orderNo }}</span>
          </template>
        </el-table-column>

        <el-table-column v-if="isColVisible('goods')" label="商品摘要" min-width="220">
          <template #default="{ row }">
            <div v-if="(row as any).items && (row as any).items.length" class="order-goods-cell">
              <el-image
                v-if="(row as any).items[0].cover"
                :src="(row as any).items[0].cover"
                fit="cover"
                style="width: 40px; height: 40px; border-radius: var(--pems-radius-sm); flex-shrink: 0;"
              />
              <div class="goods-info">
                <span class="name">{{ (row as any).items[0].productName }}</span>
                <span class="spec">{{ (row as any).items[0].skuName }} × {{ (row as any).items[0].quantity }}</span>
              </div>
              <el-tag v-if="(row as any).items.length > 1" size="small" type="info">共{{ (row as any).items.length }}款</el-tag>
            </div>
            <span v-else class="text-muted">无明细</span>
          </template>
        </el-table-column>

        <el-table-column v-if="isColVisible('amount')" label="金额与优惠" width="160">
          <template #default="{ row }">
            <div class="amount-cell">
              <div class="payable">应付: <strong>￥{{ (row as any).payableAmount.toFixed(2) }}</strong></div>
              <div class="total-origin">
                原价: ￥{{ (row as any).originalAmount.toFixed(2) }}
                <span v-if="(row as any).memberDiscountAmount > 0" class="discount">(-￥{{ (row as any).memberDiscountAmount.toFixed(2) }})</span>
              </div>
            </div>
          </template>
        </el-table-column>

        <el-table-column v-if="isColVisible('paymentStatus')" label="支付状态" width="110" align="center">
          <template #default="{ row }">
            <el-tag size="small" :type="getPaymentTagType((row as any).paymentStatus)">
              {{ getPaymentStatusText((row as any).paymentStatus) }}
            </el-tag>
          </template>
        </el-table-column>

        <el-table-column v-if="isColVisible('orderStatus')" label="履约状态" width="110" align="center">
          <template #default="{ row }">
            <el-tag size="small" :type="getOrderTagType((row as any).orderStatus)" effect="plain">
              {{ getOrderStatusText((row as any).orderStatus) }}
            </el-tag>
          </template>
        </el-table-column>

        <el-table-column v-if="isColVisible('createdAt')" prop="createdAt" label="下单时间" width="165" align="center" />

        <el-table-column label="操作" width="220" align="center" fixed="right">
          <template #default="{ row }">
            <el-button link type="primary" size="small" @click="handleOpenDetail(row as any)">详情</el-button>
            <el-button
              v-if="(row as any).paymentStatus === 0"
              link
              type="warning"
              size="small"
              @click="handleOpenConfirmPay(row as any)"
            >
              人工核款
            </el-button>
            <el-button
              v-if="(row as any).orderStatus === 20"
              link
              type="success"
              size="small"
              @click="handleOpenShip(row as any)"
            >
              发货
            </el-button>
          </template>
        </el-table-column>
        <template #empty>
          <ErrorState v-if="loadError" @retry="fetchData" />
          <EmptyState v-else description="暂无商城订单数据" />
        </template>
      </el-table>

      <PaginationBar
        :page-index="pagination.pageIndex"
        :page-size="pagination.pageSize"
        :total="totalCount"
        @change="handlePageChange"
        @refresh="fetchData"
      />
    </el-card>

    <!-- 订单详情抽屉 -->
    <el-drawer v-model="detailDrawerVisible" title="订单全流程详情快照" size="680px">
      <p v-if="detailLoading" class="order-detail-status">正在打开订单详情</p>
      <ErrorState
        v-else-if="detailError"
        description="暂时无法打开这张订单的详情"
        @retry="retryOrderDetail"
      />
      <div v-else-if="currentDetail" class="order-detail-wrap">
        <el-descriptions title="基础信息" :column="2" border size="small">
          <el-descriptions-item label="订单编号">{{ currentDetail.orderNo }}</el-descriptions-item>
          <el-descriptions-item label="下单时间">{{ currentDetail.createdAt }}</el-descriptions-item>
          <el-descriptions-item label="订单状态">
            <el-tag size="small" :type="getOrderTagType(currentDetail.orderStatus)">
              {{ getOrderStatusText(currentDetail.orderStatus) }}
            </el-tag>
          </el-descriptions-item>
          <el-descriptions-item label="支付状态">
            <el-tag size="small" :type="getPaymentTagType(currentDetail.paymentStatus)">
              {{ getPaymentStatusText(currentDetail.paymentStatus) }}
            </el-tag>
          </el-descriptions-item>
          <el-descriptions-item label="用户会员级别">{{ currentDetail.memberLevel }} (折扣率: {{ currentDetail.memberDiscountRate }})</el-descriptions-item>
          <el-descriptions-item label="实付金额">
            <strong style="color: var(--el-color-danger);">￥{{ currentDetail.paidAmount.toFixed(2) }}</strong>
          </el-descriptions-item>
        </el-descriptions>

        <el-descriptions title="收货与物流信息" :column="1" border size="small" style="margin-top: 16px;">
          <el-descriptions-item label="收货人">{{ currentDetail.receiverName }} ({{ currentDetail.receiverPhone }})</el-descriptions-item>
          <el-descriptions-item label="收件地址">{{ currentDetail.receiverAddress }}</el-descriptions-item>
          <el-descriptions-item label="物流配送">
            <div v-if="currentDetail.delivery" class="delivery-box">
              <span>快递承运: <strong>{{ currentDetail.delivery.company }}</strong></span>
              <span>单号: <code>{{ currentDetail.delivery.trackingNo }}</code></span>
              <span class="text-muted">发货于: {{ currentDetail.delivery.shippedAt }}</span>
            </div>
            <span v-else class="text-muted">尚未发货或无物流单号</span>
          </el-descriptions-item>
          <el-descriptions-item v-if="currentDetail.remark" label="买家留言">
            {{ currentDetail.remark }}
          </el-descriptions-item>
        </el-descriptions>

        <div class="goods-detail-section" style="margin-top: 16px;">
          <h4 class="section-title">购买商品清单</h4>
          <el-table :data="currentDetail.items" border size="small" style="width: 100%;">
            <el-table-column label="商品封面" width="70" align="center">
              <template #default="{ row }">
                <el-image v-if="row.cover" :src="row.cover" fit="cover" style="width: 36px; height: 36px; border-radius: var(--pems-radius-sm);" />
              </template>
            </el-table-column>
            <el-table-column prop="productName" label="商品名称" min-width="150" />
            <el-table-column prop="skuName" label="规格型号" min-width="130" />
            <el-table-column prop="payUnitPrice" label="单价" width="85" align="right">
              <template #default="{ row }">￥{{ row.payUnitPrice.toFixed(2) }}</template>
            </el-table-column>
            <el-table-column prop="quantity" label="数量" width="60" align="center" />
            <el-table-column prop="totalAmount" label="小计" width="90" align="right">
              <template #default="{ row }">￥{{ row.totalAmount.toFixed(2) }}</template>
            </el-table-column>
          </el-table>
        </div>
      </div>
    </el-drawer>

    <!-- 人工核验确认支付弹窗 -->
    <el-dialog v-model="confirmPayDialogVisible" title="人工确认支付 / 线下核款" width="460px">
      <el-form label-position="top">
        <el-form-item label="订单编号">
          <el-input :model-value="targetOrder?.orderNo" disabled />
        </el-form-item>
        <el-form-item label="支付渠道" required>
          <el-select v-model="payForm.provider" style="width: 100%;">
            <el-option label="线下对公/转账核实 (manual)" value="manual" />
            <el-option label="微信支付凭据 (wechat)" value="wechat" />
            <el-option label="支付宝凭据 (alipay)" value="alipay" />
          </el-select>
        </el-form-item>
        <el-form-item label="外部流水交易号 (可选)">
          <el-input v-model="payForm.transactionNo" placeholder="银行流水号或三方支付订单号" />
        </el-form-item>
        <el-form-item label="确认核收金额 (元)" required>
          <el-input-number v-model="payForm.amount" :min="0.01" :precision="2" style="width: 100%;" />
        </el-form-item>
      </el-form>
      <template #footer>
        <el-button @click="confirmPayDialogVisible = false">取消</el-button>
        <el-button type="primary" :loading="paySubmitting" @click="submitConfirmPay">确认到账</el-button>
      </template>
    </el-dialog>

    <!-- 订单发货弹窗 -->
    <el-dialog v-model="shipDialogVisible" title="订单履约发货" width="460px">
      <el-form label-position="top">
        <el-form-item label="订单编号">
          <el-input :model-value="targetOrder?.orderNo" disabled />
        </el-form-item>
        <el-form-item label="物流承运商" required>
          <el-select
            v-model="shipForm.deliveryCompanyId"
            :loading="deliveryCompaniesLoading"
            placeholder="请选择物流承运商"
            style="width: 100%;"
          >
            <el-option
              v-for="company in deliveryCompanies"
              :key="company.id"
              :label="company.name"
              :value="company.id"
            />
          </el-select>
          <p v-if="deliveryCompaniesError" class="ship-company-hint ship-company-hint--error">
            承运商列表没有加载成功，发货前选不到物流公司。
            <el-button link type="primary" size="small" @click="fetchDeliveryCompanies">重新加载</el-button>
          </p>
          <p v-else-if="!deliveryCompaniesLoading && deliveryCompanies.length === 0" class="ship-company-hint">
            还没有可用的物流承运商，请先在「物流与地区主数据」中新增并启用。
          </p>
        </el-form-item>
        <el-form-item label="快递运单号" required>
          <el-input v-model="shipForm.trackingNo" placeholder="请输入物流快递单号" />
        </el-form-item>
      </el-form>
      <template #footer>
        <el-button @click="shipDialogVisible = false">取消</el-button>
        <el-button type="primary" :loading="shipSubmitting" @click="submitShip">确认发货</el-button>
      </template>
    </el-dialog>
  </div>
</template>

<script setup lang="ts">
import { useRoute } from 'vue-router'
import { ref, reactive, onMounted } from 'vue'
import { Search, Refresh, Download } from '@element-plus/icons-vue'
import { ElMessage } from 'element-plus'
import { exportToCsv } from '@/utils/export'
import type { GridColumnItem } from '@/components/common/GridColumnSetting.vue'
import PaginationBar from '@/components/common/PaginationBar.vue'
import {
  getMallOrdersApi,
  getMallOrderDetailApi,
  confirmMallOrderPaymentApi,
  shipMallOrderApi,
  getMallDeliveryCompaniesApi,
  type MallOrderItem,
  type MallOrderDetail,
  type MallOrderQueryParams,
  type MallDeliveryCompanyItem
} from '@/api/mall'

const loading = ref(false)
const loadError = ref(false)
const orderList = ref<MallOrderItem[]>([])
const totalCount = ref(0)

// 表格动态列设置
const tableColumns = ref<GridColumnItem[]>([
  { prop: 'orderNo', label: '订单编号', visible: true },
  { prop: 'goods', label: '商品摘要', visible: true },
  { prop: 'amount', label: '金额与优惠', visible: true },
  { prop: 'paymentStatus', label: '支付状态', visible: true },
  { prop: 'orderStatus', label: '履约状态', visible: true },
  { prop: 'createdAt', label: '下单时间', visible: true }
])

function isColVisible(prop: string): boolean {
  const item = tableColumns.value.find(c => c.prop === prop)
  return item ? item.visible !== false : true
}

function handleExport() {
  if (!orderList.value.length) {
    ElMessage.warning('暂无订单可导出')
    return
  }
  exportToCsv(
    orderList.value,
    [
      { prop: 'orderNo', label: '订单编号' },
      {
        prop: 'items',
        label: '商品摘要',
        formatter: (_, row) => (row.items && row.items[0] ? `${row.items[0].productName} (${row.items[0].skuName})` : '-')
      },
      { prop: 'originalAmount', label: '商品原价(元)' },
      { prop: 'memberDiscountAmount', label: '会员优惠(元)' },
      { prop: 'payableAmount', label: '实付金额(元)' },
      {
        prop: 'paymentStatus',
        label: '支付状态',
        formatter: val => getPaymentStatusText(val)
      },
      {
        prop: 'orderStatus',
        label: '订单状态',
        formatter: val => getOrderStatusText(val)
      },
      { prop: 'createdAt', label: '下单时间' }
    ],
    '商城订单列表'
  )
  ElMessage.success('订单列表导出成功')
}

const route = useRoute()
const queryForm = reactive<MallOrderQueryParams>({
  orderNo: '',
  orderStatus: route.query.orderStatus ? Number(route.query.orderStatus) : undefined,
  paymentStatus: undefined
})

const pagination = reactive({
  pageIndex: 1,
  pageSize: 20
})

// 详情抽屉
const detailDrawerVisible = ref(false)
const currentDetail = ref<MallOrderDetail | null>(null)

// 人工核销
const targetOrder = ref<MallOrderItem | null>(null)
const confirmPayDialogVisible = ref(false)
const paySubmitting = ref(false)
const payForm = reactive({
  provider: 'manual',
  transactionNo: '',
  amount: 0
})

// 发货弹窗
const shipDialogVisible = ref(false)
const shipSubmitting = ref(false)
const shipForm = reactive({
  deliveryCompanyId: '',
  trackingNo: ''
})

// 承运商来自主数据；Core 的发货校验只认启用中的物流公司，停用项不进下拉
const deliveryCompanies = ref<MallDeliveryCompanyItem[]>([])
const deliveryCompaniesLoading = ref(false)
const deliveryCompaniesError = ref(false)

async function fetchDeliveryCompanies() {
  deliveryCompaniesLoading.value = true
  deliveryCompaniesError.value = false
  try {
    deliveryCompanies.value = (await getMallDeliveryCompaniesApi()).filter((company) => company.enabled)
  } catch {
    deliveryCompaniesError.value = true
  } finally {
    deliveryCompaniesLoading.value = false
  }
}

function getPaymentStatusText(status: number) {
  switch (status) {
    case 0: return '未支付'
    case 1: return '定金已付'
    case 2: return '已全额支付'
    case 9: return '已退款'
    default: return '未知'
  }
}

function getPaymentTagType(status: number) {
  switch (status) {
    case 0: return 'info'
    case 1: return 'warning'
    case 2: return 'success'
    case 9: return 'danger'
    default: return 'info'
  }
}

function getOrderStatusText(status: number) {
  switch (status) {
    case 10: return '待支付'
    case 20: return '待发货'
    case 30: return '已发货'
    case 40: return '已完成'
    case 90: return '已取消'
    default: return '进行中'
  }
}

function getOrderTagType(status: number) {
  switch (status) {
    case 10: return 'warning'
    case 20: return 'primary'
    case 30: return 'success'
    case 40: return 'info'
    case 90: return 'danger'
    default: return 'info'
  }
}

/** 查询与翻页比请求快时，先发出的列表可能后到，用票号丢弃旧页 */
let loadTicket = 0

async function fetchData(options?: { background?: boolean }) {
  const ticket = ++loadTicket
  const background = options?.background === true
  if (!background) {
    loading.value = true
    loadError.value = false
  }
  try {
    const res = await getMallOrdersApi({
      ...queryForm,
      pageIndex: pagination.pageIndex,
      pageSize: pagination.pageSize
    })
    if (ticket !== loadTicket) return
    orderList.value = res.items
    totalCount.value = res.totalCount
    if (background) loadError.value = false
  } catch {
    if (ticket === loadTicket && !background) loadError.value = true
  } finally {
    if (ticket === loadTicket) loading.value = false
  }
}

function handleSearch() {
  pagination.pageIndex = 1
  fetchData()
}

function handlePageChange(page: { pageIndex: number; pageSize: number }) {
  pagination.pageIndex = page.pageIndex
  pagination.pageSize = page.pageSize
  fetchData()
}

function handleReset() {
  queryForm.orderNo = ''
  queryForm.orderStatus = undefined
  queryForm.paymentStatus = undefined
  pagination.pageIndex = 1
  fetchData()
}

/** 连续打开不同订单时，先发出的详情请求可能后到，用票号丢弃旧详情 */
let detailTicket = 0
const detailLoading = ref(false)
const detailError = ref(false)
const detailOrderId = ref<string | null>(null)

async function loadOrderDetail(orderId: string) {
  const ticket = ++detailTicket
  detailOrderId.value = orderId
  currentDetail.value = null
  detailError.value = false
  detailLoading.value = true
  detailDrawerVisible.value = true
  try {
    const detail = await getMallOrderDetailApi(orderId)
    if (ticket !== detailTicket) return
    currentDetail.value = detail
  } catch {
    if (ticket === detailTicket) detailError.value = true
  } finally {
    if (ticket === detailTicket) detailLoading.value = false
  }
}

function handleOpenDetail(row: MallOrderItem) {
  void loadOrderDetail(row.id)
}

function retryOrderDetail() {
  if (detailOrderId.value) void loadOrderDetail(detailOrderId.value)
}

// 打开确认支付
function handleOpenConfirmPay(row: MallOrderItem) {
  targetOrder.value = row
  payForm.provider = 'manual'
  payForm.transactionNo = ''
  payForm.amount = row.payableAmount
  confirmPayDialogVisible.value = true
}

async function submitConfirmPay() {
  if (!targetOrder.value || paySubmitting.value) return
  paySubmitting.value = true
  try {
    await confirmMallOrderPaymentApi(targetOrder.value.id, {
      provider: payForm.provider,
      transactionNo: payForm.transactionNo || undefined,
      amount: payForm.amount
    })
    ElMessage.success('人工核款确认成功！订单状态已变更为待发货')
    confirmPayDialogVisible.value = false
    fetchData({ background: true })
  } catch {
    // 拒绝文案由请求层统一提示；保留弹窗让操作员核对金额或流水号
  } finally {
    paySubmitting.value = false
  }
}

// 打开立即发货
function handleOpenShip(row: MallOrderItem) {
  targetOrder.value = row
  shipForm.deliveryCompanyId = ''
  shipForm.trackingNo = ''
  shipDialogVisible.value = true
}

async function submitShip() {
  if (!targetOrder.value || shipSubmitting.value) return
  if (!shipForm.deliveryCompanyId) {
    ElMessage.warning('请选择物流承运商')
    return
  }
  if (!shipForm.trackingNo.trim()) {
    ElMessage.warning('请输入运单号')
    return
  }
  shipSubmitting.value = true
  try {
    await shipMallOrderApi(targetOrder.value.id, {
      deliveryCompanyId: shipForm.deliveryCompanyId,
      trackingNo: shipForm.trackingNo.trim()
    })
    ElMessage.success('发货成功！运单号已绑定')
    shipDialogVisible.value = false
    fetchData({ background: true })
  } catch {
    // 承运商或运单号被拒时保留弹窗，提示交给请求层
  } finally {
    shipSubmitting.value = false
  }
}

onMounted(() => {
  fetchData()
  fetchDeliveryCompanies()
})
</script>

<style scoped lang="scss">
.mall-order-container {
  display: flex;
  flex-direction: column;
  gap: 16px;

  .search-card {
    :deep(.el-card__body) {
      padding-bottom: 2px;
    }
  }

  .ship-company-hint {
    margin: 6px 0 0;
    font-size: 12px;
    line-height: 1.5;
    color: var(--el-text-color-secondary);
  }

  .ship-company-hint--error {
    color: var(--el-color-danger);
  }

  .order-detail-status {
    margin: 24px 0;
    text-align: center;
    color: var(--el-text-color-secondary);
  }

  .table-card {
    .order-no-text {
      font-family: monospace;
      font-weight: 600;
      color: var(--el-color-primary);
    }

    .order-goods-cell {
      display: flex;
      align-items: center;
      gap: 8px;

      .goods-info {
        display: flex;
        flex-direction: column;
        line-height: 1.3;

        .name {
          font-size: 13px;
          font-weight: 500;
        }

        .spec {
          font-size: 11px;
          color: var(--el-text-color-secondary);
        }
      }
    }

    .amount-cell {
      display: flex;
      flex-direction: column;
      font-size: 12px;

      .payable strong {
        color: var(--el-color-danger);
      }

      .total-origin {
        font-size: 11px;
        color: var(--el-text-color-secondary);

        .discount {
          color: var(--el-color-success);
          margin-left: 2px;
        }
      }
    }

    .pagination-container {
      margin-top: 16px;
      display: flex;
      justify-content: flex-end;
    }
  }

  .order-detail-wrap {
    .section-title {
      font-size: 14px;
      margin: 12px 0 8px 0;
      color: var(--el-text-color-primary);
    }

    .delivery-box {
      display: flex;
      flex-direction: column;
      gap: 4px;
      font-size: 12px;

      code {
        background-color: var(--el-fill-color-light);
        padding: 2px 4px;
        border-radius: var(--pems-radius-sm);
      }
    }
  }

  .text-muted {
    font-size: 11px;
    color: var(--el-text-color-placeholder);
  }
}
</style>
