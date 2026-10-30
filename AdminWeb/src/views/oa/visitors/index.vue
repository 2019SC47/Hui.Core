<template>
  <div class="page-container">
    <div class="page-header">
      <div class="header-info">
        <h2 class="page-title">访客管理</h2>
        <p class="page-desc">来访申请与到访/离开执行登记</p>
      </div>
    </div>

    <el-card shadow="never">
      <el-form inline @submit.prevent>
        <el-form-item label="关键字">
          <el-input v-model="query.keyword" placeholder="访客 / 单号" clearable style="width: 180px" @keyup.enter="loadData" />
        </el-form-item>
        <el-form-item label="审批状态">
          <el-select v-model="query.status" clearable placeholder="全部" style="width: 130px">
            <el-option v-for="(item, key) in OA_REQUEST_STATUS" :key="key" :label="item.text" :value="Number(key)" />
          </el-select>
        </el-form-item>
        <el-form-item label="执行状态">
          <el-select v-model="query.executionStatus" clearable placeholder="全部" style="width: 130px">
            <el-option label="待到访" value="PENDING" />
            <el-option label="已到访" value="ARRIVED" />
            <el-option label="已离开" value="LEFT" />
          </el-select>
        </el-form-item>
        <el-form-item>
          <el-button type="primary" @click="loadData">查询</el-button>
        </el-form-item>
      </el-form>
      <div style="display:flex;justify-content:flex-end;margin-bottom:8px">
        <GridColumnSetting grid-key="oa-visitors-index" :columns="columns" @change="columns = $event" />
      </div>
      <el-table :data="rows" v-loading="loading" border>
        <el-table-column v-if="isColVisible('requestNo')" prop="requestNo" label="申请单号" width="160" />
        <el-table-column v-if="isColVisible('visitorName')" prop="visitorName" label="访客" width="110" />
        <el-table-column v-if="isColVisible('contact')" prop="contact" label="联系方式" width="140" />
        <el-table-column v-if="isColVisible('hostEmployeeName')" prop="hostEmployeeName" label="被访人" width="110" />
        <el-table-column v-if="isColVisible('来访时间')" label="来访时间" width="290">
          <template #default="{ row }">{{ fmtDateTime((row as OaVisitorRow).startAt) }} ~ {{ fmtDateTime((row as OaVisitorRow).endAt) }}</template>
        </el-table-column>
        <el-table-column v-if="isColVisible('purpose')" prop="purpose" label="事由" min-width="140" show-overflow-tooltip />
        <el-table-column v-if="isColVisible('审批状态')" label="审批状态" width="100">
          <template #default="{ row }">
            <el-tag :type="requestStatusTag((row as OaVisitorRow).status)" effect="light">{{ requestStatusText((row as OaVisitorRow).status) }}</el-tag>
          </template>
        </el-table-column>
        <el-table-column v-if="isColVisible('执行状态')" label="执行状态" width="100">
          <template #default="{ row }">
            <el-tag :type="execTag((row as OaVisitorRow).executionStatus)" effect="light">{{ execText((row as OaVisitorRow).executionStatus) }}</el-tag>
          </template>
        </el-table-column>
        <el-table-column label="操作" width="110" fixed="right">
          <template #default="{ row }">
            <el-button v-if="(row as OaVisitorRow).status === 2 && (row as OaVisitorRow).executionStatus === 'PENDING'" link type="success" @click="handle((row as OaVisitorRow), 'arrive')">到访登记</el-button>
            <el-button v-if="(row as OaVisitorRow).status === 2 && (row as OaVisitorRow).executionStatus === 'ARRIVED'" link type="warning" @click="handle((row as OaVisitorRow), 'leave')">离开登记</el-button>
          </template>
        </el-table-column>
        <template #empty>
          <ErrorState v-if="loadError" @retry="loadData" />
          <EmptyState v-else description="暂无访客申请" />
        </template>
      </el-table>
      <PaginationBar
        :page-index="query.pageIndex ?? 1"
        :page-size="query.pageSize ?? 20"
        :total="total"
        @change="handlePageChange"
        @refresh="loadData"
      />
    </el-card>
  </div>
</template>

<script setup lang="ts">
import GridColumnSetting, { type GridColumnItem } from '@/components/common/GridColumnSetting.vue'
import PaginationBar from '@/components/common/PaginationBar.vue'
import { onMounted, reactive, ref } from 'vue'
import { ElMessage } from 'element-plus'
import {
  getVisitorsApi, arriveVisitorApi, leaveVisitorApi,
  OA_REQUEST_STATUS, requestStatusText, requestStatusTag, newCommandId,
  type OaVisitorRow, type OaVisitorQuery
} from '@/api/oa-admin'
import { fmtDateTime } from '@/views/erp/purchase/shared'
import EmptyState from '@/components/common/EmptyState.vue'
import ErrorState from '@/components/common/ErrorState.vue'

const EXEC_TEXT: Record<string, string> = { PENDING: '待到访', ARRIVED: '已到访', LEFT: '已离开' }
function execText(status: string): string { return EXEC_TEXT[status] ?? status }
function execTag(status: string): 'warning' | 'primary' | 'success' { return status === 'PENDING' ? 'warning' : status === 'ARRIVED' ? 'primary' : 'success' }

const loading = ref(false)
const loadError = ref(false)

const query = reactive<OaVisitorQuery>({ pageIndex: 1, pageSize: 20 })
const rows = ref<OaVisitorRow[]>([])
const total = ref(0)

function handlePageChange(page: { pageIndex: number; pageSize: number }) {
  query.pageIndex = page.pageIndex
  query.pageSize = page.pageSize
  loadData()
}

async function loadData() {
  loading.value = true
  loadError.value = false
  try {
    const result = await getVisitorsApi(query)
    rows.value = result.items
    total.value = result.totalCount
  } catch {
    loadError.value = true
    rows.value = []
    total.value = 0
  } finally {
    loading.value = false
  }
}

async function handle(row: OaVisitorRow, action: 'arrive' | 'leave') {
  const input = { commandId: newCommandId(), expectedRevision: row.revision }
  if (action === 'arrive') {
    await arriveVisitorApi(row.id, input)
    ElMessage.success('到访已登记')
  } else {
    await leaveVisitorApi(row.id, input)
    ElMessage.success('离开已登记')
  }
  await loadData()
}

const columns = ref<GridColumnItem[]>([
  { prop: 'requestNo', label: '申请单号', visible: true },
  { prop: 'visitorName', label: '访客', visible: true },
  { prop: 'contact', label: '联系方式', visible: true },
  { prop: 'hostEmployeeName', label: '被访人', visible: true },
  { prop: '来访时间', label: '来访时间', visible: true },
  { prop: 'purpose', label: '事由', visible: true },
  { prop: '审批状态', label: '审批状态', visible: true },
  { prop: '执行状态', label: '执行状态', visible: true },
])

function isColVisible(prop: string): boolean {
  const item = columns.value.find((c: GridColumnItem) => c.prop === prop)
  return item ? item.visible : true
}

onMounted(loadData)
</script>
