<template>
  <div class="po-list-container">
    <el-card class="box-card" shadow="never">
      <template #header>
        <div class="card-header">
          <div class="header-left">
            <el-icon class="header-icon"><Goods /></el-icon>
            <div>
              <span class="title">采购订单协同中心 (PO Center)</span>
              <span class="subtitle">查看本企业已生效的采购订单与行交付进度，作为发货与对账依据</span>
            </div>
          </div>
          <div class="header-right">
            <el-button :icon="Refresh" @click="loadData">刷新列表</el-button>
          </div>
        </div>
      </template>

      <!-- 筛选工具栏 -->
      <div class="filter-toolbar">
        <el-form :inline="true" :model="query">
          <el-form-item label="关键字">
            <el-input
              v-model="query.keyword"
              placeholder="按订单号搜索"
              clearable
              style="width: 220px;"
              @keyup.enter="handleSearch"
              @clear="handleSearch"
            />
          </el-form-item>
          <el-form-item label="履约状态">
            <el-select
              v-model="query.status"
              placeholder="全部状态"
              clearable
              style="width: 190px;"
              @change="handleSearch"
            >
              <el-option v-for="opt in statusOptions" :key="opt.value" :label="opt.label" :value="opt.value" />
            </el-select>
          </el-form-item>
          <el-form-item>
            <el-button type="primary" :icon="Search" @click="handleSearch">查询</el-button>
            <el-button :icon="Delete" @click="handleReset">重置</el-button>
          </el-form-item>
        </el-form>
      </div>

      <!-- 表格数据 -->
      <el-table
        v-loading="loading"
        :data="rows"
        border
        stripe
        style="width: 100%"
        class="po-table"
        :empty-text="emptyText"
      >
        <el-table-column prop="orderNo" label="订单号" width="190">
          <template #default="{ row }">
            <el-link type="primary" :underline="false" @click="goToDetail(row.id)">
              <span class="po-no">{{ row.orderNo }}</span>
            </el-link>
          </template>
        </el-table-column>

        <el-table-column prop="supplierName" label="供应商名称" min-width="180" show-overflow-tooltip />

        <el-table-column prop="status" label="履约状态" width="130" align="center">
          <template #default="{ row }">
            <el-tag :type="getStatusTag(row.status)" effect="plain">
              {{ formatStatus(row.status) }}
            </el-tag>
          </template>
        </el-table-column>

        <el-table-column prop="revision" label="版次" width="80" align="center">
          <template #default="{ row }">
            <span>v{{ row.revision }}</span>
          </template>
        </el-table-column>

        <el-table-column prop="currencyCode" label="币种" width="80" align="center" />

        <el-table-column prop="orderDate" label="下单日期" width="110" align="center">
          <template #default="{ row }">
            {{ formatDateOnly(row.orderDate) }}
          </template>
        </el-table-column>

        <el-table-column prop="expectedDate" label="期望交付" width="110" align="center">
          <template #default="{ row }">
            {{ formatDateOnly(row.expectedDate) }}
          </template>
        </el-table-column>

        <el-table-column prop="approvedAt" label="生效时间" width="160">
          <template #default="{ row }">
            {{ formatDate(row.approvedAt) }}
          </template>
        </el-table-column>

        <el-table-column label="操作" width="100" fixed="right" align="center">
          <template #default="{ row }">
            <el-button type="default" size="small" @click="goToDetail(row.id)">查看详情</el-button>
          </template>
        </el-table-column>
      </el-table>

      <!-- 分页栏：分页在服务端完成，total 用后端返回的总数 -->
      <div class="pagination-footer">
        <el-pagination
          v-model:current-page="page"
          v-model:page-size="pageSize"
          :total="totalCount"
          :page-sizes="[10, 20, 50, 100]"
          layout="total, sizes, prev, pager, next, jumper"
          @current-change="loadData"
          @size-change="handleSizeChange"
        />
      </div>
    </el-card>
  </div>
</template>

<script setup lang="ts">
import { ref, computed, onMounted, watch } from 'vue'
import { useRouter } from 'vue-router'
import { Goods, Refresh, Search, Delete } from '@element-plus/icons-vue'
import { useCompanyStore } from '@/stores/company'
import { isStaleCompanyError } from '@/api/http'
import {
  getPurchaseOrdersApi,
  PURCHASE_ORDER_VISIBLE_STATUSES,
  type PartnerPurchaseOrderListDto
} from '@/api/purchaseOrder'

