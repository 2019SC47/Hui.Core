<template>
  <div class="page">
    <header class="page-header">
      <div class="header-info">
        <h2>行政单据</h2>
        <p>请假、出差与报销单据全量查询审计</p>
      </div>
    </header>

    <el-tabs v-model="kind" @tab-change="search">
      <el-tab-pane label="请假单" name="leave" />
      <el-tab-pane label="出差单" name="trip" />
      <el-tab-pane label="报销单" name="expense" />
    </el-tabs>

    <div class="toolbar">
      <el-input v-model="query.keyword" placeholder="单号 / 事由关键字" clearable style="width: 220px" @keyup.enter="search" @clear="search" />
      <el-select v-model="query.status" placeholder="全部状态" clearable style="width: 120px" @change="search">
        <el-option v-for="(text, key) in requestStatuses" :key="key" :label="text" :value="Number(key)" />
      </el-select>
      <el-date-picker v-model="range" type="daterange" value-format="YYYY-MM-DD" start-placeholder="申请开始" end-placeholder="申请结束" style="width: 240px" @change="search" />
      <el-button @click="search">查询</el-button>
      <el-button @click="resetQuery">重置</el-button>
    </div>

    <div style="display:flex;justify-content:flex-end;margin-bottom:8px">
        <GridColumnSetting grid-key="oa-request-index" :columns="columns" @change="columns = $event" />
      </div>
      <el-table v-loading="loading" :data="currentRows" border>
      <el-table-column v-if="isColVisible('requestNo')" prop="requestNo" label="单号" width="170" />
      <el-table-column v-if="isColVisible('applicantName')" prop="applicantName" label="申请人" width="110" />
      <template v-if="kind === 'leave'">
        <el-table-column v-if="isColVisible('假种')" label="假种" width="100">
          <template #default="{ row }">{{ leaveTypes[row.leaveType] || row.leaveType }}</template>
        </el-table-column>
        <el-table-column v-if="isColVisible('起止')" label="起止" min-width="240">
          <template #default="{ row }">{{ fmtDateTime(row.startAt) }} ~ {{ fmtDateTime(row.endAt) }}</template>
        </el-table-column>
        <el-table-column v-if="isColVisible('时长h')" label="时长(h)" width="90" align="right">
          <template #default="{ row }">{{ row.durationHours }}</template>
        </el-table-column>
      </template>
      <template v-else-if="kind === 'trip'">
        <el-table-column v-if="isColVisible('destination')" prop="destination" label="目的地" min-width="140" show-overflow-tooltip />
        <el-table-column v-if="isColVisible('起止')" label="起止" min-width="220">
          <template #default="{ row }">{{ fmtDateTime(row.startAt) }} ~ {{ fmtDateTime(row.endAt) }}</template>
        </el-table-column>
        <el-table-column v-if="isColVisible('预估费用')" label="预估费用" width="110" align="right">
          <template #default="{ row }">{{ row.estimatedAmount }}</template>
        </el-table-column>
      </template>
      <template v-else>
        <el-table-column v-if="isColVisible('费用类型')" label="费用类型" width="110">
          <template #default="{ row }">{{ expenseTypes[row.expenseType] || row.expenseType }}</template>
        </el-table-column>
        <el-table-column v-if="isColVisible('reason')" prop="reason" label="事由" min-width="220">
          <template #default="{ row }">
            <LongTextTooltip :text="(row as any).reason" />
          </template>
        </el-table-column>
        <el-table-column v-if="isColVisible('合计金额')" label="合计金额" width="110" align="right">
          <template #default="{ row }">{{ row.totalAmount }}</template>
        </el-table-column>
      </template>
      <el-table-column v-if="isColVisible('事由')" label="事由" min-width="180" show-overflow-tooltip>
        <template #default="{ row }">
          <span v-if="kind !== 'expense'">{{ row.reason }}</span>
        </template>
      </el-table-column>
      <el-table-column v-if="isColVisible('状态')" label="状态" width="90">
        <template #default="{ row }">
          <el-tag :type="requestStatusMeta(row.status).tag" size="small">{{ requestStatusMeta(row.status).text }}</el-tag>
        </template>
      </el-table-column>
      <el-table-column v-if="isColVisible('申请时间')" label="申请时间" width="160">
        <template #default="{ row }">{{ fmtDateTime(row.createdAt) }}</template>
      </el-table-column>
      <template #empty>
        <ErrorState v-if="loadError" @retry="loadData" />
        <EmptyState v-else description="暂无单据" />
      </template>
    </el-table>

    <PaginationBar
          :page-index="query.pageIndex ?? 1"
          :page-size="query.pageSize ?? 20"
          :total="total"
          @change="handlePageChange"
          @refresh="loadData"
        />
  </div>
</template>

