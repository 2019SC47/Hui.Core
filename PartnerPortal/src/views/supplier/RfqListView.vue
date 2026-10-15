<template>
  <div class="rfq-list-container">
    <el-card class="box-card" shadow="never">
      <template #header>
        <div class="card-header">
          <div class="header-left">
            <el-icon class="header-icon"><Tickets /></el-icon>
            <div>
              <span class="title">询价单协同中心 (RFQ Center)</span>
              <span class="subtitle">查看受邀参与的采购询价单、核算物料成本并在截止日前提交报价</span>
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
              placeholder="单据编号 / 询价主题"
              clearable
              style="width: 220px;"
              @keyup.enter="handleSearch"
            />
          </el-form-item>
          <el-form-item label="单据状态">
            <el-select
              v-model="query.status"
              placeholder="全部状态"
              clearable
              style="width: 150px;"
              @change="handleSearch"
            >
              <el-option label="待报价 (Pending)" value="Pending" />
              <el-option label="已报价 (Quoted)" value="Quoted" />
              <el-option label="已拒绝 (Rejected)" value="Rejected" />
              <el-option label="已截止 (Expired)" value="Expired" />
              <el-option label="已评选 (Closed)" value="Closed" />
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
        :data="tableData"
        border
        stripe
        style="width: 100%"
        class="rfq-table"
      >
        <el-table-column prop="rfqNo" label="询价单号" width="170">
          <template #default="{ row }">
            <el-link type="primary" :underline="false" @click="goToDetail(row.rfqId)">
              <span class="rfq-no">{{ row.rfqNo }}</span>
            </el-link>
            <el-tag v-if="row.hasDraft" type="warning" size="small" effect="plain" class="draft-tag">
              草稿
            </el-tag>
          </template>
        </el-table-column>

        <el-table-column prop="title" label="询价标题" min-width="200" show-overflow-tooltip>
          <template #default="{ row }">
            <span class="rfq-title">{{ row.title }}</span>
          </template>
        </el-table-column>

        <el-table-column prop="itemCount" label="物料项数" width="100" align="center">
          <template #default="{ row }">
            <el-tag size="small" type="info">{{ row.itemCount || 0 }} 项</el-tag>
          </template>
        </el-table-column>

        <el-table-column prop="quoteDeadline" label="报价截止时间" width="180">
          <template #default="{ row }">
            <div :class="getDeadLineClass(row.quoteDeadline, row.status)">
              {{ formatDate(row.quoteDeadline) }}
              <div v-if="getDeadLineHint(row.quoteDeadline, row.status)" class="deadline-hint">
                {{ getDeadLineHint(row.quoteDeadline, row.status) }}
              </div>
            </div>
          </template>
        </el-table-column>

        <el-table-column prop="status" label="报价状态" width="120" align="center">
          <template #default="{ row }">
            <el-tag :type="getStatusTag(row.status)">
              {{ formatStatus(row.status) }}
            </el-tag>
          </template>
        </el-table-column>

        <el-table-column prop="totalAmount" label="已报总额" width="130" align="right">
          <template #default="{ row }">
            <span v-if="row.totalAmount !== undefined && row.totalAmount !== null" class="amount-text">
              {{ row.currency || 'CNY' }} {{ Number(row.totalAmount).toLocaleString('zh-CN', { minimumFractionDigits: 2 }) }}
            </span>
            <span v-else class="text-muted">-</span>
          </template>
        </el-table-column>

        <el-table-column prop="creationTime" label="收到时间" width="160">
          <template #default="{ row }">
            {{ formatDate(row.creationTime) }}
          </template>
        </el-table-column>

        <el-table-column label="协同操作" width="130" fixed="right" align="center">
          <template #default="{ row }">
            <el-button
              v-if="row.status === 'Pending' || row.status === 'New'"
              type="primary"
              size="small"
              @click="goToDetail(row.rfqId)"
            >
              在线报价
            </el-button>
            <el-button
              v-else
              type="default"
              size="small"
              @click="goToDetail(row.rfqId)"
            >
              查看详情
            </el-button>
          </template>
        </el-table-column>
      </el-table>

      <!-- 分页栏 -->
      <div class="pagination-footer">
        <el-pagination
          v-model:current-page="query.page"
          v-model:page-size="query.pageSize"
          :total="total"
          :page-sizes="[10, 20, 50, 100]"
          layout="total, sizes, prev, pager, next, jumper"
          @size-change="loadData"
          @current-change="loadData"
        />
      </div>
    </el-card>
  </div>
