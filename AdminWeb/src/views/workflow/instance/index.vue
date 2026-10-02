<template>
  <div class="page">
    <header class="page-header">
      <div>
        <h2>实例监控</h2>
        <p>流程运行实例检索与异常终止</p>
      </div>
    </header>

    <div class="toolbar">
      <el-input v-model="query.keyword" placeholder="单号 / 标题" clearable style="width: 200px" @keyup.enter="search" @clear="search" />
      <el-select v-model="query.status" placeholder="全部状态" clearable style="width: 130px" @change="search">
        <el-option v-for="(text, key) in instanceStatuses" :key="key" :label="text" :value="key" />
      </el-select>
      <el-input v-model="query.bizType" placeholder="业务类型，如 oa.leave" clearable style="width: 180px" @keyup.enter="search" @clear="search" />
      <el-button @click="search">查询</el-button>
      <el-button @click="resetQuery">重置</el-button>
    </div>

    <el-table v-loading="loading" :data="items" border>
      <el-table-column prop="instanceNo" label="实例号" width="180" />
      <el-table-column prop="title" label="标题" min-width="200" show-overflow-tooltip />
      <el-table-column prop="modelName" label="流程" min-width="140" show-overflow-tooltip />
      <el-table-column prop="bizType" label="业务类型" width="130" />
      <el-table-column prop="currentNodeName" label="当前节点" width="130" show-overflow-tooltip>
        <template #default="{ row }">{{ row.currentNodeName || '—' }}</template>
      </el-table-column>
      <el-table-column label="状态" width="100">
        <template #default="{ row }">
          <el-tag :type="statusMeta(row.status).tag" size="small">{{ statusMeta(row.status).text }}</el-tag>
        </template>
      </el-table-column>
      <el-table-column label="发起时间" width="160">
        <template #default="{ row }">{{ fmtDateTime(row.createdAt) }}</template>
      </el-table-column>
      <el-table-column label="完成时间" width="160">
        <template #default="{ row }">{{ fmtDateTime(row.completedAt) }}</template>
      </el-table-column>
      <el-table-column label="操作" width="100" fixed="right">
        <template #default="{ row }">
          <el-button v-if="row.status === 'running'" link type="danger" @click="terminate(row as WorkflowInstanceRow)">终止</el-button>
        </template>
      </el-table-column>
      <template #empty>
        <ErrorState v-if="loadError" @retry="loadData" />
        <EmptyState v-else description="暂无流程实例" />
      </template>
    </el-table>

    <el-pagination v-model:current-page="query.pageIndex" v-model:page-size="query.pageSize"
      :total="total" :page-sizes="[10, 20, 50]" layout="total, sizes, prev, pager, next"
      class="pagination" @current-change="loadData" @size-change="loadData" />
  </div>
</template>

<script setup lang="ts">
import { onMounted, reactive, ref } from 'vue'
import { ElMessage, ElMessageBox } from 'element-plus'
import { getInstancesApi, terminateInstanceApi, type WorkflowInstanceRow, type WorkflowInstanceQuery } from '@/api/workflowAdmin'
import { fmtDateTime } from '@/views/erp/purchase/shared'
import EmptyState from '@/components/common/EmptyState.vue'
import ErrorState from '@/components/common/ErrorState.vue'

const instanceStatuses: Record<string, string> = {
  running: '运行中', approved: '已通过', rejected: '已驳回', cancelled: '已取消', terminated: '已终止'
}

function statusMeta(status: string): { text: string; tag: 'success' | 'info' | 'danger' | 'primary' } {
  if (status === 'running') return { text: '运行中', tag: 'primary' }
  if (status === 'approved') return { text: '已通过', tag: 'success' }
  if (status === 'rejected' || status === 'terminated') return { text: instanceStatuses[status], tag: 'danger' }
  return { text: instanceStatuses[status] || status, tag: 'info' }
}

const query = reactive<WorkflowInstanceQuery>({ pageIndex: 1, pageSize: 20, keyword: '', status: '', bizType: '' })
const items = ref<WorkflowInstanceRow[]>([])
const total = ref(0)
const loading = ref(false)
const loadError = ref(false)

async function loadData() {
  loading.value = true
  loadError.value = false
  try {
    const result = await getInstancesApi({
      ...query,
      keyword: query.keyword?.trim() || undefined,
      bizType: query.bizType?.trim() || undefined
    })
    items.value = result.items
    total.value = result.totalCount
  } catch {
    loadError.value = true
    items.value = []
    total.value = 0
  } finally {
    loading.value = false
  }
}

function search() { query.pageIndex = 1; loadData() }
function resetQuery() {
  query.keyword = ''
  query.status = ''
  query.bizType = ''
  search()
}

async function terminate(row: WorkflowInstanceRow) {
  const { value: comment } = await ElMessageBox.prompt(
    `确认终止流程实例「${row.instanceNo}」？终止后单据回到业务侧异常处理。`,
    '终止实例',
    {
      inputPlaceholder: '终止原因（建议填写）',
      inputValidator: (input: string) => !input || input.length <= 500 || '原因不超过 500 字',
      type: 'warning'
    }
  ).catch(() => ({ value: undefined }))
  if (comment === undefined) return
  await terminateInstanceApi(row.id, comment)
  ElMessage.success('实例已终止')
  await loadData()
}

onMounted(loadData)
</script>

<style scoped lang="scss">
.toolbar { display: flex; gap: 8px; margin: 4px 0 16px; }
.pagination { display: flex; justify-content: flex-end; margin-top: 16px; }
</style>
