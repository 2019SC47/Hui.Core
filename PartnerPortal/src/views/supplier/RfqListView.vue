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
            />
          </el-form-item>
          <el-form-item label="单据状态">
            <el-select
              v-model="query.status"
              placeholder="全部状态"
              clearable
              style="width: 170px;"
            >
              <el-option label="待响应 (Pending)" value="Pending" />
              <el-option label="已提交报价 (Submitted)" value="Submitted" />
              <el-option label="已存草稿 (Draft)" value="Draft" />
              <el-option label="已放弃报价 (Declined)" value="Declined" />
            </el-select>
          </el-form-item>
          <el-form-item>
            <el-button :icon="Delete" @click="handleReset">重置</el-button>
          </el-form-item>
        </el-form>
      </div>

      <!-- 表格数据 -->
      <el-table
        v-loading="loading"
        :data="paginatedData"
        border
        stripe
        style="width: 100%"
        class="rfq-table"
      >
        <el-table-column prop="inquiryNo" label="询价单号" width="180">
          <template #default="{ row }">
            <el-link type="primary" :underline="false" @click="goToDetail(row.inquiryId)">
              <span class="rfq-no">{{ row.inquiryNo }}</span>
            </el-link>
            <el-tag
              v-if="row.quotationStatus === 'Draft'"
              type="warning"
              size="small"
              effect="plain"
              class="draft-tag"
            >
              草稿
            </el-tag>
          </template>
        </el-table-column>

        <el-table-column prop="title" label="询价标题" min-width="220" show-overflow-tooltip>
          <template #default="{ row }">
            <span class="rfq-title">{{ row.title }}</span>
          </template>
        </el-table-column>

        <el-table-column prop="quoteDeadlineAt" label="报价截止时间" width="180">
          <template #default="{ row }">
            <div :class="getDeadLineClass(row.quoteDeadlineAt, row)">
              {{ formatDate(row.quoteDeadlineAt) }}
              <div v-if="getDeadLineHint(row.quoteDeadlineAt, row)" class="deadline-hint">
                {{ getDeadLineHint(row.quoteDeadlineAt, row) }}
              </div>
            </div>
          </template>
        </el-table-column>

        <el-table-column label="协同响应状态" width="140" align="center">
          <template #default="{ row }">
            <el-tag :type="getStatusTag(row)">
              {{ formatStatus(row) }}
            </el-tag>
          </template>
        </el-table-column>

        <el-table-column prop="quotationVersionNo" label="报价版本" width="100" align="center">
          <template #default="{ row }">
            <span v-if="row.quotationVersionNo">v{{ row.quotationVersionNo }}</span>
            <span v-else class="text-muted">-</span>
          </template>
        </el-table-column>

        <el-table-column prop="publishedAt" label="接收时间" width="160">
          <template #default="{ row }">
            {{ formatDate(row.publishedAt) }}
          </template>
        </el-table-column>

        <el-table-column label="协同操作" width="130" fixed="right" align="center">
          <template #default="{ row }">
            <el-button
              v-if="row.responseStatus === 'Pending' || row.quotationStatus === 'Draft'"
              type="primary"
              size="small"
              @click="goToDetail(row.inquiryId)"
            >
              {{ row.quotationStatus === 'Draft' ? '继续报价' : '在线报价' }}
            </el-button>
            <el-button
              v-else
              type="default"
              size="small"
              @click="goToDetail(row.inquiryId)"
            >
              查看详情
            </el-button>
          </template>
        </el-table-column>
      </el-table>

      <!-- 分页栏 -->
      <div class="pagination-footer">
        <el-pagination
          v-model:current-page="page"
          v-model:page-size="pageSize"
          :total="filteredData.length"
          :page-sizes="[10, 20, 50, 100]"
          layout="total, sizes, prev, pager, next, jumper"
        />
      </div>
    </el-card>
  </div>
</template>

<script setup lang="ts">
import { ref, computed, onMounted, watch } from 'vue'
import { useRouter, useRoute } from 'vue-router'
import { Tickets, Refresh, Delete } from '@element-plus/icons-vue'
import { useCompanyStore } from '@/stores/company'
import { getRfqsApi, type PartnerRfqListDto } from '@/api/rfq'
import { isStaleCompanyError } from '@/api/http'