const router = useRouter()
const companyStore = useCompanyStore()

const loading = ref(false)
const rows = ref<PartnerPurchaseOrderListDto[]>([])
const totalCount = ref(0)

const page = ref(1)
const pageSize = ref(20)
const query = ref({
  keyword: '',
  status: ''
})

let loadSeq = 0

const statusOptions = [
  { value: 'OPEN', label: '待交付 (Open)' },
  { value: 'PARTIALLY_RECEIVED', label: '部分收货 (Partially Received)' },
  { value: 'RECEIVED', label: '已收货完成 (Received)' }
]

// 状态筛选只接受服务端白名单内的值，异常值不作为查询条件下发
const activeStatus = computed(() =>
  (PURCHASE_ORDER_VISIBLE_STATUSES as readonly string[]).includes(query.value.status)
    ? query.value.status
    : undefined
)

const hasFilters = computed(() => Boolean(query.value.keyword.trim() || query.value.status))

const emptyText = computed(() => {
  if (hasFilters.value) return '没有找到符合条件的采购订单，可调整关键字或状态后重试'
  return '当前企业暂无可见采购订单'
})

const loadData = async () => {
  const companyId = companyStore.currentCompanyId
  if (!companyId) {
    rows.value = []
    totalCount.value = 0
    return
  }
  const seq = ++loadSeq
  loading.value = true
  try {
    const res = await getPurchaseOrdersApi({
      pageIndex: page.value,
      pageSize: pageSize.value,
      // keyword 由服务端按订单号过滤
      keyword: query.value.keyword.trim() || undefined,
      status: activeStatus.value
    })
    if (seq !== loadSeq || companyStore.currentCompanyId !== companyId) return
    rows.value = res?.items || []
    totalCount.value = res?.totalCount || 0
  } catch (err: unknown) {
    // 错误提示已由请求层统一处理，这里只丢弃迟到响应并保留空态
    if (isStaleCompanyError(err) || seq !== loadSeq) return
    rows.value = []
    totalCount.value = 0
  } finally {
    if (seq === loadSeq) loading.value = false
  }
}

const handleSearch = () => {
  // 筛选条件变化后回第 1 页，避免停在已被筛空的页码
  page.value = 1
  loadData()
}

const handleReset = () => {
  query.value.keyword = ''
  query.value.status = ''
  page.value = 1
  loadData()
}

const handleSizeChange = () => {
  page.value = 1
  loadData()
}

const goToDetail = (orderId: string) => {
  router.push(`/supplier/purchase-orders/${orderId}`)
}

const formatStatus = (status: string) => {
  switch (status) {
    case 'OPEN': return '待交付'
    case 'PARTIALLY_RECEIVED': return '部分收货'
    case 'RECEIVED': return '已收货完成'
    default: return status || '-'
  }
}

const getStatusTag = (status: string) => {
  switch (status) {
    case 'OPEN': return 'primary'
    case 'PARTIALLY_RECEIVED': return 'warning'
    case 'RECEIVED': return 'success'
    default: return 'info'
  }
}

const formatDate = (dateStr?: string) => {
  if (!dateStr) return '-'
  return dateStr.replace('T', ' ').substring(0, 16)
}

const formatDateOnly = (dateStr?: string) => {
  if (!dateStr) return '-'
  return dateStr.substring(0, 10)
}

watch(() => companyStore.currentCompanyId, () => {
  rows.value = []
  totalCount.value = 0
  page.value = 1
  loadData()
})

onMounted(() => {
  loadData()
})
</script>

<style scoped>
.po-list-container {
  max-width: 1200px;
  margin: 0 auto;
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
  gap: 12px;
}

.header-icon {
  font-size: 26px;
  color: #2563eb;
}

.title {
  font-size: 16px;
  font-weight: 600;
  color: #0f172a;
  display: block;
}

.subtitle {
  font-size: 12px;
  color: #64748b;
  display: block;
  margin-top: 2px;
}

.filter-toolbar {
  margin-bottom: 16px;
  padding: 12px 16px 0;
  background-color: #f8fafc;
  border-radius: 6px;
}

.po-no {
  font-weight: 600;
  color: #2563eb;
}

.pagination-footer {
  margin-top: 20px;
  display: flex;
  justify-content: flex-end;
}
</style>
