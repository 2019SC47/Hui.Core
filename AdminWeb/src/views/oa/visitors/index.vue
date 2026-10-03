<template>
  <div class="page-container">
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
      <el-table :data="rows" v-loading="loading" border>
        <el-table-column prop="requestNo" label="申请单号" width="160" />
        <el-table-column prop="visitorName" label="访客" width="110" />
        <el-table-column prop="contact" label="联系方式" width="140" />
        <el-table-column prop="hostEmployeeName" label="被访人" width="110" />
        <el-table-column label="来访时间" width="290">
          <template #default="{ row }">{{ fmtDateTime((row as OaVisitorRow).startAt) }} ~ {{ fmtDateTime((row as OaVisitorRow).endAt) }}</template>
        </el-table-column>
        <el-table-column prop="purpose" label="事由" min-width="140" show-overflow-tooltip />
        <el-table-column label="审批状态" width="100">
          <template #default="{ row }">
            <el-tag :type="requestStatusTag((row as OaVisitorRow).status)" effect="light">{{ requestStatusText((row as OaVisitorRow).status) }}</el-tag>
          </template>
        </el-table-column>
        <el-table-column label="执行状态" width="100">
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
      </el-table>
      <el-pagination v-model:current-page="query.pageIndex" v-model:page-size="query.pageSize" :total="total" layout="total, prev, pager, next" @current-change="loadData" />
    </el-card>
  </div>
</template>

<script setup lang="ts">
import { onMounted, reactive, ref } from 'vue'
import { ElMessage } from 'element-plus'
import {
  getVisitorsApi, arriveVisitorApi, leaveVisitorApi,
  OA_REQUEST_STATUS, requestStatusText, requestStatusTag, newCommandId,
  type OaVisitorRow, type OaVisitorQuery
} from '@/api/oa-admin'
import { fmtDateTime } from '@/views/erp/purchase/shared'

const EXEC_TEXT: Record<string, string> = { PENDING: '待到访', ARRIVED: '已到访', LEFT: '已离开' }
function execText(status: string): string { return EXEC_TEXT[status] ?? status }
function execTag(status: string): 'warning' | 'primary' | 'success' { return status === 'PENDING' ? 'warning' : status === 'ARRIVED' ? 'primary' : 'success' }

const loading = ref(false)

const query = reactive<OaVisitorQuery>({ pageIndex: 1, pageSize: 20 })
const rows = ref<OaVisitorRow[]>([])
const total = ref(0)

async function loadData() {
  loading.value = true
  try {
    const result = await getVisitorsApi(query)
    rows.value = result.items
    total.value = result.totalCount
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

onMounted(loadData)
</script>