</template>

<script setup lang="ts">
import { ref, onMounted } from 'vue'
import { useRouter, useRoute } from 'vue-router'
import { ElMessage } from 'element-plus'
import { Tickets, Refresh, Search, Delete } from '@element-plus/icons-vue'
import { useCompanyStore } from '@/stores/company'
import { getSupplierRfqsApi, type SupplierRfqListItemDto, type SupplierRfqQuery } from '@/api/rfq'

const router = useRouter()
const route = useRoute()
const companyStore = useCompanyStore()

const loading = ref(false)
const tableData = ref<SupplierRfqListItemDto[]>([])
const total = ref(0)

const query = ref<SupplierRfqQuery>({
  page: 1,
  pageSize: 20,
  keyword: '',
  status: ''
})

const loadData = async () => {
  if (!companyStore.currentCompanyId) return
  loading.value = true
  try {
    const res = await getSupplierRfqsApi(query.value)
    if (res) {
      tableData.value = res.items || []
      total.value = res.totalCount || 0
    }
  } catch (err: any) {
    ElMessage.error(err.response?.data?.message || err.message || '加载询价单列表失败')
  } finally {
    loading.value = false
  }
}

const handleSearch = () => {
  query.value.page = 1
  loadData()
}

const handleReset = () => {
  query.value.keyword = ''
  query.value.status = ''
  query.value.page = 1
  loadData()
}

const goToDetail = (rfqId: string) => {
  router.push(`/supplier/rfq/${rfqId}`)
}

const formatStatus = (status: string) => {
  switch (status) {
    case 'Pending':
    case 'New':
      return '待响应报价'
    case 'Quoted':
    case 'Submitted':
      return '已提交报价'
    case 'Rejected':
      return '已放弃报价'
    case 'Expired':
      return '已过截止期'
    case 'Closed':
      return '询价已截止'
    case 'Awarded':
      return '已采纳中标'
    default:
      return status
  }
}

const getStatusTag = (status: string) => {
  switch (status) {
    case 'Pending':
    case 'New':
      return 'warning'
    case 'Quoted':
    case 'Submitted':
      return 'success'
    case 'Rejected':
      return 'danger'
    case 'Awarded':
      return 'success'
    default:
      return 'info'
  }
}

const formatDate = (dateStr?: string) => {
  if (!dateStr) return '-'
  return dateStr.replace('T', ' ').substring(0, 16)
}

const getDeadLineClass = (deadline?: string, status?: string) => {
  if (!deadline || status === 'Quoted' || status === 'Submitted') return ''
  const diff = new Date(deadline).getTime() - Date.now()
  if (diff < 0) return 'deadline-expired'
  if (diff < 24 * 3600 * 1000) return 'deadline-urgent'
  return ''
}

const getDeadLineHint = (deadline?: string, status?: string) => {
  if (!deadline || status === 'Quoted' || status === 'Submitted') return ''
  const diff = new Date(deadline).getTime() - Date.now()
  if (diff < 0) return '已逾期'
  const hours = Math.floor(diff / (3600 * 1000))
  if (hours < 24) return `剩余 ${hours} 小时截止`
  const days = Math.floor(hours / 24)
  if (days <= 3) return `剩余 ${days} 天`
  return ''
}

onMounted(() => {
  if (route.query.status) {
    query.value.status = route.query.status as string
  }
  loadData()
})
</script>

<style scoped>
.rfq-list-container {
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

.rfq-no {
  font-weight: 600;
  color: #2563eb;
}

.draft-tag {
  margin-left: 6px;
}

.rfq-title {
  font-weight: 500;
  color: #1e293b;
}

.amount-text {
  font-family: Consolas, monospace;
  font-weight: 600;
  color: #059669;
}

.text-muted {
  color: #94a3b8;
}

.deadline-expired {
  color: #dc2626;
  font-weight: 600;
}

.deadline-urgent {
  color: #d97706;
  font-weight: 600;
}

.deadline-hint {
  font-size: 11px;
}

.pagination-footer {
  margin-top: 20px;
  display: flex;
  justify-content: flex-end;
}
</style>