<script setup lang="ts">
import GridColumnSetting, { type GridColumnItem } from '@/components/common/GridColumnSetting.vue'
import LongTextTooltip from '@/components/common/LongTextTooltip.vue'
import PaginationBar from '@/components/common/PaginationBar.vue'
import { useRoute } from 'vue-router'
import { computed, onMounted, reactive, ref } from 'vue'
import {
  getOaLeavesApi, getOaTripsApi, getOaExpensesApi,
  type OaRequestQuery, type OaLeaveRow, type OaTripRow, type OaExpenseRow
} from '@/api/oa'
import { fmtDateTime } from '@/views/erp/purchase/shared'
import EmptyState from '@/components/common/EmptyState.vue'
import ErrorState from '@/components/common/ErrorState.vue'

type RequestKind = 'leave' | 'trip' | 'expense'

const requestStatuses: Record<number, string> = {
  0: '草稿', 1: '审批中', 2: '已批准', 3: '已驳回', 4: '已取消'
}

const leaveTypes: Record<string, string> = {
  ANNUAL: '年假', SICK: '病假', PERSONAL: '事假', MARRIAGE: '婚假', MATERNITY: '产假', OTHER: '其他'
}

const expenseTypes: Record<string, string> = {
  GENERAL: '日常', TRAVEL: '差旅', OFFICE: '办公', OTHER: '其他'
}

function requestStatusMeta(status: number): { text: string; tag: 'success' | 'info' | 'warning' | 'danger' | 'primary' } {
  if (status === 2) return { text: '已批准', tag: 'success' }
  if (status === 3) return { text: '已驳回', tag: 'danger' }
  if (status === 4) return { text: '已取消', tag: 'info' }
  if (status === 1) return { text: '审批中', tag: 'primary' }
  return { text: '草稿', tag: 'warning' }
}

const kind = ref<RequestKind>('leave')
const route = useRoute()
const query = reactive<OaRequestQuery>({ pageIndex: 1, pageSize: 20, keyword: '', status: route.query.status ? Number(route.query.status) : null, from: null, to: null })
const range = ref<[string, string] | null>(null)
const loading = ref(false)
const loadError = ref(false)
const total = ref(0)

const leaves = ref<OaLeaveRow[]>([])
const trips = ref<OaTripRow[]>([])
const expenses = ref<OaExpenseRow[]>([])

const currentRows = computed<any[]>(() => {
  if (kind.value === 'leave') return leaves.value
  if (kind.value === 'trip') return trips.value
  return expenses.value
})

function handlePageChange(page: { pageIndex: number; pageSize: number }) {
  query.pageIndex = page.pageIndex
  query.pageSize = page.pageSize
  loadData()
}

async function loadData() {
  loading.value = true
  loadError.value = false
  try {
    const params = { ...query, from: range.value?.[0] || null, to: range.value?.[1] || null }
    if (kind.value === 'leave') {
      const result = await getOaLeavesApi(params)
      leaves.value = result.items
      total.value = result.totalCount
    } else if (kind.value === 'trip') {
      const result = await getOaTripsApi(params)
      trips.value = result.items
      total.value = result.totalCount
    } else {
      const result = await getOaExpensesApi(params)
      expenses.value = result.items
      total.value = result.totalCount
    }
  } catch {
    loadError.value = true
    total.value = 0
  } finally {
    loading.value = false
  }
}

function search() { query.pageIndex = 1; loadData() }
function resetQuery() {
  query.keyword = ''
  query.status = null
  range.value = null
  search()
}

const columns = ref<GridColumnItem[]>([
  { prop: 'requestNo', label: '单号', visible: true },
  { prop: 'applicantName', label: '申请人', visible: true },
  { prop: '假种', label: '假种', visible: true },
  { prop: '起止', label: '起止', visible: true },
  { prop: '时长h', label: '时长(h)', visible: true },
  { prop: 'destination', label: '目的地', visible: true },
  { prop: '起止', label: '起止', visible: true },
  { prop: '预估费用', label: '预估费用', visible: true },
  { prop: '费用类型', label: '费用类型', visible: true },
  { prop: 'reason', label: '事由', visible: true },
  { prop: '合计金额', label: '合计金额', visible: true },
  { prop: '事由', label: '事由', visible: true },
  { prop: '状态', label: '状态', visible: true },
  { prop: '申请时间', label: '申请时间', visible: true },
])

function isColVisible(prop: string): boolean {
  const item = columns.value.find((c: GridColumnItem) => c.prop === prop)
  return item ? item.visible : true
}

onMounted(loadData)
</script>

<style scoped lang="scss">
.toolbar { display: flex; gap: 8px; margin: 4px 0 16px; }
.pagination { display: flex; justify-content: flex-end; margin-top: 16px; }
</style>