const router = useRouter()
const route = useRoute()
const companyStore = useCompanyStore()

const loading = ref(false)
const rawData = ref<PartnerRfqListDto[]>([])

const page = ref(1)
const pageSize = ref(20)
const query = ref({
  keyword: '',
  status: ''
})

let loadSeq = 0

const loadData = async () => {
  const companyId = companyStore.currentCompanyId
  if (!companyId) {
    rawData.value = []
    return
  }
  const seq = ++loadSeq
  loading.value = true
  try {
    const res = await getRfqsApi()
    if (seq !== loadSeq || companyStore.currentCompanyId !== companyId) return
    rawData.value = res || []
  } catch (err: any) {
    // 错误提示已由请求层统一处理，这里只丢弃迟到响应
    if (isStaleCompanyError(err) || seq !== loadSeq) return
  } finally {
    if (seq === loadSeq) loading.value = false
  }
}

const filteredData = computed(() => {
  return rawData.value.filter((item) => {
    if (query.value.keyword) {
      const kw = query.value.keyword.toLowerCase()
      const matchNo = item.inquiryNo?.toLowerCase().includes(kw)
      const matchTitle = item.title?.toLowerCase().includes(kw)
      if (!matchNo && !matchTitle) return false
    }

    if (query.value.status) {
      if (query.value.status === 'Pending') {
        if (item.responseStatus !== 'Pending') return false
      } else if (query.value.status === 'Submitted') {
        if (item.quotationStatus !== 'Submitted') return false
      } else if (query.value.status === 'Draft') {
        if (item.quotationStatus !== 'Draft') return false
      } else if (query.value.status === 'Declined') {
        if (item.responseStatus !== 'Declined') return false
      }
    }

    return true
  })
})

const paginatedData = computed(() => {
  const start = (page.value - 1) * pageSize.value
  return filteredData.value.slice(start, start + pageSize.value)
})

const handleReset = () => {
  query.value.keyword = ''
  query.value.status = ''
  page.value = 1
}

const goToDetail = (inquiryId: string) => {
  router.push(`/supplier/rfqs/${inquiryId}`)
}

const formatStatus = (row: PartnerRfqListDto) => {
  if (row.responseStatus === 'Declined') return '已放弃报价'
  if (row.quotationStatus === 'Submitted') return '已提交报价'
  if (row.quotationStatus === 'Draft') return '已存草稿'
  if (row.responseStatus === 'Pending') return '待响应报价'
  return row.status || '待处理'
}

const getStatusTag = (row: PartnerRfqListDto) => {
  if (row.responseStatus === 'Declined') return 'danger'
  if (row.quotationStatus === 'Submitted') return 'success'
  if (row.quotationStatus === 'Draft') return 'warning'
  if (row.responseStatus === 'Pending') return 'warning'
  return 'info'
}

const formatDate = (dateStr?: string) => {
  if (!dateStr) return '-'
  return dateStr.replace('T', ' ').substring(0, 16)
}

const getDeadLineClass = (deadline?: string, row?: PartnerRfqListDto) => {
  if (!deadline || row?.quotationStatus === 'Submitted' || row?.responseStatus === 'Declined') return ''
  const diff = new Date(deadline).getTime() - Date.now()
  if (diff < 0) return 'deadline-expired'
  if (diff < 24 * 3600 * 1000) return 'deadline-urgent'
  return ''
}

const getDeadLineHint = (deadline?: string, row?: PartnerRfqListDto) => {
  if (!deadline || row?.quotationStatus === 'Submitted' || row?.responseStatus === 'Declined') return ''
  const diff = new Date(deadline).getTime() - Date.now()
  if (diff < 0) return '已逾期'
  const hours = Math.floor(diff / (3600 * 1000))
  if (hours < 24) return `剩余 ${hours} 小时截止`
  const days = Math.floor(hours / 24)
  if (days <= 3) return `剩余 ${days} 天`
  return ''
}

watch(() => [query.value.keyword, query.value.status], () => {
  // 筛选在本地做，条件变化后页码必须回到第一页，否则会停在已被筛空的页码
  page.value = 1
})

watch(() => companyStore.currentCompanyId, () => {
  rawData.value = []
  page.value = 1
  loadData()
})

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
